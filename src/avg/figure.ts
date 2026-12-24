import {
  BREATH_PAD_X, BREATH_PAD_Y, FULL_SPAN, chestShift, opaqueSpan, type FigureSpan,
} from './breath';
import { resolveStandeeRig } from './art';
import { earField, type EarTwitchConfig, type EarTwitchPose } from './ears';
import {
  loadStandeeRig, mountLayeredRig, rigMoodFromExpression, type LayeredRigHandle,
} from './rig';

/** Talk plates the mesh can blend in one pass. Mild to wide. Wider lists keep the extremes. */
const MAX_TALKS = 4;

/**
 * 12px cells on the 864×1152 plate. A wolf ear is only a few cells wide;
 * a coarser grid can miss the tip and drag the forehead instead.
 */
export const STANDEE_MESH_COLS = 72;
export const STANDEE_MESH_ROWS = 96;

export interface StandeePaint {
  /** 0 at rest, 1 at a full inhale. Ignored when WebGL is unavailable. */
  inhale: number;
  /** Weight of the closed base plate. */
  closed: number;
  /** Weights of the talk plates, mild to wide. */
  talks: readonly number[];
  /** Weight of the blink plate. */
  blink: number;
  /** Opt-in ear rig. Absent leaves every vertex unmoved by ears. */
  ears?: EarTwitchConfig | null;
  /** Flick amount per ear. Ignored when `ears` is absent. */
  earLeft?: number;
  earRight?: number;
}

export interface StandeeRenderer {
  readonly mode: 'webgl' | '2d' | 'static';
  readonly talksReady: boolean;
  readonly blinkReady: boolean;
  setPlates(talks: readonly string[], blink: string | null, asset: (file: string) => string): void;
  draw(paint: StandeePaint): void;
  /** True when a layered monster zone consumed the tap. */
  tapClient?(clientX: number, clientY: number): boolean;
  hoverZone?(clientX: number, clientY: number): string | null;
  sampleClient?(zone: string): { x: number; y: number } | null;
  touchState?(): { zone: string | null; combo: number; note: string; headRot: number; chest: number; hip: number };
  /** Drop the GL context. Game pages never open the story, so they never create one. */
  release(): void;
}

interface Plate {
  image: HTMLImageElement;
  url: string;
  ready: boolean;
}

function fitTalks(files: readonly string[]): string[] {
  if (files.length <= MAX_TALKS) return [...files];
  return [...files.slice(0, MAX_TALKS - 1), files[files.length - 1]!];
}

function makePlate(): Plate {
  const image = new Image();
  const plate: Plate = { image, url: '', ready: false };
  image.addEventListener('load', () => { plate.ready = image.naturalWidth > 0; });
  image.addEventListener('error', () => { plate.ready = false; });
  return plate;
}

function assign(plate: Plate, file: string | null, asset: (file: string) => string) {
  const url = file ? asset(file) : '';
  if (plate.url === url) {
    if (url && plate.image.complete && plate.image.naturalWidth > 0) plate.ready = true;
    return;
  }
  plate.url = url;
  plate.ready = false;
  if (!url) {
    plate.image.removeAttribute('src');
    return;
  }
  plate.image.src = url;
  if (plate.image.complete && plate.image.naturalWidth > 0) plate.ready = true;
}

function measureSpan(image: HTMLImageElement): FigureSpan {
  const sample = document.createElement('canvas');
  sample.width = 96;
  sample.height = 128;
  const ctx = sample.getContext('2d', { willReadFrequently: true });
  if (!ctx) return FULL_SPAN;
  ctx.clearRect(0, 0, sample.width, sample.height);
  ctx.drawImage(image, 0, 0, sample.width, sample.height);
  return opaqueSpan(ctx.getImageData(0, 0, sample.width, sample.height).data, sample.width, sample.height) ?? FULL_SPAN;
}

