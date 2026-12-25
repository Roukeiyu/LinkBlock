import { build } from 'esbuild';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageDimensions } from './image-dimensions.mjs';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bundle = await build({ entryPoints: [resolve(root, 'src/levels.ts')], bundle: true,
  platform: 'node', format: 'esm', write: false });
const { LEVELS } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const errors = [];
for (const level of LEVELS) {
  const contour = JSON.parse(readFileSync(resolve(root, 'art/monster-masks', `${level.id}.json`), 'utf8'));
  const digest = file => createHash('sha256').update(readFileSync(resolve(root, file))).digest('hex');
  if (contour.source !== `art/review/monster-forms/${level.id}.png` || digest(contour.source) !== contour.source_sha256)
    errors.push(`Level ${level.id}: monster source changed; review its independent mask`);
  if (contour.version !== 2 || digest(contour.matte) !== contour.matte_sha256)
    errors.push(`Level ${level.id}: monster extracted matte does not match its reviewed source`);
  if (level.id >= 11) {
    const human = JSON.parse(readFileSync(resolve(root, 'art/phase-two-masks', `${level.id}.json`), 'utf8'));
    if (human.source !== level.restored || digest(`public/${human.source}`) !== human.source_sha256 || digest(human.matte) !== human.matte_sha256)
      errors.push(`Level ${level.id}: human artwork or reviewed matte changed`);
    if (digest(`public/${level.mask}`) !== human.matte_sha256 || contour.mask_sha256 !== contour.matte_sha256)
      errors.push(`Level ${level.id}: gameplay masks must preserve the full reviewed grayscale mattes`);
    for (const [file, hash] of Object.entries(human.files)) {
      if (digest(`public/levels/${level.id}/alpha-v1/${file}`) !== hash)
        errors.push(`Level ${level.id}: ${file} does not match its reviewed human matte`);
    }
  }
  for (const [file, hash] of [['mask.png', contour.mask_sha256], ['sealed.webp', contour.sealed_sha256], ['portrait-sealed.webp', contour.portrait_sealed_sha256]]) {
    if (digest(`public/monster/${level.id}/${file}`) !== hash)
      errors.push(`Level ${level.id}: ${file} does not match its reviewed matte; rebuild monster masks and seals together`);
  }
  for (const key of ['restored', 'rewardNinety', 'rewardPerfect', 'sealed', 'mask']) {
    const file = level[key];
    if (!file) { errors.push(`Level ${level.id}: missing ${key}`); continue; }
    const { width, height } = imageDimensions(resolve(root, 'public', file));
    if (width !== 1536 || height !== 1024) errors.push(`${file}: ${width} × ${height}; expected 1536 × 1024`);
  }
  for (const key of ['restored', 'ninety', 'perfect', 'sealed', 'mask']) {
    const file = `monster/${level.id}/${key}.${key === 'mask' ? 'png' : 'webp'}`;
    const { width, height } = imageDimensions(resolve(root, 'public', file));
    if (width !== 1536 || height !== 1024) errors.push(`${file}: ${width} × ${height}; expected 1536 × 1024`);
  }
  for (const file of [level.mask, `monster/${level.id}/mask.png`]) {
    const { data } = await sharp(resolve(root, 'public', file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let character = 0, background = 0, partial = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 0 && data[i] < 255) partial++;
      if (data[i + 3] > 127 && Math.max(data[i], data[i + 1], data[i + 2]) > 127) character++;
      else background++;
    }
    if (level.id >= 11 && !partial) errors.push(`${file}: expected graduated edge coverage`);
    if (!character || !background) errors.push(`${file}: mask must contain both character and background`);
  }
}
const cgRoot = resolve(root, 'public/cg');
if (existsSync(cgRoot)) {
  for (const chapter of readdirSync(cgRoot).filter(name => /^\d+$/.test(name)).sort((a, b) => Number(a) - Number(b))) {
    const folder = resolve(cgRoot, chapter);
    for (const name of readdirSync(folder).filter(file => /^[a-z0-9]+-monster(?:-diff)?\.webp$/.test(file)).sort()) {
      const file = `cg/${chapter}/${name}`;
      const { width, height } = imageDimensions(resolve(root, 'public', file));
      if (width !== 1600 || height !== 1200) errors.push(`${file}: ${width} × ${height}; expected 1600 × 1200`);
    }
  }
}
if (errors.length) throw new Error(`Artwork canvas mismatch:\n${errors.join('\n')}`);
console.log(`Artwork canvases and character masks checked for all ${LEVELS.length} levels in both forms.`);
