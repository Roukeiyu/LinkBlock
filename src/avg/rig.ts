import { BREATH_PAD_X, BREATH_PAD_Y, smoothstep } from './breath';
import {
  breathEmotionFromExpression, createBreathRuntime, resolveBreathTargets, stepBreathRuntime,
  type BreathEmotion, type BreathRuntime,
} from './rig-breath';
import {
  applyTouchMouth, applyTouchTap, artToPaddedCanvas, buildHitModel, createTouchRuntime,
  paddedCanvasToArt, stepTouchRuntime, touchBreathBoost,
  type HitModel, type TouchImpulse, type TouchRuntime, type TouchZone,
} from './rig-touch';

export {
  BASE_BREATH_SPEED, BREATH_EMOTIONS, DEFAULT_BREATH_RATE, IDLE_BREATH_AMP, MONSTER_BREATH_PROFILES,
  MONSTER_RIG_IDS, advanceBreathPhase, breathEmotionFromExpression, breathInhaleFromPhase, breathResponse,
  createBreathRuntime, monsterBreathProfile, stepBreathRuntime,
  type BreathEmotion, type BreathResponse, type BreathRuntime, type MonsterBreathProfile,
} from './rig-breath';

/** Default plate for a published monster rig. Mood faces of that outfit share the same rig. */
const MONSTER_RIG_KEY = /^(\d+)-monster(?:-mood-(?:soft|shy|warm|tense))?$/;

export type RigMood = 'idle' | 'sad' | 'happy';

export interface RigPaint {
  inhale: number;
  closed: number;
  talks: readonly number[];
  blink: number;
  earLeft: number;
  earRight: number;
  mood: RigMood;
  reducedMotion: boolean;
  dt: number;
  /** AVG expression on the current plate. Mapped onto a breathing mood when `breathEmotion` is absent. */
  expression?: string;
  breathEmotion?: BreathEmotion;
  breathRate?: number;
  breathAmp?: number;
}

export interface RigLayerMeta {
  z: number;
  id: string;
  file: string;
}

export interface RigBoneChain {
  sigma: number;
  phaseLag: number;
  mesh: { cols: number; rows: number; x0: number; y0: number; x1: number; y1: number };
  joints: readonly (readonly [number, number])[];
}

export interface RigMeta {
  canvas: { width: number; height: number };
  zOrder: readonly RigLayerMeta[];
  pivots: Readonly<Record<string, { pivot: readonly [number, number]; tip?: readonly [number, number] }>>;
  tailBones?: RigBoneChain;
  bones?: Readonly<Record<string, RigBoneChain>>;
}

export interface Bone {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  dx: number;
  dy: number;
  len: number;
  angle: number;
  localRest: number;
  ux: number;
  uy: number;
}

export interface BoneChain {
  joints: readonly (readonly [number, number])[];
  bones: Bone[];
  len: number;
}

export interface LiveJoint {
  x: number;
  y: number;
  angle: number;
}

const BREATH = { chestX: 0.538, chestY: 0.34, liftPx: 26, bulge: 0.2 };
const SEAM = { x: 0.52, y: 0.214 };
const AIRPLANE_DEG = 42;
const TILT_DEG = 3.8;
const TAIL_DEG = 16;
const PERK_DEG = 7;

export type SkinMaterial = 'tail' | 'cloth' | 'cape' | 'light' | 'wing' | 'mist';

/** Energy-mane layers shimmer as mist; `maneBack` is the trailing lock sheet behind `mane`. */
export function isManeLayer(layerId: string): boolean {
  return layerId === 'mane' || layerId === 'maneBack';
}

/** Long head-attached hair, manes, and smoke plumes that should trail the skull. */
export function isLongHairLayer(layerId: string): boolean {
  return layerId === 'hairBack' || isManeLayer(layerId) || layerId.startsWith('hair');
}

/** Smoke, mist, and energy manes keep turbulence shading; long hair also uses a bone chain. */
export function isMistLayer(layerId: string): boolean {
  return isLongHairLayer(layerId) || layerId.startsWith('mist') || layerId.startsWith('smoke');
}

export interface HairFollowDrive {
  omegaN: number;
  zeta: number;
  waveDeg: number;
  phase: number;
  freqMul: number;
  lagGain: number;
  velGain: number;
  bobGain: number;
}

/** Distinct lag, damping, and wave so layered manes read as separate volumes. */
export function hairFollowDrive(layerId: string): HairFollowDrive {
  if (layerId === 'maneBack') {
    return { omegaN: 7.4, zeta: 0.44, waveDeg: 6.6, phase: 1.92, freqMul: 0.84, lagGain: 1.22, velGain: 0.092, bobGain: 1.18 };
  }
  if (layerId === 'mane') {
    return { omegaN: 10.6, zeta: 0.58, waveDeg: 5.1, phase: 1.05, freqMul: 0.93, lagGain: 0.9, velGain: 0.06, bobGain: 0.86 };
  }
  if (layerId === 'hairBack') {
    return { omegaN: 8.6, zeta: 0.7, waveDeg: 2.8, phase: 0.64, freqMul: 0.9, lagGain: 0.7, velGain: 0.046, bobGain: 0.68 };
  }
  return { omegaN: 9.1, zeta: 0.6, waveDeg: 4.2, phase: 0.38, freqMul: 1, lagGain: 0.84, velGain: 0.054, bobGain: 0.8 };
}

export interface HairFollowState {
  rot: number;
  rotVel: number;
  dy: number;
  dyVel: number;
  ready: boolean;
}

export function createHairFollow(): HairFollowState {
  return { rot: 0, rotVel: 0, dy: 0, dyVel: 0, ready: false };
}

/** Critically minded spring so hair trails a tilt, then settles without snapping. */
export function stepHairFollow(
  state: HairFollowState,
  targetRot: number,
  targetDy: number,
  dt: number,
  omegaN: number,
  zeta: number,
): HairFollowState {
  if (!state.ready) {
    state.rot = targetRot;
    state.dy = targetDy;
    state.rotVel = 0;
    state.dyVel = 0;
    state.ready = true;
    return state;
  }
  const steps = Math.max(1, Math.ceil(Math.max(dt, 0) / 0.008));
  const h = Math.max(dt, 0) / steps;
  const omega = Math.max(3.2, omegaN);
  const dampZ = Math.min(1.45, Math.max(0.18, zeta));
  for (let step = 0; step < steps; step++) {
    const accRot = omega * omega * (targetRot - state.rot) - 2 * dampZ * omega * state.rotVel;
    state.rotVel += accRot * h;
    state.rot += state.rotVel * h;
    const bobOmega = omega * 1.12;
    const accDy = bobOmega * bobOmega * (targetDy - state.dy) - 2 * dampZ * bobOmega * state.dyVel;
    state.dyVel += accDy * h;
    state.dy += state.dyVel * h;
  }
  return state;
}

/** Root stays quiet; mid-to-tip bones carry the traveling wave. */
export function hairWaveShare(tip: number): number {
  const t = Math.min(1, Math.max(0, tip));
  return t * t * (0.28 + 0.72 * t);
}

/** Mane sheets stay close to the shoulder; trailing locks lag the upper crest. */
export function mistDrive(layerId: string): { phase: number; freqMul: number; amp: number } {
  if (layerId === 'maneBack') return { phase: 1.92, freqMul: 0.86, amp: 0.38 };
  if (layerId === 'mane') return { phase: 1.05, freqMul: 0.88, amp: 0.42 };
  if (layerId === 'hairBack') return { phase: 0.64, freqMul: 0.92, amp: 1 };
  return { phase: 0, freqMul: 1, amp: 1 };
}

/** Genuine animal tails stay `tail`. Cloth, wings, hair, and bandages keep their own materials. */
export function skinMaterialOf(layerId: string): SkinMaterial {
  if (layerId === 'tail') return 'tail';
  if (isMistLayer(layerId)) return 'mist';
  if (layerId === 'wingLeft' || layerId === 'wingRight' || layerId.startsWith('wing')) return 'wing';
  if (layerId === 'cape' || layerId === 'capeBack' || layerId === 'cloak' || layerId.startsWith('cape')) return 'cape';
  if (layerId === 'bandages' || layerId.startsWith('bandage') || layerId.startsWith('hair')) return 'light';
  if (layerId === 'coatBack' || layerId.startsWith('coat')) return 'cloth';
  return 'cloth';
}

/** Left/right pairs never share the same phase, rate, or amplitude. */
export function skinPairDrive(layerId: string): { phase: number; freqMul: number; ampMul: number } {
  if (layerId.endsWith('Right')) return { phase: 1.38, freqMul: 0.83, ampMul: 0.91 };
  if (layerId.endsWith('Left')) return { phase: 0, freqMul: 1, ampMul: 1 };
  if (layerId === 'togaFront') return { phase: 1.22, freqMul: 0.87, ampMul: 0.94 };
  if (layerId === 'togaBack') return { phase: 0.18, freqMul: 1, ampMul: 1 };
  if (layerId === 'hairBack') return { phase: 0.64, freqMul: 0.92, ampMul: 1 };
  if (layerId === 'mane') return { phase: 1.05, freqMul: 0.88, ampMul: 0.96 };
  if (layerId === 'maneBack') return { phase: 1.92, freqMul: 0.86, ampMul: 0.9 };
  if (layerId === 'bandages' || layerId.startsWith('bandage')) return { phase: 0.47, freqMul: 1.04, ampMul: 1 };
  if (layerId === 'capeBack') return { phase: 0.22, freqMul: 0.96, ampMul: 1 };
  if (layerId === 'coatBack') return { phase: 0.69, freqMul: 0.91, ampMul: 0.7 };
  return { phase: 0.31, freqMul: 1, ampMul: 1 };
}

/**
 * Canvas y grows downward, so positive bone theta is clockwise on screen.
 * Left wings spread outward/up with +θ; right wings need −θ for the same lift.
 */
export function wingLiftSign(layerId: string): number {
  return layerId.endsWith('Right') ? -1 : 1;
}

type Mat3 = Float32Array;

