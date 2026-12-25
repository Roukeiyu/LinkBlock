import './export-face-review.mjs';
/** Export the artwork catalog and the BGM listening tab. Optional: --offline /absolute/output/folder */
import { build } from 'esbuild';
import sharp from 'sharp';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bundle = await build({ entryPoints: [resolve(root, 'src/levels.ts')], bundle: true,
  platform: 'node', format: 'esm', write: false });
const { LEVELS, artworkRevision } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const musicBundle = await build({ entryPoints: [resolve(root, 'src/avg/music.ts')], bundle: true,
  platform: 'node', format: 'esm', write: false });
const { sceneMusicStem } = await import(`data:text/javascript;base64,${Buffer.from(musicBundle.outputFiles[0].text).toString('base64')}`);
// Thumbnails are generated from the active originals so review cards never download
// the full-size files. The originals remain available to the viewer and downloads.
const previewFolder = resolve(root, 'public/review/previews');
mkdirSync(previewFolder, { recursive: true });
for (const level of LEVELS) {
  for (const [kind, human] of [['restored', level.restored], ['ninety', level.rewardNinety], ['perfect', level.rewardPerfect]]) {
    const monster = `monster/${level.id}/${kind}.webp`;
    for (const [form, source] of [['human', human], ['monster', monster]]) {
      await sharp(resolve(root, 'public', source)).resize(768, 512).webp({ quality: 80 })
        .toFile(resolve(previewFolder, `${level.id}-${kind}-${form}.webp`));
    }
  }

}
const FORMAL_CG_SCENES = [
  ['meet', '初见CG'],
  ['gift', '赠物CG'],
  ['hidden', '亲密CG'],
];
const FORMAL_CG_SIZE = '1600 × 1200';
function formalCgLabel(scene) {
  return FORMAL_CG_SCENES.find(([id]) => id === scene)?.[1] ?? `${scene}CG`;
}
function discoverFormalCgs() {
  const cgRoot = resolve(root, 'public/cg');
  const byChapter = new Map();
  if (!existsSync(cgRoot)) return byChapter;
  const sceneOrder = new Map(FORMAL_CG_SCENES.map(([id], index) => [id, index]));
  for (const chapter of readdirSync(cgRoot).filter(name => /^\d+$/.test(name)).sort((a, b) => Number(a) - Number(b))) {
    const folder = resolve(cgRoot, chapter);
    const names = readdirSync(folder);
    const bases = names.filter(name => /^[a-z0-9]+-monster\.webp$/.test(name)).sort((a, b) => {
      const sceneA = a.replace(/-monster\.webp$/, '');
      const sceneB = b.replace(/-monster\.webp$/, '');
      return (sceneOrder.get(sceneA) ?? 99) - (sceneOrder.get(sceneB) ?? 99) || sceneA.localeCompare(sceneB);
    });
    const items = [];
    for (const baseName of bases) {
      const scene = baseName.replace(/-monster\.webp$/, '');
      const diffName = `${scene}-monster-diff.webp`;
      items.push({
        scene,
        label: formalCgLabel(scene),
        file: `cg/${chapter}/${baseName}`,
        diff: names.includes(diffName) ? `cg/${chapter}/${diffName}` : null,
        preview: `review/previews/${chapter}-cg-${scene}-monster.webp`,
        previewDiff: names.includes(diffName) ? `review/previews/${chapter}-cg-${scene}-monster-diff.webp` : null,
      });
    }
    if (items.length) byChapter.set(Number(chapter), items);
  }
  return byChapter;
}
const FORMAL_CGS = discoverFormalCgs();
for (const items of FORMAL_CGS.values()) {
  for (const item of items) {
    for (const [source, preview] of [[item.file, item.preview], [item.diff, item.previewDiff]]) {
      if (!source || !preview) continue;
      const meta = await sharp(resolve(root, 'public', source)).metadata();
      if (meta.width !== 1600 || meta.height !== 1200) {
        throw new Error(`${source} is ${meta.width}×${meta.height}; expected 1600×1200`);
      }
      await sharp(resolve(root, 'public', source)).resize(768, 576).webp({ quality: 80 })
        .toFile(resolve(previewFolder, preview.split('/').pop()));
    }
  }
}
// Standing portraits are review-only. Masters live in art/review/tachie and are
// copied here at export time; they are not gameplay plates, sprites, or music.
// Levels 1–20 also have human outfit masters ({id}-human-ninety / -perfect).
// Levels 1–20 also have monster outfit masters ({id}-monster-ninety / -perfect).
const tachieLevels = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const tachieOutfitLevels = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const tachieMonsterOutfitLevels = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const tachiePublic = resolve(root, 'public/review/tachie');
mkdirSync(tachiePublic, { recursive: true });
async function publishReviewSheet(folder, stem, previewStem, frame = { width: 864, height: 1152, previewWidth: 432, previewHeight: 576 }) {
  const source = resolve(root, 'art/review', folder, `${stem}.webp`);
  const meta = await sharp(source).metadata();
  if (meta.width !== frame.width || meta.height !== frame.height) throw new Error(`${source} is ${meta.width}×${meta.height}; expected ${frame.width}×${frame.height}`);
  const dest = resolve(root, 'public/review', folder);
  mkdirSync(dest, { recursive: true });
  copyFileSync(source, resolve(dest, `${stem}.webp`));
  await sharp(source).resize(frame.previewWidth, frame.previewHeight).webp({ quality: 80 })
    .toFile(resolve(previewFolder, `${previewStem}.webp`));
}
async function publishTachie(stem) {
  await publishReviewSheet('tachie', stem, stem.replace(/^(\d+)-/, '$1-tachie-'));
}
for (const id of tachieLevels) {
  for (const form of ['human', 'monster']) await publishTachie(`${id}-${form}`);
}
for (const id of tachieOutfitLevels) {
  for (const outfit of ['ninety', 'perfect']) await publishTachie(`${id}-human-${outfit}`);
}
for (const id of tachieMonsterOutfitLevels) {
  for (const outfit of ['ninety', 'perfect']) await publishTachie(`${id}-monster-${outfit}`);
}
// AVG cutouts and completed plates are review-only. Masters live in
// art/review/cutouts and art/review/backgrounds. Cutout stems match tachie.
// bg-clear is shared by 满血通关 and 通关解封; bg-boss is the 击败 Boss plate.
for (const id of tachieLevels) {
  for (const form of ['human', 'monster']) {
    await publishReviewSheet('cutouts', `${id}-${form}`, `${id}-cutout-${form}`);
    for (const outfit of ['ninety', 'perfect']) {
      await publishReviewSheet('cutouts', `${id}-${form}-${outfit}`, `${id}-cutout-${form}-${outfit}`);
    }
  }
  for (const kind of ['clear', 'boss']) {
    await publishReviewSheet('backgrounds', `${id}-bg-${kind}`, `${id}-bg-${kind}`, { width: 2048, height: 1152, previewWidth: 1024, previewHeight: 576 });
  }
}
// Player speaker plate. Not a level card, so the gallery counts stay on the twenty shores.
await publishReviewSheet('cutouts', 'protagonist', 'protagonist');
// Expression portraits are the dialogue standee's face on the normal cutout.
// They are not ninety or perfect costumes, and the gallery keeps showing those plates.
const expressionPublic = resolve(root, 'public/review/expressions');
mkdirSync(expressionPublic, { recursive: true });
for (const id of tachieLevels) {
  for (const form of ['human', 'monster']) {
    for (const mood of ['soft', 'shy', 'warm', 'tense']) {
      const stem = `${id}-${form}-mood-${mood}`;
      const source = resolve(root, 'art/review/expressions', `${stem}.webp`);
      const meta = await sharp(source).metadata();
      if (meta.width !== 864 || meta.height !== 1152 || !meta.hasAlpha) {
        throw new Error(`${source} is ${meta.width}×${meta.height} alpha=${meta.hasAlpha}; expected 864×1152 with alpha`);
      }
      copyFileSync(source, resolve(expressionPublic, `${stem}.webp`));
    }
  }
}
// Level 17's white shirt has soft and tense faces. They stay on the ninety costume.
for (const form of ['human', 'monster']) {
  for (const mood of ['soft', 'tense']) {
    const stem = `17-${form}-ninety-mood-${mood}`;
    const source = resolve(root, 'art/review/expressions', `${stem}.webp`);
    const meta = await sharp(source).metadata();
    if (meta.width !== 864 || meta.height !== 1152 || !meta.hasAlpha) {
      throw new Error(`${source} is ${meta.width}×${meta.height} alpha=${meta.hasAlpha}; expected 864×1152 with alpha`);
    }
    copyFileSync(source, resolve(expressionPublic, `${stem}.webp`));
  }
}
// Mouth-shape and blink diffs are optional. A portrait without one is not an error.
// Names: `<key>-talk.webp`, `<key>-talk-<shape>.webp`, `<key>-blink.webp`.
// They share the expression canvas so a swap cannot move the standee.
const standeeDiffName = /-(?:talk(?:-[a-z0-9]+)?|blink)\.webp$/;
for (const name of readdirSync(expressionPublic)) {
  if (!standeeDiffName.test(name)) continue;
  if (!existsSync(resolve(root, 'art/review/expressions', name))) unlinkSync(resolve(expressionPublic, name));
}
for (const name of readdirSync(resolve(root, 'art/review/expressions'))) {
  if (!standeeDiffName.test(name)) continue;
  const source = resolve(root, 'art/review/expressions', name);
  const meta = await sharp(source).metadata();
  if (meta.width !== 864 || meta.height !== 1152 || !meta.hasAlpha) {
    throw new Error(`${source} is ${meta.width}×${meta.height} alpha=${meta.hasAlpha}; expected 864×1152 with alpha`);
  }
  copyFileSync(source, resolve(expressionPublic, name));
}
const offlineAt = process.argv.indexOf('--offline');
if (offlineAt >= 0 && !process.argv[offlineAt + 1]) throw new Error('--offline requires an output folder');
const destinations = [{ folder: resolve(root, 'public/review'), offline: false }];
if (offlineAt >= 0) destinations.push({ folder: resolve(process.argv[offlineAt + 1]), offline: true });

