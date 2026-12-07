import { LEVELS, levelById } from '../levels';
import type { RewardId } from '../rewards';
import { scenePlate } from './art';
import {
  advance, autoDelayMs, back, bookFromChapters, choose, sceneUnlocked, skipAll, skipScene,
  startPlayback, toggleAuto, toggleLog, viewOf, type PlayState, type SceneRef,
} from './engine';
import { planVictory, type VictoryPlan } from './loop';
import { chapterById, CHAPTERS, PROTAGONIST } from './story';
import type { SceneKind } from './script';
import { hasSeen, markSeen, readAvg, writeAvg, type AvgSave } from './storage';

const book = bookFromChapters(CHAPTERS);
const KIND_LABEL: Record<SceneKind, string> = { opening: '初见', main: '通关解封', extra: '满血余韵', reward: '魔物相认' };
const JOURNAL_KINDS: readonly SceneKind[] = ['opening', 'main', 'extra', 'reward'];

export interface StoryHooks {
  asset: (file: string) => string;
  useTrack: (stem: string) => void;
  menuMusic: string;
  currentMusic: () => string;
  onMenu: () => boolean;
  rewardsFor: (levelId: number) => { clear: boolean; ninety: boolean; perfect: boolean };
  onVictoryDone: () => void;
  /** Opening finished, or a first clear walked into the next chapter. */
  onEnterLevel: (levelId: number) => void;
  /** Leave the story for the title menu without finishing the current scene. */
  onLeave: () => void;
  shade: () => void;
}

type Mode = 'opening' | 'victory' | 'journal';

