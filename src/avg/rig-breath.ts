/** Calm idle chest travel, half of the previous full-amplitude breath. */
export const IDLE_BREATH_AMP = 0.5;

/** Neutral breathing-rate multiplier. */
export const DEFAULT_BREATH_RATE = 1;

/** Seconds for one calm inhale-and-exhale cycle at rate 1. */
export const BREATH_PERIOD_SEC = 3.55;

/** Radians per second at rate 1. Phase always integrates this times the live rate. */
export const BASE_BREATH_SPEED = (Math.PI * 2) / BREATH_PERIOD_SEC;

export const BREATH_AMP_MIN = 0;
export const BREATH_AMP_MAX = 2;
export const BREATH_RATE_MIN = 0.4;
export const BREATH_RATE_MAX = 2.5;

/** How quickly live rate and amplitude chase a new mood. */
export const BREATH_DAMP_LAMBDA = 4.2;

export const BREATH_EMOTIONS = ['calm', 'angry', 'shy', 'tense', 'excited'] as const;
export type BreathEmotion = (typeof BREATH_EMOTIONS)[number];

export const MONSTER_RIG_IDS = [
  '1-monster', '2-monster', '3-monster', '4-monster', '5-monster',
  '6-monster', '7-monster', '8-monster', '9-monster', '10-monster',
  '11-monster', '12-monster', '13-monster', '14-monster', '15-monster',
  '16-monster', '17-monster', '18-monster', '19-monster', '20-monster',
] as const;
export type MonsterRigId = (typeof MONSTER_RIG_IDS)[number];

export interface BreathResponse {
  rate: number;
  amp: number;
  note: string;
}

export interface MonsterBreathProfile {
  id: MonsterRigId;
  name: string;
  emotions: Readonly<Record<BreathEmotion, BreathResponse>>;
}

export interface BreathRuntime {
  phase: number;
  rate: number;
  amp: number;
  emotion: BreathEmotion;
  overrideRate: number | null;
  overrideAmp: number | null;
}

const CALM: BreathResponse = {
  rate: DEFAULT_BREATH_RATE,
  amp: IDLE_BREATH_AMP,
  note: '平静待机。胸口只轻轻起伏，幅度收到原来的一半。',
};

function response(rate: number, amp: number, note: string): BreathResponse {
  return { rate, amp, note };
}

function profile(
  id: MonsterRigId,
  name: string,
  emotions: Omit<Record<BreathEmotion, BreathResponse>, 'calm'>,
  calmNote?: string,
): MonsterBreathProfile {
  return {
    id,
    name,
    emotions: {
      calm: { ...CALM, note: calmNote ?? `${name}${CALM.note}` },
      angry: emotions.angry,
      shy: emotions.shy,
      tense: emotions.tense,
      excited: emotions.excited,
    },
  };
}

/**
 * Personality-true breathing for every published monster rig.
 * Calm is the shared 0.5 idle. Other moods only move when that character would.
 */
