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

/**
 * Foreign and invented-fantasy names rendered as Chinese 音译, the same
 * construction as NPC speaker labels. `name` is what the dice shows.
 * `source` is the Latin-script original, tracked the same way NPC sources
 * are tracked: it is blocked, and it is never shown as a generated name.
 * Display forms stay out of the reserved set so they can be rolled.
 *
 * Two preferred entries were replaced. Soren would have displayed as 索伦,
 * the usual Chinese name of Sauron. Kyrion / 基里翁 is a neighbor of 涅里翁.
 * Signy and Philemon keep the same 音译 construction.
 */
export const TRANSLITERATED_NAMES = [
  { name: '奥尔登', source: 'Alden' },
  { name: '布赖尔', source: 'Briar' },
  { name: '卡西安', source: 'Cassian' },
  { name: '德尔菲娜', source: 'Delphine' },
  { name: '伊万德', source: 'Evander' },
  { name: '芬里克', source: 'Fenric' },
  { name: '伊索尔德', source: 'Isolde' },
  { name: '约伦', source: 'Jorun' },
  { name: '利奥拉', source: 'Liora' },
  { name: '梅利斯', source: 'Maelis' },
  { name: '昆兰', source: 'Quinlan' },
  { name: '拉维娜', source: 'Ravena' },
  { name: '西格妮', source: 'Signy' },
  { name: '塔姆辛', source: 'Tamsin' },
  { name: '乌尔里希', source: 'Ulrich' },
  { name: '瓦伦', source: 'Valen' },
  { name: '泽菲尔', source: 'Zephyr' },
  { name: '安雯', source: 'Anwen' },
  { name: '埃洛温', source: 'Elowen' },
  { name: '伊德里斯', source: 'Idris' },
  { name: '基兰', source: 'Kieran' },
  { name: '利安德', source: 'Leander' },
  { name: '奥迪尔', source: 'Odile' },
  { name: '鲁纳尔', source: 'Runar' },
  { name: '塞隆', source: 'Theron' },
  { name: '瑞恩', source: 'Wren' },
  { name: '埃尔里克', source: 'Aelric' },
  { name: '布琳雅', source: 'Brynja' },
  { name: '赛伦', source: 'Cyren' },
  { name: '艾尔丽丝', source: 'Eirlys' },
  { name: '菲利蒙', source: 'Philemon' },
  { name: '米蕾尔', source: 'Mirelle' },
  { name: '妮萨', source: 'Nyssa' },
  { name: '奎隆', source: 'Quillon' },
  { name: '维雷尔', source: 'Virel' },
  { name: '威斯坦', source: 'Wystan' },
  { name: '赞瑟', source: 'Xanthe' },
  { name: '奈法里', source: 'Nefari' },
  { name: '哈尔西恩', source: 'Halcyon' },
  { name: '伊斯坎德', source: 'Iskander' },
  { name: '西德拉', source: 'Sidra' },
  { name: '埃蒙', source: 'Eamon' },
  { name: '索莱娜', source: 'Solene' },
  { name: '卡斯皮安', source: 'Caspian' },
  { name: '淮德拉', source: 'Phaedra' },
  { name: '伽勒涅', source: 'Galene' },
  { name: '尤娜', source: 'Una' },
  { name: '帕洛玛', source: 'Paloma' },
  { name: '达玛丽斯', source: 'Damaris' },
  { name: '阿玛拉', source: 'Amara' },
  { name: '罗南', source: 'Ronan' },
  { name: '塔利亚', source: 'Thalia' },
  { name: '玛伦', source: 'Maren' },
  { name: '卡莉斯塔', source: 'Calista' },
  { name: '埃斯梅', source: 'Esme' },
  { name: '加雷斯', source: 'Gareth' },
  { name: '诺埃米', source: 'Noemi' },
  { name: '阿拉里克', source: 'Alaric' },
  { name: '塞林', source: 'Serin' },
  { name: '莱桑德', source: 'Lysander' },
  { name: '基亚兰', source: 'Ciaran' },
  { name: '艾兰', source: 'Eiran' },
  { name: '伊斯墨涅', source: 'Ismene' },
  { name: '留里克', source: 'Rurik' },
  { name: '埃拉拉', source: 'Elara' },
  { name: '沃斯', source: 'Voss' },
  { name: '雅拉', source: 'Yara' },
  { name: '泽农', source: 'Zenon' },
  { name: '温恩', source: 'Wynn' },
  { name: '塞布尔', source: 'Sable' },
] as const;

const TRANSLITERATED_DISPLAYS = TRANSLITERATED_NAMES.map(entry => entry.name);

/**
 * About one roll in three. The pools are not unioned: a uniform draw would
 * bury these among thousands of surname + given combinations.
 */
const TRANSLITERATED_ROLL_RATE = 1 / 3;

/** Close Latin-script variants of reserved NPC sources. Never shown. */
const CLOSE_LATIN_VARIANTS = [
  'Lucas', 'Lucian', 'Lucius', 'Conrad', 'Kyle', 'Cale', 'Kael', 'Vespera',
  'Orin', 'Astra', 'Pyrrha', 'Selene', 'Horatio', 'Azrael', 'Cosmos', 'Aeon',
];

/** English sources and the previous Chinese names. Never rolled, never shown as a generated name. */
const BLOCKED_ALIASES = [
  'Lucan', 'Menkhet', 'Konrad', 'Lucien', 'Harlan', 'Nerion', 'Shiranui', 'Fjorn', 'Vesper', 'Azar',
  'Orihime', 'Oisín', 'Oisin', 'Asterion', 'Violet', 'Horace', 'Pyralis', 'Céleste', 'Celeste', 'Kamui', 'Cael', 'Aion', 'Kosmos',
  '阿澈', '临沙', '柯霁', '柯雊', '柯隰', '柯隘', '洛白', '赫秋', '潮生', '白绛', '霜峤', '暮衡', '烬川',
  '青角', '金砺', '枢', '珀炎', '夜歌', '霆川', '陨衡', '归衡',
  '吕西安', '希拉努伊', '奥里希梅', '薇奥莱特', '艾翁', '雅努斯', '阿南刻',
  '紫藤画舫',
  ...TRANSLITERATED_NAMES.map(entry => entry.source),
  ...CLOSE_LATIN_VARIANTS,
];

export const RESERVED_NAMES = new Set<string>([PROTAGONIST, ...NPC_NAMES, ...BLOCKED_ALIASES]);

function pick<T>(list: readonly T[], random: () => number): T {
  return list[Math.min(list.length - 1, Math.floor(random() * list.length))]!;
}

function rollChineseName(random: () => number): string {
  return `${pick(SURNAMES, random)}${pick(GIVEN_NAMES, random)}`;
}

/** Surname plus a given name, or an 音译 name. Never the default, an NPC, a blocked alias, or `avoid`. */
export function rollPlayerName(random: () => number = Math.random, avoid = ''): string {
  const blocked = new Set(RESERVED_NAMES);
  if (avoid) blocked.add(avoid);
  for (let attempt = 0; attempt < 48; attempt += 1) {
    const name = random() < TRANSLITERATED_ROLL_RATE ? pick(TRANSLITERATED_DISPLAYS, random) : rollChineseName(random);
    if (!blocked.has(name)) return name;
  }
  for (const surname of SURNAMES) {
    for (const given of GIVEN_NAMES) {
      const name = `${surname}${given}`;
      if (!blocked.has(name)) return name;
    }
  }
  for (const name of TRANSLITERATED_DISPLAYS) {
    if (!blocked.has(name)) return name;
  }
  return '顾晚宁';
}
