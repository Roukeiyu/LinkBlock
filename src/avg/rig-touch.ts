/** Per-character body-zone hits and personality reactions for monster standee rigs. */

export const ZONE_LABELS = {
  head: '头部',
  ear: '耳朵',
  face: '脸',
  chest: '胸部',
  tail: '尾巴',
  wing: '翅膀',
  thigh: '大腿',
  groin: '裆部',
} as const;

export const ZONE_COLORS = {
  head: 'rgba(120, 196, 255, 0.28)',
  ear: 'rgba(255, 176, 92, 0.34)',
  face: 'rgba(255, 214, 120, 0.34)',
  chest: 'rgba(255, 112, 138, 0.28)',
  tail: 'rgba(168, 132, 255, 0.32)',
  wing: 'rgba(92, 214, 196, 0.30)',
  thigh: 'rgba(132, 196, 120, 0.28)',
  groin: 'rgba(232, 120, 196, 0.32)',
} as const;

export type TouchZone = keyof typeof ZONE_LABELS;

const ALPHA_CUT = 28;
const COMBO_WINDOW = 0.78;
const COMBO_COOLDOWN = 1.45;

export const TOUCH_RIG_IDS = [
  '1-monster', '2-monster', '3-monster', '4-monster', '5-monster',
  '6-monster', '7-monster', '8-monster', '9-monster', '10-monster',
  '11-monster', '12-monster', '13-monster', '14-monster', '15-monster',
  '16-monster', '17-monster', '18-monster', '19-monster', '20-monster',
] as const;
export type TouchRigId = (typeof TOUCH_RIG_IDS)[number];

const CAST_NAMES: Record<TouchRigId, string> = {
  '1-monster': '卢坎',
  '2-monster': '门赫特',
  '3-monster': '康拉德',
  '4-monster': '卢希安',
  '5-monster': '哈伦',
  '6-monster': '涅里翁',
  '7-monster': '不知火',
  '8-monster': '阿斯蒙蒂斯',
  '9-monster': '维斯珀',
  '10-monster': '卡利班',
  '11-monster': '天照',
  '12-monster': '奥里昂',
  '13-monster': '泽菲尔',
  '14-monster': '巴尔',
  '15-monster': '诺克斯',
  '16-monster': '皮拉利斯',
  '17-monster': '塞莱斯特',
  '18-monster': '卡穆伊',
  '19-monster': '凯尔',
  '20-monster': '科斯莫斯',
};

export type TouchPersonaKind = 'shy' | 'stoic' | 'playful' | 'proud' | 'gentle' | 'feral';

export interface TouchPersona {
  kind: TouchPersonaKind;
  gain: number;
  breath: { rate: number; amp: number };
}

/** Personality kinds drive impulse shape; notes stay character-specific. */
const PERSONAS: Record<TouchRigId, TouchPersona> = {
  '1-monster': { kind: 'shy', gain: 1.08, breath: { rate: 0.42, amp: 0.12 } },
  '2-monster': { kind: 'stoic', gain: 0.62, breath: { rate: 0.12, amp: 0.03 } },
  '3-monster': { kind: 'shy', gain: 0.96, breath: { rate: 0.38, amp: 0.1 } },
  '4-monster': { kind: 'playful', gain: 0.88, breath: { rate: 0.18, amp: 0.06 } },
  '5-monster': { kind: 'stoic', gain: 0.7, breath: { rate: 0.1, amp: 0.03 } },
  '6-monster': { kind: 'shy', gain: 0.92, breath: { rate: 0.28, amp: 0.08 } },
  '7-monster': { kind: 'playful', gain: 1.16, breath: { rate: 0.52, amp: 0.16 } },
  '8-monster': { kind: 'stoic', gain: 0.58, breath: { rate: 0.08, amp: 0.04 } },
  '9-monster': { kind: 'stoic', gain: 0.74, breath: { rate: 0.16, amp: 0.05 } },
  '10-monster': { kind: 'proud', gain: 1.22, breath: { rate: 0.62, amp: 0.22 } },
  '11-monster': { kind: 'shy', gain: 0.9, breath: { rate: 0.36, amp: 0.09 } },
  '12-monster': { kind: 'gentle', gain: 0.78, breath: { rate: 0.2, amp: 0.05 } },
  '13-monster': { kind: 'proud', gain: 1.18, breath: { rate: 0.58, amp: 0.2 } },
  '14-monster': { kind: 'playful', gain: 0.72, breath: { rate: 0.1, amp: 0.04 } },
  '15-monster': { kind: 'stoic', gain: 0.66, breath: { rate: 0.12, amp: 0.03 } },
  '16-monster': { kind: 'feral', gain: 1.12, breath: { rate: 0.46, amp: 0.16 } },
  '17-monster': { kind: 'shy', gain: 1.02, breath: { rate: 0.44, amp: 0.12 } },
  '18-monster': { kind: 'proud', gain: 1.26, breath: { rate: 0.68, amp: 0.24 } },
  '19-monster': { kind: 'stoic', gain: 0.6, breath: { rate: 0.08, amp: 0.02 } },
  '20-monster': { kind: 'stoic', gain: 0.56, breath: { rate: 0.07, amp: 0.02 } },
};

interface ZoneMotion {
  rot?: number;
  dy?: number;
  lean?: number;
  twitch?: number;
  airplane?: number;
  blink?: boolean;
  mouth?: number;
  chest?: number;
  tail?: number;
  hip?: number;
  wing?: number;
}