export function mountStory(hooks: StoryHooks) {
  const root = document.querySelector<HTMLElement>('#avg')!;
  const journal = document.querySelector<HTMLElement>('#story')!;
  const stage = document.querySelector<HTMLElement>('#avg-stage')!;
  const advanceButton = document.querySelector<HTMLButtonElement>('#avg-advance')!;
  const speaker = document.querySelector<HTMLElement>('#avg-speaker')!;
  const text = document.querySelector<HTMLElement>('#avg-text')!;
  const meta = document.querySelector<HTMLElement>('#avg-meta')!;
  const bg = document.querySelector<HTMLImageElement>('#avg-bg')!;
  const figure = document.querySelector<HTMLImageElement>('#avg-figure')!;
  const autoButton = document.querySelector<HTMLButtonElement>('#avg-auto')!;
  const skipAllButton = document.querySelector<HTMLButtonElement>('#avg-skip-all')!;
  const backButton = document.querySelector<HTMLButtonElement>('#avg-back')!;
  const logPanel = document.querySelector<HTMLElement>('#avg-log-panel')!;
  const logList = document.querySelector<HTMLElement>('#avg-log-list')!;
  const logButton = document.querySelector<HTMLButtonElement>('#avg-log')!;
  const choices = document.querySelector<HTMLElement>('#avg-choices')!;

  let save: AvgSave = readAvg();
  let state: PlayState | null = null;
  let mode: Mode | null = null;
  let pending: SceneRef[] | null = null;
  let afterPlan: VictoryPlan | null = null;
  let started = false;
  let timer = 0;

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

  function finish() {
    const ending = mode;
    const openingLevel = ending === 'opening' ? state?.queue[0]?.levelId : undefined;
    const plan = afterPlan;
    stopAuto();
    state = null;
    mode = null;
    root.hidden = true;
    logPanel.hidden = true;
    choices.hidden = true;
    if (ending === 'opening' && openingLevel) {
      hooks.onEnterLevel(openingLevel);
    } else if (ending === 'victory') {
      pending = null;
      afterPlan = null;
      if (plan?.after === 'next-level' && plan.nextLevelId) hooks.onEnterLevel(plan.nextLevelId);
      else hooks.onVictoryDone();
    } else if (ending === 'journal') {
      restoreMusic();
      renderJournal();
      journal.hidden = false;
      hooks.shade();
      $('#story-close').focus();
    }
  }

  function apply(next: PlayState | null, seen: readonly SceneRef[], done: boolean) {
    remember(seen);
    if (done || !next) { finish(); return; }
    state = next;
    paint();
  }

  function goAdvance() {
    if (!state || state.logOpen) return;
    const step = advance(state, book);
    if (step.needsChoice) return;
    apply(step.state, step.seen, step.finished);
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

  function paint() {
    if (!state) return;
    const view = viewOf(state, book);
    if (!view) { finish(); return; }
    const level = levelById(view.ref.levelId);
    const chapter = chapterById(view.ref.levelId);
    const plate = scenePlate(view.ref.levelId, view.ref.kind, view.line);
    setImage(bg, plate.background, '');
    setImage(figure, plate.cutout, plate.cutout ? `${chapter.name}` : '');
    if (view.line.expression) figure.dataset.expression = view.line.expression;
    else delete figure.dataset.expression;
    speaker.hidden = !view.line.speaker;
    speaker.textContent = view.line.speaker ?? '';
    text.textContent = view.line.text;
    const count = view.sceneCount > 1 ? ` · ${view.sceneIndex + 1}/${view.sceneCount}` : '';
    meta.textContent = `${level.title} · ${KIND_LABEL[view.ref.kind]}${count}`;
    backButton.disabled = !view.canBack;
    autoButton.setAttribute('aria-pressed', String(state.auto));
    autoButton.textContent = state.auto ? '自动中' : '自动';
    skipAllButton.hidden = view.sceneCount < 2;
    advanceButton.disabled = view.waitingChoice;
    advanceButton.setAttribute('aria-disabled', String(view.waitingChoice));
    paintChoices(view.choices);
    logButton.setAttribute('aria-pressed', String(state.logOpen));
    logPanel.hidden = !state.logOpen;
    if (state.logOpen) {
      logList.innerHTML = view.log.map((line, index) => {
        const who = line.speaker ? `<b>${line.speaker}</b>` : '<b>旁白</b>';
        const mark = index === view.log.length - 1 ? ' is-current' : '';
        return `<p class="avg-log-line${mark}">${who}<span>${line.text}</span></p>`;
      }).join('');
      const current = logList.querySelector('.is-current');
      current?.scrollIntoView({ block: 'nearest' });
    }
    hooks.useTrack(level.music);
    if (view.waitingChoice && !state.logOpen && !choices.contains(document.activeElement)) {
      choices.querySelector('button')?.focus();
    }
    schedule();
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

  function schedule() {
    stopAuto();
    if (!state?.auto || state.logOpen) return;
    const view = viewOf(state, book);
    if (!view || view.waitingChoice) return;
    timer = window.setTimeout(goAdvance, autoDelayMs(view.line.text));
  }

  function begin(queue: readonly SceneRef[], nextMode: Mode) {
    stopAuto();
    mode = nextMode;
    state = startPlayback(queue);
    journal.hidden = true;
    root.hidden = false;
    paint();
    hooks.shade();
    advanceButton.focus();
  }

  function journalOpenFor(levelId: number, kind: SceneKind, rewards: { clear: boolean; ninety: boolean; perfect: boolean }) {
    if (kind === 'opening') return hasSeen(save, { levelId, kind: 'opening' }) || rewards.clear;
    return sceneUnlocked(rewards, kind);
  }

  function renderJournal() {
    $('#story-list').innerHTML = LEVELS.map(level => {
      const chapter = chapterById(level.id);
      const rewards = hooks.rewardsFor(level.id);
      const items = JOURNAL_KINDS.map(kind => {
        const open = journalOpenFor(level.id, kind, rewards);
        const seen = hasSeen(save, { levelId: level.id, kind });
        const note = open ? (seen ? '已读 · 重看' : '阅读') : '未解锁';
        return `<button type="button" class="story-item${open ? '' : ' is-locked'}" data-level="${level.id}" data-kind="${kind}" ${open ? '' : 'disabled'}>
          <span>${chapter.name} · ${KIND_LABEL[kind]}</span><small>${note}</small></button>`;
      }).join('');
      return `<section class="story-level"><h3>${level.title}</h3><div class="story-row">${items}</div></section>`;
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

  stage.addEventListener('click', () => { if (state && !state.logOpen) goAdvance(); });
  advanceButton.addEventListener('click', () => { if (state && !state.logOpen) goAdvance(); });
  choices.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-choice]');
    if (!button || !state) return;
    event.stopPropagation();
    state = choose(state, book, Number(button.dataset.choice));
    paint();
  });
  $('#avg-back').addEventListener('click', () => { if (state) { state = back(state, book); paint(); } });
  $('#avg-skip').addEventListener('click', () => {
    if (!state) return;
    const step = skipScene(state, book);
    apply(step.state, step.seen, step.finished);
  });
  skipAllButton.addEventListener('click', () => {
    if (!state) return;
    const step = skipAll(state, book);
    apply(step.state, step.seen, step.finished);
  });
  autoButton.addEventListener('click', () => { if (state) { state = toggleAuto(state); paint(); } });
  logButton.addEventListener('click', () => { if (state) { state = toggleLog(state); paint(); } });
  $('#avg-log-close').addEventListener('click', () => { if (state) { state = toggleLog({ ...state, logOpen: true }); paint(); } });
  $('#avg-leave').addEventListener('click', () => hooks.onLeave());
  $('#story-list').addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-kind]');
    if (!button || button.disabled) return;
    const levelId = Number(button.dataset.level);
    const kind = button.dataset.kind as SceneKind;
    begin([{ levelId, kind }], 'journal');
  });
  $('#story-close').addEventListener('click', closeJournal);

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
        seenOpening: id => hasSeen(save, { levelId: id, kind: 'opening' }),
      });
      pending = afterPlan.queue;
      started = false;
    },
    playOpening(levelId: number) {
      pending = null;
      afterPlan = null;
      started = true;
      begin([{ levelId, kind: 'opening' }], 'opening');
    },
    maybeStart() {
      if (started || !pending?.length || state) return;
      const queue = pending;
      started = true;
      begin(queue, 'victory');
    },
    willPlay: () => Boolean(pending?.length),
    resetSave() { save = { seen: [] }; },
    handleKey(event: KeyboardEvent) {
      if (state) {
        if (event.code === 'Escape') {
          if (state.logOpen) { state = toggleLog(state); paint(); }
          else if (mode === 'journal') finish();
          else {
            const step = skipScene(state, book);
            apply(step.state, step.seen, step.finished);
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
    protagonist: PROTAGONIST,
  };
}
