"""Prepare AVG cutscene Suno downloads into looped game stems.

Mirrors /tmp/prepare-suno-audio.py DSP exactly, but for AVG stems (not combat
chapters) and writes under /workspace/avg-music-cues/processed/ only.
"""
from __future__ import annotations

import hashlib
import json
import re
import shutil
import struct
import subprocess
import tempfile
from pathlib import Path

import numpy as np

ROOT = Path("/workspace/avg-music-cues")
RAW = ROOT / "raw"
OUT = ROOT / "processed"
VARIANTS = OUT / "variants"
CROSSFADE = 3

TAKES = [
    {
        "stem": "night-water",
        "take": "a",
        "raw": "night-water-a-1114b6e0.mp3",
        "source_url": "https://suno.com/song/1114b6e0-d520-4c3d-9e08-d4e11aaf2069",
    },
    {
        "stem": "night-water",
        "take": "b",
        "raw": "night-water-b-73fddc4a.mp3",
        "source_url": "https://suno.com/song/73fddc4a-01f7-4d04-affb-b682cae38150",
    },
    {
        "stem": "unseal-soft",
        "take": "a",
        "raw": "unseal-soft-a-80a69529.mp3",
        "source_url": "https://suno.com/song/80a69529-0cf6-48be-a138-a200952793a4",
    },
    {
        "stem": "unseal-soft",
        "take": "b",
        "raw": "unseal-soft-b-50815d14.mp3",
        "source_url": "https://suno.com/song/50815d14-d1d9-4383-afff-2469a217a379",
    },
    {
        "stem": "afterglow-near",
        "take": "a",
        "raw": "afterglow-near-a-a3315daa.mp3",
        "source_url": "https://suno.com/song/a3315daa-fa50-4090-adb8-0f549a1abdcf",
    },
    {
        "stem": "afterglow-near",
        "take": "b",
        "raw": "afterglow-near-b-109e2b8a.mp3",
        "source_url": "https://suno.com/song/109e2b8a-2814-4807-aa52-665472f1f083",
    },
    {
        "stem": "trueform-gaze",
        "take": "a",
        "raw": "trueform-gaze-a-8b00a180.mp3",
        "source_url": "https://suno.com/song/8b00a180-c8bf-4ee3-a037-f92d7180b59f",
    },
    {
        "stem": "trueform-gaze",
        "take": "b",
        "raw": "trueform-gaze-b-953b1769.mp3",
        "source_url": "https://suno.com/song/953b1769-1086-44bf-8eba-f740b0ebda38",
    },
]


def run(*args):
    return subprocess.run(args, check=True, capture_output=True, text=True)


def measure(path):
    log = run(
        "ffmpeg",
        "-hide_banner",
        "-i",
        str(path),
        "-af",
        "loudnorm=I=-20:TP=-2:LRA=11:print_format=json",
        "-f",
        "null",
        "-",
    ).stderr
    return json.JSONDecoder().raw_decode(log[log.rfind("{") :])[0]


def seam_jump(path):
    pcm = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(path),
            "-f",
            "f32le",
            "-ac",
            "2",
            "-ar",
            "48000",
            "-",
        ]
    )
    first, last = struct.unpack("<ff", pcm[:8]), struct.unpack("<ff", pcm[-8:])
    jump = max(abs(a - b) for a, b in zip(first, last))
    if jump >= 0.01:
        raise ValueError(f"Encoded endpoint discontinuity: {path} {jump}")
    return jump


def cheap_vocal_hint(path: Path) -> str | None:
    """Cheap heuristic: midband energy vs side energy + spectral centroid.
    Not a real vocal detector; only flags strong mid/center content as a warning.
    """
    try:
        pcm = subprocess.check_output(
            [
                "ffmpeg",
                "-v",
                "error",
                "-i",
                str(path),
                "-af",
                "atrim=0:30,aresample=16000",
                "-f",
                "f32le",
                "-ac",
                "2",
                "-ar",
                "16000",
                "-",
            ]
        )
        samples = np.frombuffer(pcm, dtype="<f4").reshape(-1, 2)
        if len(samples) < 16000:
            return None
        mid = ((samples[:, 0] + samples[:, 1]) * 0.5).astype(np.float64)
        side = ((samples[:, 0] - samples[:, 1]) * 0.5).astype(np.float64)
        mid_e = float(np.mean(mid * mid) + 1e-12)
        side_e = float(np.mean(side * side) + 1e-12)
        ratio = mid_e / side_e
        # Band-pass-ish via FFT on a short mono window
        win = mid[: 16000 * 8]
        spec = np.abs(np.fft.rfft(win))
        freqs = np.fft.rfftfreq(len(win), 1 / 16000)
        band = (freqs >= 300) & (freqs <= 3400)
        other = (freqs >= 80) & (freqs < 300) | (freqs > 3400) & (freqs <= 8000)
        vocalish = float(np.mean(spec[band]) / (np.mean(spec[other]) + 1e-12))
        if ratio > 8.0 and vocalish > 1.8:
            return f"possible mid/center vocal-like energy (mid/side={ratio:.1f}, band={vocalish:.2f})"
    except Exception as exc:  # noqa: BLE001
        return f"vocal heuristic skipped: {exc}"
    return None