function damp(current: number, target: number, dt: number, lambda: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function mul(a: Mat3, b: Mat3): Mat3 {
  const out = new Float32Array(9);
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 3; row++) {
      out[col * 3 + row] =
        a[row]! * b[col * 3]! +
        a[3 + row]! * b[col * 3 + 1]! +
        a[6 + row]! * b[col * 3 + 2]!;
    }
  }
  return out;
}

function translated(x: number, y: number): Mat3 {
  return Float32Array.of(1, 0, 0, 0, 1, 0, x, y, 1);
}

function rotated(rad: number): Mat3 {
  const c = Math.cos(rad), s = Math.sin(rad);
  return Float32Array.of(c, s, 0, -s, c, 0, 0, 0, 1);
}

function scaled(sx: number, sy: number): Mat3 {
  return Float32Array.of(sx, 0, 0, 0, sy, 0, 0, 0, 1);
}

function around(px: number, py: number, rot: number, sx: number, sy: number): Mat3 {
  return mul(translated(px, py), mul(rotated(rot), mul(scaled(sx, sy), translated(-px, -py))));
}

function transformPoint(m: Mat3, x: number, y: number): [number, number] {
  return [m[0]! * x + m[3]! * y + m[6]!, m[1]! * x + m[4]! * y + m[7]!];
}

function portraitStem(file: string): string {
  const name = file.split('/').pop() ?? file;
  return name.replace(/\.webp(?:\?.*)?$/, '');
}

/** `review/cutouts/1-monster.webp` and its mood faces → `1-monster`. Costumes stay unrigged. */
export function standeeRigId(file: string): string | null {
  const match = MONSTER_RIG_KEY.exec(portraitStem(file));
  return match ? `${match[1]}-monster` : null;
}

export function standeeRigFolder(id: string): string {
  return `review/rigs/${id}`;
}

export function rigMoodFromExpression(expression: string | undefined): RigMood {
  if (expression === 'tense' || expression === 'hurt' || expression === 'sad') return 'sad';
  if (expression === 'warm' || expression === 'smile' || expression === 'happy') return 'happy';
  return 'idle';
}

export function headDiffFiles(headFile: string): { half: string; talk: string; blink: string } {
  const stem = headFile.replace(/\.webp$/i, '');
  return {
    half: `${stem}-talk-half.webp`,
    talk: `${stem}-talk.webp`,
    blink: `${stem}-blink.webp`,
  };
}

export function parseRigMeta(raw: unknown): RigMeta {
  if (!raw || typeof raw !== 'object') throw new Error('rig-meta');
  const meta = raw as RigMeta;
  if (!(meta.canvas?.width > 0) || !(meta.canvas?.height > 0)) throw new Error('rig-meta canvas');
  if (!Array.isArray(meta.zOrder) || meta.zOrder.length === 0) throw new Error('rig-meta zOrder');
  for (const layer of meta.zOrder) {
    if (!layer?.id || !layer.file) throw new Error('rig-meta layer');
  }
  return meta;
}

export function boneChainFor(meta: RigMeta, layerId: string): RigBoneChain | null {
  if (meta.bones?.[layerId]) return meta.bones[layerId]!;
  if (layerId === 'tail' && meta.tailBones) return meta.tailBones;
  return null;
}

export function buildBoneChain(joints: readonly (readonly [number, number])[]): BoneChain {
  if (joints.length < 2) throw new Error('bone chain needs at least two joints');
  const bones: Bone[] = [];
  for (let k = 0; k < joints.length - 1; k++) {
    const ax = joints[k]![0], ay = joints[k]![1];
    const bx = joints[k + 1]![0], by = joints[k + 1]![1];
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const angle = Math.atan2(dy, dx);
    const parent = k === 0 ? 0 : bones[k - 1]!.angle;
    bones.push({
      ax, ay, bx, by, dx, dy, len, angle,
      localRest: angle - parent,
      ux: dx / len,
      uy: dy / len,
    });
  }
  let len = 0;
  for (const bone of bones) len += bone.len;
  return { joints, bones, len };
}

export function segmentDistance(px: number, py: number, bone: Bone): number {
  const vx = px - bone.ax, vy = py - bone.ay;
  let t = (vx * bone.dx + vy * bone.dy) / (bone.len * bone.len);
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return Math.hypot(px - (bone.ax + bone.dx * t), py - (bone.ay + bone.dy * t));
}

export function boneWeightsAt(chain: BoneChain, px: number, py: number, sigma: number): Float32Array {
  const raw = new Float32Array(chain.bones.length);
  const sigma2 = sigma * sigma;
  let sum = 0;
  for (let k = 0; k < chain.bones.length; k++) {
    const d = segmentDistance(px, py, chain.bones[k]!);
    const w = Math.exp(-(d * d) / (2 * sigma2));
    raw[k] = w;
    sum += w;
  }
  if (sum > 0) for (let k = 0; k < raw.length; k++) raw[k]! /= sum;
  return raw;
}

/** Glue the buried root so a skinned tail, wing, or cape cannot pull out of its socket. */
export function rootPin(chain: BoneChain, px: number, py: number): number {
  const bone = chain.bones[0]!;
  const vx = px - bone.ax, vy = py - bone.ay;
  const along = vx * bone.ux + vy * bone.uy;
  const side = Math.hypot(vx - along * bone.ux, vy - along * bone.uy);
  if (side > 64 || along > 10) return 0;
  const axial = along <= 0 ? 1 : 1 - along / 10;
  const radial = side <= 38 ? 1 : Math.max(0, 1 - (side - 38) / 26);
  return axial * radial;
}

export function solveBones(chain: BoneChain, theta: ArrayLike<number>): LiveJoint[] {
  const live: LiveJoint[] = new Array(chain.bones.length + 1);
  live[0] = { x: chain.bones[0]!.ax, y: chain.bones[0]!.ay, angle: 0 };
  let world = 0;
  for (let k = 0; k < chain.bones.length; k++) {
    const local = chain.bones[k]!.localRest + (theta[k] ?? 0);
    world = k === 0 ? local : world + local;
    live[k]!.angle = world;
    live[k + 1] = {
      x: live[k]!.x + Math.cos(world) * chain.bones[k]!.len,
      y: live[k]!.y + Math.sin(world) * chain.bones[k]!.len,
      angle: 0,
    };
  }
  return live;
}

export function skinPoint(
  chain: BoneChain,
  px: number,
  py: number,
  weights: ArrayLike<number>,
  pin: number,
  live: readonly LiveJoint[],
): { x: number; y: number } {
  let x = 0, y = 0;
  for (let k = 0; k < chain.bones.length; k++) {
    const w = weights[k] ?? 0;
    if (w < 1e-5) continue;
    const delta = live[k]!.angle - chain.bones[k]!.angle;
    const c = Math.cos(delta), s = Math.sin(delta);
    const dx = px - chain.bones[k]!.ax, dy = py - chain.bones[k]!.ay;
    x += w * (live[k]!.x + c * dx - s * dy);
    y += w * (live[k]!.y + s * dx + c * dy);
  }
  if (pin > 0) {
    x = px * pin + x * (1 - pin);
    y = py * pin + y * (1 - pin);
  }
  return { x, y };
}

function deformBreath(
  x: number, y: number, amount: number, amp: number, width: number, height: number,
  chestKick = 0, hipKick = 0,
) {
  const cx = BREATH.chestX * width;
  const cy = BREATH.chestY * height;
  const dx = (x - cx) / (width * 0.2);
  const dy = (y - cy) / (height * 0.105);
  const bulge = Math.exp(-(dx * dx + dy * dy));
  const ux = (x - 0.52 * width) / (width * 0.3);
  const uy = (y - 0.33 * height) / (height * 0.16);
  const upper = Math.exp(-(ux * ux + uy * uy));
  const fade = smoothstep((0.6 * height - y) / (0.2 * height));
  const k = amount * amp;
  const liftW = (bulge * 0.75 + upper * 0.42) * fade;
  const bulgeW = bulge * fade;
  const hipW = smoothstep((y - height * 0.48) / (height * 0.2));
  return {
    x: x + (x - cx) * bulgeW * k * BREATH.bulge + hipKick * hipW,
    y: y - liftW * k * BREATH.liftPx - chestKick * liftW * 14,
  };
}

interface SkinRuntime {
  layerId: string;
  material: SkinMaterial;
  spec: RigBoneChain;
  chain: BoneChain;
  rest: Float32Array;
  weights: Float32Array;
  pin: Float32Array;
  deformed: Float32Array;
  quads: Uint8Array;
  theta: Float32Array;
  vel: Float32Array;
  targets: Float32Array;
  omegaN: Float32Array;
  zeta: Float32Array;
  live: LiveJoint[];
  phase: number;
  wingOpen: number;
  wingFlap: number;
  follow: HairFollowState;
  attachRot: number;
  attachDy: number;
  attachPx: number;
  attachPy: number;
}

interface LayerImage {
  id: string;
  file: string;
  image: HTMLImageElement;
}

interface MistRuntime {
  layerId: string;
  phase: number;
  restPhase: number;
  freqMul: number;
  amp: number;
  gust: number;
  anchor: readonly [number, number];
  flow: readonly [number, number];
}

interface LoadedRig {
  id: string;
  meta: RigMeta;
  width: number;
  height: number;
  layers: LayerImage[];
  head: HTMLImageElement;
  half: HTMLImageElement | null;
  talk: HTMLImageElement | null;
  blink: HTMLImageElement | null;
  skins: Map<string, SkinRuntime>;
  mists: Map<string, MistRuntime>;
}

const rigCache = new Map<string, Promise<LoadedRig | null>>();

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(url));
    image.src = url;
  });
}

function meshBounds(spec: RigBoneChain, width: number, height: number) {
  const mesh = spec.mesh ?? { cols: 28, rows: 40, x0: 0, y0: 0, x1: width, y1: height };
  return {
    cols: mesh.cols || 28,
    rows: mesh.rows || 40,
    x0: mesh.x0 ?? 0,
    y0: mesh.y0 ?? 0,
    x1: mesh.x1 ?? width,
    y1: mesh.y1 ?? height,
  };
}