export const MONSTER_BREATH_PROFILES: Readonly<Record<MonsterRigId, MonsterBreathProfile>> = {
  '1-monster': profile('1-monster', '卢坎', {
    angry: response(1.28, 0.62, '卢坎不容易真生气。被惹到时只把呼吸压深一点，狼耳仍先听人把话说完。'),
    shy: response(1.58, 0.58, '卢坎耳根软。被说近了会呼吸发紧、略快，像尾巴不知道往哪放。'),
    tense: response(1.46, 0.56, '卢坎一紧张，疤会绷住，呼吸也跟着短一截，仍想把人留在能说话的距离。'),
    excited: response(1.5, 0.64, '卢坎高兴时鼻子和胸口都更勤，像刚闻见熟人，幅度仍收着，不夸张。'),
  }),
  '2-monster': profile('2-monster', '门赫特', {
    angry: response(1.16, 0.57, '门赫特生气也像在核对名册。呼吸只略沉，不会喘成一团火。'),
    shy: response(1.04, 0.5, '门赫特被说近了只退半步。呼吸几乎不动，仍按书吏的拍子走。'),
    tense: response(1.12, 0.52, '门赫特戒备时肩还是平的。呼吸稍紧，幅度几乎仍是待机。'),
    excited: response(1.08, 0.52, '门赫特很少把高兴写在胸口上。呼吸只比平时快一线。'),
  }),
  '3-monster': profile('3-monster', '康拉德', {
    angry: response(1.14, 0.55, '康拉德被当成样本才会沉下气。呼吸加深有限，仍先量再开口。'),
    shy: response(1.5, 0.56, '康拉德怕人拆他的线。一害羞，呼吸就细而快，像按住胸口的缝。'),
    tense: response(1.56, 0.58, '康拉德一紧张就数针脚。呼吸急促，幅度却不敢放大。'),
    excited: response(1.22, 0.54, '康拉德高兴也克制。呼吸稍勤，像实验终于对上拧向。'),
  }, '康拉德平时就慢。两只眼睛要互相拦住，呼吸仍按待机的一半幅度走。'),
  '4-monster': profile('4-monster', '卢希安', {
    angry: response(1.12, 0.56, '卢希安动怒也先收披风。呼吸略沉，不把火喷到客人脸上。'),
    shy: response(1.07, 0.51, '卢希安被说近了只把玩笑收好。呼吸几乎仍是原来的拍子。'),
    tense: response(1.14, 0.53, '卢希安认真起来会停半拍。呼吸稍紧，仍维持体面。'),
    excited: response(1.22, 0.55, '卢希安兴致来了，呼吸轻快一点，像把玫瑰转了一转。'),
  }, '卢希安待机像宫廷里的慢呼吸。玩笑底下仍把气收住。'),
  '5-monster': profile('5-monster', '哈伦', {
    angry: response(1.1, 0.54, '哈伦的怒是把灯拧亮。呼吸只加深一点，不会喘乱。'),
    shy: response(1.05, 0.5, '哈伦被说近了只让一步。灯还亮着，呼吸几乎不变。'),
    tense: response(1.16, 0.52, '哈伦守规矩时更静。呼吸稍紧，仍不催人下马。'),
    excited: response(1.12, 0.53, '哈伦高兴时灯会亮一档。呼吸略勤，幅度仍小。'),
  }, '哈伦没有会变的脸。灯稳着，呼吸按待机的一半幅度走。'),
  '6-monster': profile('6-monster', '涅里翁', {
    angry: response(1.14, 0.55, '涅里翁动怒也先停歌。呼吸略沉，不把人唱进水里。'),
    shy: response(1.36, 0.54, '涅里翁害羞时会把气含住再吐。呼吸稍快，仍怕说完那一声。'),
    tense: response(1.3, 0.53, '涅里翁一紧张就盯着对方的脚。呼吸收紧，幅度不大。'),
    excited: response(1.1, 0.52, '涅里翁高兴也克制。呼吸只比潮水快一线。'),
  }, '涅里翁的呼吸跟着潮。平时把最后一声咬住，幅度收到一半。'),
  '7-monster': profile('7-monster', '不知火', {
    angry: response(1.48, 0.72, '不知火被拆穿假家会恼。呼吸明显加快加重，笑意收成一条缝。'),
    shy: response(1.52, 0.58, '不知火被说近了会连声退开。呼吸发飘、加快，仍想把场面圆回来。'),
    tense: response(1.4, 0.56, '不知火紧张时还在笑。呼吸勤了，幅度只略增。'),
    excited: response(1.74, 0.8, '不知火一兴奋就藏不住。呼吸又快又满，像尾尖扫过灯影。'),
  }, '不知火平时就轻快。待机仍把胸口起伏收到一半，笑留在尾尖上。'),
  '8-monster': profile('8-monster', '弗约恩', {
    angry: response(1.08, 0.58, '弗约恩动怒几乎不加速。只把呼吸压深，像用肩挡住那块能坐的石头。'),
    shy: response(1.03, 0.5, '弗约恩被说近了只退两步。呼吸几乎不动。'),
    tense: response(1.1, 0.52, '弗约恩戒备时更静。呼吸稍沉，仍把杯子递稳。'),
    excited: response(1.06, 0.52, '弗约恩高兴只点一下头。呼吸几乎仍是待机。'),
  }, '弗约恩话少。冰座上的气像热饮上的白雾，待机幅度收到一半。'),
  '9-monster': profile('9-monster', '维斯珀', {
    angry: response(1.16, 0.56, '维斯珀动怒也先数人。呼吸略沉，不把钟敲成第二下。'),
    shy: response(1.24, 0.53, '维斯珀被说近了会收回手。呼吸稍快，像怕自己把差事说成挽留。'),
    tense: response(1.34, 0.55, '维斯珀一认真就绷住。呼吸收紧，仍先看对方的靴。'),
    excited: response(1.14, 0.53, '维斯珀高兴也低声。呼吸略勤，幅度仍收着。'),
  }, '维斯珀待机像钟还没敲。呼吸稳，翼只轻轻调整风向。'),
  '10-monster': profile('10-monster', '阿扎尔', {
    angry: response(1.88, 0.96, '阿扎尔一怒就拦路。呼吸又快又重，像把压着的火重新喘出来。'),
    shy: response(1.22, 0.55, '阿扎尔被说近了会不耐烦地退。呼吸略乱，不肯露出软。'),
    tense: response(1.58, 0.74, '阿扎尔戒备时双臂张开。呼吸加快加重，像随时准备质问。'),
    excited: response(1.62, 0.82, '阿扎尔少有的热络也会把气喘满。呼吸快，胸口起伏明显。'),
  }, '阿扎尔待机时火也亮着。裂缝随胸口一明一暗，幅度仍收到一半。'),
  '11-monster': profile('11-monster', '丝络', {
    angry: response(1.12, 0.54, '丝络动怒仍不抬高声音。呼吸只略紧，像怕扯痛整张网。'),
    shy: response(1.54, 0.56, '丝络害羞时目光更低。呼吸细而快，像纱后那一点软。'),
    tense: response(1.42, 0.54, '丝络紧张时先看线。呼吸加快，幅度仍小。'),
    excited: response(1.18, 0.52, '丝络高兴也轻。呼吸稍勤，不会把袍角甩起来。'),
  }, '丝络说话像线自己滑出来。待机呼吸轻，幅度收到一半。'),
  '12-monster': profile('12-monster', '奥辛', {
    angry: response(1.08, 0.52, '奥辛几乎不动怒。真不悦时呼吸只沉一线，仍给旁边的蕨留空。'),
    shy: response(1.3, 0.52, '奥辛害羞时话更慢。呼吸稍快，幅度几乎仍是待机。'),
    tense: response(1.18, 0.51, '奥辛紧张也不抢步。呼吸略紧，仍慢慢把话说完。'),
    excited: response(1.16, 0.53, '奥辛高兴像萤火停在肩上。呼吸略勤，仍轻。'),
  }, '奥辛走路留半寸。林子不催，待机呼吸幅度收到一半。'),
  '13-monster': profile('13-monster', '阿斯特里翁', {
    angry: response(1.72, 0.88, '阿斯特里翁被扫了面子会立刻喘粗。呼吸又快又重，像下一掌已经抬起来。'),
    shy: response(1.38, 0.58, '阿斯特里翁被说近了会大声退开。呼吸乱一拍，仍要维持对手的体面。'),
    tense: response(1.5, 0.7, '阿斯特里翁上场前呼吸就紧。幅度加大，像沙还热着。'),
    excited: response(1.86, 0.92, '阿斯特里翁一兴奋就藏不住。呼吸又急又满，像喊人再打一场。'),
  }, '阿斯特里翁待机也像刚热过身。胸口起伏仍收到一半，力气留到场上。'),
  '14-monster': profile('14-monster', '紫绎', {
    angry: response(1.1, 0.54, '紫绎动怒也懒得抬气。呼吸只略沉，仍把字说慢。'),
    shy: response(1.22, 0.52, '紫绎害羞时仍笑。呼吸稍快，幅度几乎不变。'),
    tense: response(1.12, 0.51, '紫绎紧张也不加快桨。呼吸略紧，仍懒。'),
    excited: response(1.08, 0.53, '紫绎高兴也只把尾音拖长。呼吸几乎仍慢。'),
  }, '紫绎说话都多停半拍。待机呼吸像画舫底下的水，幅度收到一半。'),
  '15-monster': profile('15-monster', '贺拉斯', {
    angry: response(1.14, 0.55, '贺拉斯动怒也先把词说清楚。呼吸略沉，不会乱拍。'),
    shy: response(1.07, 0.5, '贺拉斯被说近了只退到能把话说清的距离。呼吸几乎不动。'),
    tense: response(1.2, 0.53, '贺拉斯核对事情时呼吸稍紧。幅度仍小。'),
    excited: response(1.1, 0.52, '贺拉斯高兴也像点头验收。呼吸只快一线。'),
  }, '贺拉斯的呼吸像给步数配拍。平时稳，幅度收到一半。'),
  '16-monster': profile('16-monster', '皮拉利斯', {
    angry: response(1.42, 0.74, '皮拉利斯被拒绝时热会顿住再涌上来。呼吸加快加重，更像受伤后的占有。'),
    shy: response(1.4, 0.58, '皮拉利斯害羞时仍想靠近。呼吸加快，幅度中等，不肯退太远。'),
    tense: response(1.46, 0.64, '皮拉利斯怕人走时呼吸会紧。胸口起伏比待机明显。'),
    excited: response(1.56, 0.76, '皮拉利斯一高兴就把巢摊开。呼吸又热又勤。'),
  }, '皮拉利斯待机也带着洞里的暖。琥珀坠自己亮着，胸口起伏仍收到一半。'),
  '17-monster': profile('17-monster', '塞莱斯特', {
    angry: response(1.3, 0.64, '塞莱斯特动怒仍像在台上。呼吸加快，幅度中等，不把词唱破。'),
    shy: response(1.6, 0.6, '塞莱斯特卸了角色会耳热。呼吸细而快，像把留下的那句咬碎。'),
    tense: response(1.52, 0.58, '塞莱斯特怕自己唱完时呼吸发紧。加快，幅度仍收。'),
    excited: response(1.64, 0.74, '塞莱斯特兴致来了，呼吸跟着咏叹调起伏，比待机满。'),
  }, '塞莱斯特待机像曲子停在灯前。呼吸稳，把没唱完的那句含住。'),
  '18-monster': profile('18-monster', '卡穆伊', {
    angry: response(1.92, 1.0, '卡穆伊的怒是公平的，也是满的。呼吸又快又重，胸口那道印记跟着亮。'),
    shy: response(1.14, 0.54, '卡穆伊不肯承认害羞。呼吸只乱一线，仍把话问完。'),
    tense: response(1.62, 0.76, '卡穆伊盯人时呼吸就紧。加快加重，雷却先不落下来。'),
    excited: response(1.58, 0.8, '卡穆伊少有的热络也带着电。呼吸快，幅度明显。'),
  }, '卡穆伊待机也不笑。雷还在城外滚，胸口起伏仍收到一半。'),
  '19-monster': profile('19-monster', '凯尔', {
    angry: response(1.06, 0.52, '凯尔几乎不动怒。呼吸只沉一线，仍把次序说完。'),
    shy: response(1.04, 0.5, '凯尔被说近了只退开。呼吸几乎仍是待机。'),
    tense: response(1.12, 0.51, '凯尔紧张也不抬高声音。呼吸略紧，幅度仍小。'),
    excited: response(1.04, 0.5, '凯尔高兴也淡。呼吸几乎不变。'),
  }, '凯尔的平静里有清楚的悲伤。星落之后仍静，待机幅度收到一半。'),
  '20-monster': profile('20-monster', '科斯莫斯', {
    angry: response(1.05, 0.54, '科斯莫斯动怒也不把事说大。呼吸略深，仍站在门槛外。'),
    shy: response(1.02, 0.5, '科斯莫斯被说近了只退开。呼吸几乎不动。'),
    tense: response(1.08, 0.51, '科斯莫斯核对坐标时呼吸稍紧。仍站得直。'),
    excited: response(1.03, 0.5, '科斯莫斯很少把高兴写在胸口。呼吸几乎仍是待机。'),
  }, '科斯莫斯在门口站了太久。呼吸直，钥匙只轻轻碰环，幅度收到一半。'),
};