const VERT = `
attribute vec2 aClip;
attribute vec2 aUv;
varying vec2 vUv;
void main() {
  gl_Position = vec4(aClip, 0.0, 1.0);
  vUv = aUv;
}
`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uBase;
uniform sampler2D uBlink;
uniform sampler2D uT0;
uniform sampler2D uT1;
uniform sampler2D uT2;
uniform sampler2D uT3;
uniform float uClosed;
uniform float uBlinkW;
uniform vec4 uTalkW;
vec4 pm(sampler2D s) {
  vec4 c = texture2D(s, vUv);
  return vec4(c.rgb * c.a, c.a);
}
void main() {
  gl_FragColor = pm(uBase) * uClosed
    + pm(uT0) * uTalkW.x
    + pm(uT1) * uTalkW.y
    + pm(uT2) * uTalkW.z
    + pm(uT3) * uTalkW.w
    + pm(uBlink) * uBlinkW;
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

interface GlMesh {
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  clip: Float32Array;
  clipBuffer: WebGLBuffer;
  uvBuffer: WebGLBuffer;
  indexBuffer: WebGLBuffer;
  indexCount: number;
  baseTex: WebGLTexture;
  blinkTex: WebGLTexture;
  talkTex: WebGLTexture[];
  empty: WebGLTexture;
  uploadedBase: string;
  uploadedTalks: string[];
  uploadedBlink: string;
}

function buildMesh(gl: WebGLRenderingContext): GlMesh | null {
  const vs = compile(gl, gl.VERTEX_SHADER, VERT);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.bindAttribLocation(program, 0, 'aClip');
  gl.bindAttribLocation(program, 1, 'aUv');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

  const verts = (STANDEE_MESH_COLS + 1) * (STANDEE_MESH_ROWS + 1);
  const uvs = new Float32Array(verts * 2);
  const indices = new Uint16Array(STANDEE_MESH_COLS * STANDEE_MESH_ROWS * 6);
  let t = 0;
  for (let y = 0; y <= STANDEE_MESH_ROWS; y++) {
    const v = y / STANDEE_MESH_ROWS;
    for (let x = 0; x <= STANDEE_MESH_COLS; x++) {
      uvs[t++] = x / STANDEE_MESH_COLS;
      uvs[t++] = v;
    }
  }
  let k = 0;
  for (let y = 0; y < STANDEE_MESH_ROWS; y++) {
    for (let x = 0; x < STANDEE_MESH_COLS; x++) {
      const i = y * (STANDEE_MESH_COLS + 1) + x;
      indices[k++] = i;
      indices[k++] = i + STANDEE_MESH_COLS + 1;
      indices[k++] = i + 1;
      indices[k++] = i + 1;
      indices[k++] = i + STANDEE_MESH_COLS + 1;
      indices[k++] = i + STANDEE_MESH_COLS + 2;
    }
  }
  const clip = new Float32Array(verts * 2);
  const clipBuffer = gl.createBuffer();
  const uvBuffer = gl.createBuffer();
  const indexBuffer = gl.createBuffer();
  if (!clipBuffer || !uvBuffer || !indexBuffer) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

  const texture = () => {
    const tex = gl.createTexture();
    if (!tex) throw new Error('texture');
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  };
  const empty = texture();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
  const talkTex = [texture(), texture(), texture(), texture()];
  gl.useProgram(program);
  const loc = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform1i(loc('uBase'), 0);
  gl.uniform1i(loc('uBlink'), 1);
  gl.uniform1i(loc('uT0'), 2);
  gl.uniform1i(loc('uT1'), 3);
  gl.uniform1i(loc('uT2'), 4);
  gl.uniform1i(loc('uT3'), 5);
  return {
    gl, program, clip, clipBuffer, uvBuffer, indexBuffer, indexCount: indices.length,
    baseTex: texture(), blinkTex: texture(), talkTex, empty,
    uploadedBase: '', uploadedTalks: ['', '', '', ''], uploadedBlink: '',
  };
}

/**
 * Image-space shift for one mesh vertex. Breath and ears add.
 * No ear config, or a zero flick, contributes nothing on top of the breath.
 */
export function standeeVertexShift(
  u: number,
  v: number,
  inhale: number,
  span: FigureSpan,
  ears: EarTwitchConfig | null | undefined,
  earLeft = 0,
  earRight = 0,
): { x: number; y: number } {
  const breath = chestShift(u, v, inhale, span);
  const pose: EarTwitchPose = { left: earLeft, right: earRight };
  const ear = earField(u, v, ears, pose);
  return { x: breath.x + ear.x, y: breath.y + ear.y };
}

function uploadImage(gl: WebGLRenderingContext, texture: WebGLTexture, image: HTMLImageElement) {
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

function mountStandeeRenderer(host: {
  motion: HTMLElement;
  speak: HTMLElement;
  base: HTMLImageElement;
}): StandeeRenderer {
  const canvas = document.createElement('canvas');
  canvas.className = 'avg-figure-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.speak.append(canvas);

  const attrs = {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true,
  } as const;
  const glContext = canvas.getContext('webgl', attrs) ?? canvas.getContext('experimental-webgl', attrs);
  let mesh: GlMesh | null = null;
  try {
    if (glContext) mesh = buildMesh(glContext as WebGLRenderingContext);
  } catch {
    mesh = null;
  }
  if (!mesh) {
    (glContext as WebGLRenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
  }
  const painter = mesh ? canvas : document.createElement('canvas');
  if (!mesh) {
    painter.className = 'avg-figure-canvas';
    painter.setAttribute('aria-hidden', 'true');
    host.speak.append(painter);
  }
  const ctx2d = mesh ? null : painter.getContext('2d', { alpha: true });
  const mode: StandeeRenderer['mode'] = mesh ? 'webgl' : ctx2d ? '2d' : 'static';
  if (mode === 'static') painter.remove();
  host.motion.dataset.renderer = mode;

  const talks = [makePlate(), makePlate(), makePlate(), makePlate()];
  const blink = makePlate();
  let talkCount = 0;
  let span = FULL_SPAN;
  let spannedUrl = '';

  function size(): boolean {
    const w = host.base.clientWidth;
    const h = host.base.clientHeight;
    if (w < 2 || h < 2) return false;
    const cssW = w * (1 + BREATH_PAD_X * 2);
    const cssH = h * (1 + BREATH_PAD_Y);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pxW = Math.max(1, Math.round(cssW * dpr));
    const pxH = Math.max(1, Math.round(cssH * dpr));
    painter.style.width = `${cssW}px`;
    painter.style.height = `${cssH}px`;
    if (painter.width !== pxW || painter.height !== pxH) {
      painter.width = pxW;
      painter.height = pxH;
      if (mesh) mesh.gl.viewport(0, 0, pxW, pxH);
    }
    return true;
  }

  function baseReady(): boolean {
    return host.base.complete && host.base.naturalWidth > 0 && !host.base.hidden;
  }

  function ensureSpan() {
    const url = host.base.currentSrc || host.base.src;
    if (!baseReady() || spannedUrl === url) return;
    span = measureSpan(host.base);
    spannedUrl = url;
  }

  function weights(paint: StandeePaint): { closed: number; talks: number[]; blink: number } {
    const out = [0, 0, 0, 0];
    let closed = paint.closed;
    for (let i = 0; i < paint.talks.length && i < MAX_TALKS; i++) {
      const weight = paint.talks[i] ?? 0;
      if (weight <= 0) continue;
      if (i < talkCount && talks[i]!.ready) out[i] = weight;
      else closed += weight;
    }
    let blinkW = paint.blink;
    if (blinkW > 0 && !blink.ready) {
      closed += blinkW;
      blinkW = 0;
    }
    return { closed, talks: out, blink: blinkW };
  }

  function drawGl(paint: StandeePaint) {
    if (!mesh || !size() || !baseReady()) {
      host.motion.classList.remove('is-drawn');
      return;
    }
    ensureSpan();
    const gl = mesh.gl;
    const url = host.base.currentSrc || host.base.src;
    if (mesh.uploadedBase !== url) {
      uploadImage(gl, mesh.baseTex, host.base);
      mesh.uploadedBase = url;
    }
    for (let i = 0; i < MAX_TALKS; i++) {
      const plate = talks[i]!;
      const key = i < talkCount && plate.ready ? plate.url : '';
      if (mesh.uploadedTalks[i] === key) continue;
      if (key) uploadImage(gl, mesh.talkTex[i]!, plate.image);
      mesh.uploadedTalks[i] = key;
    }
    const blinkKey = blink.ready ? blink.url : '';
    if (mesh.uploadedBlink !== blinkKey) {
      if (blinkKey) uploadImage(gl, mesh.blinkTex, blink.image);
      mesh.uploadedBlink = blinkKey;
    }
    const mix = weights(paint);
    const earLeft = paint.earLeft ?? 0;
    const earRight = paint.earRight ?? 0;
    let p = 0;
    for (let y = 0; y <= STANDEE_MESH_ROWS; y++) {
      const v = y / STANDEE_MESH_ROWS;
      for (let x = 0; x <= STANDEE_MESH_COLS; x++) {
        const u = x / STANDEE_MESH_COLS;
        const shift = standeeVertexShift(u, v, paint.inhale, span, paint.ears, earLeft, earRight);
        const canvasU = (BREATH_PAD_X + u + shift.x) / (1 + BREATH_PAD_X * 2);
        const canvasV = (v + shift.y) / (1 + BREATH_PAD_Y);
        mesh.clip[p++] = canvasU * 2 - 1;
        mesh.clip[p++] = canvasV * 2 - 1;
      }
    }
    gl.useProgram(mesh.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uvBuffer);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.clipBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.clip, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indexBuffer);
    gl.viewport(0, 0, painter.width, painter.height);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const bind = (unit: number, texture: WebGLTexture, live: boolean) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, live ? texture : mesh.empty);
    };
    bind(0, mesh.baseTex, true);
    bind(1, mesh.blinkTex, mesh.uploadedBlink !== '');
    for (let i = 0; i < MAX_TALKS; i++) bind(2 + i, mesh.talkTex[i]!, mesh.uploadedTalks[i] !== '');
    const loc = (name: string) => gl.getUniformLocation(mesh.program, name);
    gl.uniform1f(loc('uClosed'), mix.closed);
    gl.uniform1f(loc('uBlinkW'), mix.blink);
    gl.uniform4f(loc('uTalkW'), mix.talks[0]!, mix.talks[1]!, mix.talks[2]!, mix.talks[3]!);
    gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_SHORT, 0);
    host.motion.classList.add('is-drawn');
  }

  function draw2d(paint: StandeePaint) {
    if (!ctx2d || !size() || !baseReady()) {
      host.motion.classList.remove('is-drawn');
      return;
    }
    const mix = weights(paint);
    const w = painter.width;
    const h = painter.height;
    const imgW = w / (1 + BREATH_PAD_X * 2);
    const imgH = h / (1 + BREATH_PAD_Y);
    const dx = (w - imgW) / 2;
    const dy = h - imgH;
    ctx2d.clearRect(0, 0, w, h);
    ctx2d.imageSmoothingEnabled = true;
    ctx2d.globalCompositeOperation = 'lighter';
    const layers: [HTMLImageElement, number][] = [[host.base, mix.closed]];
    for (let i = 0; i < talkCount; i++) {
      const plate = talks[i]!;
      if (plate.ready && mix.talks[i]! > 0) layers.push([plate.image, mix.talks[i]!]);
    }
    if (blink.ready && mix.blink > 0) layers.push([blink.image, mix.blink]);
    for (const [image, weight] of layers) {
      if (weight <= 0.001) continue;
      ctx2d.globalAlpha = weight;
      ctx2d.drawImage(image, dx, dy, imgW, imgH);
    }
    ctx2d.globalAlpha = 1;
    ctx2d.globalCompositeOperation = 'source-over';
    host.motion.classList.add('is-drawn');
  }

  return {
    mode,
    get talksReady() {
      for (let i = 0; i < talkCount; i++) if (!talks[i]!.ready) return false;
      return true;
    },
    get blinkReady() { return blink.ready; },
    setPlates(files, blinkFile, asset) {
      const fitted = fitTalks(files);
      talkCount = fitted.length;
      for (let i = 0; i < MAX_TALKS; i++) assign(talks[i]!, i < fitted.length ? fitted[i]! : null, asset);
      assign(blink, blinkFile, asset);
    },
    draw(paint) {
      if (mesh) drawGl(paint);
      else if (ctx2d) draw2d(paint);
    },
    release() {
      mesh?.gl.getExtension('WEBGL_lose_context')?.loseContext();
      painter.remove();
      host.motion.classList.remove('is-drawn');
      delete host.motion.dataset.renderer;
    },
  };
}