const KIND_MOTION: Record<TouchPersonaKind, Record<TouchZone, ZoneMotion>> = {
  shy: {
    head: { rot: -0.07, dy: 5.5, lean: -3 },
    ear: { twitch: 16, airplane: 0.55 },
    face: { rot: -0.05, dy: 3.2, blink: true, mouth: 1 },
    chest: { rot: -0.03, chest: -0.55, dy: 3.4, mouth: 1 },
    tail: { rot: 0.04, tail: 14, hip: -4 },
    wing: { rot: 0.03, wing: 0.7 },
    thigh: { rot: -0.025, hip: 7, dy: 2.4 },
    groin: { rot: -0.05, hip: 9, dy: 4.2, chest: -0.35, mouth: 1 },
  },
  stoic: {
    head: { rot: 0.035, dy: 2.2, lean: 1 },
    ear: { twitch: 8, airplane: 0.12 },
    face: { rot: 0.02, dy: 1.4, blink: true, mouth: 1 },
    chest: { rot: 0.015, chest: 0.28, dy: 1.2 },
    tail: { rot: 0.02, tail: 8, hip: -1.5 },
    wing: { rot: 0.018, wing: 0.45 },
    thigh: { rot: 0.012, hip: 3.2, dy: 1 },
    groin: { rot: 0.02, hip: 4.4, dy: 1.8, chest: 0.12 },
  },
  playful: {
    head: { rot: 0.08, dy: -2.4, lean: 4 },
    ear: { twitch: 14, airplane: 0.08 },
    face: { rot: 0.06, dy: -1.6, blink: true, mouth: 2 },
    chest: { rot: 0.04, chest: 0.62, dy: -1.8, mouth: 1 },
    tail: { rot: 0.05, tail: 18, hip: 3 },
    wing: { rot: 0.04, wing: 0.95 },
    thigh: { rot: -0.03, hip: -5, dy: 1.6 },
    groin: { rot: 0.06, hip: -6.5, dy: 2.2, chest: 0.4, mouth: 2 },
  },
  proud: {
    head: { rot: 0.09, dy: -3.6, lean: 2 },
    ear: { twitch: 18, airplane: 0.72 },
    face: { rot: 0.07, dy: -2.2, blink: true, mouth: 2 },
    chest: { rot: 0.05, chest: 0.85, dy: -2.6, mouth: 2 },
    tail: { rot: 0.06, tail: 20, hip: 4 },
    wing: { rot: 0.045, wing: 1.05 },
    thigh: { rot: 0.04, hip: 8, dy: 2.8 },
    groin: { rot: 0.07, hip: 10, dy: 3.6, chest: 0.7, mouth: 2 },
  },
  gentle: {
    head: { rot: -0.04, dy: 2.6, lean: -1.5 },
    ear: { twitch: 10, airplane: 0.22 },
    face: { rot: -0.03, dy: 1.6, blink: true, mouth: 1 },
    chest: { rot: -0.018, chest: 0.22, dy: 1.4 },
    tail: { rot: 0.02, tail: 9, hip: -2 },
    wing: { rot: 0.016, wing: 0.4 },
    thigh: { rot: -0.015, hip: 3.6, dy: 1.2 },
    groin: { rot: -0.03, hip: 5, dy: 2, chest: -0.1, mouth: 1 },
  },
  feral: {
    head: { rot: -0.08, dy: 3.8, lean: -4 },
    ear: { twitch: 17, airplane: 0.64 },
    face: { rot: -0.06, dy: 2.4, blink: true, mouth: 2 },
    chest: { rot: -0.04, chest: 0.7, dy: 2.2, mouth: 1 },
    tail: { rot: 0.05, tail: 16, hip: -5 },
    wing: { rot: 0.05, wing: 1.15 },
    thigh: { rot: -0.035, hip: 8.5, dy: 3 },
    groin: { rot: -0.06, hip: 11, dy: 4, chest: 0.5, mouth: 2 },
  },
};