function quadInk(data: Uint8ClampedArray, width: number, height: number, x0: number, y0: number, x1: number, y1: number) {
  const xStart = Math.max(0, Math.floor(Math.min(x0, x1)));
  const xEnd = Math.min(width - 1, Math.ceil(Math.max(x0, x1)));
  const yStart = Math.max(0, Math.floor(Math.min(y0, y1)));
  const yEnd = Math.min(height - 1, Math.ceil(Math.max(y0, y1)));
  const stepX = Math.max(1, Math.floor((xEnd - xStart) / 3));
  const stepY = Math.max(1, Math.floor((yEnd - yStart) / 3));
  for (let y = yStart; y <= yEnd; y += stepY) {
    const row = y * width * 4;
    for (let x = xStart; x <= xEnd; x += stepX) {
      if (data[row + x * 4 + 3]! > 12) return true;
    }
  }
  return false;
}

function initSkin(layerId: string, spec: RigBoneChain, image: HTMLImageElement, width: number, height: number): SkinRuntime {
  const chain = buildBoneChain(spec.joints.map(joint => [Number(joint[0]), Number(joint[1])] as [number, number]));
  const box = meshBounds(spec, width, height);
  const count = (box.cols + 1) * (box.rows + 1);
  const rest = new Float32Array(count * 2);
  const weights = new Float32Array(count * chain.bones.length);
  const pin = new Float32Array(count);
  const deformed = new Float32Array(count * 2);
  const sigma = spec.sigma > 0 ? spec.sigma : 48;
  let index = 0;
  for (let row = 0; row <= box.rows; row++) {
    for (let col = 0; col <= box.cols; col++) {
      const x = box.x0 + (col / box.cols) * (box.x1 - box.x0);
      const y = box.y0 + (row / box.rows) * (box.y1 - box.y0);
      rest[index * 2] = x;
      rest[index * 2 + 1] = y;
      deformed[index * 2] = x;
      deformed[index * 2 + 1] = y;
      const w = boneWeightsAt(chain, x, y, sigma);
      for (let k = 0; k < chain.bones.length; k++) weights[index * chain.bones.length + k] = w[k]!;
      pin[index] = rootPin(chain, x, y);
      index += 1;
    }
  }
  const scratch = document.createElement('canvas');
  scratch.width = width;
  scratch.height = height;
  const ctx = scratch.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('skin');
  ctx.drawImage(image, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height).data;
  const ink = new Uint8Array(box.cols * box.rows);
  const nx = box.cols + 1;
  for (let row = 0; row < box.rows; row++) {
    for (let col = 0; col < box.cols; col++) {
      const a = row * nx + col;
      if (quadInk(data, width, height, rest[a * 2]!, rest[a * 2 + 1]!, rest[(a + 1) * 2]!, rest[(a + nx) * 2 + 1]!)) {
        ink[row * box.cols + col] = 1;
      }
    }
  }
  const quads = ink.slice();
  for (let row = 0; row < box.rows; row++) {
    for (let col = 0; col < box.cols; col++) {
      if (!ink[row * box.cols + col]) continue;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const yy = row + dy, xx = col + dx;
          if (yy >= 0 && xx >= 0 && yy < box.rows && xx < box.cols) quads[yy * box.cols + xx] = 1;
        }
      }
    }
  }
  const bones = chain.bones.length;
  return {
    layerId, material: skinMaterialOf(layerId),
    spec: { ...spec, mesh: box, sigma, phaseLag: spec.phaseLag > 0 ? spec.phaseLag : 0.75 },
    chain, rest, weights, pin, deformed, quads,
    theta: new Float32Array(bones),
    vel: new Float32Array(bones),
    targets: new Float32Array(bones),
    omegaN: new Float32Array(bones),
    zeta: new Float32Array(bones),
    live: solveBones(chain, new Float32Array(bones)),
    phase: 0,
    wingOpen: 0,
    wingFlap: 0,
    follow: createHairFollow(),
    attachRot: 0,
    attachDy: 0,
    attachPx: 0,
    attachPy: 0,
  };
}

function constrainSkinToCanvas(skin: SkinRuntime, width: number, height: number) {
  const cols = skin.spec.mesh.cols;
  const rows = skin.spec.mesh.rows;
  const nx = cols + 1;
  const used = new Uint8Array(skin.rest.length / 2);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (!skin.quads[row * cols + col]) continue;
      const a = row * nx + col;
      used[a] = 1;
      used[a + 1] = 1;
      used[a + nx] = 1;
      used[a + nx + 1] = 1;
    }
  }
  let scale = 1;
  const limit = (rest: number, deformed: number, min: number, max: number) => {
    if (deformed < min && deformed < rest) scale = Math.min(scale, (min - rest) / (deformed - rest));
    if (deformed > max && deformed > rest) scale = Math.min(scale, (max - rest) / (deformed - rest));
  };
  for (let i = 0; i < used.length; i++) {
    if (!used[i]) continue;
    limit(skin.rest[i * 2]!, skin.deformed[i * 2]!, 1, width - 1);
    limit(skin.rest[i * 2 + 1]!, skin.deformed[i * 2 + 1]!, 1, height - 1);
  }
  if (!(scale < 1)) return;
  scale = Math.max(0, scale);
  for (let i = 0; i < used.length; i++) {
    skin.deformed[i * 2] = skin.rest[i * 2]! + (skin.deformed[i * 2]! - skin.rest[i * 2]!) * scale;
    skin.deformed[i * 2 + 1] = skin.rest[i * 2 + 1]! + (skin.deformed[i * 2 + 1]! - skin.rest[i * 2 + 1]!) * scale;
  }
}

function deformSkin(skin: SkinRuntime, width: number, height: number) {
  const live = solveBones(skin.chain, skin.theta);
  skin.live = live;
  const bones = skin.chain.bones.length;
  const count = skin.rest.length / 2;
  for (let i = 0; i < count; i++) {
    const px = skin.rest[i * 2]!, py = skin.rest[i * 2 + 1]!;
    const weights = skin.weights.subarray(i * bones, (i + 1) * bones);
    const point = skinPoint(skin.chain, px, py, weights, skin.pin[i]!, live);
    skin.deformed[i * 2] = point.x;
    skin.deformed[i * 2 + 1] = point.y;
  }
  // 翅膀贴着画布边缘（凯尔右翼 x=863，维斯珀 0..864）。全局夹紧会把振翅压成约 0px，WebGL 会在边缘裁切。
  if (!isLongHairLayer(skin.layerId) && skin.material !== 'wing') constrainSkinToCanvas(skin, width, height);
  // 泽菲尔的后摆盖住身体上的矩形缺口。摆动超过约 20px 就会露出缺口，所以把位移收在遮盖范围内。
  if (skin.layerId === 'togaBack') limitSkinTravel(skin, 8);
  // 后衣摆贴在两腿之间，只做贴地的轻摆，避免左右甩出衣摆轮廓。
  if (skin.layerId === 'coatBack') limitSkinTravel(skin, 10);
  if (isLongHairLayer(skin.layerId)) attachHairToHead(skin);
}

function chainTipAt(chain: BoneChain, px: number, py: number): number {
  let best = 0;
  let bestD = Infinity;
  let walked = 0;
  for (let k = 0; k < chain.bones.length; k++) {
    const bone = chain.bones[k]!;
    const vx = px - bone.ax, vy = py - bone.ay;
    let t = (vx * bone.dx + vy * bone.dy) / (bone.len * bone.len);
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const d = Math.hypot(px - (bone.ax + bone.dx * t), py - (bone.ay + bone.dy * t));
    if (d < bestD) {
      bestD = d;
      best = chain.len > 0 ? (walked + t * bone.len) / chain.len : 0;
    }
    walked += bone.len;
  }
  return best;
}

/** Glue the scalp to the current head pose; tips keep the lagged wave. */
function attachHairToHead(skin: SkinRuntime) {
  const drive = hairFollowDrive(skin.layerId);
  const headM = mul(
    translated(0, skin.attachDy),
    around(skin.attachPx, skin.attachPy, skin.attachRot, 1, 1),
  );
  const bobLag = (skin.follow.dy - skin.attachDy) * drive.bobGain;
  const count = skin.rest.length / 2;
  for (let i = 0; i < count; i++) {
    const pin = skin.pin[i]!;
    const tip = chainTipAt(skin.chain, skin.rest[i * 2]!, skin.rest[i * 2 + 1]!);
    const share = hairWaveShare(tip) * (1 - pin);
    const [x, y] = transformPoint(headM, skin.deformed[i * 2]!, skin.deformed[i * 2 + 1]!);
    skin.deformed[i * 2] = x;
    const nextY = y + bobLag * share;
    // 塞莱斯特的雾发贴着画布顶边，上抬会切出一条硬边。
    skin.deformed[i * 2 + 1] = skin.layerId === 'hairBack' ? Math.max(0, nextY) : nextY;
  }
}

function limitSkinTravel(skin: SkinRuntime, maxMove: number) {
  const cols = skin.spec.mesh.cols;
  const rows = skin.spec.mesh.rows;
  const nx = cols + 1;
  const used = new Uint8Array(skin.rest.length / 2);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (!skin.quads[row * cols + col]) continue;
      const a = row * nx + col;
      used[a] = 1;
      used[a + 1] = 1;
      used[a + nx] = 1;
      used[a + nx + 1] = 1;
    }
  }
  let worst = 0;
  for (let i = 0; i < used.length; i++) {
    if (!used[i]) continue;
    const moved = Math.hypot(skin.deformed[i * 2]! - skin.rest[i * 2]!, skin.deformed[i * 2 + 1]! - skin.rest[i * 2 + 1]!);
    if (moved > worst) worst = moved;
  }
  if (!(worst > maxMove)) return;
  const scale = maxMove / worst;
  for (let i = 0; i < used.length; i++) {
    skin.deformed[i * 2] = skin.rest[i * 2]! + (skin.deformed[i * 2]! - skin.rest[i * 2]!) * scale;
    skin.deformed[i * 2 + 1] = skin.rest[i * 2 + 1]! + (skin.deformed[i * 2 + 1]! - skin.rest[i * 2 + 1]!) * scale;
  }
}

