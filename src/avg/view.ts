import { LEVELS, chapterNumberLabel, levelById, stageById } from '../levels';
import type { RewardId } from '../rewards';
import { presentFormLine } from './appearance';
import { formalCgPair, hasFormalCg, resolveStandeeDiffs, resolveStandeeEars, scenePlate, stageSlotForScene } from './art';
import { breathInhale } from './breath';
import {
  resolveFade, settleFade, stageCast, STANDEE_FADE_MS, type FadePhase, type StandeeAnchor,
} from './cast';
import { createStandeeRenderer, type StandeeRenderer } from './figure';
import { lineVoice, speechSide } from './speaker';
import {
  approachChain, breathIdentity, breathTiming, earTwitchPose, isActivelySpeaking, isBlinking, mouthChain, portraitSeed, revealedCount,
  weightsFromChain, typewriterParts, type BreathTiming, type SpeakerSide, type StandeeFrame,
} from './standee';
import type { CharacterForm } from './form';
import {
  advance, autoDelayMs, back, bookFromChapters, choose, sceneUnlocked, skipAll, skipScene,
  startPlayback, toggleAuto, toggleLog, viewOf, type PlayState, type SceneRef,
} from './engine';
import { CHAPTER_GATE_MS, KIND_LABEL, chapterTip } from './chapter-gate';
import { openingScene, planVictory, type VictoryPlan } from './loop';
import { rollPlayerName } from './names';
import { presentLine, substituteProtagonist } from './present';
import { sceneMusicStem } from './music';
import { chapterById, CHAPTERS } from './story';
import { cgVariantAt, linesOf, type AvgLine, type SceneKind } from './script';
import { hasSeen, markSeen, normalizePlayerName, protagonistName, readAvg, writeAvg, type AvgSave } from './storage';

export { lineVoice, speechSide };

const book = bookFromChapters(CHAPTERS);

const JOURNAL_KINDS: readonly SceneKind[] = ['meet', 'meetClear', 'gift', 'giftClear', 'hidden', 'hiddenClear'];

/** Hidden place or person in the story journal. Fullwidth, same as the rest of the Chinese UI. */
export const JOURNAL_UNKNOWN = '？？？';

export interface JournalRewards { clear: boolean; ninety: boolean; perfect: boolean }

/**
 * A place is known once the player has met it.
 * Reading any chapter counts, and so does a seal: those only exist after a visit.
 * Selecting the level does not. 初见 stays locked until it is read or the seal breaks,
 * so the next shore must not give its name away in this list.
 */
export function journalPlaceKnown(met: boolean, rewards: JournalRewards): boolean {
  return met || rewards.clear || rewards.ninety || rewards.perfect;
}

/** `第一章 · 月下封林` becomes `第一章 · ？？？` while the place is unknown. */
export function journalHeading(title: string, known: boolean): string {
  if (known) return title;
  const prefix = /^第.+?[关章](?= · )/.exec(title)?.[0];
  return prefix ? `${prefix} · ${JOURNAL_UNKNOWN}` : JOURNAL_UNKNOWN;
}

/** `卢坎 · 初见` becomes `？？？ · 初见` while that person is unknown. */
export function journalCardTitle(name: string, kind: SceneKind, known: boolean): string {
  const label = KIND_LABEL[kind];
  return `${known ? name : JOURNAL_UNKNOWN} · ${label}`;
}

export interface JournalCardView {
  kind: SceneKind;
  title: string;
  open: boolean;
  note: string;
}

export interface JournalSectionView {
  levelId: number;
  heading: string;
  cards: JournalCardView[];
}

export function journalSectionViews(args: {
  seen: (levelId: number, kind: SceneKind) => boolean;
  rewardsFor: (levelId: number) => JournalRewards;
}): JournalSectionView[] {
  return LEVELS.map(level => {
    const chapter = chapterById(level.id);
    const rewards = args.rewardsFor(level.id);
    const met = JOURNAL_KINDS.some(kind => args.seen(level.id, kind));
    const known = journalPlaceKnown(met, rewards);
    const cards = JOURNAL_KINDS.map(kind => {
      const seen = args.seen(level.id, kind);
      const open = kind === 'meet' ? seen || rewards.clear : sceneUnlocked(rewards, kind) || seen;
      const note = open ? (seen ? '已读 · 重看' : '阅读') : '未解锁';
      return { kind, title: journalCardTitle(chapter.name, kind, known), open, note };
    });
    const heading = `第${chapterNumberLabel(level.id)}章 · ${level.title.replace(/^第.+?关 · /, '')}`;
    return { levelId: level.id, heading: journalHeading(heading, known), cards };
  });
}

/** Set by the AVG scene at the moment it hands the player into a level. */
export interface AvgLevelEntry {
  /** Play the battle-entry comic. Restart and every other entry omit this. */
  battleRush: boolean;
}

export interface StoryHooks {
  asset: (file: string) => string;
  useTrack: (stem: string) => void;
  menuMusic: string;
  currentMusic: () => string;
  onMenu: () => boolean;
  rewardsFor: (levelId: number) => { clear: boolean; ninety: boolean; perfect: boolean };
  onVictoryDone: () => void;
  /** Opening finished, or a first clear walked into the next main stage. */
  onEnterLevel: (levelId: number, entry: AvgLevelEntry) => void;
  /** Leave the story for the title menu without finishing the current scene. */
  onLeave: () => void;
  shade: () => void;
  /** Current 角色形态. Read again on every paint so a toggle updates the open scene. */
  characterForm: () => CharacterForm;
}