const NOTES: Record<TouchRigId, Partial<Record<TouchZone, readonly [string, string, string]>>> = {
  '1-monster': {
    head: ['卢坎耳朵先转过来，头顶的毛轻轻一颤。', '卢坎把脑袋偏开半寸，又忍不住靠回来。', '卢坎整颗狼头往后一缩，耳根热得发软。'],
    ear: ['卢坎的狼耳猛地一抖，像被风掀了一下。', '卢坎飞机耳摊开，又努力立回去。', '卢坎双耳贴平，尾巴也不知道往哪藏。'],
    face: ['卢坎眨眼，鼻尖轻轻皱了一下。', '卢坎别过脸，又偷偷看回来。', '卢坎耳根通红，嘴张开又合上。'],
    chest: ['卢坎胸口一缩，呼吸浅了一拍。', '卢坎抬手似的绷住胸肌，又慢慢放下。', '卢坎胸口起伏乱了，像被摸到软处。'],
    tail: ['卢坎尾巴扫了一下，又夹回腿后。', '卢坎尾根绷紧，绒尖却还在晃。', '卢坎尾巴夹紧，整个人往旁边让了让。'],
    thigh: ['卢坎后腿轻轻一弹，站姿乱了半拍。', '卢坎重心换脚，尾巴跟着扫过来。', '卢坎腿侧一紧，像要躲开又没躲开。'],
    groin: ['卢坎腰腹猛地一收，耳朵立刻贴平。', '卢坎往后让了半步，呼吸乱了。', '卢坎整个人绷住，尾巴死死夹住。'],
  },
  '2-monster': {
    head: ['门赫特头几乎不动，只把目光抬了一线。', '门赫特像核对名册，停了半拍。', '门赫特仍站得直，只把呼吸放慢。'],
    ear: ['门赫特没有耳朵可抖，只把头侧了一点。', '门赫特额前绷带轻轻一颤。', '门赫特仍按书吏的拍子，并不躲开。'],
    face: ['门赫特金眼眨了一下，表情几乎不变。', '门赫特把视线收回，像合上一页。', '门赫特仍平静，只多停了一息。'],
    chest: ['门赫特胸口只沉了一线。', '门赫特肩还是平的，呼吸略紧。', '门赫特把气收住，像把印按稳。'],
    thigh: ['门赫特腿侧微微一顿。', '门赫特重心仍稳，布料只晃一下。', '门赫特退了半寸，又站回原处。'],
    groin: ['门赫特腰封轻轻一紧。', '门赫特停住，像等人把话说完。', '门赫特仍不乱，只把距离留出来。'],
  },
  '3-monster': {
    head: ['康拉德头顶的线像被轻轻扯了一下。', '康拉德偏头，先确认缝还在。', '康拉德整颗头往后让，怕人拆开针脚。'],
    ear: ['康拉德额角一紧，没有耳朵可抖。', '康拉德白发微微一颤。', '康拉德把肩缩起来，护住头顶。'],
    face: ['康拉德眨眼，两只眼睛互相拦住。', '康拉德别过缝合的脸，呼吸细了。', '康拉德嘴张开，又把话按回去。'],
    chest: ['康拉德按住胸口的缝，呼吸细而快。', '康拉德胸前针脚一紧。', '康拉德整片胸口绷住，像怕线崩开。'],
    thigh: ['康拉德腿侧一僵。', '康拉德重心挪开，衣摆跟着晃。', '康拉德退开，先护住自己的线。'],
    groin: ['康拉德腰腹一收，呼吸乱了一拍。', '康拉德往后让，手像要挡住缝。', '康拉德整个人绷紧，不敢再靠近。'],
  },
  '4-monster': {
    head: ['卢希安把头一偏，像把玩笑接住。', '卢希安耳尖轻晃，仍维持体面。', '卢希安笑意更深，头却先让开。'],
    ear: ['卢希安蝠耳轻轻一颤。', '卢希安双耳张开，又优雅地收回。', '卢希安耳朵往后一抿，玩笑没收住。'],
    face: ['卢希安眨眼，嘴角还带着笑。', '卢希安侧过脸，像等人把话说完。', '卢希安低笑一声，目光仍停着。'],
    chest: ['卢希安胸口轻轻一抬，披风跟着收。', '卢希安把气稳住，仍像在待客。', '卢希安呼吸轻快一点，像转了转玫瑰。'],
    thigh: ['卢希安腿侧一让，披风扫过。', '卢希安换了重心，仍站得体面。', '卢希安退半步，笑还在。'],
    groin: ['卢希安腰线一紧，先把披风拢住。', '卢希安停半拍，玩笑收好。', '卢希安仍体面，只把距离拉开。'],
  },
  '5-monster': {
    head: ['哈伦的南瓜头轻轻一点，灯还亮着。', '哈伦停住，像在守一条规矩。', '哈伦灯焰跳了一下，头仍不乱晃。'],
    ear: ['哈伦头顶的梗轻轻一颤。', '哈伦南瓜顶晃了晃，又稳住。', '哈伦把灯拧亮一点，并不躲开。'],
    face: ['哈伦眼里的火苗闪了一下。', '哈伦笑容没收，只把目光放低。', '哈伦灯更亮，仍不催人。'],
    chest: ['哈伦胸口的甲轻轻一沉。', '哈伦呼吸加深一点，仍稳。', '哈伦像把灯芯按住，气不喘乱。'],
    thigh: ['哈伦腿甲轻轻一顿。', '哈伦重心仍正，衣摆只晃一下。', '哈伦让出半步，规矩还在。'],
    groin: ['哈伦腰甲一紧。', '哈伦停住，像拦住越界的脚步。', '哈伦仍静，只把灯举稳。'],
  },
  '6-monster': {
    head: ['涅里翁鳍冠轻轻一颤，像潮停了一拍。', '涅里翁把头偏低，先看对方的脚。', '涅里翁整颗头往后让，歌声含住。'],
    ear: ['涅里翁左侧鳍冠猛地一抖。', '涅里翁鳍边张开，又慢慢贴回。', '涅里翁鳍冠贴平，像怕那一声说完。'],
    face: ['涅里翁眨眼，把气含住。', '涅里翁别过吻部，又看回来。', '涅里翁嘴张开，最后一声仍咬住。'],
    chest: ['涅里翁胸口鳞片轻轻一缩。', '涅里翁呼吸跟着潮收紧。', '涅里翁胸腔起伏乱了，仍怕唱破。'],
    thigh: ['涅里翁腿侧一让，衣摆带起水意。', '涅里翁重心换脚，仍盯着地面。', '涅里翁退开，鳍冠还在颤。'],
    groin: ['涅里翁腰腹一收，呼吸停半拍。', '涅里翁往后让，像潮退下去。', '涅里翁整个人绷住，不敢再靠近。'],
  },
  '7-monster': {
    head: ['不知火耳朵一转，笑还挂在脸上。', '不知火歪头，像把场面圆回来。', '不知火整颗狐头凑近，又笑着躲开。'],
    ear: ['不知火狐耳轻轻一抖。', '不知火双耳转向你，尾尖也跟着扫。', '不知火耳朵后抿，笑却没收住。'],
    face: ['不知火眨眼，嘴角先扬起来。', '不知火侧过脸，尾音还带着笑。', '不知火张开嘴，像要贫一句。'],
    chest: ['不知火胸口一挺，呼吸轻快。', '不知火笑着把气喘满。', '不知火胸口起伏藏不住，像被逗乐。'],
    tail: ['不知火大尾巴扫过灯影。', '不知火尾尖一卷，又甩开。', '不知火整条尾巴扬起来，藏不住高兴。'],
    thigh: ['不知火腿侧一让，尾巴跟着扫。', '不知火换脚，像要绕到你旁边。', '不知火退半步，笑还在尾尖上。'],
    groin: ['不知火腰一软，耳朵先红。', '不知火往后跳半步，还在笑。', '不知火尾巴炸开，场面圆不回来了。'],
  },
  '8-monster': {
    head: ['阿斯蒙蒂斯冰角轻轻一沉，话仍少。', '阿斯蒙蒂斯头几乎不动，只把目光放平。', '阿斯蒙蒂斯仍像冰座，只退了两寸。'],
    ear: ['阿斯蒙蒂斯冰角一颤。', '阿斯蒙蒂斯角尖凝了一层霜。', '阿斯蒙蒂斯把头侧开，仍把杯子递稳。'],
    face: ['阿斯蒙蒂斯霜眼里的光闪了一下。', '阿斯蒙蒂斯眨眼，表情仍冷。', '阿斯蒙蒂斯停住，像等人把话说完。'],
    chest: ['阿斯蒙蒂斯胸口只沉一线。', '阿斯蒙蒂斯呼吸压深，肩仍挡住石头。', '阿斯蒙蒂斯气更静，并不让开座位。'],
    thigh: ['阿斯蒙蒂斯腿侧像冰面一顿。', '阿斯蒙蒂斯重心仍沉。', '阿斯蒙蒂斯退两步，仍不说话。'],
    groin: ['阿斯蒙蒂斯腰腹一紧。', '阿斯蒙蒂斯停住，霜气更静。', '阿斯蒙蒂斯仍守着那块能坐的石头。'],
  },
  '9-monster': {
    head: ['维斯珀石角轻轻一偏，先数人。', '维斯珀低头，先看对方的靴。', '维斯珀整颗石头脑袋往后收，钟还没敲。'],
    ear: ['维斯珀石角一颤。', '维斯珀双角绷住，翼也跟着收。', '维斯珀角尖后抿，像把差事咬紧。'],
    face: ['维斯珀琥珀眼眨了一下。', '维斯珀侧过石吻，声音更低。', '维斯珀嘴张开，仍先看靴尖。'],
    chest: ['维斯珀石胸轻轻一沉。', '维斯珀呼吸收紧，仍把人点清。', '维斯珀胸口绷住，像钟停在半下。'],
    tail: ['维斯珀石尾在靴后扫了一下。', '维斯珀尾尖敲地，又收回。', '维斯珀尾巴绷直，像守住退路。'],
    wing: ['维斯珀石翼轻轻一收。', '维斯珀双翼张开半寸，又拢住。', '维斯珀翅膀猛地一振，风向乱了。'],
    thigh: ['维斯珀腿甲一顿。', '维斯珀重心换脚，尾还在身后。', '维斯珀退半步，仍先看靴。'],
    groin: ['维斯珀腰甲一紧，翼先收拢。', '维斯珀停住，像把差事按住。', '维斯珀整个人绷直，钟仍不敲第二下。'],
  },
  '10-monster': {
    head: ['卡利班魔角一扬，像要拦路。', '卡利班低头逼近，火还亮着。', '卡利班整颗头甩开，怒意写在角上。'],
    ear: ['卡利班角尖一颤，裂缝更亮。', '卡利班双角张开，像随时质问。', '卡利班角往后压，火从缝里涌上来。'],
    face: ['卡利班熔眼里的光一跳。', '卡利班咧开嘴，不肯露出软。', '卡利班低吼似的开口，呼吸又重。'],
    chest: ['卡利班胸口裂缝一明，呼吸加重。', '卡利班胸肌绷起，像把火重新喘出来。', '卡利班胸口大起大落，拦在原地。'],
    thigh: ['卡利班腿侧一沉，像钉在地上。', '卡利班重心压低，披风炸开。', '卡利班踏前半步，不肯退。'],
    groin: ['卡利班腰腹猛地绷住。', '卡利班呼吸乱了，仍不让路。', '卡利班怒意顶上来，火从胸口喷薄。'],
  },
  '11-monster': {
    head: ['天照纱后的目光低了一线。', '天照把头轻轻偏开，怕扯痛线。', '天照整颗头往后让，流苏自己收紧。'],
    ear: ['天照额侧的发丝轻轻一颤。', '天照纱边晃了一下。', '天照把头埋低，像把软处藏进纱里。'],
    face: ['天照眨眼，目光更低。', '天照别过脸，声音仍软。', '天照嘴张开，话像线自己滑出来。'],
    chest: ['天照胸口轻轻一缩，呼吸细而快。', '天照高领下的气乱了一拍。', '天照按住心口，像怕整张网跟着抖。'],
    thigh: ['天照腿侧一让，袍角只轻轻晃。', '天照重心换脚，流苏碰腿。', '天照退开，仍不抬高声音。'],
    groin: ['天照腰间流苏一紧。', '天照往后让，纱后的眼睛更低。', '天照整个人收住，像把结按住。'],
  },
  '12-monster': {
    head: ['奥里昂鹿角轻轻一偏，给旁边留空。', '奥里昂低头，话更慢了。', '奥里昂整颗头让开，仍把话说完。'],
    ear: ['奥里昂鹿耳轻轻一抖。', '奥里昂双耳转向你，又慢慢收回。', '奥里昂耳朵后抿，仍不抢步。'],
    face: ['奥里昂眨眼，目光温和。', '奥里昂侧过脸，像萤火停了一停。', '奥里昂嘴张开，句子仍留半寸。'],
    chest: ['奥里昂胸口轻轻一起。', '奥里昂呼吸稍快，幅度仍小。', '奥里昂把气放缓，仍给林子留空。'],
    thigh: ['奥里昂腿侧一让。', '奥里昂换脚，仍慢慢的。', '奥里昂退半步，蕨叶似的让开。'],
    groin: ['奥里昂腰腹轻轻一收。', '奥里昂停住，话更慢。', '奥里昂仍温和，只把距离留出来。'],
  },
  '13-monster': {
    head: ['泽菲尔牛角一扬，像下一掌已经抬起。', '泽菲尔低头，要维持对手的体面。', '泽菲尔整颗头甩开，呼吸立刻粗了。'],
    ear: ['泽菲尔牛耳猛地一抖。', '泽菲尔双耳张开，角也跟着绷。', '泽菲尔耳朵后抿，仍大声退开。'],
    face: ['泽菲尔眨眼，鼻息重了一拍。', '泽菲尔侧过脸，仍盯着人。', '泽菲尔开口，像喊人再来一场。'],
    chest: ['泽菲尔胸口一挺，呼吸加重。', '泽菲尔胸肌绷起，像沙还热着。', '泽菲尔胸口大起大落，力气留不住。'],
    thigh: ['泽菲尔腿侧一沉，像上场前。', '泽菲尔重心压低，托加跟着甩。', '泽菲尔踏前，不肯丢面子。'],
    groin: ['泽菲尔腰腹猛地绷住。', '泽菲尔呼吸乱了一拍，仍要体面。', '泽菲尔整个人炸开，像被扫了面子。'],
  },
  '14-monster': {
    head: ['巴尔慢慢偏头，像画舫停半拍。', '巴尔仍笑着，头只让了一寸。', '巴尔把尾音拖长，头却懒得再动。'],
    ear: ['巴尔额发轻轻一晃。', '巴尔仍懒，只把目光抬起。', '巴尔笑意更深，并不着急躲开。'],
    face: ['巴尔眨眼，仍带着笑。', '巴尔侧过脸，尾音还在。', '巴尔慢慢开口，像水底下的一句。'],
    chest: ['巴尔胸口只略起伏。', '巴尔呼吸仍慢，笑还在。', '巴尔把气拖长，并不加快桨。'],
    thigh: ['巴尔腿侧懒懒一让。', '巴尔重心仍松。', '巴尔退半步，像船晃了一下。'],
    groin: ['巴尔腰线轻轻一紧。', '巴尔停半拍，仍笑。', '巴尔仍懒，只把距离留出来。'],
  },
  '15-monster': {
    head: ['诺克斯把头一点，像核对步数。', '诺克斯停住，先把词说清楚。', '诺克斯仍稳，只把距离量准。'],
    ear: ['诺克斯额角轻轻一紧。', '诺克斯目光平着，并不慌。', '诺克斯仍按拍子，头不乱晃。'],
    face: ['诺克斯眨眼，表情仍清楚。', '诺克斯侧过脸，像验收一句。', '诺克斯开口，先把事情说完。'],
    chest: ['诺克斯胸口只沉一线。', '诺克斯呼吸稍紧，幅度仍小。', '诺克斯把气按回拍子上。'],
    thigh: ['诺克斯腿侧一顿。', '诺克斯重心仍正。', '诺克斯退到能把话说清的距离。'],
    groin: ['诺克斯腰线一紧。', '诺克斯停住，像核对一件事。', '诺克斯仍稳，并不乱拍。'],
  },
  '16-monster': {
    head: ['皮拉利斯龙角一偏，热先涌上来。', '皮拉利斯低头靠近，不肯退太远。', '皮拉利斯整颗头追过来，又顿住。'],
    ear: ['皮拉利斯角后的鳞轻轻一颤。', '皮拉利斯角尖绷住，翼也张开。', '皮拉利斯把头压低，像守住巢口。'],
    face: ['皮拉利斯眨眼，目光仍黏着。', '皮拉利斯侧过吻部，热却没收。', '皮拉利斯开口，像把人圈回巢里。'],
    chest: ['皮拉利斯胸口一热，起伏比待机明显。', '皮拉利斯呼吸加快，仍想靠近。', '皮拉利斯胸口大起大落，占有欲写在鳞上。'],
    wing: ['皮拉利斯金翼轻轻一展。', '皮拉利斯双翼张开，像把巢摊开。', '皮拉利斯翅膀猛振，热风扑过来。'],
    thigh: ['皮拉利斯腿侧一让，又贴回来。', '皮拉利斯重心靠近，不肯走远。', '皮拉利斯退半步，翼却先拦住。'],
    groin: ['皮拉利斯腰腹一紧，热顿住。', '皮拉利斯呼吸乱了，仍想靠近。', '皮拉利斯整个人绷住，像巢被碰到。'],
  },
  '17-monster': {
    head: ['塞莱斯特雾发轻轻一颤，像曲子停在灯前。', '塞莱斯特偏头，把没唱完的那句含住。', '塞莱斯特整颗头往后让，耳热起来。'],
    ear: ['塞莱斯特发顶的雾轻轻一荡。', '塞莱斯特把头埋低，像卸了角色。', '塞莱斯特耳侧发热，那一句咬碎了。'],
    face: ['塞莱斯特眨眼，面具似的静了一瞬。', '塞莱斯特别过脸，呼吸细而快。', '塞莱斯特开口，词却没唱破。'],
    chest: ['塞莱斯特胸口轻轻一起，像咏叹调。', '塞莱斯特呼吸发紧，幅度仍收。', '塞莱斯特胸腔起伏乱了，仍把句子含住。'],
    thigh: ['塞莱斯特腿侧一让，雾跟着荡。', '塞莱斯特重心换脚，仍像在台上。', '塞莱斯特退开，怕自己唱完。'],
    groin: ['塞莱斯特腰线一紧，呼吸停半拍。', '塞莱斯特往后让，耳热更明显。', '塞莱斯特整个人收住，那一句没出口。'],
  },
  '18-monster': {
    head: ['卡穆伊狼首一扬，雷还在城外滚。', '卡穆伊低头盯人，鬃毛跟着炸。', '卡穆伊整颗头甩开，怒意是满的。'],
    ear: ['卡穆伊狼耳猛地立直。', '卡穆伊双耳后抿，又不肯承认。', '卡穆伊飞机耳摊开，雷却先不落。'],
    face: ['卡穆伊眨眼，目光仍冷。', '卡穆伊侧过狼吻，话还要问完。', '卡穆伊开口，胸口那道印记跟着亮。'],
    chest: ['卡穆伊胸口一沉，呼吸加重。', '卡穆伊胸肌绷起，印记更亮。', '卡穆伊胸口大起大落，怒是公平的。'],
    thigh: ['卡穆伊腿侧一沉，像钉进地里。', '卡穆伊重心压低，衣摆炸开。', '卡穆伊踏前，仍把话问完。'],
    groin: ['卡穆伊腰腹猛地绷住。', '卡穆伊呼吸乱一线，仍不认软。', '卡穆伊整个人炸开，雷在胸口滚。'],
  },
  '19-monster': {
    head: ['凯尔羽冠轻轻一点，次序还在。', '凯尔停住，声音仍不高。', '凯尔仍静，只把悲伤收得更清楚。'],
    ear: ['凯尔羽冠一颤。', '凯尔头侧的羽轻轻贴平。', '凯尔仍淡，只把目光放低。'],
    face: ['凯尔金眼眨了一下。', '凯尔侧过喙，把次序说完。', '凯尔仍平静，像星落之后。'],
    chest: ['凯尔胸口只沉一线。', '凯尔呼吸略紧，幅度仍小。', '凯尔把气放回平静里。'],
    wing: ['凯尔星翼轻轻一收。', '凯尔双翼调整风向，又拢住。', '凯尔翅膀展开一瞬，又回到次序。'],
    thigh: ['凯尔腿侧一顿，白袍只晃一下。', '凯尔重心仍正。', '凯尔退开，仍把话说完。'],
    groin: ['凯尔腰线轻轻一紧。', '凯尔停住，声音仍低。', '凯尔仍静，只把距离留出来。'],
  },
  '20-monster': {
    head: ['科斯莫斯盔冠轻轻一点，仍站在门槛外。', '科斯莫斯停住，像核对坐标。', '科斯莫斯仍直，只把事说小。'],
    ear: ['科斯莫斯盔翼轻轻一颤。', '科斯莫斯冠侧的铜羽贴平。', '科斯莫斯仍站得直，并不靠近。'],
    face: ['科斯莫斯眼里的光闪了一下。', '科斯莫斯侧过铜面，钥匙轻碰环。', '科斯莫斯仍少话，只把目光收回。'],
    chest: ['科斯莫斯胸口只略深一线。', '科斯莫斯呼吸稍紧，仍站直。', '科斯莫斯把气按住，很少写在胸口。'],
    thigh: ['科斯莫斯腿侧一顿。', '科斯莫斯重心仍正。', '科斯莫斯退开，仍在门槛外。'],
    groin: ['科斯莫斯腰甲轻轻一紧。', '科斯莫斯停住，像核对一步。', '科斯莫斯仍直，并不把事说大。'],
  },
};