function currentPortrait(base: HTMLImageElement): string {
  return base.dataset.file ?? '';
}

/**
 * The context is created on the first portrait, not while the puzzle is on screen.
 * A published `N-monster` rig replaces the single-image mesh; every other plate keeps that mesh.
 */
export function createStandeeRenderer(host: {
  motion: HTMLElement;
  speak: HTMLElement;
  base: HTMLImageElement;
}): StandeeRenderer {
  let mesh: StandeeRenderer | null = null;
  let rig: LayeredRigHandle | null = null;
  let rigId: string | null = null;
  let rigFailed = false;
  let loadingId: string | null = null;
  let assetFn: ((file: string) => string) | null = null;
  let lastTalks: readonly string[] = [];
  let lastBlink: string | null = null;
  let lastNow = 0;
  const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ensureMesh = () => mesh ?? (mesh = mountStandeeRenderer(host));

  function dropRig() {
    rig?.release();
    rig = null;
    rigId = null;
    rigFailed = false;
    loadingId = null;
    lastNow = 0;
    delete host.motion.dataset.rig;
  }

  function beginRig(id: string) {
    if (rigId === id && (rig || loadingId === id || rigFailed)) return;
    dropRig();
    rigId = id;
    loadingId = id;
    const asset = assetFn ?? ((file: string) => file);
    void loadStandeeRig(id, asset).then(loaded => {
      if (loadingId !== id || rigId !== id) return;
      loadingId = null;
      if (!loaded) {
        rigFailed = true;
        if (assetFn) ensureMesh().setPlates(lastTalks, lastBlink, assetFn);
        return;
      }
      mesh?.release();
      mesh = null;
      const mounted = mountLayeredRig(host, loaded);
      if (!mounted.ready) {
        mounted.release();
        rigFailed = true;
        if (assetFn) ensureMesh().setPlates(lastTalks, lastBlink, assetFn);
        return;
      }
      rig = mounted;
    });
  }

  return {
    get mode() { return rig?.mode ?? mesh?.mode ?? 'static'; },
    get talksReady() { return rig ? rig.talksReady || (mesh?.talksReady ?? false) : (mesh?.talksReady ?? false); },
    get blinkReady() { return rig ? rig.blinkReady || (mesh?.blinkReady ?? false) : (mesh?.blinkReady ?? false); },
    setPlates(talks, blink, asset) {
      assetFn = asset;
      lastTalks = talks;
      lastBlink = blink;
      const id = resolveStandeeRig(currentPortrait(host.base));
      if (id) beginRig(id);
      else dropRig();
      if (!rig) ensureMesh().setPlates(talks, blink, asset);
    },
    draw(paint) {
      const id = resolveStandeeRig(currentPortrait(host.base));
      if (id && !rigFailed) {
        if (assetFn) beginRig(id);
        if (rig) {
          const now = performance.now();
          const dt = lastNow ? Math.min(0.05, Math.max(0, (now - lastNow) / 1000)) : 0.016;
          lastNow = now;
          rig.draw({
            inhale: paint.inhale,
            closed: paint.closed,
            talks: paint.talks,
            blink: paint.blink,
            earLeft: paint.earLeft ?? 0,
            earRight: paint.earRight ?? 0,
            mood: rigMoodFromExpression(host.base.dataset.expression),
            expression: host.base.dataset.expression,
            reducedMotion: reducedMotion(),
            dt,
          }, host);
          return;
        }
        host.motion.classList.remove('is-drawn');
        return;
      }
      if (rig) dropRig();
      ensureMesh().draw(paint);
    },
    tapClient(clientX, clientY) {
      return Boolean(rig?.ready && rig.tapClient(clientX, clientY));
    },
    hoverZone(clientX, clientY) {
      return rig?.ready ? rig.hoverZone(clientX, clientY) : null;
    },
    sampleClient(zone) {
      return rig?.ready ? rig.sampleClient(zone as Parameters<LayeredRigHandle['sampleClient']>[0]) : null;
    },
    touchState() {
      return rig?.ready
        ? rig.touchState()
        : { zone: null, combo: 0, note: '', headRot: 0, chest: 0, hip: 0 };
    },
    release() {
      dropRig();
      mesh?.release();
      mesh = null;
      host.motion.classList.remove('is-drawn');
    },
  };
}