export function clampBreathAmp(amp: number): number {
  if (!Number.isFinite(amp)) return IDLE_BREATH_AMP;
  return Math.min(BREATH_AMP_MAX, Math.max(BREATH_AMP_MIN, amp));
}

export function clampBreathRate(rate: number): number {
  if (!Number.isFinite(rate)) return DEFAULT_BREATH_RATE;
  return Math.min(BREATH_RATE_MAX, Math.max(BREATH_RATE_MIN, rate));
}

export function dampBreath(current: number, target: number, dt: number, lambda = BREATH_DAMP_LAMBDA): number {
  const step = Math.min(0.05, Math.max(0, dt));
  return current + (target - current) * (1 - Math.exp(-lambda * step));
}

/** Integrate phase with the live rate so a speed change never snaps the cycle. */
export function advanceBreathPhase(phase: number, dt: number, rate: number): number {
  return phase + Math.max(0, dt) * BASE_BREATH_SPEED * clampBreathRate(rate);
}

/** 0 at rest, 1 at the top of the inhale. */
export function breathInhaleFromPhase(phase: number): number {
  return 0.5 - 0.5 * Math.cos(phase);
}

export function isMonsterRigId(id: string): id is MonsterRigId {
  return (MONSTER_RIG_IDS as readonly string[]).includes(id);
}