export interface TouchSpring {
  x: number;
  v: number;
}

export interface TouchImpulse {
  zone: TouchZone;
  combo: number;
  scale: number;
  name: string;
  ear: number;
  airplane: number;
  tail: number;
  wing: number;
  cloth: number;
}

export interface TouchRuntime {
  rigId: string;
  persona: TouchPersona;
  comboZone: TouchZone | null;
  combo: number;
  comboUntil: number;
  coolUntil: number;
  clock: number;
  note: string;
  zone: TouchZone | null;
  lastImpulse: TouchImpulse | null;
  mouth: number;
  mouthUntil: number;
  blink: boolean;
  breathRate: number;
  breathAmp: number;
  headRot: TouchSpring;
  headDy: TouchSpring;
  chest: TouchSpring;
  hip: TouchSpring;
  lean: TouchSpring;
}

export interface TouchRigMeta {
  zOrder?: readonly { id: string; file?: string }[];
  pivots?: Readonly<Record<string, { pivot?: readonly [number, number]; pivotPx?: readonly [number, number] }>>;
  tailBones?: unknown;
}

export interface AlphaMask {
  alpha: Uint8Array;
  box: { x0: number; y0: number; x1: number; y1: number } | null;
}

export interface HitModel {
  width: number;
  height: number;
  layers: Record<string, AlphaMask>;
  headMask: AlphaMask;
  earMask: AlphaMask;
  bodyMask: AlphaMask;
  tailMask: AlphaMask | null;
  wingMask: AlphaMask | null;
  headPivot: [number, number];
  headBox: { x0: number; y0: number; x1: number; y1: number };
  bodyBox: { x0: number; y0: number; x1: number; y1: number };
  faceTop: number;
  faceBot: number;
  faceHalf: number;
  faceCx: number;
  chestY0: number;
  chestY1: number;
  groinY0: number;
  groinY1: number;
  thighY0: number;
  thighY1: number;
  chestCx: number;
  chestCy: number;
  chestRx: number;
  chestRy: number;
  chestHalf: number;
  groinCx: number;
  groinCy: number;
  groinRx: number;
  groinRy: number;
  groinHalf: number;
  hasEarLayer: boolean;
  hasCrest: boolean;
  zones: TouchZone[];
  hit: (x: number, y: number) => TouchZone | null;
  samples: Partial<Record<TouchZone, { x: number; y: number } | null>>;
  sample: (zone: TouchZone) => { x: number; y: number } | null;
}