function stepSkinBones(skin: SkinRuntime, dt: number) {
  const bones = skin.chain.bones.length;
  const steps = Math.max(1, Math.ceil(dt / 0.008));
  const h = dt / steps;
  const whip = skin.material === 'tail' ? 1 : skin.material === 'wing' ? 0.12 : skin.material === 'light' ? 0.45 : 0.16;
  const limit = isLongHairLayer(skin.layerId) ? 0.22 : skin.material === 'wing' ? 0.28 : 1.55;
  for (let step = 0; step < steps; step++) {
    for (let k = 0; k < bones; k++) {
      const tip = bones === 1 ? 1 : k / (bones - 1);
      const omegaN = Math.max(3.2, skin.omegaN[k] || 12);
      const zeta = skin.zeta[k] || 0.5;
      const parentErr = k === 0 ? 0 : skin.theta[k - 1]! - skin.targets[k - 1]!;
      const parentVel = k === 0 ? 0 : skin.vel[k - 1]!;
      const impulse = Math.min(1, Math.abs(parentVel) / 6) * whip;
      const follow = skin.material === 'wing' ? 0.62 : 0.24 + 0.16 * tip;
      const eq = skin.targets[k]! + parentErr * follow * (1 + 3 * impulse);
      const couple = (0.4 + 0.7 * tip) * omegaN * (0.2 + 1.65 * impulse);
      const accel = omegaN * omegaN * (eq - skin.theta[k]!) - 2 * zeta * omegaN * skin.vel[k]! + (parentVel - skin.vel[k]!) * couple;
      skin.vel[k]! += accel * h;
      skin.theta[k]! += skin.vel[k]! * h;
      if (skin.theta[k]! > limit) { skin.theta[k] = limit; if (skin.vel[k]! > 0) skin.vel[k]! *= -0.12; }
      if (skin.theta[k]! < -limit) { skin.theta[k] = -limit; if (skin.vel[k]! < 0) skin.vel[k]! *= -0.12; }
    }
  }
}

function driveHairMotion(
  skin: SkinRuntime,
  motionDt: number,
  happyBlend: number,
  sadBlend: number,
  headRot: number,
  headOmega: number,
) {
  const bones = skin.chain.bones.length;
  const drive = hairFollowDrive(skin.layerId);
  const pair = skinPairDrive(skin.layerId);
  const ampScale = 1 + happyBlend * 0.42 - sadBlend * 0.55;
  skin.phase += motionDt * (1.18 + happyBlend * 0.34 - sadBlend * 0.28) * drive.freqMul;
  const lag = (skin.follow.rot - headRot) * drive.lagGain;
  const waveAmp = drive.waveDeg * Math.PI / 180 * ampScale * pair.ampMul;
  const specLag = skin.spec.phaseLag > 0 ? skin.spec.phaseLag : 0.75;
  for (let k = 0; k < bones; k++) {
    const tip = bones === 1 ? 1 : k / (bones - 1);
    const share = hairWaveShare(tip);
    const wave = Math.sin(skin.phase + drive.phase - k * specLag);
    const drift = Math.sin(skin.phase * 0.61 + drive.phase * 1.3 - k * specLag * 0.85);
    const follow = lag * (k === 0 ? 0.03 : 0.2 + 0.8 * tip);
    const vel = -headOmega * drive.velGain * tip;
    skin.targets[k] = wave * waveAmp * (0.1 + 0.9 * share) + drift * waveAmp * 0.26 * share + follow + vel;
    skin.omegaN[k] = Math.max(3.4, drive.omegaN - tip * 1.35 + happyBlend * 0.7 - sadBlend * 0.9);
    skin.zeta[k] = Math.min(1.35, drive.zeta + tip * 0.05 + sadBlend * 0.12 - happyBlend * 0.05);
  }
}

function driveSkinMotion(
  skin: SkinRuntime,
  motionDt: number,
  happyBlend: number,
  sadBlend: number,
  ampDeg: number,
  breath: number,
  breathAmp: number,
) {
  if (isLongHairLayer(skin.layerId)) {
    driveHairMotion(skin, motionDt, happyBlend, sadBlend, skin.attachRot, 0);
    return;
  }
  const bones = skin.chain.bones.length;
  const pair = skinPairDrive(skin.layerId);
  const ampScale = 1 + happyBlend * 0.55 - sadBlend * 0.72;
  if (skin.material === 'wing') {
    const sign = wingLiftSign(skin.layerId);
    skin.phase += motionDt * (0.72 + happyBlend * 0.55);
    skin.wingFlap = Math.max(0, skin.wingFlap - motionDt * 1.35);
    const idleDeg = 3.1 + 2.6 * breath * breathAmp;
    const micro = Math.sin(skin.phase + pair.phase * 0.35) * 0.42 * pair.ampMul;
    const beat = happyBlend * Math.max(0, Math.sin(skin.phase * 2.15 + pair.phase * 0.2)) * 6.4;
    const flap = skin.wingFlap * (10.5 + 2.2 * happyBlend);
    const openDeg = Math.min(14, Math.max(0, (idleDeg + micro + beat + flap) * (1 - 0.22 * sadBlend) * pair.ampMul));
    skin.wingOpen = damp(skin.wingOpen, openDeg, motionDt || 0.016, 5.4);
    for (let k = 0; k < bones; k++) {
      const share = k === 0 ? 0.74 : k === 1 ? 0.16 : 0.1 / Math.max(1, bones - 2);
      const lag = k * 0.045;
      skin.targets[k] = sign * (skin.wingOpen - lag) * share * Math.PI / 180;
      skin.omegaN[k] = (k === 0 ? 9.2 : 6.4 - k * 0.25) - sadBlend * 1.1 + happyBlend * 0.8;
      skin.zeta[k] = Math.min(1.35, 0.86 + 0.08 * k + sadBlend * 0.12);
    }
    return;
  }
  if (skin.material === 'tail') {
    const omega = 2.4 + happyBlend * 4.4 - sadBlend * 1.55;
    skin.phase += omega * motionDt;
    const tailBias = -16 * sadBlend + 14 * happyBlend;
    const amp = ampDeg * Math.PI / 180 * ampScale;
    for (let k = 0; k < bones; k++) {
      const tip = bones === 1 ? 1 : k / (bones - 1);
      let waveAmp = amp * (0.92 + tip * 0.3);
      if (sadBlend > 0) {
        const sigh = (k >= Math.max(0, bones - 2) ? 0.3 : 0.05) * amp;
        waveAmp = waveAmp * (1 - sadBlend) + sigh * sadBlend;
      }
      const lag = skin.spec.phaseLag;
      const wave = Math.sin(skin.phase - k * lag);
      const wave2 = Math.sin(skin.phase * 2 + 0.7 - k * lag);
      skin.targets[k] = wave * waveAmp + wave2 * waveAmp * (0.1 + 0.1 * happyBlend);
    }
    skin.targets[0]! += -tailBias * Math.PI / 180;
    for (let k = 1; k < bones; k++) skin.targets[k]! += -0.16 * happyBlend * (0.35 + 0.16 * k);
    for (let k = 2; k < bones; k++) skin.targets[k]! += 0.34 * sadBlend * (k === bones - 1 ? 1.15 : 1);
    for (let k = 0; k < bones; k++) {
      const tip = bones === 1 ? 1 : k / (bones - 1);
      const idleW = 16 - tip * 2;
      const happyW = 19 - tip * 11;
      const sadW = 5.2;
      skin.omegaN[k] = idleW + (happyW - idleW) * happyBlend + (sadW - idleW) * sadBlend;
      const idleZ = 0.56;
      const happyZ = 0.24 + tip * 0.08;
      const sadZ = 1.2;
      skin.zeta[k] = Math.min(1.45, Math.max(0.16, idleZ + (happyZ - idleZ) * happyBlend + (sadZ - idleZ) * sadBlend));
    }
    return;
  }
  const heavy = skin.material === 'cloth' || skin.material === 'cape';
  const freqMul = (heavy ? 0.55 : 0.78) * pair.freqMul;
  const ampMul = (heavy ? (skin.material === 'cape' ? 0.42 : 0.38) : 0.62) * pair.ampMul;
  const omega = (2.4 + happyBlend * 4.4 - sadBlend * 1.55) * freqMul;
  skin.phase += omega * motionDt;
  const amp = ampDeg * Math.PI / 180 * ampScale * ampMul;
  for (let k = 0; k < bones; k++) {
    const tip = bones === 1 ? 1 : k / (bones - 1);
    const waveAmp = amp * (heavy ? 0.62 + tip * 0.28 : 0.78 + tip * 0.22);
    const lag = skin.spec.phaseLag * (heavy ? 0.55 : 0.85);
    const wave = Math.sin(skin.phase + pair.phase - k * lag);
    if (heavy) {
      const gust = Math.sin(skin.phase * 0.37 + 1.15 + pair.phase) * 0.42 + Math.sin(skin.phase * 0.19 + 2.4) * 0.28;
      skin.targets[k] = (wave * 0.78 + gust * 0.22) * waveAmp;
    } else {
      const drift = Math.sin(skin.phase * 0.63 + 0.9 + pair.phase * 1.4 - k * lag);
      skin.targets[k] = wave * waveAmp + drift * waveAmp * 0.28;
    }
  }
  for (let k = 0; k < bones; k++) {
    const tip = bones === 1 ? 1 : k / (bones - 1);
    if (heavy) {
      const idleW = 7.2 - tip * 1.1;
      const happyW = 8.4 - tip * 1.3;
      const sadW = 4.6;
      skin.omegaN[k] = idleW + (happyW - idleW) * happyBlend + (sadW - idleW) * sadBlend;
      skin.zeta[k] = Math.min(1.4, 0.94 + sadBlend * 0.18 - happyBlend * 0.08);
    } else {
      const idleW = 11.2 - tip * 1.6;
      const happyW = 13.1 - tip * 2.2;
      const sadW = 6.1;
      skin.omegaN[k] = idleW + (happyW - idleW) * happyBlend + (sadW - idleW) * sadBlend;
      skin.zeta[k] = Math.min(1.3, 0.64 + sadBlend * 0.22 - happyBlend * 0.08 + tip * 0.04);
    }
  }
}