const SCENE_KINDS = [
  ['meet', '初见'],
  ['meetClear', '解封'],
  ['gift', '临别'],
  ['giftClear', '赠物'],
  ['hidden', '再访'],
  ['hiddenClear', '亲密'],
];
/** Shown when a sources row has no title yet. A title on the row still wins. */
const AVG_TITLES = {
  'night-water': '月下水岸',
  'unseal-soft': '解封软光',
  'afterglow-near': '近而不住',
  'trueform-gaze': '真身相视',
};

function chapterNames() {
  const names = new Map();
  const dir = resolve(root, 'src/avg/story');
  for (const file of readdirSync(dir)) {
    if (!/^act\d+\.ts$/.test(file)) continue;
    const text = readFileSync(resolve(dir, file), 'utf8');
    for (const match of text.matchAll(/defineChapter\(\s*(\d+)\s*,\s*'([^']+)'/g)) names.set(Number(match[1]), match[2]);
  }
  for (const level of LEVELS) {
    if (!names.has(level.id)) throw new Error(`missing chapter name for level ${level.id}`);
  }
  return names;
}
const CHAPTER_NAMES = chapterNames();

function requireAudio(stem) {
  for (const ext of ['ogg', 'mp3']) {
    if (!existsSync(resolve(root, 'public/audio', `${stem}.${ext}`))) throw new Error(`missing public/audio/${stem}.${ext}`);
  }
}

function menuTrack() {
  const audioSource = readFileSync(resolve(root, 'src/audio.ts'), 'utf8');
  const stem = audioSource.match(/export const MENU_MUSIC = '([^']+)'/)?.[1];
  if (!stem) throw new Error('MENU_MUSIC missing from src/audio.ts');
  requireAudio(stem);
  const meta = JSON.parse(readFileSync(resolve(root, 'public/audio/menu-suno-source.json'), 'utf8'));
  const ogg = (Array.isArray(meta.outputs) ? meta.outputs : []).find(output => typeof output.file === 'string' && output.file.endsWith('.ogg'));
  const fromMeta = ogg?.file.split('/').pop().replace(/\.ogg$/, '');
  if (fromMeta && fromMeta !== stem) throw new Error(`menu metadata ${fromMeta} does not match MENU_MUSIC ${stem}`);
  const title = typeof meta.title === 'string' && meta.title.trim() ? meta.title.trim() : '谜趣之门';
  return { stem, title };
}

