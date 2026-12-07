import { PROTAGONIST } from './story';

/** Single-character surnames. Quiet and ordinary, in the same world as 沈照微. */
export const SURNAMES = [...'沈顾陆谢江苏叶林宋周吴陈郑韩秦梁温裴崔许方程蔡蒋孟尹乔阮纪晏岑容霍穆卫姚唐冯邓曹彭潘魏姜范石谭廖邹熊贺龚段钱汤邵汪戴夏钟田董袁于余杜丁薛傅阎雷'] as const;

/**
 * Given names. Most are two characters; a short tail is one character.
 * Literary and quiet. No martial titles, no jokes, no celebrity names.
 */
export const GIVEN_NAMES = [
  '照微', '晚宁', '清和', '疏桐', '听澜', '怀瑾', '予安', '知夏', '澄意', '念初',
  '清越', '书白', '听雨', '怀远', '知微', '疏星', '静澜', '予白', '晚晴', '清嘉',
  '怀素', '听潮', '澄明', '安歌', '书迟', '望川', '清芷', '怀月', '知秋', '照水',
  '静好', '予澄', '晚枫', '清欢', '怀霜', '听风', '疏竹', '念微', '安然', '望舒',
  '予舟', '晚照', '清商', '怀川', '知白', '疏影', '静川', '晚舟', '清漪', '怀微',
  '照澜', '安迟', '书澜', '予晴', '清露', '怀宁', '照宁', '疏月', '安白', '望微',
  '晚白', '清川', '知露', '安澜', '书宁', '予微', '晚澜', '怀舟', '清迟', '照澄',
  '疏安', '望桐', '晚微', '清宁', '怀露', '知舟', '照迟', '听雪', '疏帘', '怀玉',
  '清晏', '予欢', '晚吟', '知还', '照林', '静宜', '书言', '清婉', '怀真', '听松',
  '疏朗', '予归', '晚禾', '澄心', '安之', '清韵', '念舟', '书禾', '望安', '予松',
  '宁', '晚', '微', '澄', '迟', '舟', '澜', '安', '桐', '舒', '初', '禾',
] as const;

/** In-game NPC speakers. A roll must not land on one of these. */
export const NPC_NAMES = [
  '卢坎', '门赫特', '康拉德', '卢希安', '哈伦', '涅里翁', '不知火', '弗约恩', '维斯珀', '阿扎尔',
  '丝络', '奥辛', '阿斯特里翁', '紫绎', '贺拉斯', '皮拉利斯', '塞莱斯特', '卡穆伊', '凯尔', '科斯莫斯',
] as const;

/** English sources and the previous Chinese names. Never rolled, never shown as a generated name. */
const BLOCKED_ALIASES = [
  'Lucan', 'Menkhet', 'Konrad', 'Lucien', 'Harlan', 'Nerion', 'Shiranui', 'Fjorn', 'Vesper', 'Azar',
  'Orihime', 'Oisín', 'Oisin', 'Asterion', 'Violet', 'Horace', 'Pyralis', 'Céleste', 'Celeste', 'Kamui', 'Cael', 'Aion', 'Kosmos',
  '阿澈', '临沙', '柯霁', '柯雊', '柯隰', '柯隘', '洛白', '赫秋', '潮生', '白绛', '霜峤', '暮衡', '烬川',
  '青角', '金砺', '枢', '珀炎', '夜歌', '霆川', '陨衡', '归衡',
  '吕西安', '希拉努伊', '奥里希梅', '薇奥莱特', '艾翁', '雅努斯', '阿南刻',
];

export const RESERVED_NAMES = new Set<string>([PROTAGONIST, ...NPC_NAMES, ...BLOCKED_ALIASES]);

function pick<T>(list: readonly T[], random: () => number): T {
  return list[Math.min(list.length - 1, Math.floor(random() * list.length))]!;
}

/** Surname plus a given name. Never the default, an NPC, or `avoid`. */
export function rollPlayerName(random: () => number = Math.random, avoid = ''): string {
  const blocked = new Set(RESERVED_NAMES);
  if (avoid) blocked.add(avoid);
  for (let attempt = 0; attempt < 48; attempt += 1) {
    const name = `${pick(SURNAMES, random)}${pick(GIVEN_NAMES, random)}`;
    if (!blocked.has(name)) return name;
  }
  for (const surname of SURNAMES) {
    for (const given of GIVEN_NAMES) {
      const name = `${surname}${given}`;
      if (!blocked.has(name)) return name;
    }
  }
  return '顾晚宁';
}