def process_take(meta: dict) -> dict:
    original = RAW / meta["raw"]
    if not original.exists():
        raise FileNotFoundError(original)
    stem_id = meta["stem"]
    take = meta["take"]
    variant_stem = f"avg-{stem_id}-{take}-suno-v1"
    warnings: list[str] = []
    result: dict = {
        "stem": stem_id,
        "take": take,
        "raw": meta["raw"],
        "source_url": meta["source_url"],
        "ok": False,
        "warnings": warnings,
        "variant_outputs": [],
        "error": None,
    }

    probe = json.loads(
        run("ffprobe", "-v", "error", "-show_format", "-of", "json", str(original)).stdout
    )
    duration = float(probe["format"]["duration"])
    silence = run(
        "ffmpeg",
        "-hide_banner",
        "-i",
        str(original),
        "-af",
        "silencedetect=noise=-45dB:d=0.25",
        "-f",
        "null",
        "-",
    ).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", silence)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", silence)]
    # Only trim a terminal silent interval, never an interior musical rest.
    end = starts[-1] if starts and ends and duration - ends[-1] < 0.1 else duration
    result["original_duration_seconds"] = duration
    result["trim_end_seconds"] = end
    result["crossfade_seconds"] = CROSSFADE
    result["endpoint_declick_seconds"] = 0.01
    result["loop_duration_seconds"] = round(end - CROSSFADE, 6)
    result["source_sha256"] = hashlib.sha256(original.read_bytes()).hexdigest()

    if end < 120 or end > 181:
        result["error"] = f"Unexpected duration after terminal trim: {end}"
        warnings.append(result["error"])
        return result
    if starts and ends and duration - ends[-1] < 0.1:
        trim_amt = duration - end
        if trim_amt > 5:
            warnings.append(f"large terminal silence trim: {trim_amt:.3f}s")
        elif trim_amt > 0.05:
            warnings.append(f"terminal silence trimmed: {trim_amt:.3f}s")
    else:
        warnings.append("no terminal silence trimmed")

    vocal = cheap_vocal_hint(original)
    if vocal:
        warnings.append(vocal)

    try:
        with tempfile.TemporaryDirectory() as tmp:
            loop, normalized = Path(tmp) / "loop.wav", Path(tmp) / "normalized.wav"
            pcm = subprocess.check_output(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-i",
                    str(original),
                    "-f",
                    "f32le",
                    "-ar",
                    "48000",
                    "-ac",
                    "2",
                    "-",
                ]
            )
            samples = np.frombuffer(pcm, dtype="<f4").reshape(-1, 2)[: round(end * 48000)]
            fade = CROSSFADE * 48000
            if len(samples) <= 2 * fade:
                raise ValueError(f"Too short for crossfade: {len(samples)} samples")
            phase = np.linspace(0, np.pi / 2, fade, dtype=np.float32)[:, None]
            overlap = samples[-fade:] * np.cos(phase) + samples[:fade] * np.sin(phase)
            circular = np.concatenate([samples[fade:-fade], overlap]).astype("<f4")
            subprocess.run(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-f",
                    "f32le",
                    "-ar",
                    "48000",
                    "-ac",
                    "2",
                    "-i",
                    "-",
                    "-c:a",
                    "pcm_f32le",
                    str(loop),
                ],
                input=circular.tobytes(),
                check=True,
                capture_output=True,
            )
            stats = measure(loop)
            loudness = (
                "loudnorm=I=-20:TP=-2:LRA=11:linear=true:"
                f'measured_I={stats["input_i"]}:measured_TP={stats["input_tp"]}:'
                f'measured_LRA={stats["input_lra"]}:measured_thresh={stats["input_thresh"]}:'
                f'offset={stats["target_offset"]}'
            )
            run(
                "ffmpeg",
                "-v",
                "error",
                "-i",
                str(loop),
                "-af",
                loudness,
                "-ar",
                "48000",
                "-ac",
                "2",
                "-c:a",
                "pcm_f32le",
                str(normalized),
            )
            # Loop length is len(circular)/48000. Prefer that for afade-out so the
            # 10 ms de-click lands on the real endpoints when decoded PCM is a few
            # samples shorter than ffprobe duration * sr (same DSP intent as the
            # combat script's end-CROSSFADE-0.01 when lengths agree).
            loop_dur = len(circular) / 48000.0
            result["loop_duration_seconds"] = round(loop_dur, 6)
            afade_out_st = max(0.0, loop_dur - 0.01)
            outputs = []
            qc_errors = []
            for ext, codec, bitrate in [
                ("ogg", "libopus", "96k"),
                ("mp3", "libmp3lame", "160k"),
            ]:
                dest = VARIANTS / f"{variant_stem}.{ext}"
                run(
                    "ffmpeg",
                    "-y",
                    "-v",
                    "error",
                    "-i",
                    str(normalized),
                    "-map_metadata",
                    "-1",
                    "-af",
                    f"afade=t=in:d=0.01,afade=t=out:st={afade_out_st}:d=0.01",
                    "-c:a",
                    codec,
                    "-b:a",
                    bitrate,
                    str(dest),
                )
                measured = measure(dest)
                lufs = float(measured["input_i"])
                tp = float(measured["input_tp"])
                try:
                    jump = seam_jump(dest)
                except ValueError as exc:
                    qc_errors.append(str(exc))
                    jump = float(str(exc).rsplit(" ", 1)[-1])
                if abs(lufs + 20) > 1 or tp > -1:
                    qc_errors.append(f"Loudness check failed: {dest} {measured}")
                outputs.append(
                    {
                        "file": f"processed/variants/{dest.name}",
                        "integrated_lufs": lufs,
                        "true_peak_dbtp": tp,
                        "endpoint_sample_jump": jump,
                        "sha256": hashlib.sha256(dest.read_bytes()).hexdigest(),
                    }
                )
            result["variant_outputs"] = outputs
            if qc_errors:
                raise ValueError("; ".join(qc_errors))
            result["ok"] = True
    except Exception as exc:  # noqa: BLE001
        result["error"] = str(exc)
        warnings.append(f"FAILED: {exc}")
        result["ok"] = False

    print(
        f"{stem_id}-{take}: ok={result['ok']} loop={result['loop_duration_seconds']:.2f}s "
        f"err={result['error']}",
        flush=True,
    )
    return result