export function isBreathEmotion(value: string | undefined): value is BreathEmotion {
  return Boolean(value && (BREATH_EMOTIONS as readonly string[]).includes(value));
}

export function monsterBreathProfile(rigId: string): MonsterBreathProfile {
  if (isMonsterRigId(rigId)) return MONSTER_BREATH_PROFILES[rigId];
  return MONSTER_BREATH_PROFILES['1-monster'];
}

export function breathResponse(rigId: string, emotion: BreathEmotion): BreathResponse {
  return monsterBreathProfile(rigId).emotions[emotion];
}

/** Map AVG expressions onto the five breathing moods. Angry has no face plate yet. */
export function breathEmotionFromExpression(expression: string | undefined): BreathEmotion {
  if (expression === 'shy') return 'shy';
  if (expression === 'tense' || expression === 'hurt' || expression === 'sad') return 'tense';
  if (expression === 'warm' || expression === 'smile' || expression === 'happy') return 'excited';
  if (expression === 'angry') return 'angry';
  return 'calm';
}

export function createBreathRuntime(rigId: string, emotion: BreathEmotion = 'calm'): BreathRuntime {
  const start = breathResponse(rigId, emotion);
  return {
    phase: 0,
    rate: start.rate,
    amp: start.amp,
    emotion,
    overrideRate: null,
    overrideAmp: null,
  };
}