async function loadRigUncached(id: string, asset: (file: string) => string): Promise<LoadedRig | null> {
  const folder = standeeRigFolder(id);
  try {
    const response = await fetch(asset(`${folder}/rig-meta.json`));
    if (!response.ok) return null;
    const meta = parseRigMeta(await response.json());
    const width = meta.canvas.width;
    const height = meta.canvas.height;
    const layers: LayerImage[] = [];
    for (const layer of [...meta.zOrder].sort((a, b) => a.z - b.z)) {
      const image = await loadImage(asset(`${folder}/${layer.file}`));
      if (image.naturalWidth !== width || image.naturalHeight !== height) throw new Error(layer.file);
      layers.push({ id: layer.id, file: layer.file, image });
    }
    const headLayer = layers.find(layer => layer.id === 'head') ?? layers[layers.length - 1]!;
    const diffs = headDiffFiles(headLayer.file);
    const optional = async (name: string) => {
      try {
        const image = await loadImage(asset(`${folder}/${name}`));
        if (image.naturalWidth !== width || image.naturalHeight !== height) return null;
        return image;
      } catch {
        return null;
      }
    };
    const skins = new Map<string, SkinRuntime>();
    const mists = new Map<string, MistRuntime>();
    for (const layer of layers) {
      const spec = boneChainFor(meta, layer.id);
      if (isMistLayer(layer.id)) {
        const root = spec?.joints?.[0];
        const tip = spec?.joints?.[spec.joints.length - 1];
        const anchor: [number, number] = root
          ? [Number(root[0]) / width, Number(root[1]) / height]
          : [0.5, 0.14];
        const flow: [number, number] = root && tip
          ? [Number(tip[0]) - Number(root[0]), Number(tip[1]) - Number(root[1])]
          : [1, -0.32];
        const flowLen = Math.hypot(flow[0], flow[1]) || 1;
        const drive = mistDrive(layer.id);
        mists.set(layer.id, {
          layerId: layer.id, phase: drive.phase, restPhase: drive.phase, freqMul: drive.freqMul, amp: drive.amp, gust: 0,
          anchor, flow: [flow[0] / flowLen, flow[1] / flowLen],
        });
        if (isLongHairLayer(layer.id) && spec?.joints?.length) {
          skins.set(layer.id, initSkin(layer.id, spec, layer.image, width, height));
        }
        continue;
      }
      if (spec?.joints?.length) skins.set(layer.id, initSkin(layer.id, spec, layer.image, width, height));
    }
    return {
      id, meta, width, height, layers,
      head: headLayer.image,
      half: await optional(diffs.half),
      talk: await optional(diffs.talk),
      blink: await optional(diffs.blink),
      skins, mists,
    };
  } catch {
    return null;
  }
}

export function loadStandeeRig(id: string, asset: (file: string) => string): Promise<LoadedRig | null> {
  const key = `${id}|${asset(`${standeeRigFolder(id)}/rig-meta.json`)}`;
  const cached = rigCache.get(key);
  if (cached) return cached;
  const pending = loadRigUncached(id, asset);
  rigCache.set(key, pending);
  return pending;
}

interface Pose {
  breath: number;
  breathAmp: number;
  headDy: number;
  headRot: number;
  droopY: number;
  leftRot: number;
  rightRot: number;
  earScaleX: number;
  earScaleY: number;
  mouth: [number, number, number];
  blink: number;
  mistTime: number;
  mistAmp: number;
  chestKick: number;
  hipKick: number;
}

interface RigPainter {
  readonly mode: 'webgl' | '2d';
  draw(pose: Pose, layout: Layout, skins: Map<string, SkinRuntime>): void;
  release(): void;
}

interface Layout {
  canvasW: number;
  canvasH: number;
  imgW: number;
  imgH: number;
  dx: number;
  dy: number;
}