function liveAvgTracks() {
  const manifest = JSON.parse(readFileSync(resolve(root, 'public/audio/avg-suno-v1-sources.json'), 'utf8'));
  if (!Array.isArray(manifest)) throw new Error('avg-suno-v1-sources.json must be an array');
  const tracks = [];
  for (const row of manifest) {
    const outputs = Array.isArray(row.outputs) ? row.outputs : [];
    const ogg = outputs.find(output => typeof output.file === 'string' && output.file.endsWith('.ogg') && !output.file.includes('/variants/'));
    if (!ogg) throw new Error(`AVG source ${row.stem || '(missing stem)'} has no live ogg output`);
    const stem = ogg.file.split('/').pop().replace(/\.ogg$/, '');
    requireAudio(stem);
    if (tracks.some(track => track.stem === stem)) throw new Error(`duplicate AVG stem ${stem}`);
    const titled = typeof row.title === 'string' ? row.title.trim() : '';
    tracks.push({ stem, title: titled || AVG_TITLES[row.stem] || row.stem || stem });
  }
  return tracks;
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

function levelsUsing(stem, kind) {
  return LEVELS.filter(level => sceneMusicStem(level.id, kind, level.music) === stem);
}

function levelUseLabel(level) {
  return `${level.title}（${CHAPTER_NAMES.get(level.id)}）`;
}

function usageHtml(stem) {
  return SCENE_KINDS.map(([kind, label]) => {
    const levels = levelsUsing(stem, kind);
    if (!levels.length) return '';
    const ids = levels.map(level => level.id).join(',');
    const names = levels.map(levelUseLabel);
    const summary = levels.length === LEVELS.length ? `${label} · 全部 ${LEVELS.length} 关` : `${label} · ${names.join('、')}`;
    if (names.length <= 4) return `<p class="usage" data-kind="${kind}" data-levels="${ids}">${esc(summary)}</p>`;
    return `<details class="usage" data-kind="${kind}" data-levels="${ids}"><summary>${esc(summary)}</summary><ul>${names.map(name => `<li>${esc(name)}</li>`).join('')}</ul></details>`;
  }).join('');
}

function bgmEntry({ stem, title, kicker, group }) {
  return `<article class="bgm-entry" data-stem="${esc(stem)}" data-group="${esc(group)}"><h3>${esc(title)}</h3><p class="kicker">${esc(kicker)}</p>${usageHtml(stem)}<span class="file">${esc(stem)}</span><button type="button" class="bgm" data-stem="${esc(stem)}" data-label="${esc(title)}" aria-label="${esc(`${group} ${title}`)}" aria-pressed="false">播放${esc(title)}</button></article>`;
}

function reviewTabLinks(current) {
  return [['rewards.html', '奖励图片', 'rewards'], ['enemies.html', 'Boss / 小怪 / 玩家', 'enemies'], ['music.html', '背景音乐', 'music'], ['live2d-test.html', '魔物动态', 'live2d']]
    .map(([href, label, id]) => `<a href="${href}"${id === current ? ' aria-current="page"' : ''}>${label}</a>`).join('');
}

function bgmPlayerScript() {
  return `<script>
const bgm=new Audio();
bgm.id='review-bgm';
bgm.hidden=true;
bgm.loop=true;bgm.preload='none';
document.body.append(bgm);
let bgmButton=null;
function musicSrc(stem){
  const probe=document.createElement('audio');
  const opus=probe.canPlayType('audio/ogg; codecs="opus"')||probe.canPlayType('audio/ogg; codecs=opus');
  return '../audio/'+stem+'.'+(opus?'ogg':'mp3');
}
function paintBgm(button,playing){
  button.setAttribute('aria-pressed',String(playing));
  const label=button.dataset.label||'背景音乐';
  button.textContent=(playing?'暂停':'播放')+label;
}
function toggleBgm(stem,button){
  const src=new URL(musicSrc(stem),location.href).href;
  if(bgmButton===button&&!bgm.paused){bgm.pause();paintBgm(button,false);return;}
  if(bgmButton&&bgmButton!==button)paintBgm(bgmButton,false);
  bgmButton=button;
  if(bgm.src!==src){bgm.pause();bgm.src=src;}
  bgm.play().then(()=>{if(bgmButton===button)paintBgm(button,true);}).catch(()=>{if(bgmButton===button)paintBgm(button,false);});
}
for(const button of document.querySelectorAll('button.bgm')){
  paintBgm(button,false);
  button.addEventListener('click',()=>toggleBgm(button.dataset.stem,button));
}
</script>`;
}

function writeMusicReview(folder) {
  const menu = menuTrack();
  const avg = liveAvgTracks();
  for (const level of LEVELS) requireAudio(level.music);
  const menuCards = bgmEntry({ stem: menu.stem, title: menu.title, kicker: '标题画面、设置与图鉴', group: '菜单曲' });
  const avgCards = avg.map(track => bgmEntry({ stem: track.stem, title: track.title, kicker: '剧情过场', group: '过场曲' })).join('');
  const combatCards = LEVELS.map(level => bgmEntry({
    stem: level.music, title: level.title, kicker: `${level.theme} · 关卡战斗`, group: '战斗曲',
  })).join('');
  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>封林 · 背景音乐</title><style>
*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;background:#19191d;color:#eee8dd;font:15px/1.65 system-ui,sans-serif}header,main{max-width:1200px;margin:auto;padding:28px}header{padding-bottom:8px}h1{font-size:clamp(25px,3vw,34px);letter-spacing:.05em;margin:4px 0 10px}h2{font-size:21px;margin:0 0 8px}h2 small{font-size:14px;color:#c3b292;font-weight:400;margin-left:12px}p{margin:6px 0;color:#bfb8ac}a{color:#ebcb8e}nav{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:18px 0}nav a{text-decoration:none}nav a[aria-current="page"]{color:#fff2d5;box-shadow:inset 0 -2px 0 #bd9b61;padding-bottom:2px}button{font:inherit;border:1px solid #645a48;background:#2c2924;color:#f0e7d9;border-radius:6px;padding:7px 12px;cursor:pointer}button:hover,nav a:hover{color:#fff2d5}button:focus-visible,a:focus-visible{outline:2px solid #f4cd7c;outline-offset:4px}.bgm-group{margin:0 0 36px}.bgm-catalog{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}.bgm-entry{background:#232329;border:1px solid #3a3740;border-radius:10px;padding:12px 14px;min-width:0}.bgm-entry h3{margin:0 0 4px;font-size:17px}.kicker{margin:0;color:#c3b292}.usage{margin:8px 0 0;color:#ddd3c2}.usage summary{cursor:pointer}.usage ul{margin:6px 0 0;padding-left:1.2em}.file{display:block;color:#8e8b94;font:11px/1.5 monospace;overflow-wrap:anywhere;margin-top:8px}.bgm{margin:10px 0 0}.bgm[aria-pressed="true"]{background:#584024;border-color:#bd9b61;color:#fff0cf}@media(max-width:650px){header,main{padding:18px 14px}h2 small{display:block;margin:0}}
</style></head><body><header><p>封林 / 美术审阅</p><h1>背景音乐</h1><p>菜单曲、关卡战斗曲和过场曲。播放优先使用 Opus（.ogg），不能播放时改用 .mp3。同一时间只播放一首，再点一次停止。</p><nav aria-label="审阅">${reviewTabLinks('music')}</nav></header><main>
<section id="bgm-menu" class="bgm-group" aria-labelledby="bgm-menu-title"><h2 id="bgm-menu-title">菜单曲 <small>1 首</small></h2><p>标题画面使用的循环。</p><div class="bgm-catalog">${menuCards}</div></section>
<section id="bgm-avg" class="bgm-group" aria-labelledby="bgm-avg-title"><h2 id="bgm-avg-title">过场曲 / AVG <small>${avg.length} 首</small></h2><p>剧情过场循环，和菜单曲、战斗曲分开。每首标明它配的场景，以及哪些关卡会用到它。</p><div class="bgm-catalog">${avgCards}</div></section>
<section id="bgm-combat" class="bgm-group" aria-labelledby="bgm-combat-title"><h2 id="bgm-combat-title">战斗曲 <small>${LEVELS.length} 首</small></h2><p>各关圈地时的循环。初见还没有单独过场曲时，继续用这一首。</p><div class="bgm-catalog">${combatCards}</div></section>
</main>${bgmPlayerScript()}</body></html>`;
  mkdirSync(folder, { recursive: true });
  const output = resolve(folder, 'music.html');
  writeFileSync(output, html);
  console.log(`${output}: menu 1, combat ${LEVELS.length}, avg ${avg.length}, ${Buffer.byteLength(html)} bytes`);
}

async function publishMonsterRig(folder, id) {
  const sourceDir = resolve(root, 'art/review/rigs', id);
  const destDir = resolve(folder, 'rigs', id);
  mkdirSync(destDir, { recursive: true });
  const metaPath = resolve(sourceDir, 'rig-meta.json');
  if (!existsSync(metaPath)) throw new Error(`missing ${metaPath}`);
  const rig = JSON.parse(readFileSync(metaPath, 'utf8'));
  const width = rig.canvas?.width;
  const height = rig.canvas?.height;
  if (!(width > 0) || !(height > 0)) throw new Error(`${id} rig-meta canvas is missing`);
  if (!Array.isArray(rig.zOrder) || rig.zOrder.length === 0) throw new Error(`${id} rig-meta zOrder is missing`);
  const files = new Set(['rig-meta.json']);
  for (const layer of rig.zOrder) {
    if (!layer?.file) throw new Error(`${id} rig layer is missing a file`);
    files.add(layer.file);
    const stem = String(layer.file).replace(/\.webp$/i, '');
    if (layer.id === 'head') {
      for (const extra of [`${stem}-talk-half.webp`, `${stem}-talk.webp`, `${stem}-blink.webp`]) {
        if (existsSync(resolve(sourceDir, extra))) files.add(extra);
      }
    }
  }
  for (const name of readdirSync(sourceDir)) {
    if (name === 'rig-meta.json' || name.endsWith('.webp')) files.add(name);
  }
  for (const name of files) {
    if (name === 'rig-meta.json') continue;
    const source = resolve(sourceDir, name);
    if (!existsSync(source)) throw new Error(`missing ${source}`);
    const meta = await sharp(source).metadata();
    if (meta.width !== width || meta.height !== height || !meta.hasAlpha) {
      throw new Error(`${source} is ${meta.width}×${meta.height} alpha=${meta.hasAlpha}; expected ${width}×${height} with alpha`);
    }
    copyFileSync(source, resolve(destDir, name));
  }
  const genuineTail = id === '1-monster' || id === '7-monster' || id === '9-monster';
  const hasTailLayer = rig.zOrder.some(layer => layer.id === 'tail');
  if (hasTailLayer !== genuineTail) throw new Error(`${id} tail layer must match a genuine animal tail`);
  if (Boolean(rig.tailBones) !== genuineTail) throw new Error(`${id} tailBones must match a genuine animal tail`);
  if (rig.bones?.tail) throw new Error(`${id} must not hide a tail chain under bones.tail`);
  for (const layer of rig.zOrder) {
    if (layer.id === 'tail') continue;
    if (rig.bones && Object.prototype.hasOwnProperty.call(rig.bones, 'tail')) {
      throw new Error(`${id} clothing or wings cannot be stored as bones.tail`);
    }
  }
  if (id === '1-monster') {
    for (const key of ['head', 'earLeft', 'earRight', 'tail']) {
      const pivot = rig.pivots?.[key]?.pivot;
      if (!Array.isArray(pivot) || pivot.length !== 2) throw new Error(`rig-meta missing pivot ${key}`);
    }
    const tailJoints = rig.tailBones?.joints;
    if (!Array.isArray(tailJoints) || tailJoints.length !== 6) throw new Error('rig-meta tailBones.joints must be 6 points');
    for (const joint of tailJoints) {
      if (!Array.isArray(joint) || joint.length !== 2 || joint.some(value => typeof value !== 'number' || value < 0 || value > 1152)) {
        throw new Error('rig-meta tail joint is outside the 864×1152 canvas');
      }
    }
    if (!(rig.tailBones.sigma > 0)) throw new Error('rig-meta tailBones.sigma must be positive');
  } else {
    const chains = { ...(rig.bones ?? {}), ...(rig.tailBones ? { tail: rig.tailBones } : {}) };
    for (const [layerId, spec] of Object.entries(chains)) {
      if (!Array.isArray(spec?.joints) || spec.joints.length < 2) throw new Error(`${id} ${layerId} needs a bone chain`);
      if (!(spec.sigma > 0)) throw new Error(`${id} ${layerId} sigma must be positive`);
    }
  }
  copyFileSync(metaPath, resolve(destDir, 'rig-meta.json'));
}

async function publishLive2dRig(folder) {
  const rigRoot = resolve(root, 'art/review/rigs');
  if (existsSync(rigRoot)) {
    for (const id of readdirSync(rigRoot).sort()) {
      if (!/^\d+-monster$/.test(id)) continue;
      await publishMonsterRig(folder, id);
    }
  }
  const page = resolve(root, 'art/review/live2d-test.html');
  if (!existsSync(page)) throw new Error(`missing ${page}`);
  copyFileSync(page, resolve(folder, 'live2d-test.html'));
  const touchBundle = await build({
    entryPoints: [resolve(root, 'src/avg/rig-touch.ts')],
    bundle: true,
    format: 'esm',
    write: false,
  });
  const touchJs = touchBundle.outputFiles[0].text;
  writeFileSync(resolve(root, 'art/review/rig-touch.js'), touchJs);
  writeFileSync(resolve(folder, 'rig-touch.js'), touchJs);
  const breathBundle = await build({
    entryPoints: [resolve(root, 'src/avg/rig-breath.ts')],
    bundle: true,
    format: 'esm',
    write: false,
  });
  const breathJs = breathBundle.outputFiles[0].text;
  writeFileSync(resolve(root, 'art/review/rig-breath.js'), breathJs);
  writeFileSync(resolve(folder, 'rig-breath.js'), breathJs);
}

for (const { folder, offline } of destinations) {
  await publishLive2dRig(folder);
  for (const kind of ['rewards', 'enemies']) {
  const sources = {};
  function ref(file) {
    if (!(file in sources)) {
      const bytes = readFileSync(resolve(root, 'public', file));
      sources[file] = offline ? `data:image/${file.endsWith('.png') ? 'png' : 'webp'};base64,${bytes.toString('base64')}` : `../${file}${artworkRevision(file)}`;
    }
    return file;
  }
  const levels = LEVELS.map(level => {
    const items = kind === 'rewards' ? [
      { type: 'clear', label: '完整成图 · 初见', file: ref(level.restored), monster: ref(`monster/${level.id}/restored.webp`), preview: ref(`review/previews/${level.id}-restored-human.webp`), monsterPreview: ref(`review/previews/${level.id}-restored-monster.webp`), mask: ref(level.mask), monsterMask: ref(`monster/${level.id}/mask.png`) },
      { type: 'full', label: '临别赠物', file: ref(level.rewardNinety), monster: ref(`monster/${level.id}/ninety.webp`), preview: ref(`review/previews/${level.id}-ninety-human.webp`), monsterPreview: ref(`review/previews/${level.id}-ninety-monster.webp`) },
      { type: 'boss', label: '隐藏亲密', file: ref(level.rewardPerfect), monster: ref(`monster/${level.id}/perfect.webp`), preview: ref(`review/previews/${level.id}-perfect-human.webp`), monsterPreview: ref(`review/previews/${level.id}-perfect-monster.webp`) },
      ...(FORMAL_CGS.get(level.id) ?? []).map(cg => {
        const card = {
          type: 'cg', label: cg.label, size: FORMAL_CG_SIZE,
          file: ref(cg.file), preview: ref(cg.preview),
        };
        if (cg.diff && cg.previewDiff) {
          card.diff = ref(cg.diff);
          card.previewDiff = ref(cg.previewDiff);
        }
        return card;
      }),
    ] : [
      { label: `Boss · ${level.names.boss}`, file: ref(level.sprites.tree) },
      ...['mist', 'spore', 'crow'].map((key, i) => ({ label: `直行小怪 · ${level.names.straight[i]}`, file: ref(level.sprites[key]) })),
      { label: `环绕小怪 · ${level.names.orbit}`, file: ref(level.sprites.thorn) },
      { label: `折线小怪 · ${level.names.zigzag}`, file: ref(level.sprites.ghost) },
    ];
    if (kind === 'rewards' && tachieLevels.includes(level.id)) items.push({
      type: 'tachie', label: '立绘', size: '864 × 1152',
      file: ref(`review/tachie/${level.id}-human.webp`), monster: ref(`review/tachie/${level.id}-monster.webp`),
      preview: ref(`review/previews/${level.id}-tachie-human.webp`), monsterPreview: ref(`review/previews/${level.id}-tachie-monster.webp`),
    });
    if (kind === 'rewards' && tachieOutfitLevels.includes(level.id)) for (const [outfit, label] of [['ninety', '立绘 · 临别赠物'], ['perfect', '立绘 · 隐藏亲密']]) {
      const card = {
        type: 'tachie', label, size: '864 × 1152',
        file: ref(`review/tachie/${level.id}-human-${outfit}.webp`),
        preview: ref(`review/previews/${level.id}-tachie-human-${outfit}.webp`),
      };
      if (tachieMonsterOutfitLevels.includes(level.id)) {
        card.monster = ref(`review/tachie/${level.id}-monster-${outfit}.webp`);
        card.monsterPreview = ref(`review/previews/${level.id}-tachie-monster-${outfit}.webp`);
      }
      items.push(card);
    }
    if (kind === 'rewards' && tachieLevels.includes(level.id)) {
      for (const [suffix, label] of [['', '立绘'], ['-ninety', '立绘·临别赠物'], ['-perfect', '立绘·隐藏亲密']]) {
        items.push({
          type: 'cutout', label, size: '864 × 1152',
          file: ref(`review/cutouts/${level.id}-human${suffix}.webp`),
          monster: ref(`review/cutouts/${level.id}-monster${suffix}.webp`),
          preview: ref(`review/previews/${level.id}-cutout-human${suffix}.webp`),
          monsterPreview: ref(`review/previews/${level.id}-cutout-monster${suffix}.webp`),
        });
      }
      items.push({
        type: 'bg-clear', label: '背景·满血+完成', size: '2048 × 1152',
        file: ref(`review/backgrounds/${level.id}-bg-clear.webp`),
        preview: ref(`review/previews/${level.id}-bg-clear.webp`),
      });
      items.push({
        type: 'bg-boss', label: '背景·击败 Boss', size: '2048 × 1152',
        file: ref(`review/backgrounds/${level.id}-bg-boss.webp`),
        preview: ref(`review/previews/${level.id}-bg-boss.webp`),
      });
    }
    return {
      id: level.id, title: level.title, theme: level.theme, music: level.music,
      scenes: {
        meet: sceneMusicStem(level.id, 'meet', level.music),
        meetClear: sceneMusicStem(level.id, 'meetClear', level.music),
        gift: sceneMusicStem(level.id, 'gift', level.music),
        giftClear: sceneMusicStem(level.id, 'giftClear', level.music),
        hidden: sceneMusicStem(level.id, 'hidden', level.music),
        hiddenClear: sceneMusicStem(level.id, 'hiddenClear', level.music),
      },
      items,
    };
  });
  if (kind === 'enemies') ref('sprites/player-spirit.webp');
  const title = kind === 'rewards' ? '全关卡奖励图片' : 'Boss、小怪与玩家标记';
  const minions = LEVELS.reduce((sum, level) => sum + level.names.straight.length + 2, 0);
  const description = kind === 'rewards' ? `${LEVELS.length} 个章节 · 每章依次为初见成图、临别赠物、隐藏亲密 · 统一 1536 × 1024（3:2）。第 1–20 章另有 864 × 1152 立绘。第 1–20 章人形另有临别赠物、隐藏亲密立绘。第 1–20 章魔物形态另有临别赠物、隐藏亲密立绘。第 1–20 章另有 864 × 1152 透明扣图（立绘、立绘·临别赠物、立绘·隐藏亲密）和 2048 × 1152 完成背景（背景·满血+完成、背景·击败 Boss）。正式CG 为 1600 × 1200 魔物原画。扣图显示在棋盘格上，便于分辨残留背景和缺块；背景不随人形／魔物切换。右下角可在立绘、扣图、背景与关卡图之间切换，并一键切换全部图片的人形／魔物形态。游戏设置中也可切换角色形态。` : `${LEVELS.length} 个 Boss · ${minions} 个小怪。保留图片原色，透明素材展示在深色底板上。`;
  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>封林 · ${title}</title><style>
*{box-sizing:border-box}html{color-scheme:dark;scroll-behavior:smooth}body{margin:0;background:#19191d;color:#eee8dd;font:15px/1.65 system-ui,sans-serif}header,main{max-width:3840px;margin:auto;padding:28px}header{padding-bottom:8px}h1{font-size:clamp(25px,3vw,34px);letter-spacing:.05em;margin:4px 0 10px}h2{font-size:21px;margin:0 0 8px}h2 small{font-size:14px;color:#c3b292;font-weight:400;margin-left:12px}.bgm{margin:0 0 14px}.bgm-row{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}.bgm-row .bgm{margin:0}.bgm[aria-pressed="true"]{background:#584024;border-color:#bd9b61;color:#fff0cf}p{margin:6px 0;color:#bfb8ac}a{color:#ebcb8e}nav{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:18px 0}nav a{text-decoration:none}button,select{font:inherit;border:1px solid #645a48;background:#2c2924;color:#f0e7d9;border-radius:6px;padding:7px 12px;cursor:pointer}button:hover,nav a:hover{color:#fff2d5}button:focus-visible,a:focus-visible,select:focus-visible{outline:2px solid #f4cd7c;outline-offset:4px}section{margin:0 0 36px;scroll-margin:16px}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.enemies .grid{grid-template-columns:repeat(6,minmax(0,1fr))}figure{margin:0;background:#232329;border:1px solid #3a3740;border-radius:10px;overflow:hidden;min-width:0}figure button{display:block;width:100%;padding:0;border:0;border-radius:0;background:#121319;cursor:zoom-in}figure img{display:block;width:100%;height:auto;aspect-ratio:3/2;object-fit:contain}.rewards figure[data-image-type="tachie"] img,.rewards figure[data-image-type="cutout"] img{width:100%;height:auto;aspect-ratio:3/4;object-fit:contain}.rewards figure[data-image-type="bg-clear"] img,.rewards figure[data-image-type="bg-boss"] img{width:100%;height:auto;aspect-ratio:16/9;object-fit:contain}.rewards figure[data-image-type="cutout"] button,.rewards figure[data-image-type="cutout"] img,#full.checker{background-color:#d4d4d4;background-image:linear-gradient(45deg,#8a8a8a 25%,transparent 25%),linear-gradient(-45deg,#8a8a8a 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#8a8a8a 75%),linear-gradient(-45deg,transparent 75%,#8a8a8a 75%);background-size:22px 22px;background-position:0 0,0 11px,11px -11px,-11px 0}.enemies figure img{height:180px;aspect-ratio:auto;padding:14px}.enemies figure:first-child{border-color:#8c7149}figcaption{padding:10px 12px;color:#ddd3c2;font-size:14px}.file{display:block;color:#8e8b94;font:10px/1.5 monospace;overflow-wrap:anywhere;margin-top:4px}dialog{padding:0;border:1px solid #695c48;border-radius:10px;background:#15151a;color:#f5ebd9;max-width:96vw;max-height:96dvh;overflow:auto}dialog::backdrop{background:#000d}dialog img{display:block;max-width:94vw;max-height:80dvh;width:auto;height:auto;object-fit:contain;margin:auto}dialog footer{padding:12px 16px;display:flex;align-items:center;gap:16px;flex-wrap:wrap}dialog footer span{flex:1}#player-preview{padding:20px;border:1px solid #65543a;border-radius:12px;background:#242127}.spirit-row{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin:18px 0}.spirit-stage{display:flex;align-items:center;justify-content:center;width:224px;height:176px;border-radius:8px;background:#14171e}.spirit-stage.light{background:#d8be8b}.frames{display:flex;gap:10px;flex-wrap:wrap}.frames figure{text-align:center}.frames canvas{display:block;width:96px;height:96px}.frames figcaption{font-size:12px;padding:4px}.note{font-size:13px;color:#b7a98f}[hidden]{display:none!important}#levels{display:grid;grid-template-columns:minmax(0,1fr);gap:36px 28px;align-items:start}#levels>section{margin:0}/* From 2200px two level sections share a row. Each level still has 3 plates or 6 sprites, so the row fills; extra tracks inside one level would leave an empty side. */@media(min-width:2200px){#levels{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:950px){.enemies .grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:650px){header,main{padding:18px 14px}.grid{grid-template-columns:1fr}.enemies .grid{grid-template-columns:repeat(2,minmax(0,1fr))}.enemies figure img{height:140px}h2{font-size:18px}h2 small{display:block;margin:0}.spirit-stage{width:calc(50% - 8px);height:128px}.frames canvas{width:64px;height:64px}#player-preview{padding:14px}}
#review-tools{position:fixed;right:0;bottom:max(24px,env(safe-area-inset-bottom));z-index:50;display:flex;flex-direction:column;align-items:flex-end;gap:8px}#type-preset{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:stretch;max-width:160px;border:1px solid #bd9b61;border-right:0;border-radius:12px 0 0 12px;background:#30291ff5;box-shadow:0 4px 18px #0008;overflow:hidden}#type-preset button{display:grid;place-items:center;min-width:64px;min-height:44px;padding:0 14px;border:0;border-radius:0;background:transparent;color:#f0e7d9}#type-preset button+button{border-left:1px solid #645a48}#type-preset button:nth-child(n+3){border-top:1px solid #645a48}#type-preset button:hover,#type-preset button[aria-pressed="true"]{background:#584024;color:#fff0cf}#form-dock{display:flex;align-items:stretch;border:1px solid #bd9b61;border-right:0;border-radius:12px 0 0 12px;background:#30291ff5;box-shadow:0 4px 18px #0008;overflow:hidden}#form-dock button{display:grid;place-items:center;border:0;border-radius:0;background:transparent;color:#f0e7d9;padding:0;min-height:48px}#form-dock button:hover{background:#584024}#dock-toggle{width:36px}#form-toggle{width:58px;border-left:1px solid #645a48!important}#form-toggle svg{width:36px;height:36px;stroke-width:2}#form-toggle[aria-pressed="true"]{background:#584024;color:#fff0cf}#form-dock svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}#form-dock[data-collapsed="true"] #form-toggle{display:none}#form-dock[data-collapsed="true"] #dock-chevron{transform:rotate(180deg)}#form-status{color:#ebcb8e}#viewer-form-toggle{flex:0 0 auto}
.rewards figcaption{position:relative}.rewards figure:has(.mask-button) figcaption{padding-right:105px}.rewards figure .mask-button{position:absolute;right:10px;top:8px;width:auto;padding:4px 8px;border:1px solid #8b795b;border-radius:5px;background:#332d25;color:#f0e7d9;font-size:12px;cursor:pointer}.rewards figure .mask-button:hover{background:#574933}#mask-viewer{width:min(96vw,1200px)}#mask-stage{position:relative;background:#111;line-height:0}#mask-stage img{width:100%;height:auto;max-width:none;max-height:none}#mask-overlay{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}#mask-viewer footer{gap:10px}#mask-viewer footer button[aria-pressed="true"]{background:#584024;border-color:#bd9b61}#mask-note{padding:0 16px 12px;color:#b7a98f;font-size:13px}

#image-type-filter{position:relative}#image-type-filter summary{cursor:pointer;list-style:none;border:1px solid #645a48;background:#2c2924;border-radius:6px;padding:7px 12px;color:#f0e7d9}#image-type-filter summary::-webkit-details-marker{display:none}#image-type-filter summary:focus-visible{outline:2px solid #f4cd7c;outline-offset:4px}#image-type-filter .choices{position:absolute;z-index:20;top:calc(100% + 4px);left:0;min-width:220px;padding:8px;background:#2c2924;border:1px solid #645a48;border-radius:6px;box-shadow:0 4px 14px #0009}@media(max-width:650px){#image-type-filter .choices{position:fixed;left:14px;right:14px;top:14px;width:auto;min-width:0;max-height:calc(100dvh - 28px);overflow:auto}}#image-type-filter label{display:flex;gap:9px;align-items:center;padding:7px;cursor:pointer;white-space:nowrap}#image-type-filter input{accent-color:#bd9b61;width:17px;height:17px}#filter-empty{color:#d9c7a8}.viewer-stage{position:relative;min-width:160px}#full{touch-action:pan-y pinch-zoom}.viewer-nav{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:52px;padding:0;background:#15151acc;border-color:#b99b6b;color:#fff4dc;font-size:32px;line-height:1;box-shadow:0 2px 10px #0008}.viewer-nav:hover{background:#493c2ee6}#previous{left:8px}#next{right:8px}#position{flex:0 0 auto;color:#c9b68f;font-variant-numeric:tabular-nums}#caption{min-width:120px}.viewer-help{margin:0;padding:0 16px 12px;font-size:12px;color:#b7a98f}nav a[aria-current="page"]{color:#fff2d5;box-shadow:inset 0 -2px 0 #bd9b61;padding-bottom:2px}
.rewards figure[data-image-type="cg"] img{aspect-ratio:auto;object-fit:contain}.rewards figure[data-image-type="cg"] .cg-stage{position:relative;display:block;width:100%;aspect-ratio:4/3;overflow:hidden;background:#121319}.rewards figure[data-image-type="cg"] .cg-stage img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;aspect-ratio:auto}.rewards figure[data-image-type="cg"] .cg-diff{opacity:0;transition:opacity .4s ease}.rewards figure[data-image-type="cg"][data-cg-plate="diff"] .cg-diff{opacity:1}.rewards figure[data-image-type="cg"][data-cg-frame="pan"] .cg-stage{aspect-ratio:16/9}.rewards figure[data-image-type="cg"][data-cg-frame="pan"] .cg-stage img{object-fit:cover;object-position:50% 18%;animation:cg-drift 18s ease-in-out infinite alternate}@keyframes cg-drift{from{object-position:46% 6%;transform:scale(1.02)}to{object-position:54% 82%;transform:scale(1.07)}}.rewards .cg-tools,#viewer-cg-tools{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}#viewer-cg-tools{margin-top:0}.rewards .cg-tools button,#viewer-cg-tools button{width:auto;padding:4px 8px;border:1px solid #8b795b;border-radius:5px;background:#332d25;color:#f0e7d9;font-size:12px;cursor:pointer;white-space:nowrap}.rewards .cg-tools button[aria-pressed="true"],#viewer-cg-tools button[aria-pressed="true"]{background:#584024;border-color:#bd9b61;color:#fff0cf}@media(max-width:650px){#viewer[data-cg="true"] footer{align-items:stretch}#viewer[data-cg="true"] #caption{min-width:0;flex:1 1 100%}#viewer-cg-tools{flex:1 1 100%;margin-top:0}#viewer-cg-tools button{flex:1 1 calc(50% - 6px);min-height:44px;padding:8px 10px}}#full-diff{position:absolute;inset:0;margin:auto;opacity:0;transition:opacity .4s ease;pointer-events:none}#viewer[data-cg="true"] .viewer-stage{display:grid;place-items:center}#viewer[data-cg="true"] #full,#viewer[data-cg="true"] #full-diff{grid-area:1/1}#viewer[data-cg-plate="diff"] #full-diff{opacity:1}#viewer[data-cg="true"][data-cg-frame="pan"] .viewer-stage{width:min(94vw,calc(80dvh * 16 / 9));aspect-ratio:16/9;overflow:hidden;background:#0d0d11}#viewer[data-cg="true"][data-cg-frame="pan"] #full,#viewer[data-cg="true"][data-cg-frame="pan"] #full-diff{width:100%;height:100%;max-width:none;max-height:none;object-fit:cover;object-position:50% 18%;animation:cg-drift 18s ease-in-out infinite alternate}@media(prefers-reduced-motion:reduce){.rewards figure[data-image-type="cg"][data-cg-frame="pan"] .cg-stage img,#viewer[data-cg="true"][data-cg-frame="pan"] #full,#viewer[data-cg="true"][data-cg-frame="pan"] #full-diff{animation:none;transform:none;object-position:50% 40%}}
</style></head><body class="${kind}">${kind === 'rewards' ? '<div id="review-tools"><div id="type-preset" role="group" aria-label="立绘、扣图、背景与关卡图"><button type="button" data-type-preset="tachie" aria-pressed="false" title="只显示立绘">立绘</button><button type="button" data-type-preset="cutout" aria-pressed="false" title="只显示透明扣图">扣图</button><button type="button" data-type-preset="bg-clear,bg-boss" aria-pressed="false" title="只显示背景·满血+完成和背景·击败 Boss">背景</button><button type="button" data-type-preset="clear,full,boss" aria-pressed="false" title="显示初见成图、临别赠物图和隐藏亲密图">关卡图</button></div><div id="form-dock" data-collapsed="false"><button id="dock-toggle" type="button" aria-label="收起形态切换" aria-expanded="true" aria-controls="form-toggle" title="收起"><svg id="dock-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button><button id="form-toggle" type="button" data-form-toggle aria-pressed="false" aria-controls="levels" aria-label="切换魔物形态" title="切换魔物形态"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3.5 18v-3.2a5.5 5.5 0 0 1 11 0V18M23 5h3c4.5 0 7 2.5 7 7v2m-3-3 3 3 3-3M30 23l-3-2 .7 4a6 6 0 1 0 10.6 0l.7-4-3 2a6 6 0 0 0-6 0ZM17 35h-3c-4.5 0-7-2.5-7-7v-2m-3 3 3-3 3 3"/></svg></button></div></div>' : ''}<header><p>封林 / 美术审阅</p><h1>${title}</h1><p>${description}</p>${kind === 'rewards' ? '<p id="form-status" role="status">当前：人形</p>' : ''}<p>点击图片放大，用左右按钮、键盘方向键或左右滑动切图；筛选关卡后只切换该关图片。“保存原图”可下载当前图片。</p><nav aria-label="审阅">${reviewTabLinks(kind)}<label>关卡 <select id="level-filter"><option value="all">全部 ${LEVELS.length} 关</option>${levels.map(l => `<option value="${l.id}">${l.title}</option>`).join('')}</select></label>${kind === 'rewards' ? '<details id="image-type-filter"><summary>图片类型：已选 3 项</summary><div class="choices" role="group" aria-label="显示图片类型"><label><input type="checkbox" value="clear" checked>完成图</label><label><input type="checkbox" value="full" checked>临别赠物图</label><label><input type="checkbox" value="boss" checked>隐藏亲密图</label><label><input type="checkbox" value="cg">正式CG</label><label><input type="checkbox" value="tachie">立绘</label><label><input type="checkbox" value="cutout">扣图</label><label><input type="checkbox" value="bg-clear">背景·满血+完成</label><label><input type="checkbox" value="bg-boss">背景·击败 Boss</label></div></details>' : ''}</nav></header><main>
${kind === 'enemies' ? `<section id="player-preview"><h2>玩家标记 · 金色灵火</h2><p>亮芯固定，短尾轻轻跳动，四帧循环；游戏中随移动方向转动。</p><div class="spirit-row"><div class="spirit-stage"><canvas class="spirit-loop" width="160" height="160" aria-label="灵火循环动画，深色背景"></canvas></div><div class="spirit-stage light"><canvas class="spirit-loop" width="160" height="160" aria-label="灵火循环动画，浅色背景"></canvas></div><button id="animation-toggle" aria-pressed="true">暂停预览</button></div><div class="frames">${[0,1,2,3].map(i => `<figure><canvas data-frame="${i}" width="128" height="128" aria-label="第 ${i + 1} 帧"></canvas><figcaption>第 ${i + 1} 帧</figcaption></figure>`).join('')}</div><p class="note">上方为放大预览，游戏内以小尺寸显示。<a id="spirit-download" download="player-spirit.webp">保存四帧图集</a></p></section>` : ''}
<div id="levels"></div>${kind === 'rewards' ? '<p id="filter-empty" role="status" hidden>请选择至少一种图片类型。</p>' : ''}</main><dialog id="viewer" aria-label="图片放大预览"><div class="viewer-stage"><img id="full" alt="">${kind === 'rewards' ? '<img id="full-diff" alt="" hidden>' : ''}<button id="previous" class="viewer-nav" aria-label="上一张">‹</button><button id="next" class="viewer-nav" aria-label="下一张">›</button></div><footer><span id="caption" aria-live="polite"></span><span id="position" aria-label="图片位置"></span><a id="download" download>保存原图</a>${kind === 'rewards' ? '<span id="viewer-cg-tools" hidden><button type="button" data-cg-frame="full" aria-pressed="true">4:3 原画</button><button type="button" data-cg-frame="pan" aria-pressed="false">16:9 缓动预览</button><button type="button" data-cg-plate="base" aria-pressed="true">底图</button><button type="button" data-cg-plate="diff" aria-pressed="false">差分</button></span><button id="viewer-form-toggle" data-form-toggle aria-pressed="false">切换魔物</button>' : ''}<button id="close" autofocus>关闭</button></footer><p class="viewer-help">← → 切图 · 左右滑动 · Esc 关闭</p></dialog>${kind === 'rewards' ? '<dialog id="mask-viewer" aria-label="Alpha 遮罩审阅"><div id="mask-stage"><img id="mask-base" alt=""><img id="mask-raw" alt="" hidden><canvas id="mask-overlay" width="1536" height="1024"></canvas></div><footer><span id="mask-caption"></span><button id="mask-show-overlay" aria-pressed="true">叠加查看</button><button id="mask-show-raw" aria-pressed="false">黑白遮罩</button><a id="mask-download" download>保存遮罩</a><button id="mask-close" autofocus>关闭</button></footer><p id="mask-note">红色区域为角色遮罩，可对照原图检查边缘；黑白视图显示实际遮罩文件。</p></dialog>' : ''}<script>
const levels=${JSON.stringify(levels)},sources=${JSON.stringify(sources)},reviewKind=${JSON.stringify(kind)};
const container=document.querySelector('#levels'),viewer=document.querySelector('#viewer');
const filter=document.querySelector('#level-filter'),full=document.querySelector('#full');
const typeFilter=document.querySelector('#image-type-filter');
function selectedTypes(){return typeFilter?new Set([...typeFilter.querySelectorAll('input:checked')].map(input=>input.value)):null;}
const catalog=levels.flatMap(level=>level.items.map(item=>({...item,levelId:level.id,title:level.title})));
let currentItems=[],currentIndex=0,monsterMode=false;
try{monsterMode=localStorage.getItem('linkblock.review.monster-form')==='true';}catch{}
const cardUpdates=[];
const maskViewer=document.querySelector('#mask-viewer');
let maskRequest=0;
function maskView(raw){
  document.querySelector('#mask-base').hidden=raw;
  document.querySelector('#mask-overlay').hidden=raw;
  document.querySelector('#mask-raw').hidden=!raw;
  document.querySelector('#mask-show-overlay').setAttribute('aria-pressed',String(!raw));
  document.querySelector('#mask-show-raw').setAttribute('aria-pressed',String(raw));
}
async function openMask(level,item){
  const request=++maskRequest,form=monsterMode?'魔物形态':'人形',mask=monsterMode?item.monsterMask:item.mask;
  const base=document.querySelector('#mask-base'),raw=document.querySelector('#mask-raw'),canvas=document.querySelector('#mask-overlay');
  const context=canvas.getContext('2d');context.clearRect(0,0,canvas.width,canvas.height);
  base.src=sources[activeFile(item)];base.alt=level.title+' / '+form+' 完整成图';
  raw.src=sources[mask];raw.alt=level.title+' / '+form+' Alpha 遮罩';
  document.querySelector('#mask-caption').textContent=level.title+' / '+form+' · Alpha 遮罩';
  document.querySelector('#mask-note').textContent='正在加载遮罩…';
  const download=document.querySelector('#mask-download');download.href=sources[mask];download.download='level-'+level.id+'-'+(monsterMode?'monster':'human')+'-mask.png';
  maskView(false);maskViewer.showModal();
  try{
    await raw.decode();if(request!==maskRequest||!maskViewer.open)return;
    if(raw.naturalWidth!==canvas.width||raw.naturalHeight!==canvas.height)throw new Error('遮罩尺寸不匹配');
    context.drawImage(raw,0,0);const pixels=context.getImageData(0,0,canvas.width,canvas.height);
    for(let i=0;i<pixels.data.length;i+=4){
      const a=pixels.data[i+3],coverage=Math.max(pixels.data[i],pixels.data[i+1],pixels.data[i+2],a<255?a:0);
      pixels.data[i]=255;pixels.data[i+1]=45;pixels.data[i+2]=35;pixels.data[i+3]=110*(a/255)*(coverage/255);
    }
    context.putImageData(pixels,0,0);
    document.querySelector('#mask-note').textContent='红色区域为角色遮罩，可对照原图检查边缘；黑白视图显示实际遮罩文件。';
  }catch{if(request===maskRequest)document.querySelector('#mask-note').textContent='遮罩加载失败，请关闭后重试。';}
}
if(maskViewer){
  document.querySelector('#mask-show-overlay').onclick=()=>maskView(false);
  document.querySelector('#mask-show-raw').onclick=()=>maskView(true);
  document.querySelector('#mask-close').onclick=()=>maskViewer.close();
  maskViewer.addEventListener('close',()=>{maskRequest++;});
  maskViewer.onclick=e=>{if(e.target===maskViewer)maskViewer.close();};
}
function activeFile(item){return monsterMode&&item.monster?item.monster:item.file;}
function activePreview(item){return monsterMode&&item.monsterPreview?item.monsterPreview:(item.preview||item.file);}
function activeLabel(item){return item.label+(item.monster?' · '+(monsterMode?'魔物形态':'人形'):'');}
function cgPlateFile(item,plate){return plate==='diff'&&item.diff?item.diff:item.file;}
function cgPlatePreview(item,plate){return plate==='diff'&&item.previewDiff?item.previewDiff:(item.preview||item.file);}
let viewerCgFrame='full',viewerCgPlate='base';
const fullDiff=document.querySelector('#full-diff');
const viewerCgTools=document.querySelector('#viewer-cg-tools');
function paintCgTools(root,frame,plate,hasDiff){
  if(!root)return;
  root.querySelectorAll('[data-cg-frame]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.cgFrame===frame)));
  root.querySelectorAll('[data-cg-plate]').forEach(button=>{
    button.hidden=button.dataset.cgPlate==='diff'&&!hasDiff;
    button.setAttribute('aria-pressed',String(button.dataset.cgPlate===plate));
  });
}
function syncForm(){
  document.querySelectorAll('[data-form-toggle]').forEach(button=>{
    const action=monsterMode?'切换人形':'切换魔物形态';
    if(button.id==='form-toggle'){button.setAttribute('aria-label',action);button.title=action;}
    else button.textContent=action;
    button.setAttribute('aria-pressed',String(monsterMode));
  });
  const status=document.querySelector('#form-status');
  if(status)status.textContent='当前：'+(monsterMode?'魔物形态':'人形');
  cardUpdates.forEach(update=>update());
  if(viewer.open)showImage(currentIndex);
}
const dock=document.querySelector('#form-dock'),dockToggle=document.querySelector('#dock-toggle');
if(dockToggle)dockToggle.onclick=()=>{
  const collapsed=dock.dataset.collapsed!=='true';
  dock.dataset.collapsed=String(collapsed);
  dockToggle.setAttribute('aria-expanded',String(!collapsed));
  dockToggle.setAttribute('aria-label',collapsed?'展开形态切换':'收起形态切换');
  dockToggle.title=collapsed?'展开':'收起';
};
document.querySelectorAll('[data-form-toggle]').forEach(button=>button.onclick=()=>{
  monsterMode=!monsterMode;
  try{localStorage.setItem('linkblock.review.monster-form',String(monsterMode));}catch{}
  syncForm();
});
function showImage(index){
  currentIndex=(index+currentItems.length)%currentItems.length;
  const item=currentItems[currentIndex],isCg=item.type==='cg';
  if(isCg&&viewerCgPlate==='diff'&&!item.diff)viewerCgPlate='base';
  const file=isCg?cgPlateFile(item,viewerCgPlate):activeFile(item);
  const label=item.title+' / '+activeLabel(item)+(isCg?(viewerCgPlate==='diff'?' · 差分':' · 底图')+(viewerCgFrame==='pan'?' · 16:9 缓动预览':' · 4:3 原画'):'');
  full.src=sources[isCg?item.file:file];full.alt=label;full.classList.toggle('checker',item.type==='cutout');
  if(fullDiff){
    if(isCg&&item.diff){fullDiff.hidden=false;fullDiff.src=sources[item.diff];fullDiff.alt=label;}
    else{fullDiff.hidden=true;fullDiff.removeAttribute('src');}
  }
  viewer.dataset.cg=isCg?'true':'false';
  viewer.dataset.cgFrame=isCg?viewerCgFrame:'full';
  viewer.dataset.cgPlate=isCg?viewerCgPlate:'base';
  if(viewerCgTools){viewerCgTools.hidden=!isCg;paintCgTools(viewerCgTools,viewerCgFrame,viewerCgPlate,!!item.diff);}
  const formToggle=document.querySelector('#viewer-form-toggle');
  if(formToggle)formToggle.hidden=isCg;
  document.querySelector('#caption').textContent=label;
  document.querySelector('#position').textContent=(currentIndex+1)+' / '+currentItems.length;
  const download=document.querySelector('#download');
  download.href=isCg&&viewerCgPlate==='diff'&&fullDiff&&fullDiff.src?fullDiff.src:full.src;
  download.download='level-'+item.levelId+'-'+file.split('/').pop();
}
function openImage(levelId,file,frame,plate){
  const selected=selectedTypes();
  currentItems=catalog.filter(item=>(filter.value==='all'||String(item.levelId)===filter.value)&&(!selected||selected.has(item.type)));
  viewerCgFrame=frame||'full';
  viewerCgPlate=plate||'base';
  showImage(currentItems.findIndex(item=>item.levelId===levelId&&item.file===file));
  viewer.showModal();
}
document.querySelector('#previous').onclick=()=>showImage(currentIndex-1);
document.querySelector('#next').onclick=()=>showImage(currentIndex+1);
viewer.addEventListener('keydown',event=>{
  if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
    event.preventDefault();showImage(currentIndex+(event.key==='ArrowLeft'?-1:1));
  }
});
let swipeStart=null;
full.addEventListener('touchstart',event=>{
  swipeStart=event.touches.length===1?{x:event.touches[0].clientX,y:event.touches[0].clientY}:null;
},{passive:true});
full.addEventListener('touchmove',event=>{if(event.touches.length!==1)swipeStart=null;},{passive:true});
full.addEventListener('touchend',event=>{
  const start=swipeStart;swipeStart=null;
  if(!start||event.touches.length||event.changedTouches.length!==1)return;
  const dx=event.changedTouches[0].clientX-start.x,dy=event.changedTouches[0].clientY-start.y;
  if(Math.abs(dx)>=45&&Math.abs(dx)>Math.abs(dy)*1.5)showImage(currentIndex+(dx<0?1:-1));
},{passive:true});
full.addEventListener('touchcancel',()=>{swipeStart=null;},{passive:true});
viewer.addEventListener('close',()=>{swipeStart=null;});
// Retain decoded preview images for the life of the page. Limit concurrent work
// and prioritize visible cards before progressively filling the rest of the cache.
const previewCache=new Map(),previewCards=[];
let activePreloads=0,preloadsStarted=false,backgroundAllowed=false;
function pumpPreviews(){
  if(!preloadsStarted)return;
  while(activePreloads<4){
    const jobs=[...previewCache.values()];
    const job=jobs.find(job=>job.state==='queued'&&job.priority)||
      (backgroundAllowed&&jobs.find(job=>job.state==='queued'));
    if(!job)break;
    job.state='loading';activePreloads++;
    const image=new Image();image.src=sources[job.path];
    image.decode().then(()=>{job.state='ready';job.image=image;job.resolve(image);},()=>{
      previewCache.delete(job.path);job.resolve(null);
    }).finally(()=>{activePreloads--;pumpPreviews();});
  }
}
function preparePreview(path,priority=false){
  let job=previewCache.get(path);
  if(!job){
    job={path,priority,state:'queued'};
    job.promise=new Promise(resolve=>{job.resolve=resolve;});
    previewCache.set(path,job);
  }else if(priority)job.priority=true;
  pumpPreviews();
  return job.promise;
}
function inViewport(figure){
  const rect=figure.getBoundingClientRect();
  return rect.width>0&&rect.height>0&&rect.bottom>0&&rect.top<innerHeight&&rect.right>0&&rect.left<innerWidth;
}
const preloadObserver='IntersectionObserver' in window?new IntersectionObserver(entries=>entries.forEach(entry=>entry.target.updatePreload(entry.isIntersecting)),{rootMargin:'400px'}):null;
const music=true;
const bgm=music?new Audio():null;
if(bgm){bgm.loop=true;bgm.preload='none';}
let bgmButton=null;
function musicSrc(stem){
  const probe=document.createElement('audio');
  const opus=probe.canPlayType('audio/ogg; codecs="opus"')||probe.canPlayType('audio/ogg; codecs=opus');
  return '../audio/'+stem+'.'+(opus?'ogg':'mp3');
}
function paintBgm(button,playing){
  button.setAttribute('aria-pressed',String(playing));
  const label=button.dataset.label||'背景音乐';
  button.textContent=(playing?'暂停':'播放')+label;
}
function toggleBgm(stem,button){
  const src=new URL(musicSrc(stem),location.href).href;
  if(bgmButton===button&&!bgm.paused){bgm.pause();paintBgm(button,false);return;}
  if(bgmButton&&bgmButton!==button)paintBgm(bgmButton,false);
  bgmButton=button;
  if(bgm.src!==src){bgm.pause();bgm.src=src;}
  bgm.play().then(()=>{if(bgmButton===button)paintBgm(button,true);}).catch(()=>{if(bgmButton===button)paintBgm(button,false);});
}
for(const level of levels){
  const section=document.createElement('section');section.dataset.level=String(level.id);
  const h=document.createElement('h2');h.textContent=level.title;
  const small=document.createElement('small');small.textContent=level.theme;h.append(small);
  section.append(h);
  if(music){
    const row=document.createElement('div');row.className='bgm-row';
    const addBgm=(stem,label)=>{
      const button=document.createElement('button');button.type='button';button.className='bgm';
      button.dataset.label=label;
      button.setAttribute('aria-label',level.title+' '+label);
      paintBgm(button,false);
      button.onclick=()=>toggleBgm(stem,button);
      row.append(button);
    };
    addBgm(level.music,'背景音乐');
    if(reviewKind==='rewards'&&level.scenes){
      addBgm(level.scenes.meet,'初见');
      addBgm(level.scenes.meetClear,'解封');
      addBgm(level.scenes.gift,'临别');
      addBgm(level.scenes.giftClear,'赠物');
      addBgm(level.scenes.hidden,'再访');
      addBgm(level.scenes.hiddenClear,'亲密');
    }
    section.append(row);
  }
  const grid=document.createElement('div');grid.className='grid';
  for(const item of level.items){
    if(item.type==='cg'){
      const figure=document.createElement('figure');
      figure.dataset.imageType='cg';figure.dataset.cgFrame='full';figure.dataset.cgPlate='base';
      const button=document.createElement('button'),stage=document.createElement('span');
      stage.className='cg-stage';
      const img=document.createElement('img'),diffImg=document.createElement('img');
      img.className='cg-base';diffImg.className='cg-diff';
      img.loading='lazy';img.decoding='async';diffImg.loading='lazy';diffImg.decoding='async';
      const cap=document.createElement('figcaption'),label=document.createElement('span'),file=document.createElement('span'),size=document.createElement('span');
      file.className='file';size.className='dimensions';size.style.display='block';size.style.minHeight='1.65em';
      img.onload=()=>{size.textContent=item.size||(img.naturalWidth+' × '+img.naturalHeight);};
      const tools=document.createElement('div');tools.className='cg-tools';
      const addTool=(text,key,value)=>{
        const tool=document.createElement('button');tool.type='button';tool.textContent=text;tool.dataset[key]=value;
        tool.onclick=event=>{
          event.preventDefault();event.stopPropagation();
          if(key==='cgFrame')figure.dataset.cgFrame=value;
          else if(item.diff)figure.dataset.cgPlate=value;
          paintCgTools(tools,figure.dataset.cgFrame,figure.dataset.cgPlate,!!item.diff);
          file.textContent=cgPlateFile(item,figure.dataset.cgPlate);
        };
        tools.append(tool);
      };
      addTool('4:3 原画','cgFrame','full');
      addTool('16:9 缓动预览','cgFrame','pan');
      addTool('底图','cgPlate','base');
      if(item.diff)addTool('差分','cgPlate','diff');
      paintCgTools(tools,'full','base',!!item.diff);
      button.append(stage);stage.append(img);if(item.diff)stage.append(diffImg);
      button.setAttribute('aria-label',level.title+' / '+item.label);
      button.onclick=()=>openImage(level.id,item.file,figure.dataset.cgFrame,figure.dataset.cgPlate);
      let nearby=false,generation=0;
      function preloadBoth(priority){const jobs=[preparePreview(item.preview,priority)];if(item.previewDiff)jobs.push(preparePreview(item.previewDiff,priority));return jobs;}
      figure.updatePreload=visible=>{nearby=visible;if(visible)preloadBoth(true);};
      if(item.preview){previewCards.push({figure,preloadBoth});if(preloadObserver)preloadObserver.observe(figure);}
      cardUpdates.push(()=>{
        const caption=item.label,token=++generation;
        const apply=()=>{
          img.src=sources[item.preview||item.file];img.alt=level.title+' / '+caption+' · 底图';
          if(item.previewDiff){diffImg.src=sources[item.previewDiff];diffImg.alt=level.title+' / '+caption+' · 差分';}
          label.textContent=caption;file.textContent=cgPlateFile(item,figure.dataset.cgPlate);size.textContent='';
          if(img.complete&&img.naturalWidth)img.onload();
        };
        if(item.preview&&(nearby||inViewport(figure))&&img.getAttribute('src')){
          preloadBoth(true);preparePreview(item.preview,true).then(image=>{if(image&&token===generation)apply();});
        }else apply();
      });
      cap.append(label,size,file,tools);
      figure.append(button,cap);grid.append(figure);
      continue;
    }
    const figure=document.createElement('figure'),button=document.createElement('button'),img=document.createElement('img');
    if(item.type)figure.dataset.imageType=item.type;
    const cap=document.createElement('figcaption'),label=document.createElement('span'),file=document.createElement('span'),size=document.createElement('span');
    img.loading='lazy';img.decoding='async';
    img.onload=()=>{size.textContent=item.size||(item.preview?'1536 × 1024':img.naturalWidth+' × '+img.naturalHeight);};
    button.append(img);button.onclick=()=>openImage(level.id,item.file);
    file.className='file';size.className='dimensions';size.style.display='block';size.style.minHeight='1.65em';
    let nearby=false, generation=0;
    function preloadBoth(priority){const jobs=[preparePreview(item.preview,priority)];if(item.monsterPreview)jobs.push(preparePreview(item.monsterPreview,priority));return jobs;}
    figure.updatePreload=visible=>{nearby=visible;if(visible)preloadBoth(true);};
    if(item.preview){previewCards.push({figure,preloadBoth});if(preloadObserver)preloadObserver.observe(figure);}
    cardUpdates.push(()=>{
      const path=activeFile(item),preview=activePreview(item),caption=activeLabel(item),token=++generation;
      const apply=()=>{img.src=sources[preview];img.alt=level.title+' / '+caption;
        label.textContent=caption;file.textContent=path;size.textContent='';
        if(img.complete&&img.naturalWidth)img.onload();};
      if(item.preview&&(nearby||inViewport(figure))&&img.getAttribute('src')){
        preloadBoth(true);preparePreview(preview,true).then(image=>{if(image&&token===generation)apply();});
      }else apply();
    });
    cap.append(label,size,file);
    if(item.mask){const maskButton=document.createElement('button');maskButton.className='mask-button';maskButton.textContent='查看 Alpha';maskButton.setAttribute('aria-label',level.title+' 查看 Alpha 遮罩');maskButton.onclick=()=>openMask(level,item);cap.append(maskButton);}
    figure.append(button,cap);grid.append(figure);
  }
  section.append(grid);container.append(section);
}
try{
  const savedTypes=localStorage.getItem('linkblock.review.image-types');
  if(typeFilter&&savedTypes!==null){
    const values=new Set(savedTypes.split(',').filter(Boolean));
    typeFilter.querySelectorAll('input').forEach(input=>{input.checked=values.has(input.value);});
  }
  const savedLevel=localStorage.getItem('linkblock.review.level');
  if(filter&&savedLevel&&[...filter.options].some(option=>option.value===savedLevel))filter.value=savedLevel;
}catch{}
applyFilters();
syncForm();
const initialPreviews=previewCards.filter(card=>inViewport(card.figure)).flatMap(card=>card.preloadBoth(true));
// Chapter 1 formal CG cards stay hidden on the default 关卡图 filter, so they should not join the background preview queue until shown.
previewCards.forEach(card=>{if(card.figure.dataset.imageType!=='cg'||!card.figure.hidden)card.preloadBoth(false);});
preloadsStarted=true;pumpPreviews();
Promise.all(initialPreviews).then(()=>{backgroundAllowed=true;pumpPreviews();});
function persistReview(){
  try{
    if(typeFilter)localStorage.setItem('linkblock.review.image-types',[...typeFilter.querySelectorAll('input:checked')].map(input=>input.value).join(','));
    if(filter)localStorage.setItem('linkblock.review.level',filter.value);
  }catch{}
}
function syncPresets(){
  const selected=selectedTypes();
  document.querySelectorAll('[data-type-preset]').forEach(button=>{
    const preset=button.dataset.typePreset.split(',');
    const on=!!selected&&preset.length===selected.size&&preset.every(value=>selected.has(value));
    button.setAttribute('aria-pressed',String(on));
  });
}
function applyFilters(){
  const selected=selectedTypes();
  for(const section of container.children){
    const levelMatches=filter.value==='all'||section.dataset.level===filter.value;
    const figures=[...section.querySelectorAll('figure[data-image-type]')];
    let shown=0;
    for(const figure of figures){
      const show=!selected||selected.has(figure.dataset.imageType);
      figure.hidden=!show;
      if(show)shown++;
      if(show&&figure.updatePreload)figure.updatePreload(inViewport(figure));
    }
    section.hidden=!levelMatches||!!(selected&&(selected.size===0||(figures.length>0&&shown===0)));
  }
  if(typeFilter){
    const total=typeFilter.querySelectorAll('input').length;
    typeFilter.querySelector('summary').textContent='图片类型：'+(selected.size===total?'全部':selected.size===0?'未选择':'已选 '+selected.size+' 项');
    document.querySelector('#filter-empty').hidden=selected.size!==0;
  }
  syncPresets();
  persistReview();
}
filter.onchange=applyFilters;
document.querySelectorAll('[data-type-preset]').forEach(button=>button.onclick=()=>{
  const values=new Set(button.dataset.typePreset.split(','));
  typeFilter.querySelectorAll('input').forEach(input=>{input.checked=values.has(input.value);});
  applyFilters();
});
if(typeFilter){
  typeFilter.addEventListener('change',applyFilters);
  document.addEventListener('click',event=>{if(!typeFilter.contains(event.target))typeFilter.open=false;});
  typeFilter.addEventListener('keydown',event=>{if(event.key==='Escape'&&typeFilter.open){typeFilter.open=false;typeFilter.querySelector('summary').focus();event.preventDefault();}});
}
if(viewerCgTools){
  viewerCgTools.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.dataset.cgFrame)viewerCgFrame=button.dataset.cgFrame;
    if(button.dataset.cgPlate)viewerCgPlate=button.dataset.cgPlate;
    showImage(currentIndex);
  });
}
document.querySelector('#close').onclick=()=>viewer.close();viewer.onclick=e=>{if(e.target===viewer)viewer.close();};
if(document.querySelector('#player-preview')){const sheet=new Image();sheet.src=sources['sprites/player-spirit.webp'];document.querySelector('#spirit-download').href=sheet.src;const reduced=matchMedia('(prefers-reduced-motion: reduce)');let playing=!reduced.matches,frame=0,previous=0,elapsed=0;const toggle=document.querySelector('#animation-toggle');function sync(){toggle.textContent=playing?'暂停预览':'播放预览';toggle.setAttribute('aria-pressed',String(playing));}toggle.onclick=()=>{playing=!playing;sync();};reduced.onchange=()=>{playing=!reduced.matches;frame=0;elapsed=0;sync();};function draw(canvas,f){const c=canvas.getContext('2d'),cell=sheet.naturalWidth/4;c.clearRect(0,0,canvas.width,canvas.height);c.drawImage(sheet,f*cell,0,cell,sheet.naturalHeight,0,0,canvas.width,canvas.height);}sheet.onload=()=>{document.querySelectorAll('[data-frame]').forEach(c=>draw(c,Number(c.dataset.frame)));function animate(now){if(playing)elapsed+=Math.min(50,now-previous);previous=now;frame=Math.floor(elapsed*6/1000)%4;document.querySelectorAll('.spirit-loop').forEach(c=>draw(c,frame));requestAnimationFrame(animate);}sync();requestAnimationFrame(animate);};}
</script></body></html>`;
  mkdirSync(folder, { recursive: true });
  const output = resolve(folder, `${kind}.html`);
  writeFileSync(output, html);
  console.log(`${output}: ${levels.reduce((sum, l) => sum + l.items.length, 0)} cards, ${Object.keys(sources).length} image assets, ${Buffer.byteLength(html)} bytes${offline ? ', self-contained' : ''}`);
  }
  writeMusicReview(folder);
}