export function resolveBreathTargets(
  rigId: string,
  runtime: BreathRuntime,
  emotion: BreathEmotion,
  explicitRate?: number,
  explicitAmp?: number,
): { rate: number; amp: number; note: string } {
  const responseNow = breathResponse(rigId, emotion);
  const rate = explicitRate ?? runtime.overrideRate ?? responseNow.rate;
  const amp = explicitAmp ?? runtime.overrideAmp ?? responseNow.amp;
  return { rate: clampBreathRate(rate), amp: clampBreathAmp(amp), note: responseNow.note };
}

/** Damp rate/amp toward the mood, then advance phase with the live rate. */
export function stepBreathRuntime(
  runtime: BreathRuntime,
  rigId: string,
  dt: number,
  motionDt: number,
  emotion: BreathEmotion,
  explicitRate?: number,
  explicitAmp?: number,
): { inhale: number; rate: number; amp: number; note: string } {
  const target = resolveBreathTargets(rigId, runtime, emotion, explicitRate, explicitAmp);
  runtime.emotion = emotion;
  runtime.rate = dampBreath(runtime.rate, target.rate, dt);
  runtime.amp = dampBreath(runtime.amp, target.amp, dt);
  runtime.phase = advanceBreathPhase(runtime.phase, motionDt, runtime.rate);
  return {
    inhale: breathInhaleFromPhase(runtime.phase),
    rate: runtime.rate,
    amp: runtime.amp,
    note: target.note,
  };
}