function spring(): TouchSpring {
  return { x: 0, v: 0 };
}

function stepSpring(state: TouchSpring, dt: number, omega: number, zeta: number): void {
  const steps = Math.max(1, Math.ceil(Math.max(dt, 0) / 0.008));
  const h = Math.max(dt, 0) / steps;
  for (let i = 0; i < steps; i++) {
    const accel = -omega * omega * state.x - 2 * zeta * omega * state.v;
    state.v += accel * h;
    state.x += state.v * h;
  }
}

function isTouchRigId(id: string): id is TouchRigId {
  return (TOUCH_RIG_IDS as readonly string[]).includes(id);
}

function maskFromImage(image: CanvasImageSource, width: number, height: number): AlphaMask {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { alpha: new Uint8Array(width * height), box: null };
  ctx.drawImage(image, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height).data;
  const alpha = new Uint8Array(width * height);
  let x0 = width, y0 = height, x1 = 0, y1 = 0, count = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3] ?? 0;
      alpha[y * width + x] = a;
      if (a < ALPHA_CUT) continue;
      count += 1;
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
  }
  return { alpha, box: count ? { x0, y0, x1, y1 } : null };
}

function sample(mask: Uint8Array | undefined, width: number, height: number, x: number, y: number): number {
  const px = Math.round(x), py = Math.round(y);
  if (!mask || px < 0 || py < 0 || px >= width || py >= height) return 0;
  return mask[py * width + px] ?? 0;
}