function pivotPx(meta: RigMeta, key: string, width: number, height: number, fallback: [number, number]): [number, number] {
  const pivot = meta.pivots?.[key]?.pivot;
  if (!pivot) return fallback;
  return [pivot[0] * width, pivot[1] * height];
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || 'shader';
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

function createWebGLPainter(canvas: HTMLCanvasElement, rig: LoadedRig): RigPainter | null {
  const attrs = { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true } as const;
  const glContext = (canvas.getContext('webgl', attrs) ?? canvas.getContext('experimental-webgl', attrs)) as WebGLRenderingContext | null;
  if (!glContext) return null;
  const gl = glContext;
  const vsSource = `
attribute vec2 a_pos;
attribute vec2 a_uv;
uniform mat3 u_mvp;
uniform vec2 u_fb;
varying vec2 v_uv;
void main() {
  vec3 q = u_mvp * vec3(a_pos, 1.0);
  gl_Position = vec4(q.x / u_fb.x * 2.0 - 1.0, 1.0 - q.y / u_fb.y * 2.0, 0.0, 1.0);
  v_uv = a_uv;
}`;
  const singleSource = `
precision mediump float;
uniform sampler2D u_tex;
uniform float u_alpha;
varying vec2 v_uv;
void main() {
  gl_FragColor = texture2D(u_tex, v_uv) * u_alpha;
}`;
  const headSource = `
precision mediump float;
uniform sampler2D u_base;
uniform sampler2D u_half;
uniform sampler2D u_talk;
uniform sampler2D u_blink;
uniform vec4 u_w;
varying vec2 v_uv;
void main() {
  vec4 face = texture2D(u_base, v_uv) * u_w.x + texture2D(u_half, v_uv) * u_w.y + texture2D(u_talk, v_uv) * u_w.z;
  vec4 blink = texture2D(u_blink, v_uv) * u_w.w;
  gl_FragColor = blink + face * (1.0 - blink.a);
}`;
  const program = (fragment: string) => {
    const prog = gl.createProgram();
    if (!prog) throw new Error('program');
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, vsSource));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, fragment));
    gl.bindAttribLocation(prog, 0, 'a_pos');
    gl.bindAttribLocation(prog, 1, 'a_uv');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link');
    return prog;
  };
  const single = program(singleSource);
  const head = program(headSource);
  const mistSource = `
precision mediump float;
uniform sampler2D u_tex;
uniform float u_alpha;
uniform float u_time;
uniform float u_amp;
uniform float u_gust;
uniform vec2 u_anchor;
uniform vec2 u_flow;
varying vec2 v_uv;
float wave(vec2 p, float t) {
  return sin(p.x * 6.4 + p.y * 3.3 + t) * 0.52
    + sin(p.x * 11.8 - p.y * 7.1 + t * 1.31) * 0.31
    + sin(p.x * 18.6 + p.y * 12.4 - t * 0.77) * 0.17;
}
void main() {
  vec2 img = vec2(v_uv.x, 1.0 - v_uv.y);
  float dist = distance(img, u_anchor);
  float ramp = smoothstep(0.035, 0.26, dist);
  float n1 = wave(img, u_time);
  float n2 = wave(img * 1.73 + vec2(1.7, 0.9), u_time * 0.83 + 1.4);
  float n3 = wave(img * 2.45 - vec2(0.6, 1.8), u_time * 1.17 + 2.6);
  vec2 flow = normalize(u_flow);
  vec2 perp = vec2(-flow.y, flow.x);
  float travel = (n1 * 0.62 + n2 * 0.38) * (0.010 + 0.006 * u_gust) * u_amp * ramp;
  float sway = (n2 * 0.55 + n3 * 0.45) * 0.007 * u_amp * ramp;
  vec2 imgDisp = flow * travel + perp * sway;
  vec2 uv = v_uv + vec2(imgDisp.x, -imgDisp.y);
  vec4 color = texture2D(u_tex, uv);
  float tip = smoothstep(0.10, 0.30, dist);
  float density = 1.0 + tip * 0.07 * n1 * u_amp;
  gl_FragColor = color * u_alpha * density;
}`;
  const mist = program(mistSource);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const upload = (image: HTMLImageElement | null) => {
    const texture = gl.createTexture();
    if (!texture) throw new Error('texture');
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    return texture;
  };
  const textures = new Map<string, WebGLTexture>();
  for (const layer of rig.layers) textures.set(layer.id, upload(layer.image));
  const headTex = [upload(rig.head), upload(rig.half), upload(rig.talk), upload(rig.blink)];

  function mesh(cols: number, rows: number, bounds?: { x0: number; y0: number; x1: number; y1: number }) {
    const x0 = bounds ? bounds.x0 : 0;
    const y0 = bounds ? bounds.y0 : 0;
    const x1 = bounds ? bounds.x1 : rig.width;
    const y1 = bounds ? bounds.y1 : rig.height;
    const nx = cols + 1;
    const count = (cols + 1) * (rows + 1);
    const pos = new Float32Array(count * 2);
    const uv = new Float32Array(count * 2);
    let k = 0;
    for (let y = 0; y <= rows; y++) {
      for (let x = 0; x <= cols; x++) {
        const px = x0 + (x / cols) * (x1 - x0);
        const py = y0 + (y / rows) * (y1 - y0);
        pos[k] = px;
        pos[k + 1] = py;
        uv[k] = px / rig.width;
        uv[k + 1] = 1 - py / rig.height;
        k += 2;
      }
    }
    const idx = new Uint16Array(cols * rows * 6);
    let i = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const a = y * nx + x;
        const b = a + 1;
        const c = a + nx;
        const d = c + 1;
        idx[i++] = a; idx[i++] = c; idx[i++] = b;
        idx[i++] = b; idx[i++] = c; idx[i++] = d;
      }
    }
    const posBuf = gl.createBuffer();
    const uvBuf = gl.createBuffer();
    const idxBuf = gl.createBuffer();
    if (!posBuf || !uvBuf || !idxBuf) throw new Error('buffer');
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    return { pos, posBuf, uvBuf, idxBuf, count: idx.length, cols, rows };
  }

  const quad = mesh(1, 1);
  const body = mesh(24, 36);
  const skinMeshes = new Map<string, ReturnType<typeof mesh>>();
  for (const [id, skin] of rig.skins) {
    skinMeshes.set(id, mesh(skin.spec.mesh.cols, skin.spec.mesh.rows, skin.spec.mesh));
  }

  function viewMatrix(layout: Layout): Mat3 {
    const sx = layout.imgW / rig.width;
    const sy = layout.imgH / rig.height;
    return Float32Array.of(sx, 0, 0, 0, sy, 0, layout.dx, layout.dy, 1);
  }
  function bindMesh(item: ReturnType<typeof mesh>) {
    gl.bindBuffer(gl.ARRAY_BUFFER, item.posBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, item.uvBuf);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, item.idxBuf);
  }
  function drawSingle(texture: WebGLTexture, item: ReturnType<typeof mesh>, mvp: Mat3) {
    gl.useProgram(single);
    gl.uniformMatrix3fv(gl.getUniformLocation(single, 'u_mvp'), false, mvp);
    gl.uniform2f(gl.getUniformLocation(single, 'u_fb'), canvas.width, canvas.height);
    gl.uniform1f(gl.getUniformLocation(single, 'u_alpha'), 1);
    gl.uniform1i(gl.getUniformLocation(single, 'u_tex'), 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    bindMesh(item);
    gl.drawElements(gl.TRIANGLES, item.count, gl.UNSIGNED_SHORT, 0);
  }

  return {
    mode: 'webgl',
    draw(pose, layout, skins) {
      let k = 0;
      for (let y = 0; y <= body.rows; y++) {
        for (let x = 0; x <= body.cols; x++) {
          const point = deformBreath((x / body.cols) * rig.width, (y / body.rows) * rig.height, pose.breath, pose.breathAmp, rig.width, rig.height, pose.chestKick, pose.hipKick);
          body.pos[k++] = point.x;
          body.pos[k++] = point.y;
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, body.posBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, body.pos);
      for (const [id, skin] of skins) {
        const item = skinMeshes.get(id);
        if (!item || skin.deformed.length !== item.pos.length) continue;
        item.pos.set(skin.deformed);
        gl.bindBuffer(gl.ARRAY_BUFFER, item.posBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, item.pos);
      }
      const view = viewMatrix(layout);
      const [headPx, headPy] = pivotPx(rig.meta, 'head', rig.width, rig.height, [rig.width * 0.45, rig.height * 0.2]);
      const [earLx, earLy] = pivotPx(rig.meta, 'earLeft', rig.width, rig.height, [headPx, headPy]);
      const [earRx, earRy] = pivotPx(rig.meta, 'earRight', rig.width, rig.height, [headPx, headPy]);
      const headM = mul(translated(0, pose.headDy + pose.droopY), around(headPx, headPy, pose.headRot, 1, 1));
      const earLM = mul(headM, around(earLx, earLy, pose.leftRot, pose.earScaleX, pose.earScaleY));
      const earRM = mul(headM, around(earRx, earRy, pose.rightRot, pose.earScaleX, pose.earScaleY));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const layer of rig.layers) {
        const texture = textures.get(layer.id);
        if (!texture) continue;
        if (layer.id === 'head') {
          gl.useProgram(head);
          gl.uniformMatrix3fv(gl.getUniformLocation(head, 'u_mvp'), false, mul(view, headM));
          gl.uniform2f(gl.getUniformLocation(head, 'u_fb'), canvas.width, canvas.height);
          gl.uniform4f(gl.getUniformLocation(head, 'u_w'), pose.mouth[0], pose.mouth[1], pose.mouth[2], pose.blink);
          const names = ['u_base', 'u_half', 'u_talk', 'u_blink'];
          for (let i = 0; i < 4; i++) {
            gl.uniform1i(gl.getUniformLocation(head, names[i]!), i);
            gl.activeTexture(gl.TEXTURE0 + i);
            gl.bindTexture(gl.TEXTURE_2D, headTex[i]!);
          }
          bindMesh(quad);
          gl.drawElements(gl.TRIANGLES, quad.count, gl.UNSIGNED_SHORT, 0);
          continue;
        }
        const mistLayer = rig.mists.get(layer.id);
        if (mistLayer) {
          gl.useProgram(mist);
          gl.uniformMatrix3fv(gl.getUniformLocation(mist, 'u_mvp'), false, view);
          gl.uniform2f(gl.getUniformLocation(mist, 'u_fb'), canvas.width, canvas.height);
          gl.uniform1f(gl.getUniformLocation(mist, 'u_alpha'), 1);
          gl.uniform1f(gl.getUniformLocation(mist, 'u_time'), mistLayer.phase);
          gl.uniform1f(gl.getUniformLocation(mist, 'u_amp'), pose.mistAmp * mistLayer.amp);
          gl.uniform1f(gl.getUniformLocation(mist, 'u_gust'), mistLayer.gust);
          gl.uniform2f(gl.getUniformLocation(mist, 'u_anchor'), mistLayer.anchor[0], mistLayer.anchor[1]);
          gl.uniform2f(gl.getUniformLocation(mist, 'u_flow'), mistLayer.flow[0], mistLayer.flow[1]);
          gl.uniform1i(gl.getUniformLocation(mist, 'u_tex'), 0);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          const hairMesh = skinMeshes.get(layer.id);
          bindMesh(hairMesh ?? quad);
          gl.drawElements(gl.TRIANGLES, (hairMesh ?? quad).count, gl.UNSIGNED_SHORT, 0);
          continue;
        }
        const skinMesh = skinMeshes.get(layer.id);
        if (skinMesh) {
          drawSingle(texture, skinMesh, view);
          continue;
        }
        if (layer.id === 'body') {
          drawSingle(texture, body, view);
          continue;
        }
        const mvp = layer.id === 'earLeft' ? mul(view, earLM)
          : layer.id === 'earRight' ? mul(view, earRM)
          : layer.id === 'crownBack' ? mul(view, headM)
          : view;
        const mesh = layer.id === 'earLeft' || layer.id === 'earRight' || layer.id === 'crownBack' ? quad : body;
        drawSingle(texture, mesh, mvp);
      }
    },
    release() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

function createCanvasPainter(canvas: HTMLCanvasElement, rig: LoadedRig): RigPainter | null {
  const screen = canvas.getContext('2d', { alpha: true });
  if (!screen) return null;
  const scene = document.createElement('canvas');
  scene.width = rig.width;
  scene.height = rig.height;
  const face = document.createElement('canvas');
  face.width = rig.width;
  face.height = rig.height;
  const sceneContext = scene.getContext('2d');
  const faceContext = face.getContext('2d');
  if (!sceneContext || !faceContext) return null;
  const sceneCtx = sceneContext;
  const faceCtx = faceContext;
  for (const ctx of [sceneCtx, faceCtx, screen]) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }
  const images = new Map(rig.layers.map(layer => [layer.id, layer.image]));

  function paint(ctx: CanvasRenderingContext2D, image: HTMLImageElement, matrix: Mat3, alpha: number) {
    if (alpha <= 0.004) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.setTransform(matrix[0]!, matrix[1]!, matrix[3]!, matrix[4]!, matrix[6]!, matrix[7]!);
    ctx.drawImage(image, 0, 0, rig.width, rig.height);
    ctx.restore();
  }
  function drawBody(amount: number, amp: number, image = images.get('body'), chestKick = 0, hipKick = 0) {
    const bands = 72;
    const y0 = 170;
    const span = rig.height - y0;
    const cx = BREATH.chestX * rig.width;
    if (!image) return;
    for (let i = 0; i < bands; i++) {
      const top = y0 + (span * i) / bands;
      const bot = y0 + (span * (i + 1)) / bands;
      const mid = (top + bot) / 2;
      const left = deformBreath(cx - 120, mid, amount, amp, rig.width, rig.height, chestKick, hipKick);
      const right = deformBreath(cx + 120, mid, amount, amp, rig.width, rig.height, chestKick, hipKick);
      const center = deformBreath(cx, mid, amount, amp, rig.width, rig.height, chestKick, hipKick);
      const sx = (right.x - left.x) / 240;
      const dy = center.y - mid;
      sceneCtx.save();
      sceneCtx.beginPath();
      sceneCtx.rect(0, Math.min(top, top + dy) - 3, rig.width, bot - top + 8);
      sceneCtx.clip();
      sceneCtx.setTransform(sx, 0, 0, 1, cx - sx * cx, dy);
      sceneCtx.drawImage(image, 0, 0, rig.width, rig.height);
      sceneCtx.restore();
    }
  }
  function drawMappedTri(ctx: CanvasRenderingContext2D, image: HTMLImageElement, skin: SkinRuntime, i0: number, i1: number, i2: number) {
    const x0 = skin.rest[i0 * 2]!, y0 = skin.rest[i0 * 2 + 1]!;
    const x1 = skin.rest[i1 * 2]!, y1 = skin.rest[i1 * 2 + 1]!;
    const x2 = skin.rest[i2 * 2]!, y2 = skin.rest[i2 * 2 + 1]!;
    const dx0 = skin.deformed[i0 * 2]!, dy0 = skin.deformed[i0 * 2 + 1]!;
    const dx1 = skin.deformed[i1 * 2]!, dy1 = skin.deformed[i1 * 2 + 1]!;
    const dx2 = skin.deformed[i2 * 2]!, dy2 = skin.deformed[i2 * 2 + 1]!;
    const denom = x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1);
    if (Math.abs(denom) < 1e-3) return;
    const a = (dx0 * (y1 - y2) + dx1 * (y2 - y0) + dx2 * (y0 - y1)) / denom;
    const b = (dx0 * (x2 - x1) + dx1 * (x0 - x2) + dx2 * (x1 - x0)) / denom;
    const c = (dx0 * (x1 * y2 - x2 * y1) + dx1 * (x2 * y0 - x0 * y2) + dx2 * (x0 * y1 - x1 * y0)) / denom;
    const d = (dy0 * (y1 - y2) + dy1 * (y2 - y0) + dy2 * (y0 - y1)) / denom;
    const e = (dy0 * (x2 - x1) + dy1 * (x0 - x2) + dy2 * (x1 - x0)) / denom;
    const f = (dy0 * (x1 * y2 - x2 * y1) + dy1 * (x2 * y0 - x0 * y2) + dy2 * (x0 * y1 - x1 * y0)) / denom;
    const cx = (dx0 + dx1 + dx2) / 3, cy = (dy0 + dy1 + dy2) / 3;
    const grow = (x: number, y: number): [number, number] => {
      const vx = x - cx, vy = y - cy;
      const len = Math.hypot(vx, vy) || 1;
      return [x + vx / len * 0.6, y + vy / len * 0.6];
    };
    const p0 = grow(dx0, dy0), p1 = grow(dx1, dy1), p2 = grow(dx2, dy2);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.closePath();
    ctx.clip();
    ctx.transform(a, d, b, e, c, f);
    ctx.drawImage(image, 0, 0, rig.width, rig.height);
    ctx.restore();
  }
  function drawSkin(ctx: CanvasRenderingContext2D, skin: SkinRuntime, image: HTMLImageElement) {
    const cols = skin.spec.mesh.cols, rows = skin.spec.mesh.rows, nx = cols + 1;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (!skin.quads[row * cols + col]) continue;
        const a = row * nx + col;
        const b = a + 1;
        const c = a + nx;
        const d = c + 1;
        drawMappedTri(ctx, image, skin, a, c, b);
        drawMappedTri(ctx, image, skin, b, c, d);
      }
    }
  }

  return {
    mode: '2d',
    draw(pose, layout, skins) {
      const [headPx, headPy] = pivotPx(rig.meta, 'head', rig.width, rig.height, [rig.width * 0.45, rig.height * 0.2]);
      const [earLx, earLy] = pivotPx(rig.meta, 'earLeft', rig.width, rig.height, [headPx, headPy]);
      const [earRx, earRy] = pivotPx(rig.meta, 'earRight', rig.width, rig.height, [headPx, headPy]);
      const headM = mul(translated(0, pose.headDy + pose.droopY), around(headPx, headPy, pose.headRot, 1, 1));
      const earLM = mul(headM, around(earLx, earLy, pose.leftRot, pose.earScaleX, pose.earScaleY));
      const earRM = mul(headM, around(earRx, earRy, pose.rightRot, pose.earScaleX, pose.earScaleY));
      sceneCtx.setTransform(1, 0, 0, 1, 0, 0);
      sceneCtx.clearRect(0, 0, rig.width, rig.height);
      faceCtx.setTransform(1, 0, 0, 1, 0, 0);
      faceCtx.clearRect(0, 0, rig.width, rig.height);
      faceCtx.globalCompositeOperation = 'lighter';
      paint(faceCtx, rig.head, headM, pose.mouth[0]);
      if (rig.half) paint(faceCtx, rig.half, headM, pose.mouth[1]);
      if (rig.talk) paint(faceCtx, rig.talk, headM, pose.mouth[2]);
      faceCtx.globalCompositeOperation = 'source-over';
      if (rig.blink) paint(faceCtx, rig.blink, headM, pose.blink);
      let drewHead = false;
      for (const layer of rig.layers) {
        if (layer.id === 'head') {
          sceneCtx.setTransform(1, 0, 0, 1, 0, 0);
          sceneCtx.drawImage(face, 0, 0);
          drewHead = true;
          continue;
        }
        const skin = skins.get(layer.id);
        if (skin) {
          drawSkin(sceneCtx, skin, layer.image);
          continue;
        }
        if (rig.mists.has(layer.id)) {
          sceneCtx.setTransform(1, 0, 0, 1, 0, 0);
          sceneCtx.drawImage(layer.image, 0, 0);
          continue;
        }
        if (layer.id === 'body') {
          drawBody(pose.breath, pose.breathAmp, images.get('body'), pose.chestKick, pose.hipKick);
          continue;
        }
        if (layer.id === 'earLeft' || layer.id === 'earRight' || layer.id === 'crownBack') {
          const matrix = layer.id === 'earLeft' ? earLM
            : layer.id === 'earRight' ? earRM
            : headM;
          paint(sceneCtx, layer.image, matrix, 1);
        } else {
          drawBody(pose.breath, pose.breathAmp, layer.image, pose.chestKick, pose.hipKick);
        }
      }
      if (!drewHead) {
        sceneCtx.setTransform(1, 0, 0, 1, 0, 0);
        sceneCtx.drawImage(face, 0, 0);
      }
      screen.setTransform(1, 0, 0, 1, 0, 0);
      screen.clearRect(0, 0, canvas.width, canvas.height);
      screen.setTransform(layout.imgW / rig.width, 0, 0, layout.imgH / rig.height, layout.dx, layout.dy);
      screen.drawImage(scene, 0, 0);
    },
    release() {},
  };
}