def main():
    VARIANTS.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)

    take_results = [process_take(meta) for meta in TAKES]
    by_stem: dict[str, dict[str, dict]] = {}
    for r in take_results:
        by_stem.setdefault(r["stem"], {})[r["take"]] = r

    report_rows = []
    sources = []
    for stem in ["night-water", "unseal-soft", "afterglow-near", "trueform-gaze"]:
        a = by_stem[stem]["a"]
        b = by_stem[stem]["b"]
        if a["ok"]:
            chosen, why = a, "default take A passed hard quality checks"
        elif b["ok"]:
            chosen, why = b, f"take A failed ({a.get('error')}); take B passed"
        else:
            chosen, why = a, f"BOTH takes failed; recorded A failure: {a.get('error')}"
            report_rows.append(
                {
                    "stem": stem,
                    "chosen_take": "none",
                    "loop_duration_seconds": None,
                    "lufs": None,
                    "true_peak": None,
                    "seam_jump": None,
                    "warnings": a["warnings"] + b["warnings"] + ["no usable take"],
                }
            )
            # Still emit a stub entry for transparency
            sources.append(
                {
                    "stem": stem,
                    "chosen_take": None,
                    "chosen_reason": why,
                    "source_url": a["source_url"],
                    "source_sha256": a.get("source_sha256"),
                    "original_duration_seconds": a.get("original_duration_seconds"),
                    "trim_end_seconds": a.get("trim_end_seconds"),
                    "crossfade_seconds": CROSSFADE,
                    "endpoint_declick_seconds": 0.01,
                    "loop_duration_seconds": a.get("loop_duration_seconds"),
                    "subjective_listening_verified": False,
                    "outputs": [],
                    "takes": {
                        "a": {
                            "ok": a["ok"],
                            "error": a.get("error"),
                            "source_url": a["source_url"],
                            "warnings": a["warnings"],
                        },
                        "b": {
                            "ok": b["ok"],
                            "error": b.get("error"),
                            "source_url": b["source_url"],
                            "warnings": b["warnings"],
                        },
                    },
                }
            )
            continue

        chosen_stem = f"avg-{stem}-suno-v1"
        outputs = []
        for vo in chosen["variant_outputs"]:
            ext = Path(vo["file"]).suffix.lstrip(".")
            dest = OUT / f"{chosen_stem}.{ext}"
            src = ROOT / vo["file"]
            shutil.copy2(src, dest)
            outputs.append(
                {
                    "file": f"processed/{dest.name}",
                    "integrated_lufs": vo["integrated_lufs"],
                    "true_peak_dbtp": vo["true_peak_dbtp"],
                    "endpoint_sample_jump": vo["endpoint_sample_jump"],
                    "sha256": hashlib.sha256(dest.read_bytes()).hexdigest(),
                }
            )

        entry = {
            "stem": stem,
            "chosen_take": chosen["take"],
            "chosen_reason": why,
            "source_url": chosen["source_url"],
            "source_sha256": chosen["source_sha256"],
            "original_duration_seconds": chosen["original_duration_seconds"],
            "trim_end_seconds": chosen["trim_end_seconds"],
            "crossfade_seconds": CROSSFADE,
            "endpoint_declick_seconds": 0.01,
            "loop_duration_seconds": chosen["loop_duration_seconds"],
            "subjective_listening_verified": False,
            "outputs": outputs,
            "takes": {
                "a": {
                    "ok": a["ok"],
                    "error": a.get("error"),
                    "source_url": a["source_url"],
                    "source_sha256": a.get("source_sha256"),
                    "original_duration_seconds": a.get("original_duration_seconds"),
                    "trim_end_seconds": a.get("trim_end_seconds"),
                    "loop_duration_seconds": a.get("loop_duration_seconds"),
                    "warnings": a["warnings"],
                    "variant_outputs": a.get("variant_outputs", []),
                },
                "b": {
                    "ok": b["ok"],
                    "error": b.get("error"),
                    "source_url": b["source_url"],
                    "source_sha256": b.get("source_sha256"),
                    "original_duration_seconds": b.get("original_duration_seconds"),
                    "trim_end_seconds": b.get("trim_end_seconds"),
                    "loop_duration_seconds": b.get("loop_duration_seconds"),
                    "warnings": b["warnings"],
                    "variant_outputs": b.get("variant_outputs", []),
                },
            },
        }
        sources.append(entry)

        ogg = next(o for o in outputs if o["file"].endswith(".ogg"))
        report_rows.append(
            {
                "stem": stem,
                "chosen_take": chosen["take"],
                "loop_duration_seconds": chosen["loop_duration_seconds"],
                "lufs": ogg["integrated_lufs"],
                "true_peak": ogg["true_peak_dbtp"],
                "seam_jump": ogg["endpoint_sample_jump"],
                "warnings": chosen["warnings"]
                + (
                    [f"take B also ok"]
                    if b["ok"] and chosen["take"] == "a"
                    else ([f"take A failed: {a.get('error')}"] if chosen["take"] == "b" else [])
                )
                + ([f"take B failed: {b.get('error')}"] if not b["ok"] else []),
            }
        )

    (OUT / "avg-suno-v1-sources.json").write_text(
        json.dumps(sources, ensure_ascii=False, indent=2) + "\n"
    )

    lines = [
        "# AVG Suno v1 processing report",
        "",
        "DSP matches combat `prepare-suno-audio.py`: terminal -45 dB silence trim,",
        "3s equal-power crossfade loop, 10 ms de-click, loudnorm I=-20/TP=-2/LRA=11",
        "two-pass linear, 48 kHz stereo, Opus 96k + MP3 160k, metadata stripped.",
        "",
        "| stem | chosen | loop s | LUFS (ogg) | true peak (ogg) | seam jump | warnings |",
        "|---|---|---:|---:|---:|---:|---|",
    ]
    for row in report_rows:
        warn = "; ".join(row["warnings"]) if row["warnings"] else "—"
        loop = (
            f"{row['loop_duration_seconds']:.3f}"
            if row["loop_duration_seconds"] is not None
            else "—"
        )
        lufs = f"{row['lufs']:.2f}" if row["lufs"] is not None else "—"
        tp = f"{row['true_peak']:.2f}" if row["true_peak"] is not None else "—"
        jump = f"{row['seam_jump']:.6g}" if row["seam_jump"] is not None else "—"
        lines.append(
            f"| {row['stem']} | {row['chosen_take']} | {loop} | {lufs} | {tp} | {jump} | {warn} |"
        )
    lines.append("")
    lines.append("## All takes")
    lines.append("")
    for r in take_results:
        status = "PASS" if r["ok"] else "FAIL"
        lines.append(
            f"- `{r['stem']}-{r['take']}`: {status}; "
            f"trim_end={r.get('trim_end_seconds')}; "
            f"loop={r.get('loop_duration_seconds')}; "
            f"error={r.get('error')}; warnings={'; '.join(r['warnings']) or '—'}"
        )
    lines.append("")
    (OUT / "REPORT.md").write_text("\n".join(lines) + "\n")
    print("Wrote", OUT / "avg-suno-v1-sources.json", "and", OUT / "REPORT.md", flush=True)


if __name__ == "__main__":
    main()
