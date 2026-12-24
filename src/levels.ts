import { lakeBossConfig, MAX_ENEMIES, type BossConfig } from './boss';
import { LevelAttack, type AttackPattern } from './level-attacks';
import type { EnemyMotion } from './enemies';
import { faceProtection, monsterFaceProtection, type FaceArtwork } from './faces';
import type { GameOptions } from './engine';
import type { SpriteSheet } from './render-enemies';

/** L12 and L20 monster standing portraits, plus their review previews. */
const TACHIE_L12_L20 = new Set([
  '12-monster', '12-monster-ninety', '12-monster-perfect',
  '20-monster', '20-monster-ninety', '20-monster-perfect',
]);

/** Standing portraits replaced in fix round 2, plus their review previews. */
const FIX_R2_TACHIE = new Set([
  '2-monster-perfect',
  '11-monster-perfect',
  '14-monster-perfect',
  '19-monster-perfect',
]);

/** Standing portraits replaced in fix round 1, plus their review previews. */
const FIX_R1_TACHIE = new Set([
  '1-monster-ninety', '1-monster-perfect',
  '2-monster-ninety',
  '3-human', '3-monster', '3-monster-perfect',
  '5-monster-perfect',
  '7-monster-ninety', '7-monster-perfect',
  '9-monster-ninety',
  '11-monster-ninety',
  '13-monster', '13-monster-ninety',
  '15-monster-ninety', '15-monster-perfect',
  '16-human', '16-monster',
  '17-monster', '17-monster-ninety', '17-monster-perfect',
  '19-monster', '19-monster-ninety',
]);

function tachieL12L20(file: string): boolean {
  const master = /^review\/tachie\/(.+)\.webp$/.exec(file);
  if (master) return TACHIE_L12_L20.has(master[1]);
  const preview = /^review\/previews\/(\d+)-tachie-(.+)\.webp$/.exec(file);
  return preview !== null && TACHIE_L12_L20.has(`${preview[1]}-${preview[2]}`);
}

function fixR2Tachie(file: string): boolean {
  const master = /^review\/tachie\/(.+)\.webp$/.exec(file);
  if (master) return FIX_R2_TACHIE.has(master[1]);
  const preview = /^review\/previews\/(\d+)-tachie-(.+)\.webp$/.exec(file);
  return preview !== null && FIX_R2_TACHIE.has(`${preview[1]}-${preview[2]}`);
}

function fixR1Tachie(file: string): boolean {
  const master = /^review\/tachie\/(.+)\.webp$/.exec(file);
  if (master) return FIX_R1_TACHIE.has(master[1]);
  const preview = /^review\/previews\/(\d+)-tachie-(.+)\.webp$/.exec(file);
  return preview !== null && FIX_R1_TACHIE.has(`${preview[1]}-${preview[2]}`);
}

/** AVG cutouts use the current alpha-mask revision, independent of plates. */
function avgReviewCutout(file: string): boolean {
  return /^review\/cutouts\/\d+-.+\.webp$/.test(file)
    || /^review\/previews\/\d+-cutout-.+\.webp$/.test(file);
}

/** Completed background plates and their previews. */
function avgReviewBackground(file: string): boolean {
  return /^review\/(?:backgrounds|previews)\/\d+-bg-(?:clear|boss)\.webp$/.test(file);
}