function unionMasks(masks: readonly (AlphaMask | null | undefined)[], width: number, height: number): AlphaMask {
  const alpha = new Uint8Array(width * height);
  let x0 = width, y0 = height, x1 = 0, y1 = 0, count = 0;
  for (const mask of masks) {
    if (!mask) continue;
    for (let i = 0; i < alpha.length; i++) {
      if ((mask.alpha[i] ?? 0) > (alpha[i] ?? 0)) alpha[i] = mask.alpha[i] ?? 0;
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((alpha[y * width + x] ?? 0) < ALPHA_CUT) continue;
      count += 1;
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
  }
  return { alpha, box: count ? { x0, y0, x1, y1 } : null };
}

export function genuineTail(meta: TouchRigMeta | null | undefined): boolean {
  const layers = (meta?.zOrder || []).map(layer => layer.id);
  return Boolean(meta?.tailBones) && layers.includes('tail');
}

export function genuineWings(meta: TouchRigMeta | null | undefined): boolean {
  const layers = (meta?.zOrder || []).map(layer => layer.id);
  return layers.includes('wingLeft') || layers.includes('wingRight');
}

export function assembleHitModel(
  meta: TouchRigMeta,
  layers: Record<string, AlphaMask>,
  width: number,
  height: number,
): HitModel {
  const headPivot: [number, number] = meta.pivots?.head?.pivotPx
    ? [meta.pivots.head.pivotPx[0] ?? 0, meta.pivots.head.pivotPx[1] ?? 0]
    : [
      Math.round((meta.pivots?.head?.pivot?.[0] ?? 0.48) * width),
      Math.round((meta.pivots?.head?.pivot?.[1] ?? 0.18) * height),
    ];
  const headMask = unionMasks([layers.head, layers.crownBack, layers.mane, layers.maneBack, layers.hairBack], width, height);
  const earMask = unionMasks([layers.earLeft, layers.earRight], width, height);
  const bodyMask = layers.body || { alpha: new Uint8Array(width * height), box: null };
  const tailMask = genuineTail(meta) ? layers.tail ?? null : null;
  const wingMask = genuineWings(meta) ? unionMasks([layers.wingLeft, layers.wingRight], width, height) : null;
  const headBox = headMask.box || { x0: headPivot[0] - 70, y0: 20, x1: headPivot[0] + 70, y1: headPivot[1] + 20 };
  const bodyBox = bodyMask.box || { x0: width * 0.25, y0: height * 0.18, x1: width * 0.75, y1: height * 0.98 };
  const faceTop = headPivot[1] - (headPivot[1] - headBox.y0) * 0.5;
  const faceBot = Math.min(headBox.y1 + 4, headPivot[1] + 10);
  const faceHalf = Math.max(26, (headBox.x1 - headBox.x0) * 0.22);
  const faceCx = (headBox.x0 + headBox.x1) / 2 * 0.28 + headPivot[0] * 0.72;
  const bodyH = Math.max(1, bodyBox.y1 - bodyBox.y0);
  const bodyW = Math.max(1, bodyBox.x1 - bodyBox.x0);
  const chestCx = bodyBox.x0 + bodyW * 0.52;
  const chestCy = Math.max(headPivot[1] + bodyH * 0.1, bodyBox.y0 + bodyH * 0.2);
  const chestRx = Math.max(42, bodyW * 0.2);
  const chestRy = Math.max(36, bodyH * 0.11);
  const groinCx = chestCx;
  const groinCy = bodyBox.y0 + bodyH * 0.48;
  const groinRx = Math.max(28, bodyW * 0.13);
  const groinRy = Math.max(28, bodyH * 0.07);
  const thighY0 = bodyBox.y0 + bodyH * 0.54;
  const thighY1 = bodyBox.y0 + bodyH * 0.84;
  const hasEarLayer = Boolean(layers.earLeft || layers.earRight);
  const crestIds = new Set(['5-monster', '8-monster', '9-monster', '10-monster', '16-monster', '19-monster', '20-monster']);
  const rigGuess = `${String(meta.zOrder?.[0]?.file || '').split('-monster')[0]}-monster`;
  const hasCrest = !hasEarLayer && crestIds.has(rigGuess);
  const chestY0 = chestCy - chestRy;
  const chestY1 = chestCy + chestRy;
  const groinY0 = groinCy - groinRy;
  const groinY1 = groinCy + groinRy;
  const chestHalf = chestRx;
  const groinHalf = groinRx;

  const zones: TouchZone[] = ['head', 'face', 'chest', 'thigh', 'groin'];
  if (hasEarLayer || hasCrest) zones.splice(1, 0, 'ear');
  if (tailMask) zones.push('tail');
  if (wingMask) zones.push('wing');

  const model: HitModel = {
    width, height, layers, headMask, earMask, bodyMask, tailMask, wingMask,
    headPivot, headBox, bodyBox, faceTop, faceBot, faceHalf, faceCx,
    chestY0, chestY1, groinY0, groinY1, thighY0, thighY1, chestCx, chestCy, chestRx, chestRy, chestHalf,
    groinCx, groinCy, groinRx, groinRy, groinHalf,
    hasEarLayer, hasCrest, zones,
    hit: () => null,
    samples: {},
    sample: () => null,
  };
  model.hit = (x, y) => hitNear(model, x, y);
  for (const zone of zones) model.samples[zone] = sampleZone(model, zone);
  model.sample = zone => model.samples[zone] || sampleZone(model, zone);
  return model;
}

const HIT_SLOP = 8;

function hitNear(model: HitModel, x: number, y: number): TouchZone | null {
  const direct = hitTest(model, x, y);
  if (direct) return direct;
  for (let radius = 1; radius <= HIT_SLOP; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const zone = hitTest(model, x + dx, y + dy);
        if (zone) return zone;
      }
    }
  }
  return null;
}

