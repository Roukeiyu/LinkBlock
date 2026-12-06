import { LEVELS, levelById } from '../levels';
import type { RewardId } from '../rewards';
import { scenePlate } from './art';
import {
  advance, autoDelayMs, back, bookFromChapters, queueFromFresh, sceneUnlocked, skipAll, skipScene,
  startPlayback, toggleAuto, toggleLog, viewOf, type PlayState, type SceneRef,
} from './engine';
import { chapterById, CHAPTERS, PROTAGONIST } from './story';
import type { SceneKind } from './script';
import { hasSeen, markSeen, readAvg, writeAvg, type AvgSave } from './storage';

const book = bookFromChapters(CHAPTERS);
const KIND_LABEL: Record<SceneKind, string> = { main: '通关解封', extra: '满血余韵', reward: '魔物相认' };

export interface StoryHooks {
  asset: (file: string) => string;
  useTrack: (stem: string) => void;
  menuMusic: string;
  currentMusic: () => string;
  onMenu: () => boolean;
  rewardsFor: (levelId: number) => { clear: boolean; ninety: boolean; perfect: boolean };
  onVictoryDone: () => void;
  shade: () => void;
}

type Mode = 'victory' | 'journal';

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

  let save: AvgSave = readAvg();
  let state: PlayState | null = null;
  let mode: Mode | null = null;
  let pending: SceneRef[] | null = null;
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
    stopAuto();
    state = null;
    mode = null;
    root.hidden = true;
    logPanel.hidden = true;
    if (ending === 'victory') {
      pending = null;
      hooks.onVictoryDone();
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
    if (!state) return;
    const step = advance(state, book);
    apply(step.state, step.seen, step.finished);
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
    speaker.hidden = !view.line.speaker;
    speaker.textContent = view.line.speaker ?? '';
    text.textContent = view.line.text;
    const count = view.sceneCount > 1 ? ` · ${view.sceneIndex + 1}/${view.sceneCount}` : '';
    meta.textContent = `${level.title} · ${KIND_LABEL[view.ref.kind]}${count}`;
    backButton.disabled = !view.canBack;
    autoButton.setAttribute('aria-pressed', String(state.auto));
    autoButton.textContent = state.auto ? '自动中' : '自动';
    skipAllButton.hidden = view.sceneCount < 2;
    logButton.setAttribute('aria-pressed', String(state.logOpen));
    logPanel.hidden = !state.logOpen;
    if (state.logOpen) {
      logList.innerHTML = view.log.map((line, index) => {
        const who = line.speaker ? `<b>${line.speaker}</b>` : '<b>旁白</b>';
        const mark = index === view.lineIndex ? ' is-current' : '';
        return `<p class="avg-log-line${mark}">${who}<span>${line.text}</span></p>`;
      }).join('');
      const current = logList.querySelector('.is-current');
      current?.scrollIntoView({ block: 'nearest' });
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
    if (!view) return;
    timer = window.setTimeout(goAdvance, autoDelayMs(view.line.text));
  }

  function begin(queue: readonly SceneRef[], nextMode: Mode) {
    stopAuto();
    mode = nextMode;
    state = startPlayback(queue);
    journal.hidden = true;
    root.hidden = false;
    const first = queue[0];
    if (first) hooks.useTrack(levelById(first.levelId).music);
    paint();
    hooks.shade();
    advanceButton.focus();
  }

  function renderJournal() {
    $('#story-list').innerHTML = LEVELS.map(level => {
      const chapter = chapterById(level.id);
      const rewards = hooks.rewardsFor(level.id);
      const items = (['main', 'extra', 'reward'] as const).map(kind => {
        const open = sceneUnlocked(rewards, kind);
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
    started = true;
    root.hidden = true;
    logPanel.hidden = true;
    journal.hidden = true;
    if (wasJournal) restoreMusic();
    hooks.shade();
  }

  stage.addEventListener('click', () => { if (state && !state.logOpen) goAdvance(); });
  advanceButton.addEventListener('click', () => { if (state && !state.logOpen) goAdvance(); });
  $('#avg-back').addEventListener('click', () => { if (state) { state = back(state, book); paint(); } });
  $('#avg-skip').addEventListener('click', () => {
    if (!state) return;
    const step = skipScene(state, book);
    apply(step.state, step.seen, step.finished);
  });
  skipAllButton.addEventListener('click', () => {
    if (!state) return;
    const step = skipAll(state);
    apply(step.state, step.seen, step.finished);
  });
  autoButton.addEventListener('click', () => { if (state) { state = toggleAuto(state); paint(); } });
  logButton.addEventListener('click', () => { if (state) { state = toggleLog(state); paint(); } });
  $('#avg-log-close').addEventListener('click', () => { if (state) { state = toggleLog({ ...state, logOpen: true }); paint(); } });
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
    noteVictory(levelId: number, fresh: readonly RewardId[]) {
      pending = queueFromFresh(levelId, fresh);
      started = false;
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