/** Cache key for artwork shared by the game and the review gallery. */
export function artworkRevision(file: string): string {
  if (file === 'review/cutouts/protagonist.webp') return '?v=avg-protagonist-1';
  if (/^review\/expressions\/\d+-(?:human|monster)(?:-ninety)?-mood-(?:soft|shy|warm|tense)\.webp$/.test(file)) return '?v=avg-expression-1';
  if (/^review\/expressions\/[a-z0-9-]+-(?:talk(?:-[a-z0-9]+)?|blink)\.webp$/.test(file)) return '?v=avg-diff-1';
  if (/^review\/(?:cutouts\/(?:17-monster(?:-ninety|-perfect)?|19-monster(?:-perfect)?)|previews\/(?:17-cutout-monster(?:-ninety|-perfect)?|19-cutout-monster(?:-perfect)?))\.webp$/.test(file)) return '?v=avg-cutout-r3';
  if (avgReviewCutout(file)) return '?v=avg-cutout-r2';
  if (avgReviewBackground(file)) return '?v=avg-bg-180';
  if (tachieL12L20(file)) return '?v=tachie-l12-l20';
  if (fixR2Tachie(file)) return '?v=fix-r2';
  if (fixR1Tachie(file)) return '?v=fix-r1';
  if (/^(?:levels\/(?:1[1-9]|20)\/alpha-v1|monster\/(?:1[1-9]|20))\/(?:mask\.png|(?:portrait-)?sealed\.webp)$/.test(file))
    return '?v=alpha-detail-2';
  if (/^monster\/(?:1[1-9]|20)\//.test(file) || /^review\/previews\/(?:8|10|1[1-9]|20)-[^-]+-monster\.webp$/.test(file))
    return '?v=phase2-final';
  if (file === 'levels/13/perfect-v1/perfect.webp' || file === 'review/previews/13-perfect-human.webp')
    return '?v=2';
  if (/^review\/previews\/(?:1[1-9]|20)-(?:restored|ninety|perfect)-human\.webp$/.test(file))
    return '?v=phase2-v26';
  if (/^levels\/(?:11|1[3-9]|20)\/v2\//.test(file) || /^review\/previews\/(?:11|1[3-9]|20)-[^-]+-human\.webp$/.test(file))
    return '?v=r9';
  if (/^review\/tachie\/[1-5]-human-(?:ninety|perfect)\.webp$/.test(file)
    || /^review\/previews\/[1-5]-tachie-human-(?:ninety|perfect)\.webp$/.test(file))
    return '?v=outfit-1';
  if (/^review\/tachie\/(?:[6-9]|1[0-5])-human-(?:ninety|perfect)\.webp$/.test(file)
    || /^review\/previews\/(?:[6-9]|1[0-5])-tachie-human-(?:ninety|perfect)\.webp$/.test(file))
    return '?v=outfit-2';
  if (/^review\/tachie\/(?:1[6-9]|20)-human-(?:ninety|perfect)\.webp$/.test(file)
    || /^review\/previews\/(?:1[6-9]|20)-tachie-human-(?:ninety|perfect)\.webp$/.test(file))
    return '?v=outfit-3';
  if (/^review\/tachie\/[1-5]-monster-(?:ninety|perfect)\.webp$/.test(file)
    || /^review\/previews\/[1-5]-tachie-monster-(?:ninety|perfect)\.webp$/.test(file))
    return '?v=outfit-m1';
  if (/^review\/tachie\/(?:[6-9]|1[0-9]|20)-monster-(?:ninety|perfect)\.webp$/.test(file)
    || /^review\/previews\/(?:[6-9]|1[0-9]|20)-tachie-monster-(?:ninety|perfect)\.webp$/.test(file))
    return '?v=outfit-m2';
  if (/^cg\/1\/(?:meet|gift|hidden)-(?:human|monster)(?:-2)?\.webp$/.test(file)
    || /^review\/previews\/1-cg-(?:meet|gift|hidden)-(?:human|monster)(?:-2)?\.webp$/.test(file))
    return '?v=cg-1';
  return '';
}

export interface Squad {
  straight: number;
  orbit: number;
  zigzag: number;
}

export interface LevelDef {
  id: number;
  difficulty: string;
  tactic: string;
  enemyMotion?: EnemyMotion;
  attackPattern?: AttackPattern;
  theme: string;
  title: string;
  restored: FaceArtwork;
  sealed: string;
  mask: string;
  /** File stem in public/audio/, without extension. Opus is preferred, mp3 is the fallback. */
  music: string;
  portraitSealed: string;
  portraitRescued: string;
  /** Every tier uses the same 1536 × 1024 canvas. */
  rewardNinety: string;
  rewardPerfect: string;
  /** Three straight-moving looks, then the orbiter, the zigzag, and the boss. */
  names: { straight: [string, string, string]; orbit: string; zigzag: string; boss: string };
  sprites: SpriteSheet;
  /** Multiplier on the level-1 enemy speeds. 1 leaves them untouched. */
  enemySpeed: number;
  bossSpeed: number;
  squad: Squad;
  /** Multipliers on the base reinforcement interval (4 seconds) and speed (8). */
  reinforceInterval: number;
  reinforceSpeed: number;
  /** UI accent for this level. Chrome stays the same; only this tint changes. */
  accent: string;
}

const sheet = (dir: string, files: [string, string, string, string, string, string]): SpriteSheet => ({
  mist: `${dir}/${files[0]}`,
  thorn: `${dir}/${files[1]}`,
  ghost: `${dir}/${files[2]}`,
  spore: `${dir}/${files[3]}`,
  crow: `${dir}/${files[4]}`,
  tree: `${dir}/${files[5]}`,
});

export const LEVELS: LevelDef[] = [
  {
    difficulty: '入门', tactic: '小怪匀速巡游；首领十字与 X 交替，残血改为八向散射。看清空隙再出线。',
    id: 1, theme: '狼人', title: '第一关 · 月下封林',
    restored: 'levels/1/v10/restored.webp', sealed: 'levels/1/v10/sealed.webp', mask: 'levels/1/v10/mask.png', music: 'moonlit-grove',
    portraitSealed: 'levels/1/v10/portrait-sealed.webp', portraitRescued: 'levels/1/v10/portrait.webp',
    rewardNinety: 'levels/1/v10/ninety.webp', rewardPerfect: 'levels/1/v20/perfect.webp',
    names: { straight: ['腐风', '灰孢', '咒鸦'], orbit: '荆蚀', zigzag: '残魂', boss: '蚀根' },
    sprites: { ...sheet('levels/1/v3', ['mist.webp', 'thorn.webp', 'ghost.webp', 'spore.webp', 'crow.webp', 'boss.webp']), tree: 'sprites/boss_shigen.png', turn: ['crow'] },
    enemySpeed: 1, bossSpeed: 1, squad: { straight: 2, orbit: 2, zigzag: 2 }, reinforceInterval: 1.5, reinforceSpeed: 1,
    accent: '#c5d4e6',
  },
  {
    difficulty: '进阶', tactic: '小怪匀速巡游；首领瞄准扇射。预警出现后侧移，趁发射间隔圈地。',
    enemyMotion: { straight: 'steady', period: 2.8, orbitRate: 0.5, zigzagInterval: 1.1, zigzagAngle: Math.PI / 3 }, attackPattern: 'sand',
    id: 2, theme: '木乃伊', title: '第二关 · 沙漠神殿',
    restored: 'levels/2/v11/restored.webp', sealed: 'levels/2/v11/sealed.webp', mask: 'levels/2/v11/mask.png', music: 'desert-temple',
    portraitSealed: 'levels/2/v11/portrait-sealed.webp', portraitRescued: 'levels/2/v11/portrait.webp',
    rewardNinety: 'levels/2/v11/ninety.webp', rewardPerfect: 'levels/2/v15/perfect.webp',
    names: { straight: ['流沙', '缠布', '豺影'], orbit: '圣甲', zigzag: '罐灵', boss: '沙傀王' },
    sprites: sheet('levels/2', ['enemy_liusha.png', 'enemy_shengjia.png', 'enemy_guanling.png', 'enemy_chanbu.png', 'enemy_chaiying.png', 'boss_shakuiwang.png']),
    enemySpeed: 1.05, bossSpeed: 1.04, squad: { straight: 3, orbit: 2, zigzag: 2 }, reinforceInterval: 1.375, reinforceSpeed: 1.05,
    accent: '#e0c27a',
  },
  {
    difficulty: '挑战', tactic: '小怪匀速巡游，定时直角转向；电弧每轮旋转，残血六向齐射。避免长时间停在旧空隙。',
    enemyMotion: { straight: 'corner', period: 1.1, orbitRate: 1.4, zigzagInterval: 0.48, zigzagAngle: Math.PI / 2 }, attackPattern: 'storm',
    id: 3, theme: '弗兰肯斯坦', title: '第三关 · 雷雨实验室',
    restored: 'levels/3/v8/restored.webp', sealed: 'levels/3/v8/sealed.webp', mask: 'levels/3/v8/mask.png', music: 'storm-lab',
    portraitSealed: 'levels/3/portrait_sealed.png', portraitRescued: 'levels/3/portrait_rescued.png',
    rewardNinety: 'levels/3/v10/ninety.webp', rewardPerfect: 'levels/3/v14/perfect.webp',
    names: { straight: ['电弧', '齿轮魂', '雷鼠'], orbit: '缝偶', zigzag: '酸雾', boss: '狂电塔' },
    sprites: sheet('levels/3', ['enemy_dianhu.png', 'enemy_fengou.png', 'enemy_suanwu.png', 'enemy_chilunhun.png', 'enemy_leishu.png', 'boss_kuangdianta.png']),
    enemySpeed: 1.1, bossSpeed: 1.08, squad: { straight: 3, orbit: 3, zigzag: 2 }, reinforceInterval: 1.25, reinforceSpeed: 1.1,
    accent: '#2ed3c6',
  },
  {
    difficulty: '高难', tactic: '小怪匀速沿弧线游走；双翼弹幕夹击预警方向两侧。辨认中央通道，短线分次圈地。',
    enemyMotion: { straight: 'curve', period: 2.4, orbitRate: 1.15, zigzagInterval: 0.6, zigzagAngle: Math.PI * 0.55 }, attackPattern: 'rose',
    id: 4, theme: '吸血鬼', title: '第四关 · 玫瑰古堡',
    restored: 'levels/4/v9/restored.webp', sealed: 'levels/4/v10/sealed.webp', mask: 'levels/4/v10/mask.png', music: 'rose-waltz',
    portraitSealed: 'levels/4/v10/portrait-sealed.webp', portraitRescued: 'levels/4/v10/portrait.webp',
    rewardNinety: 'levels/4/v10/ninety.webp', rewardPerfect: 'levels/4/v18/perfect.webp',
    names: { straight: ['血蝠', '棘玫瑰', '棺鸦'], orbit: '红雾', zigzag: '镜影', boss: '血月石像' },
    sprites: { ...sheet('levels/4/v3', ['mist.webp', 'thorn.webp', 'ghost.webp', 'spore.webp', 'crow.webp', 'boss.webp']), tree: 'levels/4/boss_xueyueshixiang.png' },
    enemySpeed: 1.15, bossSpeed: 1.12, squad: { straight: 3, orbit: 3, zigzag: 3 }, reinforceInterval: 1.125, reinforceSpeed: 1.15,
    accent: '#e25b78',
  },
  {
    difficulty: '高阶', tactic: '小怪频繁冲锋；首领环射留下旋转缺口，残血加速。先找缺口，再趁间隔画线。',
    enemyMotion: { straight: 'surge', period: 1.6, orbitRate: 1.65, zigzagInterval: 0.42, zigzagAngle: Math.PI * 0.45 }, attackPattern: 'hunt',
    id: 5, theme: '无头骑士', title: '第五关 · 秋夜南瓜谷',
    restored: 'levels/5/v8/restored.webp', sealed: 'levels/5/v8/sealed.webp', mask: 'levels/5/v8/mask.png', music: 'autumn-ride-suno-v1',
    portraitSealed: 'levels/5/portrait_sealed.png', portraitRescued: 'levels/5/portrait_rescued.png',
    rewardNinety: 'levels/5/v10/ninety.webp', rewardPerfect: 'levels/5/v18/perfect.webp',
    names: { straight: ['鬼火', '铁蹄', '断缰'], orbit: '南瓜灵', zigzag: '落叶旋', boss: '秋猎魔骑' },
    sprites: sheet('levels/5', ['enemy_guihuo.png', 'enemy_nangualing.png', 'enemy_luoyexuan.png', 'enemy_tieti.png', 'enemy_duanjiang.png', 'boss_qiuliemoqi.png']),
    enemySpeed: 1.2, bossSpeed: 1.16, squad: { straight: 4, orbit: 3, zigzag: 3 }, reinforceInterval: 1, reinforceSpeed: 1.2,
    accent: '#f08a3c',
  },
  {
    id: 6, theme: '海妖', title: '第六关 · 沉潮王庭', difficulty: '深海',
    tactic: '小怪沿潮汐弧线游走；首领快慢双潮错位扩散。先避快潮，别急着穿过慢潮。', attackPattern: 'tide',
    enemyMotion: { straight: 'curve', period: 3.2, orbitRate: 0.65, zigzagInterval: 0.8, zigzagAngle: 1.1 },
    restored: 'levels/6/v7/restored.webp', sealed: 'levels/6/v7/sealed.webp', mask: 'levels/6/v3/mask.png', music: 'sunken-court-suno-v1',
    portraitSealed: 'levels/6/v7/portrait-sealed.webp', portraitRescued: 'levels/6/v7/portrait.webp',
    rewardNinety: 'levels/6/v12/ninety.webp', rewardPerfect: 'levels/6/v16/perfect.webp',
    names: { straight: ['潮沫', '礁刺', '溺影'], orbit: '涡灵', zigzag: '暗鳐', boss: '渊潮巨螺' },
    sprites: sheet('levels/6/v2', ['mist.webp', 'thorn.webp', 'ghost.webp', 'spore.webp', 'crow.webp', 'boss.webp']),
    enemySpeed: 1.24, bossSpeed: 1.2, squad: { straight: 5, orbit: 4, zigzag: 4 }, reinforceInterval: 0.7, reinforceSpeed: 1.22, accent: '#55d9df',
  },
  {
    id: 7, theme: '狐妖', title: '第七关 · 狐火神社', difficulty: '幻术',
    tactic: '小怪定时折返；首领朝三个方向释放狐火扇。预警后侧移，注意身后折返的小怪。', attackPattern: 'fox',
    enemyMotion: { straight: 'reverse', period: 1.9, orbitRate: 1.35, zigzagInterval: 0.5, zigzagAngle: 1.4 },
    restored: 'levels/7/v11/restored.webp', sealed: 'levels/7/v11/sealed.webp', mask: 'levels/7/v11/mask.png', music: 'fox-shrine-suno-v1',
    portraitSealed: 'levels/7/v11/portrait-sealed.webp', portraitRescued: 'levels/7/v11/portrait.webp',
    rewardNinety: 'levels/7/v12/ninety.webp', rewardPerfect: 'levels/7/v24/perfect.webp',
    names: { straight: ['纸符', '灯妖', '狐焰'], orbit: '铃灵', zigzag: '面影', boss: '九灯妖镜' },
    sprites: sheet('levels/7/v2', ['mist.webp', 'thorn.webp', 'ghost.webp', 'spore.webp', 'crow.webp', 'boss.webp']),
    enemySpeed: 1.28, bossSpeed: 1.23, squad: { straight: 5, orbit: 4, zigzag: 5 }, reinforceInterval: 0.67, reinforceSpeed: 1.24, accent: '#f3b87b',
  },
  {
    id: 8, theme: '冰霜巨人', title: '第八关 · 极光冰座', difficulty: '严寒',
    tactic: '小怪走冰面直角路线；首领交替水平与竖直冰晶排射。沿本轮开放方向移动。', attackPattern: 'frost',
    enemyMotion: { straight: 'corner', period: 0.95, orbitRate: 0.7, zigzagInterval: 0.85, zigzagAngle: 1.57 },
    restored: 'levels/8/v3/restored.webp', sealed: 'levels/8/v3/sealed.webp', mask: 'levels/8/v3/mask.png', music: 'aurora-throne-suno-v1',
    portraitSealed: 'levels/8/v3/portrait-sealed.webp', portraitRescued: 'levels/8/v3/portrait.webp',
    rewardNinety: 'levels/8/v12/ninety.webp', rewardPerfect: 'levels/8/v19/perfect.webp',
    names: { straight: ['冰棱', '雪魄', '霜狼'], orbit: '冰环', zigzag: '裂晶', boss: '永冻方碑' },
    sprites: sheet('levels/8/v2', ['mist.webp', 'thorn.webp', 'ghost.webp', 'spore.webp', 'crow.webp', 'boss.webp']),
    enemySpeed: 1.32, bossSpeed: 1.26, squad: { straight: 5, orbit: 5, zigzag: 5 }, reinforceInterval: 0.64, reinforceSpeed: 1.26, accent: '#89cdff',
  },
  {
    id: 9, theme: '石像鬼', title: '第九关 · 暮钟圣城', difficulty: '险境',
    tactic: '小怪巡行后突然折返；首领四翼石羽逐轮旋转。观察翼间通道，避免贪长线。', attackPattern: 'gargoyle',
    enemyMotion: { straight: 'reverse', period: 1.4, orbitRate: 1.75, zigzagInterval: 0.46, zigzagAngle: 1.4 },
    restored: 'levels/9/v3/restored.webp', sealed: 'levels/9/v3/sealed.webp', mask: 'levels/9/v3/mask.png', music: 'dusk-belfry-suno-v1',
    portraitSealed: 'levels/9/v3/portrait-sealed.webp', portraitRescued: 'levels/9/v3/portrait.webp',
    rewardNinety: 'levels/9/v12/ninety.webp', rewardPerfect: 'levels/9/v15/perfect.webp',
    names: { straight: ['碎翼', '钟尘', '石鸦'], orbit: '铜环', zigzag: '影像', boss: '暮钟石卫' },
    sprites: sheet('levels/9/v2', ['mist.webp', 'thorn.webp', 'ghost.webp', 'spore.webp', 'crow.webp', 'boss.webp']),
    enemySpeed: 1.36, bossSpeed: 1.29, squad: { straight: 6, orbit: 5, zigzag: 5 }, reinforceInterval: 0.61, reinforceSpeed: 1.28, accent: '#b8a4eb',
  },
  {
    id: 10, theme: '炎魔', title: '第十关 · 熔冠终庭', difficulty: '卷一终章',
    tactic: '金色箭头指向小怪即将冲锋的方向。沿箭头侧面出线，留意首领的缺口火环和双向扇射。', attackPattern: 'inferno',
    enemyMotion: { straight: 'windup', period: 2.8, orbitRate: 1.8, zigzagInterval: 0.4, zigzagAngle: 1.5 },
    restored: 'levels/10/v3/restored.webp', sealed: 'levels/10/v3/sealed.webp', mask: 'levels/10/v3/mask.png', music: 'ember-crown-suno-v1',
    portraitSealed: 'levels/10/v3/portrait-sealed.webp', portraitRescued: 'levels/10/v3/portrait.webp',
    rewardNinety: 'levels/10/v12/ninety.webp', rewardPerfect: 'levels/10/v18/perfect.webp',
    names: { straight: ['烬火', '熔爪', '焰鸦'], orbit: '火环', zigzag: '灰魂', boss: '熔冠魔像' },
    sprites: sheet('levels/10/v2', ['mist.webp', 'thorn.webp', 'ghost.webp', 'spore.webp', 'crow.webp', 'boss.webp']),
    enemySpeed: 1.4, bossSpeed: 1.32, squad: { straight: 6, orbit: 6, zigzag: 5 }, reinforceInterval: 0.58, reinforceSpeed: 1.3, accent: '#ff805a',
  },
  ...campaignAfterTen(),
];

/** Phase two: completion plates and their matching character masks. */
function campaignAfterTen(): LevelDef[] {
  const themes = [
    ['蜘蛛妖', '蛛丝绣楼', '丝絮', '茧蛛', '绣纹', '络灯', '梭影', '绣楼蛛君', '#c45b6a', '小怪沿弧线游走；首领快慢双潮错位。先避快潮，再短线圈地。', 'silk-tower'],
    ['鹿人', '翠角神林', '翠芽', '苔羊', '角叶', '藤环', '飘籽', '翠角神麋', '#7dcea0', '小怪巡行后突然折返；首领四翼弹幕逐轮旋转。避免贪长线。', 'jade-forest'],
    ['牛头人', '金沙斗场', '沙蝎', '盔虫', '角砾', '沙轮', '刃蜥', '金沙牛魔', '#e0a15a', '小怪走直角路线；首领交替横竖排射。沿本轮开放方向移动。', 'golden-arena'],
    ['蛇妖', '紫藤画舫', '藤鳞', '莲蝰', '紫绶', '花环', '涟蛇', '紫藤蟒君', '#9b6bb5', '小怪定时折返；首领朝三个方向释放扇射。预警后侧移。', 'wisteria-boat'],
    ['机心造物', '钟械秘阁', '钥蛾', '铜蝉', '齿鼠', '摆轮', '游丝', '自鸣机兽', '#d4a574', '金色箭头预告小怪的冲锋方向。趁它冲过后画线，留意首领交替的缺口环射和双向扇射。', 'clockwork-archive'],
    ['龙裔', '琥珀龙窟', '蜜蜥', '珀虫', '脂蛹', '珀环', '翅蝎', '琥珀龙君', '#c4843a', '小怪沿弧线游走；首领快慢双潮错位。别急着穿过慢潮。', 'amber-cave'],
    ['歌剧魅影', '月蚀歌剧院', '谱灵', '烛泪', '金面具', '声环', '幕影', '月蚀魅兽', '#8b3a4a', '小怪定时折返；首领三向扇射。注意身后折返的小怪。', 'eclipse-opera'],
    ['雷兽', '雷纹天城', '雷蝌', '云鳞', '纹螺', '雷轮', '闪貂', '雷兽魁', '#7ec8e3', '小怪走直角路线；首领横竖排射交替。沿开放方向短线推进。', 'thunder-citadel'],
    ['堕星看守', '星陨神座', '陨屑', '星茧', '晶蛾', '轨环', '坠梭', '堕星兽卫', '#b9a0ff', '小怪巡行后折返；首领四翼弹幕旋转。观察翼间通道。', 'fallen-star'],
    ['封门主宰', '万象封门', '门钉', '封条', '钥齿', '门环', '隙楔', '封门兽首', '#e6d39a', '先避开金色箭头指向的冲锋路线，再从首领环射的缺口推进。下一轮留意双向扇射。', 'myriad-gate'],
  ] as const;
  const numbers = ['十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十'];
  const tide = { straight: 'curve', period: 3, orbitRate: 0.7, zigzagInterval: 0.78, zigzagAngle: 1.1 } as const;
  const fox = { straight: 'reverse', period: 1.7, orbitRate: 1.4, zigzagInterval: 0.48, zigzagAngle: 1.4 } as const;
  const frost = { straight: 'corner', period: 0.9, orbitRate: 0.75, zigzagInterval: 0.8, zigzagAngle: 1.57 } as const;
  const gargoyle = { straight: 'reverse', period: 1.3, orbitRate: 1.8, zigzagInterval: 0.44, zigzagAngle: 1.4 } as const;
  const inferno = { straight: 'windup', period: 2.8, orbitRate: 1.85, zigzagInterval: 0.38, zigzagAngle: 1.5 } as const;
  const combat = {
    '蜘蛛妖': { attack: 'tide', motion: tide },
    '鹿人': { attack: 'gargoyle', motion: gargoyle },
    '牛头人': { attack: 'frost', motion: frost },
    '蛇妖': { attack: 'fox', motion: fox },
    '机心造物': { attack: 'inferno', motion: inferno },
    '龙裔': { attack: 'tide', motion: tide },
    '歌剧魅影': { attack: 'fox', motion: fox },
    '雷兽': { attack: 'frost', motion: frost },
    '堕星看守': { attack: 'gargoyle', motion: gargoyle },
    '封门主宰': { attack: 'inferno', motion: inferno },
  } as const;
  // The music stem sits on the theme row, so swapping two themes also swaps their tracks.
  return themes.map((row, index) => {
    const id = 11 + index;
    const total = id + 7;
    const straight = Math.ceil(total / 3);
    const orbit = Math.ceil((total - straight) / 2);
    const zigzag = total - straight - orbit;
    const step = id - 10;
    const dir = `levels/${id}/v2`;
    const completionVersion = id === 17 ? 'scene-v2' : 'scene-v1';
    return {
      id, theme: row[0], title: `第${numbers[index]}关 · ${row[1]}`,
      difficulty: id <= 12 ? '入章' : id <= 15 ? '高难' : id <= 17 ? '深域' : id <= 19 ? '险境' : '终章',
      tactic: row[9], attackPattern: combat[row[0]].attack, enemyMotion: combat[row[0]].motion,
      restored: `levels/${id}/${completionVersion}/restored.webp` as FaceArtwork, sealed: `levels/${id}/alpha-v1/sealed.webp`, mask: `levels/${id}/alpha-v1/mask.png`, music: row[10],
      portraitSealed: `levels/${id}/alpha-v1/portrait-sealed.webp`, portraitRescued: `levels/${id}/alpha-v1/portrait.webp`,
      rewardNinety: `levels/${id}/${id === 20 ? 'full-v5' : id >= 18 ? 'full-v4' : 'full-v3'}/ninety.webp`, rewardPerfect: `levels/${id}/${id === 20 ? 'perfect-v4' : id === 17 ? 'perfect-v3' : [16, 18].includes(id) ? 'perfect-v2' : 'perfect-v1'}/perfect.webp`,
      names: { straight: [row[2], row[3], row[4]], orbit: row[5], zigzag: row[6], boss: row[7] },
      sprites: sheet(`levels/${id}/v2`, ['mist.webp', 'thorn.webp', 'ghost.webp', 'spore.webp', 'crow.webp', 'boss.webp']),
      enemySpeed: Math.round((1.4 + step * 0.03) * 100) / 100,
      bossSpeed: Math.round((1.32 + step * 0.02) * 100) / 100,
      squad: { straight, orbit, zigzag },
      reinforceInterval: Math.round((0.58 - step * 0.02) * 100) / 100,
      reinforceSpeed: Math.round((1.3 + step * 0.02) * 100) / 100,
      accent: row[8],
    } satisfies LevelDef;
  });
}

/** Menu subtitle for the level list. Kept beside the catalog so the count stays obvious. */
export const CAMPAIGN_MENU_NOTE = '二十章 · 每章两关，另有隐藏关';

export const levelById = (id: number) => LEVELS.find(level => level.id === id) ?? LEVELS[0];

export type StageSlot = 'meet' | 'gift' | 'hidden';

export interface StageDef extends LevelDef {
  /** Playable stage id, 1–60. Chapter art and combat still key off `chapterId`. */
  id: number;
  chapterId: number;
  slot: StageSlot;
  chapterTitle: string;
  /** Temporary CG placeholder: restored / ninety / perfect plates, including monster form. */
  cg: string;
  cgMonster: string;
}

const SLOT_ORDER: readonly StageSlot[] = ['meet', 'gift', 'hidden'];
const SLOT_LABEL: Record<StageSlot, string> = { meet: '初见', gift: '临别赠物', hidden: '隐藏' };
const CHAPTER_NUMBERS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十'];

export function chapterNumberLabel(chapterId: number): string {
  return CHAPTER_NUMBERS[chapterId - 1] ?? String(chapterId);
}

export function stageIdOf(chapterId: number, slot: StageSlot): number {
  return (chapterId - 1) * 3 + SLOT_ORDER.indexOf(slot) + 1;
}

export function chapterIdOf(stageId: number): number {
  return Math.min(LEVELS.length, Math.max(1, Math.ceil(stageId / 3)));
}

function cgFor(chapter: LevelDef, slot: StageSlot): { cg: string; cgMonster: string } {
  const art = slot === 'meet' ? 'restored' : slot === 'gift' ? 'ninety' : 'perfect';
  const human = slot === 'meet' ? chapter.restored : slot === 'gift' ? chapter.rewardNinety : chapter.rewardPerfect;
  return { cg: human, cgMonster: `monster/${chapter.id}/${art}.webp` };
}

/** Sixty playable stages: two main encounters and one hidden stage in each chapter. */
export const STAGES: StageDef[] = LEVELS.flatMap(chapter => SLOT_ORDER.map(slot => {
  const place = chapter.title.replace(/^第.+?关 · /, '');
  const cg = cgFor(chapter, slot);
  return {
    ...chapter,
    id: stageIdOf(chapter.id, slot),
    chapterId: chapter.id,
    slot,
    chapterTitle: chapter.title,
    title: `第${chapterNumberLabel(chapter.id)}章 · ${SLOT_LABEL[slot]} · ${place}`,
    ...cg,
  };
}));

export const MAIN_STAGES = STAGES.filter(stage => stage.slot !== 'hidden');
export const stageById = (id: number) => STAGES.find(stage => stage.id === id) ?? STAGES[0];
export const chapterCombatId = (level: { id: number; chapterId?: number }) => level.chapterId ?? level.id;

/** Early levels retain their starting population cap through every boss phase. */
export function bossConfigFor(level: LevelDef): BossConfig {
  const chapterId = chapterCombatId(level);
  const early = chapterId <= 5;
  const count = level.squad.straight + level.squad.orbit + level.squad.zigzag;
  return {
    maxHealth: lakeBossConfig.maxHealth,
    jumpDuration: lakeBossConfig.jumpDuration,
    phases: lakeBossConfig.phases?.map((phase, stage) => ({
      ...phase,
      createAttack: level.attackPattern ? () => new LevelAttack(level.attackPattern!, stage) : phase.createAttack,
      reinforcements: phase.reinforcements ? {
        ...phase.reinforcements,
        targetCount: Math.min(MAX_ENEMIES, early ? count : stage === 2 ? 13 + chapterId : 8 + chapterId),
        batchSize: early ? 1 : phase.reinforcements.batchSize,
        interval: phase.reinforcements.interval * level.reinforceInterval,
        speed: phase.reinforcements.speed * level.reinforceSpeed,
      } : undefined,
    })),
  };
}

/** Shared by the page and simulation tests, including restart and next-level. */
export function gameOptionsFor(level: LevelDef, monster = false): GameOptions {
  const chapterId = chapterCombatId(level);
  return { opening: true, openingFace: monster ? monsterFaceProtection(chapterId) : faceProtection(level.restored), bossConfig: bossConfigFor(level), squad: level.squad,
    speedScale: level.enemySpeed, bossSpeedScale: level.bossSpeed, enemyMotion: level.enemyMotion, powerUps: true };
}

export interface LevelProgress { unlocked: number; cleared: number[] }
const KEY = 'linkblock.fenglin.levels';

const uniqueSorted = (ids: readonly number[]) => [...new Set(ids)].sort((a, b) => a - b);

/** Hidden stages open only after both main stages of that chapter are cleared. */
export function hiddenUnlocked(progress: LevelProgress, chapterId: number): boolean {
  return progress.cleared.includes(stageIdOf(chapterId, 'meet')) && progress.cleared.includes(stageIdOf(chapterId, 'gift'));
}

export function stageAvailable(progress: LevelProgress, stageId: number): boolean {
  const stage = STAGES.find(item => item.id === stageId);
  if (!stage) return false;
  if (stage.slot === 'hidden') return hiddenUnlocked(progress, stage.chapterId);
  return stage.id <= progress.unlocked || progress.cleared.includes(stage.id);
}

export function nextMainStage(stageId: number): number | undefined {
  const stage = STAGES.find(item => item.id === stageId);
  if (!stage || stage.slot === 'hidden') return undefined;
  if (stage.slot === 'meet') return stageIdOf(stage.chapterId, 'gift');
  if (stage.chapterId >= LEVELS.length) return undefined;
  return stageIdOf(stage.chapterId + 1, 'meet');
}

export function chapterMainCleared(progress: LevelProgress, chapterId: number): boolean {
  return hiddenUnlocked(progress, chapterId);
}

export function clearedChapterCount(progress: LevelProgress): number {
  return LEVELS.filter(chapter => chapterMainCleared(progress, chapter.id)).length;
}

function migrateLegacyClears(parsed: { version?: number; unlocked?: unknown; cleared?: unknown }, storage: Pick<Storage, 'getItem'> | undefined): { unlockedChapter: number; clearedChapters: number[] } {
  const unlocked = Math.round(Number(parsed.unlocked));
  let available = Number.isFinite(unlocked) ? Math.min(LEVELS.length, Math.max(1, unlocked)) : 1;
  let cleared: number[] = [];
  if (parsed.version === 2 || parsed.version === 3) {
    if (Array.isArray(parsed.cleared)) {
      const saved = parsed.cleared;
      cleared = LEVELS.map(level => level.id).filter(id => id <= available && saved.includes(id));
    }
  } else if (parsed.version === undefined) {
    try {
      const rewards = JSON.parse(storage?.getItem('linkblock.fenglin.codex') ?? 'null');
      cleared = LEVELS.filter(level => level.id <= 5 && (level.id < available || level.id === 5 && available >= 5)
        && (level.id === 1 ? rewards?.clear === true : rewards?.levels?.[level.id]?.clear === true)).map(level => level.id);
    } catch { /* Keep available levels even if old gallery data is corrupt. */ }
  }
  available = Math.max(available, Math.min(LEVELS.length, Math.max(0, ...cleared) + 1));
  return { unlockedChapter: available, clearedChapters: cleared };
}

function stagesFromLegacyChapters(clearedChapters: readonly number[], unlockedChapter: number): LevelProgress {
  const cleared = clearedChapters.flatMap(chapterId => [stageIdOf(chapterId, 'meet'), stageIdOf(chapterId, 'gift')]);
  const unlocked = stageIdOf(Math.min(LEVELS.length, Math.max(1, unlockedChapter)), 'meet');
  return { unlocked, cleared: uniqueSorted(cleared) };
}

function sanitizeStageProgress(unlockedRaw: unknown, clearedRaw: unknown): LevelProgress {
  const unlocked = Math.round(Number(unlockedRaw));
  const available = Number.isFinite(unlocked) ? Math.min(MAIN_STAGES.at(-1)!.id, Math.max(1, unlocked)) : 1;
  const cleared = Array.isArray(clearedRaw)
    ? uniqueSorted(clearedRaw.map(Number).filter(id => STAGES.some(stage => stage.id === id)))
    : [];
  let next = available;
  for (const id of cleared) {
    const follow = nextMainStage(id);
    if (follow) next = Math.max(next, follow);
  }
  if (!STAGES.some(stage => stage.id === next && stage.slot !== 'hidden')) next = 1;
  return { unlocked: next, cleared };
}

export function readLevelProgress(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): LevelProgress {
  const empty = (): LevelProgress => ({ unlocked: 1, cleared: [] });
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw);
    if (parsed.version === 4) return sanitizeStageProgress(parsed.unlocked, parsed.cleared);
    const legacy = migrateLegacyClears(parsed, storage);
    if (!Number.isFinite(Math.round(Number(parsed.unlocked))) && parsed.version !== undefined) return empty();
    return stagesFromLegacyChapters(legacy.clearedChapters, legacy.unlockedChapter);
  } catch {
    return empty();
  }
}

export function writeLevelProgress(progress: LevelProgress, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage) {
  try { storage?.setItem(KEY, JSON.stringify({ version: 4, unlocked: progress.unlocked, cleared: progress.cleared })); } catch { /* Private mode can reject storage. */ }
}

/** Only a completed run records a seal. Opening the first stage is not a completion. */
export function noteClear(progress: LevelProgress, stageId: number): LevelProgress {
  const stage = STAGES.find(item => item.id === stageId);
  if (!stage) return progress;
  const cleared = uniqueSorted([...progress.cleared, stageId]);
  const follow = nextMainStage(stageId);
  const unlocked = follow ? Math.max(progress.unlocked, follow) : progress.unlocked;
  return { unlocked, cleared };
}