export function buildHitModel(
  meta: TouchRigMeta,
  images: Record<string, CanvasImageSource | undefined>,
  width: number,
  height: number,
): HitModel {
  const layers: Record<string, AlphaMask> = {};
  for (const layer of meta.zOrder || []) {
    const image = images[layer.id];
    if (image) layers[layer.id] = maskFromImage(image, width, height);
  }
  return assembleHitModel(meta, layers, width, height);
}

function inEllipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number): boolean {
  const dx = (x - cx) / Math.max(1, rx);
  const dy = (y - cy) / Math.max(1, ry);
  return dx * dx + dy * dy <= 1;
}

function inFace(model: HitModel, x: number, y: number): boolean {
  const cy = (model.faceTop + model.faceBot) / 2;
  const ry = Math.max(18, (model.faceBot - model.faceTop) / 2);
  return inEllipse(x, y, model.faceCx, cy, model.faceHalf, ry);
}

function hitTest(model: HitModel, x: number, y: number): TouchZone | null {
  const { width, height } = model;
  const earA = sample(model.earMask?.alpha, width, height, x, y);
  const headA = sample(model.headMask?.alpha, width, height, x, y);
  const bodyA = sample(model.bodyMask?.alpha, width, height, x, y);
  const tailA = sample(model.tailMask?.alpha, width, height, x, y);
  const wingA = sample(model.wingMask?.alpha, width, height, x, y);

  if (earA >= ALPHA_CUT) return 'ear';
  if (headA >= ALPHA_CUT && inFace(model, x, y)) return 'face';
  if ((model.hasEarLayer || model.hasCrest)
    && headA >= ALPHA_CUT && y <= Math.max(model.faceTop + 8, model.headBox.y0 + (model.headBox.y1 - model.headBox.y0) * 0.42)
    && !inFace(model, x, y)) return 'ear';
  if (wingA >= ALPHA_CUT && bodyA < ALPHA_CUT && headA < ALPHA_CUT) return 'wing';
  if (tailA >= ALPHA_CUT && bodyA < ALPHA_CUT && headA < ALPHA_CUT) return 'tail';
  if (bodyA >= ALPHA_CUT) {
    if (inEllipse(x, y, model.groinCx, model.groinCy, model.groinRx, model.groinRy)) return 'groin';
    if (inEllipse(x, y, model.chestCx, model.chestCy, model.chestRx, model.chestRy)) return 'chest';
    if (y >= model.thighY0 && y <= model.thighY1) return 'thigh';
  }
  if (headA >= ALPHA_CUT) return 'head';
  if (wingA >= ALPHA_CUT) return 'wing';
  if (tailA >= ALPHA_CUT) return 'tail';
  return null;
}