export interface LayeredRigHandle {
  readonly mode: 'webgl' | '2d';
  readonly ready: boolean;
  readonly talksReady: boolean;
  readonly blinkReady: boolean;
  draw(paint: RigPaint, host: { base: HTMLImageElement; motion: HTMLElement }): boolean;
  /** Story scenes can pin a breathing mood. `null` returns to the plate expression. */
  setBreathEmotion(emotion: BreathEmotion | null): void;
  /** Pin breathing speed. `null` returns to the personality profile. */
  setBreathRate(rate: number | null): void;
  /** Pin breathing amplitude. `null` returns to the personality profile. */
  setBreathAmp(amp: number | null): void;
  breathState(): { phase: number; rate: number; amp: number; emotion: BreathEmotion };
  /** Hit-test a click on the padded standee canvas. A zone tap is consumed by the caller. */
  tapClient(clientX: number, clientY: number): boolean;
  hoverZone(clientX: number, clientY: number): TouchZone | null;
  sampleClient(zone: TouchZone): { x: number; y: number } | null;
  touchState(): { zone: TouchZone | null; combo: number; note: string; headRot: number; chest: number; hip: number };
  release(): void;
}

export function mountLayeredRig(host: {
  motion: HTMLElement;
  speak: HTMLElement;
  base: HTMLImageElement;
}, rig: LoadedRig): LayeredRigHandle {
  const canvas = document.createElement('canvas');
  canvas.className = 'avg-figure-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.speak.append(canvas);
  let painter: RigPainter | null = null;
  try { painter = createWebGLPainter(canvas, rig); } catch { painter = null; }
  let surface = canvas;
  if (!painter) {
    canvas.remove();
    surface = document.createElement('canvas');
    surface.className = 'avg-figure-canvas';
    surface.setAttribute('aria-hidden', 'true');
    host.speak.append(surface);
    painter = createCanvasPainter(surface, rig);
  }
  if (!painter) {
    surface.remove();
    return {
      mode: '2d', ready: false, talksReady: false, blinkReady: false,
      draw() { return false; },
      setBreathEmotion() {},
      setBreathRate() {},
      setBreathAmp() {},
      breathState() { return { phase: 0, rate: 1, amp: 0.5, emotion: 'calm' as const }; },
      tapClient() { return false; },
      hoverZone() { return null; },
      sampleClient() { return null; },
      touchState() { return { zone: null, combo: 0, note: '', headRot: 0, chest: 0, hip: 0 }; },
      release() {},
    };
  }

  let sadBlend = 0;
  let happyBlend = 0;
  let phaseA = 0;
  let phaseB = 1.2;
  let followLift = 0;
  let last = 0;
  let lastHeadRot = 0;
  let headOmega = 0;
  const breathRuntime: BreathRuntime = createBreathRuntime(rig.id);
  let pinnedEmotion: BreathEmotion | null = null;
  const touchRuntime: TouchRuntime = createTouchRuntime(rig.id);
  const hitImages: Record<string, HTMLImageElement> = {};
  for (const layer of rig.layers) hitImages[layer.id] = layer.image;
  const hitModel: HitModel = buildHitModel(rig.meta, hitImages, rig.width, rig.height);
  let pendingTouch: TouchImpulse | null = null;
  const earL = { x: 0, v: 0 };
  const earR = { x: 0, v: 0 };

  function stepEarSpring(spring: { x: number; v: number }, dt: number) {
    const omega = 16;
    const zeta = 0.7;
    const accel = -omega * omega * spring.x - 2 * zeta * omega * spring.v;
    spring.v += accel * dt;
    spring.x += spring.v * dt;
    if (spring.x > 0.55) { spring.x = 0.55; if (spring.v > 0) spring.v = 0; }
    if (spring.x < -0.55) { spring.x = -0.55; if (spring.v < 0) spring.v = 0; }
  }

  function artFromClient(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = surface.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return null;
    return paddedCanvasToArt(clientX, clientY, rect, rig.width, rig.height, BREATH_PAD_X, BREATH_PAD_Y);
  }

  function applyPendingTouch() {
    if (!pendingTouch) return;
    earL.v -= pendingTouch.ear;
    earR.v += pendingTouch.ear;
    if (pendingTouch.tail) {
      for (const skin of rig.skins.values()) if (skin.material === 'tail') {
        skin.vel[0] = (skin.vel[0] ?? 0) + pendingTouch.tail;
        if (skin.vel.length > 1) skin.vel[1] = (skin.vel[1] ?? 0) + pendingTouch.tail * 0.7;
      }
    }
    if (pendingTouch.wing) {
      for (const skin of rig.skins.values()) if (skin.material === 'wing') {
        skin.wingFlap = Math.max(skin.wingFlap, pendingTouch.wing);
      }
    }
    if (pendingTouch.cloth) {
      for (const skin of rig.skins.values()) {
        if (skin.material === 'cloth' || skin.material === 'cape' || skin.material === 'light' || skin.material === 'mist') {
          skin.vel[0] = (skin.vel[0] ?? 0) + pendingTouch.cloth * (skin.material === 'mist' ? 0.4 : 1);
        }
      }
      for (const mist of rig.mists.values()) mist.gust = Math.max(mist.gust, Math.min(1, pendingTouch.cloth / 8));
    }
    pendingTouch = null;
  }

  function size(): Layout | null {
    const w = host.base.clientWidth;
    const h = host.base.clientHeight;
    if (w < 2 || h < 2) return null;
    const cssW = w * (1 + BREATH_PAD_X * 2);
    const cssH = h * (1 + BREATH_PAD_Y);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pxW = Math.max(1, Math.round(cssW * dpr));
    const pxH = Math.max(1, Math.round(cssH * dpr));
    surface.style.width = `${cssW}px`;
    surface.style.height = `${cssH}px`;
    if (surface.width !== pxW || surface.height !== pxH) {
      surface.width = pxW;
      surface.height = pxH;
    }
    const imgW = pxW / (1 + BREATH_PAD_X * 2);
    const imgH = pxH / (1 + BREATH_PAD_Y);
    return { canvasW: pxW, canvasH: pxH, imgW, imgH, dx: (pxW - imgW) / 2, dy: pxH - imgH };
  }

  function poseOf(paint: RigPaint): Pose {
    const dt = Math.min(0.05, Math.max(0, paint.dt));
    const motionDt = paint.reducedMotion ? 0 : dt;
    sadBlend = damp(sadBlend, paint.mood === 'sad' ? 1 : 0, dt || 0.016, 5.5);
    happyBlend = damp(happyBlend, paint.mood === 'happy' ? 1 : 0, dt || 0.016, 5.5);
    phaseA += motionDt * (0.58 * (1 + 0.45 * happyBlend));
    phaseB += motionDt * (0.24 * (1 + 0.25 * happyBlend));
    const emotion = paint.breathEmotion ?? pinnedEmotion ?? breathEmotionFromExpression(paint.expression);
    stepTouchRuntime(touchRuntime, dt || 0.016);
    const boost = touchBreathBoost(touchRuntime);
    const breathTarget = resolveBreathTargets(rig.id, breathRuntime, emotion, paint.breathRate, paint.breathAmp);
    const stepped = stepBreathRuntime(
      breathRuntime, rig.id, dt || 0.016, motionDt, emotion,
      breathTarget.rate + boost.rate, breathTarget.amp + boost.amp,
    );
    const breath = paint.reducedMotion ? 0 : stepped.inhale;
    const breathAmp = paint.reducedMotion ? 0 : stepped.amp;
    const chestKick = touchRuntime.chest.x;
    const hipKick = touchRuntime.hip.x;
    const seamY = SEAM.y * rig.height;
    const seam = deformBreath(SEAM.x * rig.width, seamY, breath, breathAmp, rig.width, rig.height, chestKick, hipKick);
    const lift = Math.max(0, seamY - seam.y);
    followLift = paint.reducedMotion ? lift : damp(followLift, lift, dt || 0.016, 7);
    const lookRot = touchRuntime.headRot.x + touchRuntime.lean.x * 0.012;
    const lookDy = touchRuntime.headDy.x;
    const headDy = -followLift * (1 + 0.05 * (1 - sadBlend)) + lookDy;
    const sway = Math.sin(phaseA) * 0.72 + Math.sin(phaseB) * 0.28;
    const droop = (7 * Math.PI / 180) * sadBlend;
    const nod = Math.sin(breathRuntime.phase - 0.55) * (1.15 * Math.PI / 180) * breathAmp;
    const headRot = (paint.reducedMotion ? droop : sway * (TILT_DEG * Math.PI / 180) + droop + nod * (1 - sadBlend * 0.4)) + lookRot;
    const droopY = 8 * sadBlend;
    const headDyTotal = headDy + droopY;
    const stepDt = dt || 0.016;
    headOmega = paint.reducedMotion ? 0 : (headRot - lastHeadRot) / stepDt;
    lastHeadRot = headRot;
    const [headPx, headPy] = pivotPx(rig.meta, 'head', rig.width, rig.height, [rig.width * 0.45, rig.height * 0.2]);
    for (const skin of rig.skins.values()) {
      if (isLongHairLayer(skin.layerId)) {
        const drive = hairFollowDrive(skin.layerId);
        skin.attachRot = headRot;
        skin.attachDy = headDyTotal;
        skin.attachPx = headPx;
        skin.attachPy = headPy;
        if (paint.reducedMotion) {
          skin.follow.rot = headRot;
          skin.follow.dy = headDyTotal;
          skin.follow.rotVel = 0;
          skin.follow.dyVel = 0;
          skin.follow.ready = true;
        } else {
          stepHairFollow(skin.follow, headRot, headDyTotal, stepDt, drive.omegaN, drive.zeta);
        }
        driveHairMotion(skin, motionDt, happyBlend, sadBlend, headRot, headOmega);
      } else {
        driveSkinMotion(skin, motionDt, happyBlend, sadBlend, TAIL_DEG, breath, breathAmp);
      }
      if (paint.reducedMotion) {
        skin.theta.fill(0);
        skin.vel.fill(0);
        skin.wingOpen = 0;
        skin.wingFlap = 0;
      } else stepSkinBones(skin, stepDt);
    }
    applyPendingTouch();
    for (const skin of rig.skins.values()) {
      if (paint.reducedMotion && (skin.vel.some(value => Math.abs(value) > 0.001) || skin.wingFlap > 0.001)) {
        stepSkinBones(skin, stepDt);
      }
      deformSkin(skin, rig.width, rig.height);
    }
    const mistAmp = paint.reducedMotion ? 0 : 1 + happyBlend * 0.28 - sadBlend * 0.35;
    for (const mist of rig.mists.values()) {
      mist.phase += motionDt * (0.55 + happyBlend * 0.22) * mist.freqMul;
      mist.gust = Math.max(0, mist.gust - motionDt * 1.1);
      if (paint.reducedMotion && mist.gust <= 0) {
        mist.phase = mist.restPhase;
        mist.gust = 0;
      }
    }
    const talking = paint.talks.some(weight => weight > 0.12) || paint.closed < 0.82;
    const mouthBase: [number, number, number] = paint.talks.length > 1
      ? [paint.closed, paint.talks[0] ?? 0, paint.talks[paint.talks.length - 1] ?? 0]
      : [paint.closed, 0, paint.talks[0] ?? 0];
    const mouth = applyTouchMouth(mouthBase, talking, touchRuntime);
    const touchBlink = touchRuntime.blink ? 1 : 0;
    if (touchRuntime.blink) touchRuntime.blink = false;
    stepEarSpring(earL, stepDt);
    stepEarSpring(earR, stepDt);
    const flickL = paint.reducedMotion ? 0 : paint.earLeft;
    const flickR = paint.reducedMotion ? 0 : paint.earRight;
    const perk = PERK_DEG * happyBlend;
    const leftRot = ((-AIRPLANE_DEG * sadBlend) - perk) * Math.PI / 180 + flickL * 0.22 + earL.x;
    const rightRot = ((AIRPLANE_DEG * sadBlend) + perk) * Math.PI / 180 + flickR * -0.22 + earR.x;
    return {
      breath, breathAmp, headDy, headRot, droopY, leftRot, rightRot,
      earScaleX: 1 + 0.055 * sadBlend,
      earScaleY: 1 - 0.08 * sadBlend,
      mouth, blink: Math.max(paint.blink, touchBlink), mistTime: 0, mistAmp,
      chestKick, hipKick,
    };
  }

  return {
    mode: painter.mode,
    ready: true,
    talksReady: Boolean(rig.half || rig.talk),
    blinkReady: Boolean(rig.blink),
    draw(paint, view) {
      const layout = size();
      if (!layout || view.base.hidden || !view.base.complete) {
        view.motion.classList.remove('is-drawn');
        return false;
      }
      last = performance.now();
      painter!.draw(poseOf(paint), layout, rig.skins);
      view.motion.classList.add('is-drawn');
      view.motion.dataset.rig = rig.id;
      view.motion.dataset.renderer = painter!.mode;
      view.motion.dataset.breathRate = breathRuntime.rate.toFixed(3);
      view.motion.dataset.breathAmp = breathRuntime.amp.toFixed(3);
      view.motion.dataset.breathEmotion = breathRuntime.emotion;
      if (touchRuntime.zone) {
        view.motion.dataset.touchZone = touchRuntime.zone;
        view.motion.dataset.touchCombo = String(touchRuntime.combo);
      }
      (view.motion as HTMLElement & {
        avgTouch?: {
          zones: () => TouchZone[];
          sample: (zone: TouchZone) => { x: number; y: number } | null;
          state: () => ReturnType<LayeredRigHandle['touchState']>;
        };
      }).avgTouch = {
        zones: () => hitModel.zones.slice(),
        sample: zone => {
          const point = hitModel.sample(zone);
          if (!point) return null;
          const rect = surface.getBoundingClientRect();
          if (rect.width < 2 || rect.height < 2) return null;
          return artToPaddedCanvas(rect, rig.width, rig.height, BREATH_PAD_X, BREATH_PAD_Y, point.x, point.y);
        },
        state: () => ({
          zone: touchRuntime.zone,
          combo: touchRuntime.combo,
          note: touchRuntime.note,
          headRot: touchRuntime.headRot.x,
          chest: touchRuntime.chest.x,
          hip: touchRuntime.hip.x,
        }),
      };
      return true;
    },
    setBreathEmotion(emotion) { pinnedEmotion = emotion; },
    setBreathRate(rate) { breathRuntime.overrideRate = rate; },
    setBreathAmp(amp) { breathRuntime.overrideAmp = amp; },
    breathState() {
      return {
        phase: breathRuntime.phase,
        rate: breathRuntime.rate,
        amp: breathRuntime.amp,
        emotion: breathRuntime.emotion,
      };
    },
    tapClient(clientX, clientY) {
      const art = artFromClient(clientX, clientY);
      if (!art) return false;
      const zone = hitModel.hit(art.x, art.y);
      if (!zone) return false;
      pendingTouch = applyTouchTap(touchRuntime, zone);
      return Boolean(pendingTouch);
    },
    hoverZone(clientX, clientY) {
      const art = artFromClient(clientX, clientY);
      return art ? hitModel.hit(art.x, art.y) : null;
    },
    sampleClient(zone) {
      const point = hitModel.sample(zone);
      if (!point) return null;
      const rect = surface.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return null;
      return artToPaddedCanvas(rect, rig.width, rig.height, BREATH_PAD_X, BREATH_PAD_Y, point.x, point.y);
    },
    touchState() {
      return {
        zone: touchRuntime.zone,
        combo: touchRuntime.combo,
        note: touchRuntime.note,
        headRot: touchRuntime.headRot.x,
        chest: touchRuntime.chest.x,
        hip: touchRuntime.hip.x,
      };
    },
    release() {
      painter?.release();
      surface.remove();
      host.motion.classList.remove('is-drawn');
      delete host.motion.dataset.rig;
      delete host.motion.dataset.renderer;
      delete host.motion.dataset.breathRate;
      delete host.motion.dataset.breathAmp;
      delete host.motion.dataset.breathEmotion;
      delete host.motion.dataset.touchZone;
      delete host.motion.dataset.touchCombo;
      delete (host.motion as HTMLElement & { avgTouch?: unknown }).avgTouch;
    },
  };
}