type Mode = 'opening' | 'victory' | 'journal';

export function mountStory(hooks: StoryHooks) {
  const root = document.querySelector<HTMLElement>('#avg')!;
  const journal = document.querySelector<HTMLElement>('#story')!;
  const stage = document.querySelector<HTMLElement>('#avg-stage')!;
  const advanceButton = document.querySelector<HTMLButtonElement>('#avg-advance')!;
  const panel = document.querySelector<HTMLElement>('.avg-panel')!;
  const speaker = document.querySelector<HTMLElement>('#avg-speaker')!;
  const text = document.querySelector<HTMLElement>('#avg-text')!;
  const meta = document.querySelector<HTMLElement>('#avg-meta')!;
  const bg = document.querySelector<HTMLImageElement>('#avg-bg')!;
  const bgNext = document.querySelector<HTMLImageElement>('#avg-bg-next')!;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const autoButton = document.querySelector<HTMLButtonElement>('#avg-auto')!;
  const skipAllButton = document.querySelector<HTMLButtonElement>('#avg-skip-all')!;
  const backButton = document.querySelector<HTMLButtonElement>('#avg-back')!;
  const logPanel = document.querySelector<HTMLElement>('#avg-log-panel')!;
  const logList = document.querySelector<HTMLElement>('#avg-log-list')!;
  const logButton = document.querySelector<HTMLButtonElement>('#avg-log')!;
  const choices = document.querySelector<HTMLElement>('#avg-choices')!;
  const nameField = document.querySelector<HTMLElement>('#avg-name')!;
  const nameInput = document.querySelector<HTMLInputElement>('#avg-name-input')!;
  const nameRoll = document.querySelector<HTMLButtonElement>('#avg-name-roll')!;
  const hideButton = document.querySelector<HTMLButtonElement>('#avg-hide')!;
  const revealButton = document.querySelector<HTMLButtonElement>('#avg-reveal')!;
  const dock = document.querySelector<HTMLElement>('.avg-dock')!;
  const chapterEl = document.querySelector<HTMLElement>('#avg-chapter')!;
  const chapterKicker = document.querySelector<HTMLElement>('#avg-chapter-kicker')!;
  const chapterTitle = document.querySelector<HTMLElement>('#avg-chapter-title')!;
  const chapterKind = document.querySelector<HTMLElement>('#avg-chapter-kind')!;

  let save: AvgSave = readAvg();
  let state: PlayState | null = null;
  let mode: Mode | null = null;
  let pending: SceneRef[] | null = null;
  let afterPlan: VictoryPlan | null = null;
  let started = false;
  let timer = 0;
  let textHidden = false;
  let nameKey = '';
  let gating = false;
  let gateTimer = 0;
  let gateToken = 0;
  let standeeRaf = 0;
  let typedShown = '';
  let typedRest = '';
  let uttered: { token: string; text: string; side: SpeakerSide; started: number } | null = null;
  let lastStandeeNow = 0;
  let shownBg = '';
  let bgFadeTimer = 0;
  let bgFadeToken = 0;
  let preloadedScene = '';
  const CG_CROSSFADE_MS = 320;

  interface FigureActor {
    side: Exclude<SpeakerSide, 'narration'>;
    slot: HTMLElement;
    motion: HTMLElement;
    base: HTMLImageElement;
    talk: HTMLImageElement;
    blink: HTMLImageElement;
    renderer: StandeeRenderer;
    phase: FadePhase;
    fadeTimer: number;
    plate: string | null;
    breath: BreathTiming | null;
    mouthPos: number;
    blinkMix: number;
  }

  function makeActor(side: FigureActor['side'], slotId: string, baseId: string, talkId: string, blinkId: string): FigureActor {
    const slot = document.querySelector<HTMLElement>(slotId)!;
    const motion = slot.querySelector<HTMLElement>('.avg-figure-motion')!;
    const speak = slot.querySelector<HTMLElement>('.avg-figure-speak')!;
    const base = document.querySelector<HTMLImageElement>(baseId)!;
    const talk = document.querySelector<HTMLImageElement>(talkId)!;
    const blink = document.querySelector<HTMLImageElement>(blinkId)!;
    for (const image of [talk, blink]) {
      image.addEventListener('load', () => { if (image.naturalWidth > 0) image.classList.add('is-ready'); });
      image.addEventListener('error', () => { image.classList.remove('is-ready', 'is-on'); });
    }
    return {
      side, slot, motion, base, talk, blink,
      renderer: createStandeeRenderer({ motion, speak, base }),
      phase: 'off', fadeTimer: 0, plate: null, breath: null, mouthPos: 0, blinkMix: 0,
    };
  }

  let pendingStage: number | undefined;
  const npcActor = makeActor('npc', '#avg-figure-slot', '#avg-figure', '#avg-figure-talk', '#avg-figure-blink');
  const playerActor = makeActor('player', '#avg-player-slot', '#avg-player', '#avg-player-talk', '#avg-player-blink');
  const actors = [npcActor, playerActor];

  const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

  function stopAuto() {
    window.clearTimeout(timer);
    timer = 0;
  }

  function remember(refs: readonly SceneRef[]) {
    if (!refs.length) return;
    save = markSeen(save, refs);
    writeAvg(save);
  }

  function restoreMusic() {
    hooks.useTrack(hooks.onMenu() ? hooks.menuMusic : hooks.currentMusic());
  }

  function setLayerLocked(locked: boolean) {
    stage.inert = locked;
    dock.inert = locked;
    logPanel.inert = locked;
    revealButton.inert = locked;
    nameInput.disabled = locked;
    for (const button of root.querySelectorAll<HTMLButtonElement>('button')) button.disabled = locked;
  }

  function endGate() {
    gateToken += 1;
    window.clearTimeout(gateTimer);
    gateTimer = 0;
    gating = false;
    chapterEl.hidden = true;
    root.classList.remove('is-chapter-gate');
    root.removeAttribute('aria-busy');
    setLayerLocked(false);
  }

  /** Black card between levels. The new scene is already current, so 「上一句」 cannot return. */
  function showChapterGate(next: PlayState) {
    const ref = next.queue[next.sceneIndex];
    const level = levelById(ref.levelId);
    const tip = chapterTip(`第${chapterNumberLabel(level.id)}章 · ${level.title.replace(/^第.+?关 · /, '')}`, ref.kind);
    chapterKicker.textContent = tip.kicker;
    chapterTitle.textContent = tip.title;
    chapterKind.textContent = tip.kind;
    stopAuto();
    textHidden = false;
    root.classList.remove('is-text-hidden');
    revealButton.hidden = true;
    hideButton.setAttribute('aria-pressed', 'false');
    logPanel.hidden = true;
    logList.replaceChildren();
    choices.hidden = true;
    gating = true;
    root.classList.add('is-chapter-gate');
    root.setAttribute('aria-busy', 'true');
    setLayerLocked(true);
    chapterEl.hidden = false;
    hooks.useTrack(sceneMusicStem(ref.levelId, ref.kind, level.music));
    const token = ++gateToken;
    window.clearTimeout(gateTimer);
    gateTimer = window.setTimeout(() => {
      if (token !== gateToken) return;
      gateTimer = 0;
      gating = false;
      chapterEl.hidden = true;
      root.classList.remove('is-chapter-gate');
      root.removeAttribute('aria-busy');
      setLayerLocked(false);
      paint();
      if (state && !askingName() && !advanceButton.disabled) advanceButton.focus({ preventScroll: true });
    }, CHAPTER_GATE_MS);
    chapterEl.focus({ preventScroll: true });
  }

  function finish() {
    stopStandee();
    endGate();
    const ending = mode;
    const openingStage = ending === 'opening' ? pendingStage : undefined;
    const plan = afterPlan;
    stopAuto();
    state = null;
    mode = null;
    root.hidden = true;
    logPanel.hidden = true;
    choices.hidden = true;
    if (ending === 'opening' && openingStage) {
      pendingStage = undefined;
      hooks.onEnterLevel(openingStage, { battleRush: true });
    } else if (ending === 'victory') {
      pending = null;
      afterPlan = null;
      if (plan?.after === 'next-level' && plan.nextLevelId) hooks.onEnterLevel(plan.nextLevelId, { battleRush: true });
      else {
        hooks.onVictoryDone();
        restoreMusic();
      }
    } else if (ending === 'journal') {
      restoreMusic();
      renderJournal();
      journal.hidden = false;
      hooks.shade();
      $('#story-close').focus();
    }
  }

  function apply(next: PlayState | null, seen: readonly SceneRef[], done: boolean, crossedChapter = false) {
    remember(seen);
    if (done || !next) { finish(); return; }
    state = next;
    if (crossedChapter) { showChapterGate(next); return; }
    paint();
  }

  function goAdvance() {
    if (gating || !state) return;
    if (textHidden) { setTextHidden(false); return; }
    if (state.logOpen) return;
    if (askingName()) commitNameFromInput();
    const step = advance(state, book);
    if (step.needsChoice) return;
    apply(step.state, step.seen, step.finished, step.crossedChapter);
  }

  function paintChoices(labels: { label: string }[]) {
    choices.replaceChildren();
    labels.forEach((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.choice = String(index);
      button.textContent = item.label;
      choices.append(button);
    });
    choices.hidden = labels.length === 0;
  }

  function formed(line: AvgLine, ref: SceneRef): AvgLine {
    return presentFormLine(ref.levelId, ref.kind, line, hooks.characterForm());
  }

  function voiced(line: AvgLine, ref: SceneRef, name: string): AvgLine {
    return presentLine(formed(line, ref), name);
  }

  function paintAuto(on: boolean) {
    const label = on ? '自动中' : '自动';
    autoButton.setAttribute('aria-pressed', String(on));
    autoButton.setAttribute('aria-label', label);
    autoButton.title = label;
    const text = autoButton.querySelector('.avg-label');
    if (text) text.textContent = label;
    autoButton.querySelector('.avg-ico-play')?.toggleAttribute('hidden', on);
    autoButton.querySelector('.avg-ico-pause')?.toggleAttribute('hidden', !on);
  }

  function paint() {
    if (gating || !state) return;
    const view = viewOf(state, book);
    if (!view) { finish(); return; }
    const level = levelById(view.ref.levelId);
    const chapter = chapterById(view.ref.levelId);
    const formedLine = formed(view.line, view.ref);
    const sceneLines = linesOf(chapter, view.ref.kind);
    const variant = cgVariantAt(sceneLines, view.lineIndex);
    const plate = scenePlate(view.ref.levelId, view.ref.kind, formedLine, hooks.characterForm(), variant);
    const formal = hasFormalCg(view.ref.levelId, view.ref.kind, hooks.characterForm());
    root.classList.toggle('is-formal-cg', formal);
    preloadFormalCg(view.ref, formal);
    paintBackground(plate.background, formal);
    const savedName = protagonistName(save);
    const lineKey = `${view.ref.levelId}:${view.ref.kind}:${view.lineIndex}:${view.waitingChoice ? 'choice' : 'shown'}`;
    const asking = Boolean(view.line.askName);
    if (asking && nameKey !== lineKey) {
      nameInput.value = save.name ?? '';
      nameKey = lineKey;
      if (!state.logOpen && !textHidden) nameInput.focus({ preventScroll: true });
    }
    if (!asking) nameKey = '';
    const activeName = asking ? (normalizePlayerName(nameInput.value) || savedName) : savedName;
    const spoken = presentLine(formedLine, activeName);
    const voice = lineVoice(spoken.speaker);
    const speech = voice === 'speech';
    const side = speechSide(spoken.speaker, activeName);
    const cast = stageCast({
      levelId: view.ref.levelId,
      kind: view.ref.kind,
      form: hooks.characterForm(),
      playerName: activeName,
      lines: linesOf(chapter, view.ref.kind),
      lineIndex: view.lineIndex,
      reply: state.reply,
      picks: state.picks,
    });
    if (cast.side !== 'player' && formedLine.expression) npcActor.base.dataset.expression = formedLine.expression;
    else delete npcActor.base.dataset.expression;
    speaker.hidden = asking || !speech;
    speaker.textContent = speech ? spoken.speaker ?? '' : '';
    panel.classList.toggle('is-speech', speech);
    panel.classList.toggle('is-narration', !speech);
    panel.classList.toggle('is-player', side === 'player');
    panel.classList.toggle('is-npc', side === 'npc');
    advanceButton.dataset.voice = voice;
    advanceButton.dataset.side = side;
    advanceButton.setAttribute('aria-roledescription', speech ? '对白' : '旁白');
    nameField.hidden = !asking;
    syncCast(formal ? hideCast(cast) : cast, chapter.name, spoken.speaker ?? activeName);
    syncUtterance({
      token: `${view.ref.levelId}:${view.ref.kind}:${view.lineIndex}:${state.reply ?? 'prompt'}`,
      text: spoken.text,
      side,
    });
    const count = view.sceneCount > 1 ? ` · ${view.sceneIndex + 1}/${view.sceneCount}` : '';
    meta.textContent = `第${chapterNumberLabel(level.id)}章 · ${level.title.replace(/^第.+?关 · /, '')} · ${KIND_LABEL[view.ref.kind]}${count}`;
    backButton.disabled = !view.canBack;
    paintAuto(state.auto);
    skipAllButton.hidden = view.sceneCount < 2;
    advanceButton.disabled = view.waitingChoice;
    advanceButton.setAttribute('aria-disabled', String(view.waitingChoice));
    paintChoices(view.choices.map(item => ({ label: substituteProtagonist(item.label, savedName) })));
    logButton.setAttribute('aria-pressed', String(state.logOpen));
    logPanel.hidden = !state.logOpen;
    if (state.logOpen) {
      logList.innerHTML = view.log.map((entry, index) => {
        const name = index === view.log.length - 1 ? activeName : savedName;
        const spoken = voiced(entry, view.ref, name);
        const who = spoken.speaker ? `<b>${escapeHtml(spoken.speaker)}</b>` : '<b>旁白</b>';
        const mark = index === view.log.length - 1 ? ' is-current' : '';
        return `<p class="avg-log-line${mark}">${who}<span>${escapeHtml(spoken.text)}</span></p>`;
      }).join('');
      const current = logList.querySelector('.is-current');
      current?.scrollIntoView({ block: 'nearest' });
    }
    hooks.useTrack(sceneMusicStem(view.ref.levelId, view.ref.kind, level.music));
    if (view.waitingChoice && !state.logOpen && !asking && !choices.contains(document.activeElement)) {
      choices.querySelector('button')?.focus();
    }
    schedule();
  }

  function setDiff(image: HTMLImageElement, file: string | null) {
    if (!file) {
      image.classList.remove('is-live', 'is-ready', 'is-on');
      if (image.hasAttribute('src')) image.removeAttribute('src');
      delete image.dataset.file;
      return;
    }
    if (image.dataset.file === file) {
      if (image.complete && image.naturalWidth > 0) image.classList.add('is-ready');
      return;
    }
    image.classList.remove('is-ready', 'is-on');
    image.dataset.file = file;
    image.classList.add('is-live');
    image.src = hooks.asset(file);
    if (image.complete && image.naturalWidth > 0) image.classList.add('is-ready');
  }

  function showStandeeFrame(actor: FigureActor, frame: StandeeFrame) {
    const talkOn = frame === 'talk' && actor.talk.classList.contains('is-ready');
    const blinkOn = frame === 'blink' && actor.blink.classList.contains('is-ready');
    actor.talk.classList.toggle('is-on', talkOn);
    actor.blink.classList.toggle('is-on', blinkOn);
    const visible = talkOn ? 'talk' : blinkOn ? 'blink' : 'base';
    if (actor.motion.dataset.frame !== visible) actor.motion.dataset.frame = visible;
  }

  function placeAnchor(slot: HTMLElement, anchor: StandeeAnchor) {
    slot.dataset.anchor = anchor;
    slot.classList.toggle('is-center', anchor === 'center');
    slot.classList.toggle('is-left', anchor === 'left');
    slot.classList.toggle('is-right', anchor === 'right');
  }

  function clearPlate(actor: FigureActor) {
    actor.plate = null;
    actor.breath = null;
    actor.mouthPos = 0;
    actor.blinkMix = 0;
    delete actor.motion.dataset.breath;
    setImage(actor.base, null, '');
    setDiff(actor.talk, null);
    setDiff(actor.blink, null);
    showStandeeFrame(actor, 'base');
  }

  function applyPhase(actor: FigureActor, next: FadePhase) {
    const previous = actor.phase;
    if (previous === next) return;
    actor.phase = next;
    actor.slot.dataset.fade = next;
    actor.slot.classList.toggle('is-off', next === 'off');
    actor.slot.classList.toggle('is-present', next !== 'off');
    actor.slot.toggleAttribute('aria-hidden', next === 'off');
    if (next === 'on') actor.slot.classList.add('is-shown');
    if (next === 'off' || next === 'leaving') actor.slot.classList.remove('is-shown');
    if (next === 'entering') {
      actor.slot.classList.remove('is-shown');
      if (reducedMotion.matches) actor.slot.classList.add('is-shown');
      else {
        void actor.slot.offsetWidth;
        window.requestAnimationFrame(() => {
          if (actor.phase === 'entering' || actor.phase === 'on') actor.slot.classList.add('is-shown');
        });
      }
    }
    window.clearTimeout(actor.fadeTimer);
    actor.fadeTimer = 0;
    if (!reducedMotion.matches && (next === 'entering' || next === 'leaving')) {
      actor.fadeTimer = window.setTimeout(() => {
        actor.fadeTimer = 0;
        if (actor.phase !== next) return;
        applyPhase(actor, settleFade(next));
      }, STANDEE_FADE_MS + 40);
    }
    if (next === 'off') clearPlate(actor);
  }

  function rememberBreath(actor: FigureActor) {
    if (!actor.plate || actor.phase === 'off') return;
    const timing = breathTiming(actor.plate, actor.side);
    actor.breath = timing;
    const stamp = `${timing.durationMs}:${timing.delayMs}`;
    if (actor.motion.dataset.breath === stamp) return;
    actor.motion.dataset.breath = stamp;
  }

  function syncDiffs(actor: FigureActor) {
    const diffs = actor.plate && actor.phase !== 'off'
      ? resolveStandeeDiffs(actor.plate)
      : { talk: null, talks: [] as string[], blink: null };
    setDiff(actor.talk, diffs.talk);
    setDiff(actor.blink, diffs.blink);
    if (actor.phase !== 'off') actor.renderer.setPlates(diffs.talks, diffs.blink, hooks.asset);
  }

  function syncActor(actor: FigureActor, member: { present: boolean; file: string | null; anchor: StandeeAnchor; lit: boolean }, alt: string) {
    placeAnchor(actor.slot, member.anchor);
    if (member.present) actor.slot.classList.toggle('is-dim', !member.lit);
    if (member.file) actor.plate = member.file;
    const next = resolveFade(actor.phase, member.present, reducedMotion.matches);
    if (next !== 'off' && actor.plate) setImage(actor.base, actor.plate, alt);
    if (next !== actor.phase) applyPhase(actor, next);
    else if (next === 'off') clearPlate(actor);
    else actor.slot.dataset.fade = actor.phase;
    rememberBreath(actor);
    syncDiffs(actor);
  }

  function hideCast(cast: ReturnType<typeof stageCast>): ReturnType<typeof stageCast> {
    return {
      side: cast.side,
      npc: { ...cast.npc, present: false, lit: false },
      player: { ...cast.player, present: false, lit: false },
    };
  }

  function syncCast(cast: ReturnType<typeof stageCast>, npcAlt: string, playerAlt: string) {
    syncActor(npcActor, cast.npc, npcAlt);
    syncActor(playerActor, cast.player, playerAlt);
    root.classList.toggle('is-pair', cast.npc.present && cast.player.present);
  }

  function preloadFormalCg(ref: SceneRef, formal: boolean) {
    if (!formal) return;
    const key = `${ref.levelId}:${ref.kind}:${hooks.characterForm()}`;
    if (preloadedScene === key) return;
    preloadedScene = key;
    const pair = formalCgPair(ref.levelId, stageSlotForScene(ref.kind), hooks.characterForm() === 'monster');
    if (!pair) return;
    for (const file of pair) {
      const image = new Image();
      image.src = hooks.asset(file);
    }
  }

  function settleBackground(file: string) {
    window.clearTimeout(bgFadeTimer);
    bgFadeTimer = 0;
    setImage(bg, file, '');
    bg.classList.remove('is-fading');
    bgNext.classList.remove('is-on');
    bgNext.hidden = true;
    bgNext.removeAttribute('src');
    delete bgNext.dataset.file;
    shownBg = file;
  }

  function paintBackground(file: string, formal: boolean) {
    if (shownBg === file) return;
    const instant = !shownBg || !formal || reducedMotion.matches || shownBg === file;
    if (instant) {
      bgFadeToken += 1;
      settleBackground(file);
      return;
    }
    const token = ++bgFadeToken;
    window.clearTimeout(bgFadeTimer);
    bgFadeTimer = 0;
    bgNext.hidden = false;
    bgNext.alt = '';
    bgNext.dataset.file = file;
    const beginFade = () => {
      if (token !== bgFadeToken) return;
      bgNext.classList.add('is-on');
      bg.classList.add('is-fading');
      bgFadeTimer = window.setTimeout(() => {
        if (token !== bgFadeToken) return;
        settleBackground(file);
      }, CG_CROSSFADE_MS);
    };
    const url = hooks.asset(file);
    if (bgNext.getAttribute('src') !== url) bgNext.src = url;
    if (bgNext.complete && bgNext.naturalWidth > 0) beginFade();
    else {
      bgNext.onload = () => beginFade();
      bgNext.onerror = () => { if (token === bgFadeToken) settleBackground(file); };
    }
    shownBg = file;
  }

  function paintTyped(full: string, shown: number) {
    const parts = typewriterParts(full, shown);
    if (parts.typed === typedShown && parts.rest === typedRest) return;
    typedShown = parts.typed;
    typedRest = parts.rest;
    const visible = document.createElement('span');
    visible.className = 'avg-typed';
    visible.textContent = parts.typed;
    text.replaceChildren(visible);
    if (!parts.rest) return;
    const pending = document.createElement('span');
    pending.className = 'avg-untyped';
    pending.textContent = parts.rest;
    text.append(pending);
  }

  function stepActor(actor: FigureActor, now: number, dt: number, speaking: boolean, elapsed: number, line: string) {
    if (actor.phase === 'off' || !actor.plate) {
      actor.motion.classList.remove('is-speaking');
      delete actor.motion.dataset.ears;
      delete actor.motion.dataset.ear;
      return;
    }
    const reduced = reducedMotion.matches;
    actor.motion.classList.toggle('is-speaking', speaking);
    const diffs = resolveStandeeDiffs(actor.plate);
    const shapeCount = diffs.talks.length;
    const seed = portraitSeed(actor.plate);
    const ears = resolveStandeeEars(actor.plate);
    // Mood plates of one body share the breath identity, so a face change does not restart the flick.
    // The clock runs while this portrait speaks and while it waits, including when it is dimmed as the listener.
    const earSeed = portraitSeed(breathIdentity(actor.plate, actor.side));
    const earPose = ears ? earTwitchPose(now, earSeed, reduced) : { left: 0, right: 0 };
    if (ears) actor.motion.dataset.ears = 'on';
    else delete actor.motion.dataset.ears;
    actor.motion.dataset.ear = `${earPose.left.toFixed(3)}:${earPose.right.toFixed(3)}`;
    const mouthTarget = !reduced && speaking && shapeCount > 0 && actor.renderer.talksReady
      ? mouthChain({ speaking: true, elapsedMs: elapsed, text: line, shapeCount, seed })
      : 0;
    actor.mouthPos = shapeCount === 0 || reduced ? 0 : approachChain(actor.mouthPos, mouthTarget, dt);
    const blinkTarget = !reduced && !speaking && Boolean(diffs.blink) && actor.renderer.blinkReady && isBlinking(now, seed) ? 1 : 0;
    actor.blinkMix = reduced ? 0 : approachChain(actor.blinkMix, blinkTarget, dt, 50);
    const shaped = weightsFromChain(actor.mouthPos, shapeCount);
    const mouthScale = 1 - actor.blinkMix;
    const frame: StandeeFrame = actor.blinkMix > 0.55 && actor.mouthPos < 0.35 ? 'blink' : actor.mouthPos > 0.28 ? 'talk' : 'base';
    showStandeeFrame(actor, reduced ? 'base' : frame);
    const inhale = reduced || !actor.breath ? 0 : breathInhale(now, actor.breath);
    actor.motion.dataset.inhale = inhale.toFixed(3);
    actor.motion.dataset.mouth = actor.mouthPos.toFixed(3);
    actor.renderer.draw({
      inhale,
      closed: shaped.closed * mouthScale,
      talks: shaped.talks.map(weight => weight * mouthScale),
      blink: actor.blinkMix,
      ears,
      earLeft: earPose.left,
      earRight: earPose.right,
    });
  }

  function stepActors(now: number) {
    const dt = lastStandeeNow ? Math.min(64, Math.max(0, now - lastStandeeNow)) : 16;
    lastStandeeNow = now;
    const reduced = reducedMotion.matches;
    let speakingSide: SpeakerSide = 'narration';
    let elapsed = 0;
    let line = '';
    if (uttered) {
      elapsed = now - uttered.started;
      line = uttered.text;
      const length = Array.from(uttered.text).length;
      const shown = revealedCount(uttered.text, elapsed, reduced);
      if (!textHidden && !gating) paintTyped(uttered.text, shown);
      if (!textHidden && !gating && isActivelySpeaking({
        side: uttered.side, shown, textLength: length, reducedMotion: reduced,
      })) speakingSide = uttered.side;
    }
    for (const actor of actors) stepActor(actor, now, dt, speakingSide === actor.side, elapsed, line);
  }

  function ensureStandeeLoop() {
    if (standeeRaf) return;
    standeeRaf = window.requestAnimationFrame(onStandeeFrame);
  }

  function onStandeeFrame(now: number) {
    standeeRaf = 0;
    if (!state || root.hidden) return;
    if (gating) {
      for (const actor of actors) {
        actor.motion.classList.remove('is-speaking');
        showStandeeFrame(actor, 'base');
      }
    } else stepActors(now);
    standeeRaf = window.requestAnimationFrame(onStandeeFrame);
  }

  function syncUtterance(next: { token: string; text: string; side: SpeakerSide }) {
    if (!uttered || uttered.token !== next.token) {
      uttered = { ...next, started: performance.now() };
      typedShown = '\0';
      typedRest = '\0';
    } else {
      uttered.text = next.text;
      uttered.side = next.side;
    }
    stepActors(performance.now());
    ensureStandeeLoop();
  }

  function stopStandee() {
    if (standeeRaf) window.cancelAnimationFrame(standeeRaf);
    standeeRaf = 0;
    uttered = null;
    typedShown = '';
    typedRest = '';
    lastStandeeNow = 0;
    root.classList.remove('is-pair', 'is-formal-cg');
    window.clearTimeout(bgFadeTimer);
    bgFadeTimer = 0;
    bgFadeToken += 1;
    shownBg = '';
    preloadedScene = '';
    bg.classList.remove('is-fading');
    bgNext.classList.remove('is-on');
    bgNext.hidden = true;
    for (const actor of actors) {
      window.clearTimeout(actor.fadeTimer);
      actor.fadeTimer = 0;
      actor.phase = 'off';
      actor.motion.classList.remove('is-speaking', 'is-drawn');
      delete actor.motion.dataset.ears;
      delete actor.motion.dataset.ear;
      actor.slot.classList.remove('is-shown', 'is-present', 'is-dim');
      actor.slot.classList.add('is-off');
      actor.slot.dataset.fade = 'off';
      clearPlate(actor);
      actor.renderer.release();
    }
  }

  function setImage(image: HTMLImageElement, file: string | null, alt: string) {
    if (!file) {
      image.hidden = true;
      image.removeAttribute('src');
      delete image.dataset.file;
      return;
    }
    image.hidden = false;
    image.alt = alt;
    if (image.dataset.file !== file) {
      image.dataset.file = file;
      image.src = hooks.asset(file);
    }
  }

  function askingName() {
    if (!state || textHidden) return false;
    return Boolean(viewOf(state, book)?.line.askName);
  }

  function paintLead() {
    const lead = document.querySelector('#story-lead');
    if (lead) lead.textContent = `巡印者${protagonistName(save)}不能留下。初见在进关之前，解封在通关之后。已读的章可以重看，选择可以再选一次。`;
  }

  function syncMenuName() {
    const menu = document.querySelector<HTMLInputElement>('#menu-name');
    if (menu && document.activeElement !== menu) menu.value = protagonistName(save);
  }

  function commitNameFromInput() {
    const chosen = normalizePlayerName(nameInput.value);
    save = chosen ? { ...save, name: chosen } : { seen: save.seen };
    writeAvg(save);
    paintLead();
    syncMenuName();
  }

  function setTextHidden(hidden: boolean) {
    textHidden = hidden;
    root.classList.toggle('is-text-hidden', hidden);
    revealButton.hidden = !hidden;
    hideButton.setAttribute('aria-pressed', String(hidden));
    if (hidden) stopAuto();
    else schedule();
    if (uttered) stepActors(performance.now());
  }

  function escapeHtml(value: string) {
    return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
  }

  function schedule() {
    stopAuto();
    if (!state?.auto || state.logOpen || textHidden) return;
    const view = viewOf(state, book);
    if (!view || view.waitingChoice || view.line.askName) return;
    timer = window.setTimeout(goAdvance, autoDelayMs(voiced(view.line, view.ref, protagonistName(save)).text));
  }

  function begin(queue: readonly SceneRef[], nextMode: Mode) {
    stopAuto();
    setTextHidden(false);
    nameKey = '';
    mode = nextMode;
    state = startPlayback(queue);
    journal.hidden = true;
    root.hidden = false;
    paint();
    hooks.shade();
    if (!askingName()) advanceButton.focus({ preventScroll: true });
  }

  function renderJournal() {
    const sections = journalSectionViews({
      seen: (levelId, kind) => hasSeen(save, { levelId, kind }),
      rewardsFor: levelId => hooks.rewardsFor(levelId),
    });
    $('#story-list').innerHTML = sections.map(section => {
      const items = section.cards.map(card => `<button type="button" class="story-item${card.open ? '' : ' is-locked'}" data-level="${section.levelId}" data-kind="${card.kind}" ${card.open ? '' : 'disabled'}>
          <span>${card.title}</span><small>${card.note}</small></button>`).join('');
      return `<section class="story-level"><h3>${section.heading}</h3><div class="story-row">${items}</div></section>`;
    }).join('');
  }

  function openJournal() {
    renderJournal();
    journal.hidden = false;
    hooks.shade();
    $('#story-close').focus();
  }

  function closeJournal() {
    journal.hidden = true;
    hooks.shade();
  }

  function closeAll() {
    stopStandee();
    endGate();
    stopAuto();
    const wasJournal = mode === 'journal';
    state = null;
    mode = null;
    pending = null;
    afterPlan = null;
    started = true;
    root.hidden = true;
    logPanel.hidden = true;
    choices.hidden = true;
    journal.hidden = true;
    if (wasJournal) restoreMusic();
    hooks.shade();
  }

  function consumeStandeeTap(event: MouseEvent): boolean {
    if (npcActor.phase === 'off' || npcActor.slot.classList.contains('is-off')) return false;
    return npcActor.renderer.tapClient?.(event.clientX, event.clientY) ?? false;
  }
  stage.addEventListener('click', event => {
    if (gating || !state || state.logOpen) return;
    if (consumeStandeeTap(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    goAdvance();
  });
  advanceButton.addEventListener('click', () => { if (gating || !state || state.logOpen) return; goAdvance(); });
  chapterEl.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); });
  choices.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-choice]');
    if (!button || !state || gating) return;
    event.stopPropagation();
    state = choose(state, book, Number(button.dataset.choice));
    paint();
  });
  $('#avg-back').addEventListener('click', () => { if (gating || !state) return; state = back(state, book); paint(); });
  $('#avg-skip').addEventListener('click', () => {
    if (gating || !state) return;
    const step = skipScene(state, book);
    apply(step.state, step.seen, step.finished, step.crossedChapter);
  });
  skipAllButton.addEventListener('click', () => {
    if (gating || !state) return;
    const step = skipAll(state, book);
    apply(step.state, step.seen, step.finished, step.crossedChapter);
  });
  autoButton.addEventListener('click', () => { if (gating || !state) return; state = toggleAuto(state); paint(); });
  hideButton.addEventListener('click', event => { event.stopPropagation(); if (gating || !state) return; setTextHidden(true); });
  revealButton.addEventListener('click', event => { event.stopPropagation(); if (gating) return; setTextHidden(false); });
  nameInput.addEventListener('input', () => { if (state && askingName()) paint(); });
  nameRoll.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    if (!askingName()) return;
    nameInput.value = rollPlayerName(Math.random, nameInput.value.trim());
    paint();
  });
  nameField.addEventListener('click', event => event.stopPropagation());
  logButton.addEventListener('click', () => { if (gating || !state) return; state = toggleLog(state); paint(); });
  $('#avg-log-close').addEventListener('click', () => { if (gating || !state) return; state = toggleLog({ ...state, logOpen: true }); paint(); });
  $('#avg-leave').addEventListener('click', () => { if (gating) return; hooks.onLeave(); });
  $('#story-list').addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-kind]');
    if (!button || button.disabled) return;
    const levelId = Number(button.dataset.level);
    const kind = button.dataset.kind as SceneKind;
    begin([{ levelId, kind }], 'journal');
  });
  $('#story-close').addEventListener('click', closeJournal);
  paintLead();

  return {
    avgOpen: () => state !== null,
    journalOpen: () => !journal.hidden,
    openJournal,
    closeJournal,
    closeAll,
    seen: (ref: SceneRef) => hasSeen(save, ref),
    noteVictory(levelId: number, fresh: readonly RewardId[]) {
      afterPlan = planVictory({
        levelId,
        levelCount: LEVELS.length,
        fresh,
        seenOpening: (stageId, slot) => {
          const next = stageById(stageId);
          return hasSeen(save, { levelId: next.chapterId, kind: openingScene(stageId).kind });
        },
      });
      pending = afterPlan.queue;
      started = false;
    },
    playOpening(stageId: number) {
      pending = null;
      afterPlan = null;
      started = true;
      pendingStage = stageId;
      begin([openingScene(stageId)], 'opening');
    },
    maybeStart() {
      if (started || !pending?.length || state) return;
      const queue = pending;
      started = true;
      begin(queue, 'victory');
    },
    willPlay: () => Boolean(pending?.length),
    resetSave() {
      save = save.name ? { seen: [], name: save.name } : { seen: [] };
      if (save.name) writeAvg(save);
      paintLead();
      syncMenuName();
    },
    setName(raw: string) {
      const chosen = normalizePlayerName(raw);
      save = chosen ? { ...save, name: chosen } : { seen: save.seen };
      writeAvg(save);
      paintLead();
      syncMenuName();
      if (state) paint();
    },
    protagonistName: () => protagonistName(save),
    handleKey(event: KeyboardEvent) {
      if (gating) return true;
      if (state && askingName() && event.target === nameInput) {
        if (event.isComposing) return false;
        if (event.code === 'Enter' || event.code === 'NumpadEnter') { goAdvance(); return true; }
        return false;
      }
      if (state) {
        if (event.code === 'Escape') {
          if (state.logOpen) { state = toggleLog(state); paint(); }
          else if (mode === 'journal') finish();
          else {
            const step = skipScene(state, book);
            apply(step.state, step.seen, step.finished, step.crossedChapter);
          }
          return true;
        }
        if (state.logOpen) return false;
        if (event.code === 'ArrowLeft' || event.code === 'ArrowUp') {
          state = back(state, book); paint(); return true;
        }
        const view = viewOf(state, book);
        if (view?.waitingChoice) {
          if (event.code === 'Tab' || event.code === 'Enter' || event.code === 'NumpadEnter' || event.code === 'Space') return false;
          return true;
        }
        if (event.code === 'ArrowRight' || event.code === 'ArrowDown' || event.code === 'Space' || event.code === 'Enter' || event.code === 'NumpadEnter') {
          goAdvance(); return true;
        }
        if (event.code === 'KeyA') { state = toggleAuto(state); paint(); return true; }
        if (event.code === 'KeyL') { state = toggleLog(state); paint(); return true; }
        return event.code !== 'Tab';
      }
      if (!journal.hidden && event.code === 'Escape') { closeJournal(); return true; }
      return false;
    },
    refreshForm() { if (state) paint(); },
  };
}