function sampleZone(model: HitModel, zone: TouchZone): { x: number; y: number } | null {
  const { width, height } = model;
  let best: { x: number; y: number } | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (let y = 8; y < height - 8; y += 4) {
    for (let x = 8; x < width - 8; x += 4) {
      if (hitTest(model, x, y) !== zone) continue;
      const cx = zone === 'face' ? model.faceCx
        : zone === 'chest' ? model.chestCx
        : zone === 'groin' ? model.groinCx
        : model.width / 2;
      const cy = zone === 'face' ? (model.faceTop + model.faceBot) / 2
        : zone === 'chest' ? model.chestCy
        : zone === 'groin' ? model.groinCy
        : zone === 'thigh' ? (model.thighY0 + model.thighY1) / 2
        : model.height / 2;
      const score = -((x - cx) * (x - cx) + (y - cy) * (y - cy));
      if (score > bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
  }
  return best;
}

export function createTouchRuntime(rigId: string): TouchRuntime {
  const persona = personaOf(rigId);
  return {
    rigId,
    persona,
    comboZone: null,
    combo: 0,
    comboUntil: 0,
    coolUntil: 0,
    clock: 0,
    note: '',
    zone: null,
    lastImpulse: null,
    mouth: 0,
    mouthUntil: 0,
    blink: false,
    breathRate: 0,
    breathAmp: 0,
    headRot: spring(),
    headDy: spring(),
    chest: spring(),
    hip: spring(),
    lean: spring(),
  };
}

export function touchBreathBoost(runtime: TouchRuntime): { rate: number; amp: number } {
  return { rate: runtime.breathRate, amp: runtime.breathAmp };
}

export function stepTouchRuntime(runtime: TouchRuntime, dt: number): void {
  runtime.clock += dt;
  stepSpring(runtime.headRot, dt, 11.5, 0.62);
  stepSpring(runtime.headDy, dt, 10.4, 0.64);
  stepSpring(runtime.chest, dt, 9.6, 0.58);
  stepSpring(runtime.hip, dt, 10.8, 0.6);
  stepSpring(runtime.lean, dt, 9.2, 0.66);
  runtime.breathRate = Math.max(0, runtime.breathRate - dt * 0.28);
  runtime.breathAmp = Math.max(0, runtime.breathAmp - dt * 0.1);
  if (runtime.clock > runtime.mouthUntil) runtime.mouth = 0;
  if (runtime.clock > runtime.comboUntil && runtime.clock > runtime.coolUntil) {
    runtime.combo = 0;
    runtime.comboZone = null;
  }
}

export function applyTouchTap(runtime: TouchRuntime, zone: TouchZone | null, now = runtime.clock): TouchImpulse | null {
  if (!zone) return null;
  const persona = runtime.persona;
  const motion = KIND_MOTION[persona.kind][zone] || KIND_MOTION.stoic[zone] || {};
  let combo = 1;
  if (runtime.comboZone === zone && now <= runtime.comboUntil && now >= runtime.coolUntil) combo = Math.min(3, runtime.combo + 1);
  else if (now < runtime.coolUntil && runtime.comboZone === zone) combo = runtime.combo;
  runtime.comboZone = zone;
  runtime.combo = combo;
  runtime.comboUntil = now + COMBO_WINDOW;
  if (combo >= 3) runtime.coolUntil = now + COMBO_COOLDOWN;
  const scale = persona.gain * (combo === 1 ? 1 : combo === 2 ? 1.42 : 1.9);
  runtime.headRot.v += (motion.rot || 0) * scale * 18;
  runtime.headDy.v += (motion.dy || 0) * scale * 14;
  runtime.lean.v += (motion.lean || 0) * scale * 10;
  runtime.chest.v += (motion.chest || 0) * scale * 12;
  runtime.hip.v += (motion.hip || 0) * scale * 11;
  if (motion.mouth) {
    runtime.mouth = motion.mouth;
    runtime.mouthUntil = now + 0.42 + combo * 0.08;
  }
  runtime.blink = Boolean(motion.blink) || zone === 'face' || zone === 'head';
  runtime.breathRate = persona.breath.rate * scale;
  runtime.breathAmp = persona.breath.amp * scale;
  const fallbackNotes: readonly [string, string, string] = ['碰到了。', '又碰到了。', '再碰就过分了。'];
  const notes = (isTouchRigId(runtime.rigId) ? NOTES[runtime.rigId]?.[zone] : undefined)
    || NOTES['1-monster'][zone]
    || fallbackNotes;
  const name = isTouchRigId(runtime.rigId) ? CAST_NAMES[runtime.rigId] : '';
  runtime.zone = zone;
  runtime.note = `${ZONE_LABELS[zone]} · ${notes[combo - 1]}`;
  runtime.lastImpulse = {
    zone, combo, scale, name,
    ear: (motion.twitch || 0) * scale,
    airplane: (motion.airplane || 0) * scale,
    tail: (motion.tail || 0) * scale,
    wing: (motion.wing || 0) * scale,
    cloth: 4.5 * scale,
  };
  return runtime.lastImpulse;
}

export function clientToArt(
  event: { clientX: number; clientY: number },
  canvas: { getBoundingClientRect: () => DOMRect },
  width: number,
  height: number,
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const s = Math.min(rect.width / width, rect.height / height) * 0.98;
  const ox = (rect.width - width * s) / 2;
  const oy = (rect.height - height * s) / 2;
  return {
    x: (event.clientX - rect.left - ox) / s,
    y: (event.clientY - rect.top - oy) / s,
  };
}

export function artToClient(
  canvas: { getBoundingClientRect: () => DOMRect },
  width: number,
  height: number,
  x: number,
  y: number,
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const s = Math.min(rect.width / width, rect.height / height) * 0.98;
  const ox = (rect.width - width * s) / 2;
  const oy = (rect.height - height * s) / 2;
  return { x: rect.left + ox + x * s, y: rect.top + oy + y * s };
}

/** Map a click on the padded AVG standee canvas back onto the 864×1152 rig plate. */
export function paddedCanvasToArt(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  width: number,
  height: number,
  padX: number,
  padY: number,
): { x: number; y: number } {
  const imgW = rect.width / (1 + padX * 2);
  const imgH = rect.height / (1 + padY);
  const dx = (rect.width - imgW) / 2;
  const dy = rect.height - imgH;
  return {
    x: ((clientX - rect.left) - dx) / Math.max(1e-6, imgW) * width,
    y: ((clientY - rect.top) - dy) / Math.max(1e-6, imgH) * height,
  };
}

export function artToPaddedCanvas(
  rect: { left: number; top: number; width: number; height: number },
  width: number,
  height: number,
  padX: number,
  padY: number,
  x: number,
  y: number,
): { x: number; y: number } {
  const imgW = rect.width / (1 + padX * 2);
  const imgH = rect.height / (1 + padY);
  const dx = (rect.width - imgW) / 2;
  const dy = rect.height - imgH;
  return {
    x: rect.left + dx + (x / Math.max(1e-6, width)) * imgW,
    y: rect.top + dy + (y / Math.max(1e-6, height)) * imgH,
  };
}

export function drawHitOverlay(ctx: CanvasRenderingContext2D | null, model: HitModel | null, scale: number): void {
  if (!ctx || !model) return;
  const step = 2;
  for (const zone of model.zones) {
    ctx.fillStyle = ZONE_COLORS[zone] || 'rgba(255,255,255,0.2)';
    for (let y = 0; y < model.height; y += step) {
      for (let x = 0; x < model.width; x += step) {
        if (hitTest(model, x, y) !== zone) continue;
        ctx.fillRect(x, y, step, step);
      }
    }
    const point = model.sample(zone);
    if (!point) continue;
    ctx.font = `${Math.max(11, 13 / scale)}px sans-serif`;
    ctx.lineWidth = 3 / scale;
    ctx.strokeStyle = 'rgba(18,16,12,0.85)';
    ctx.fillStyle = '#fff4d8';
    const label = ZONE_LABELS[zone];
    ctx.strokeText(label, point.x + 6, point.y - 6);
    ctx.fillText(label, point.x + 6, point.y - 6);
  }
}

export function applyTouchMouth(
  mouth: readonly [number, number, number] | number[],
  talking: boolean,
  runtime: TouchRuntime | null | undefined,
): [number, number, number] {
  const current: [number, number, number] = [mouth[0] ?? 0, mouth[1] ?? 0, mouth[2] ?? 0];
  if (talking || !runtime?.mouth) return current;
  if (runtime.mouth >= 2) return [0, 0, 1];
  return [0, 1, 0];
}

export function personaOf(rigId: string): TouchPersona {
  return isTouchRigId(rigId) ? PERSONAS[rigId] : PERSONAS['1-monster'];
}

export function touchNotes(rigId: string, zone: TouchZone): readonly string[] {
  if (isTouchRigId(rigId) && NOTES[rigId][zone]) return NOTES[rigId][zone]!;
  return NOTES['1-monster'][zone] ?? [];
}

export function touchCastName(rigId: string): string {
  return isTouchRigId(rigId) ? CAST_NAMES[rigId] : '';
}
