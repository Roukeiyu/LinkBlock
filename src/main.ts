import './style.css';
import { Game, type Direction, type GameEvent } from './engine';
import { renderEnemy, renderPlayerSpirit } from './render-enemies';
import { OPENING_SECONDS, openingPercent } from './opening';
import { DragJoystick } from './joystick';
import { bindLandscapes, clipPolygons, drawLandscape, lakeDissolve, lakeTheme, polygonPath, enemyCelebration, bossHitPulse, inkSlayFlash, pickupBurst, sealBreak, type CaptureEffect } from './effects';
import { codexForProgress, applyUnlocks, readCodex, rewardsFor, writeCodex, type Codex, type RewardId } from './rewards';
import { CAMPAIGN_MENU_NOTE, LEVELS, STAGES, artworkRevision, bossConfigFor, chapterMainCleared, clearedChapterCount, gameOptionsFor, hiddenUnlocked, levelById, nextMainStage, noteClear, readLevelProgress, stageAvailable, stageById, writeLevelProgress, type LevelDef, type LevelProgress, type StageDef, type StageSlot } from './levels';
import { hasFormalCgReward, stageCgPath } from './avg/art';
import { maskFromPixels } from './completion';
import { useSpriteSheet } from './render-enemies';
import { lakeAudio, MENU_MUSIC } from './audio';
import { POWER_UP_COLORS, POWER_UP_KINDS, POWER_UP_LABELS, POWER_UP_RADIUS, POWER_UP_RESPAWN_SECONDS, WARD_RADIUS, type PowerUp } from './powerups';
import { SLAY_INK, SLAY_INK_GLOW } from './slay-ink';
import { CHARACTER_FORM_KEY, hasChosenCharacterForm, readCharacterForm, type CharacterForm } from './avg/form';
import { mountStory, type AvgLevelEntry } from './avg/view';
import { STAT_CAP, STAT_COST, STAT_IDS, STAT_LABELS, STAT_NOTES, adjustAllocation, badgePoints, emptyAllocation, modifiersFor, readAllocation, spent, writeAllocation, PROGRESS_STORAGE_KEYS, type StatAllocation, type StatId } from './stats';
import { approachDirection, capturePlan, directionVector, movementGoal, readyForDrillStand, shoreStand, travelAlong, type CapturePlan } from './drill';
import { advanceLesson, campaignReach, coverStatNote, LESSONS, lessonPreview, mergeUnlocked, pendingLesson, powerUpSpawnFor, readTutorial, rememberLesson, statsPanelCopy, unlockedStats, visibleAllocation, writeTutorial, TUTORIAL_KEY, type Lesson, type LessonSignal, type LessonStep, type TutorialMemory } from './tutorial';

const ui = (name: string) => `${import.meta.env.BASE_URL}ui/${name}`;
const icon = (name: string) => {
  const paths: Record<string, string> = {
    sound: '<path d="m11 5-6 4H2v6h3l6 4V5Zm4 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    reset: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    levels: '<path d="m3 7 9-4 9 4-9 4-9-4Zm0 5 9 4 9-4M3 17l9 4 9-4"/>',
    gallery: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-7 5 8"/>',
    guide: '<path d="M12 5v16M3 3c4-1 6 0 9 2 3-2 5-3 9-2v16c-4-1-6 0-9 2-3-2-5-3-9-2V3Z"/>',
    settings: '<path d="M4 7h5m4 0h7M4 17h9m4 0h3"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
    stats: '<path d="m12 3 7 4v6c0 4.5-3 7.5-7 8.5-4-1-7-4-7-8.5V7l7-4Z"/><path d="M9.5 12h5M12 9.5v5"/>',
    back: '<path d="M15 6 9 12l6 6"/>',
    log: '<path d="M12 5v16M3 3c4-1 6 0 9 2 3-2 5-3 9-2v16c-4-1-6 0-9 2-3-2-5-3-9-2V3Z"/>',
    play: '<path d="M8 5.5v13l11-6.5-11-6.5Z"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.5 13.5 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><path d="M2 2 22 22"/>',
    skip: '<path d="M5 5v14l9-7-9-7Z"/><path d="M17 5v14"/>',
    skipAll: '<path d="M2 6v12l6-6-6-6Z"/><path d="M10 6v12l6-6-6-6Z"/><path d="M20 6v12"/>',
    leave: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
};
const dieIcon = `<svg class="die" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="2.2" y="2.2" width="19.6" height="19.6" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="8" cy="8" r="1.35" fill="currentColor"/><circle cx="16" cy="8" r="1.35" fill="currentColor"/><circle cx="12" cy="12" r="1.35" fill="currentColor"/><circle cx="8" cy="16" r="1.35" fill="currentColor"/><circle cx="16" cy="16" r="1.35" fill="currentColor"/></svg>`;

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div id="title-screen" class="title-screen">
    <div id="form-prompt" class="form-prompt" hidden role="group" aria-label="选择角色形态">
      <p>选择角色形态。之后可在设置里修改。</p>
      <div class="form-prompt-actions"><button id="form-human" type="button">人形</button><button id="form-monster" type="button">魔物</button></div>
    </div>
    <div class="candle-glow" aria-hidden="true"></div>
    <div class="dust" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i style="left:${6 + (i * 7) % 88}%;animation-delay:-${i * 0.8}s;animation-duration:${9 + (i % 5)}s"></i>`).join('')}</div>
    <div class="menu-layout">
    <div class="menu-hero">
      <div class="menu-brandmark"><img class="menu-logo" src="${ui('logo.png')}" alt="LinkBlock 解封" /></div>
      <p class="menu-tagline">沿岸而行，以线解封。</p>
      <img class="ink-rule" src="${ui('ink_divider.png')}" alt="" />
    </div>
    <div class="menu-page" aria-label="主菜单">
      <p class="menu-invitation">翻开新的一页</p>
      <div class="menu-start-row">
        <button id="menu-start" class="menu-btn menu-primary is-selected" type="button" aria-current="true"><img src="${ui('wax_seal_red.png')}" alt="" /><span>开始游戏</span>${icon('arrow')}</button>
        <button id="cover-stats" class="menu-btn cover-stats" type="button" hidden>${icon('stats')}<span>属性分配<small id="cover-stats-note">暂无点数</small></span></button>
      </div>
      <nav class="menu-links" aria-label="探索选项">
        <button id="menu-levels" class="menu-btn" type="button">${icon('levels')}<span>选择关卡<small aria-hidden="true">${CAMPAIGN_MENU_NOTE}</small></span></button>
        <button id="menu-story" class="menu-btn" type="button">${icon('guide')}<span>剧情<small aria-hidden="true">重看已读的章</small></span></button>
        <button id="menu-gallery" class="menu-btn" type="button">${icon('gallery')}<span>图鉴<small aria-hidden="true">珍藏画像</small></span></button>
        <button id="menu-settings" class="menu-btn" type="button" aria-expanded="false" aria-controls="menu-settings-panel">${icon('settings')}<span>设置<small aria-hidden="true">音量、形态与进度</small></span></button>
      </nav>
      <div id="menu-settings-panel" class="menu-settings" hidden>
        <label class="audio-slider">音乐音量 <input id="menu-music-volume" type="range" min="0" max="100" value="62" aria-label="音乐音量"></label>
        <label class="audio-slider">音效音量 <input id="menu-sfx-volume" type="range" min="0" max="100" value="78" aria-label="音效音量"></label>
        <button id="menu-form" class="ink-tab form-setting" type="button" aria-pressed="false">角色形态：人形</button>
        <button id="menu-stats" class="ink-tab" type="button" hidden>属性分配</button>
        <button id="menu-tutorials" class="ink-tab" type="button" aria-expanded="false" aria-controls="menu-tutorial-list">教程</button>
        <div id="menu-tutorial-list" class="tutorial-list" hidden>
          <p class="tutorial-note">试看教学，不写入进度。</p>
          ${LESSONS.map(lesson => `<button class="ink-tab" type="button" data-lesson="${lesson.level}" aria-label="${levelById(lesson.level).title}，试看教学">${levelById(lesson.level).title}</button>`).join('')}
        </div>
        <button id="clear-progress" class="ink-tab clear-progress-button" type="button">清空进度</button>
      </div>
      <div class="menu-progress"><div class="menu-progress-heading"><span>封印进度</span><p id="seal-count" class="seal-count"></p></div><div id="seal-row" class="seal-row"></div></div>
    </div>
    </div>
  </div>
  <main>
    <section class="intro"><div><p class="eyebrow">解封</p><h1>连接，划出你的领地<span>。</span></h1><p class="intro-copy">画线净化被封住的区域，揭开这一关的封印。</p></div><div class="chapter"><span></span><p>解封</p></div></section>
    <section class="game-layout" aria-label="LinkBlock 游戏">
      <div class="game-main">
        <div class="side-stack">
          <div class="side-rail side-left">
            <button id="home" class="brand" type="button" aria-label="返回主界面"><img class="brand-logo" src="${ui('logo.png')}" alt="LinkBlock 解封" /></button>
            <button id="portrait" class="portrait" type="button" aria-label="封印"><img id="portrait-img" class="portrait-face" alt="封印中" /><span class="portrait-ring" aria-hidden="true"></span></button>
            <div class="hud-side">
              <strong id="lives" class="lives" aria-label="剩余 3 条生命"></strong>
              <strong id="score" class="score">000000</strong>
            </div>
            <div class="badge-row">
              <div class="charms" id="charms" aria-label="本章纪念"><button type="button" class="charm" data-reward="clear" aria-label="初见"><img alt="" /><span>初见</span></button><button type="button" class="charm" data-reward="ninety" aria-label="赠物"><img alt="" /><span>赠物</span></button><button type="button" class="charm" data-reward="perfect" aria-label="隐藏"><img alt="" /><span>隐藏</span></button></div>
            </div>
          </div>
          <div class="side-rail side-right">
            <div class="top-controls" role="toolbar" aria-label="游戏控制"><button id="level-settings" class="ink-tab icon-button" type="button" aria-expanded="false" aria-label="暂停">${icon('gear')}</button></div>
            <div id="lesson" class="lesson" hidden role="status" aria-live="polite"><p id="lesson-text"></p><div class="lesson-actions"><button id="lesson-skip" class="ink-tab" type="button">跳过</button><button id="lesson-next" class="ink-tab" type="button">下一步</button></div></div>
          </div>
        </div>
        <div class="stage-column">
        <div class="board-stage">
          <div class="frame-fit">
            <div class="frame-row top"><div class="rail"></div><span class="sigil clasp" aria-hidden="true"></span></div>
            <div class="frame-row mid">
              <div class="frame-side left"></div>
              <div class="board-hole">
        <div class="board-shell">
          <canvas id="board" width="864" height="576" tabindex="0" aria-label="游戏场地。沿小岛岸线移动，按住空格画线并回到岛岸闭合；裸露外框不能靠岸，松开空格收线，P 暂停。">请使用支持 Canvas 的浏览器游玩 LinkBlock。</canvas>
          <span class="board-corner top-left" aria-hidden="true"></span><span class="board-corner bottom-right" aria-hidden="true"></span>
          <div id="powerup-status" class="powerup-status" role="status" aria-live="off" hidden></div>
          <div id="opening-hint" hidden aria-label="空格或动作键确认起点，5秒后自动选定"></div>
          <div id="drill" class="drill" hidden aria-hidden="true"><svg class="drill-shade" aria-hidden="true"><defs><mask id="drill-mask" maskUnits="userSpaceOnUse"><rect id="drill-mask-bg" x="0" y="0" width="100%" height="100%" fill="white"/><g id="drill-holes" fill="black" stroke="black" stroke-linecap="round" stroke-linejoin="round"><polyline id="drill-hole-path" fill="none"/><circle id="drill-hole"/></g></mask></defs><rect id="drill-dim" x="0" y="0" width="100%" height="100%" fill="#120c08" fill-opacity="0.78" mask="url(#drill-mask)"/></svg><svg class="drill-ink" aria-hidden="true"><polyline id="drill-ink-path" fill="none"/><circle id="drill-ring" fill="none"/><g id="drill-pointer" visibility="hidden" fill="none" stroke-linecap="round" stroke-linejoin="round"><g id="drill-pointer-pulse"><path d="M-34 0 H14" stroke="#b8741c" stroke-width="4"/><path d="M-34 0 H14" stroke="#ffe6ae" stroke-width="1.7"/><path d="M8 -7 L26 0 L8 7" stroke="#b8741c" stroke-width="4"/><path d="M8 -7 L26 0 L8 7" stroke="#ffe6ae" stroke-width="1.7"/></g></g></svg><div id="drill-plaque" class="drill-plaque is-bottom"><p id="drill-text"></p><div id="drill-keys" class="drill-keys"></div></div></div>
        </div>
              </div>
              <div class="frame-side right"></div>
            </div>
            <div class="frame-row bot">
              <div class="purity">
                <div class="purity-bar progress-track" role="progressbar" aria-label="净化进度" aria-valuemin="0" aria-valuemax="75" aria-valuenow="0">
                  <span class="sigil bar-sigil" aria-hidden="true"></span>
                  <div class="bar-channel">
                    <div id="progress-fill" class="bar-fill-window"></div>
                    <i class="bar-goal" aria-hidden="true"></i>
                  </div>
                </div>
                <span id="level-title" class="level-title"></span>
              </div>
              <div class="purity-band">
                <span class="wood-ornament" aria-hidden="true"><span class="wood-ornament-cap"></span><span class="wood-ornament-mid"></span><span class="wood-ornament-cap is-right"></span></span>
                <span class="stat-label purity-caption">净化 <strong id="percent" class="bar-readout">0.0<span>%</span></strong> <span class="muted">/ 75%</span></span>
              </div>
            </div>
          </div>
        </div>
        <div class="board-footer"><span><i id="state-dot" class="state-dot"></i><span id="state-label">准备就绪</span></span><span id="elapsed">00:00</span><span id="notice-slot"><span id="toast" class="toast" role="status" aria-live="polite"><span class="toast-full"></span><span class="toast-compact" aria-hidden="true"></span></span></span></div>
        <div class="mobile-game-status"><span><b id="mobile-boss-name">首领</b> <b id="mobile-boss-hp">5 / 5</b></span></div>
        <div class="touch-controls single" aria-label="手机手柄" data-mode="one-hand"><div class="controller-side dpad-side" hidden><div class="dpad"><span class="dpad-hit-area" aria-hidden="true"></span><button data-dir="up" aria-label="向上">↑</button><button data-dir="left" aria-label="向左">←</button><button data-dir="down" aria-label="向下">↓</button><button data-dir="right" aria-label="向右">→</button></div><span>方向</span></div><div class="controller-side draw-side" hidden><button id="touch-draw" aria-label="按住画线，松开收线" aria-pressed="false"><i aria-hidden="true"></i></button><span>按住画线 · 松开收线</span></div><div class="controller-side joystick-side"><button id="joystick" aria-label="单手触控区，任意位置按住滑动画线，松开收线" aria-pressed="false"><span class="joystick-disc" aria-hidden="true"><span class="joystick-guides">＋</span><i class="joystick-knob"></i></span></button><span>区域内任意位置滑动画线 · 松开收线</span></div><button id="control-mode">切换操作方式 <span id="control-mode-name" aria-live="polite">单手 · 自由触控</span></button></div>
        </div>
      </div>
    </section>
    <footer class="site-footer"><img class="footer-logo" src="${ui('logo.png')}" alt="LinkBlock 解封" /><span>无需下载 · 即刻探索</span></footer>
  </main>
  <div id="modal-shade" hidden></div>
  <div id="overlay" class="overlay" hidden>
    <div class="overlay-card"><p id="overlay-kicker" class="eyebrow">解封</p><div class="territory-symbol" aria-hidden="true"><img id="overlay-seal" class="overlay-seal" alt="" src="${ui('wax_seal_red.png')}" /></div><h2 id="overlay-title">封印还在。<br>这一关在等你。</h2><p id="overlay-copy">按空格或动作键选定随机起点，5 秒后自动选定。<br>净化 75%，解开这一关的封印。</p><p id="reward-note"></p><div id="overlay-actions"><button id="primary" class="primary-button">开始探索 ${icon('arrow')}</button><button id="restart" class="ghost-button ink-tab" type="button" hidden><span>重新开始</span><kbd>R</kbd></button><button id="next-level" class="primary-button" type="button" hidden>下一关</button><button id="open-levels" class="ghost-button ink-tab" type="button">选关</button><button id="open-gallery" class="ghost-button ink-tab" type="button">图鉴</button><button id="open-story" class="ghost-button ink-tab" type="button">剧情回顾</button><button id="open-system" class="ghost-button ink-tab" type="button" hidden>系统设置</button><button id="back-menu" class="ghost-button ink-tab" type="button">返回主界面</button></div><div id="system-settings" class="system-settings" hidden><label class="audio-slider"><span>音乐音量</span><input id="music-volume" type="range" min="0" max="100" value="62" aria-label="音乐音量"></label><label class="audio-slider"><span>音效音量</span><input id="sfx-volume" type="range" min="0" max="100" value="78" aria-label="音效音量"></label><button id="open-stats" class="ghost-button ink-tab" type="button" hidden>属性</button><button id="system-back" class="ghost-button ink-tab" type="button">返回</button></div><span id="overlay-hint" class="overlay-hint">方向键移动 · 按住空格画线</span></div>
  </div>
  <div id="gallery" class="gallery" hidden>
    <div class="gallery-card" role="dialog" aria-labelledby="gallery-title">
      <div class="gallery-head"><h2 id="gallery-title">图鉴</h2><button id="gallery-story" class="ink-tab" type="button">剧情</button><button id="gallery-form" class="ink-tab form-preview" type="button">按住查看魔物</button><button id="gallery-close" class="ink-tab" type="button">返回</button></div>
      <div id="gallery-grid" class="gallery-sections"></div>
    </div>
  </div>
  <div id="combat-guide" class="gallery" hidden>
    <div class="gallery-card combat-guide-card" role="dialog" aria-labelledby="combat-guide-title">
      <div class="gallery-head"><h2 id="combat-guide-title">关卡攻略</h2><button id="combat-guide-close" class="ink-tab" type="button">返回</button></div>
      ${LEVELS.map(level => {
        const rule = bossConfigFor(level).phases?.at(-1)?.reinforcements;
        const population = rule?.batchSize === 1 ? `<p>场上最多 ${rule.targetCount} 只小怪；首领二阶段起每 ${rule.interval} 秒最多补 1 只，残血不增加数量上限。</p>` : '';
        return `<section><h3>${level.title} · ${level.difficulty}</h3><p>${level.tactic}</p>${population}</section>`;
      }).join('')}
      <p>所有弹幕都能击中角色和未闭合的线。首领 3 血、1 血时强化攻击并补怪；预警方向就是本轮射击方向。</p>
      <p>局内短提示会按关卡教操作、道具和属性。还没开放的道具不会出现，还没开放的属性也不能加点。</p>
      <p>道具会出现在已圈领地边缘附近，角色碰到即可获得。减速与加速较常见，止步、护盾和避邪符次之，炸弹和洗牌更少。获得后 ${POWER_UP_RESPAWN_SECONDS} 秒出现下一枚。</p>
      <p>沙漏减速：敌人移动速度降低 30%（10 秒，不影响子弹）。雪花止步：敌人和子弹冻结 3 秒。闪电加速：角色速度提高 50%（10 秒）。</p>
      <p>炸弹：拾取后角色周围出现圆圈并倒计时 3 秒。这一圈就是爆炸范围，半径为基础的 1.5 到 1.8 倍。引爆时击败圈内的小怪，并对圈内的首领造成 1 点伤害。洗牌：用约 3 秒把已经圈出的区域重铺成面积完全相同的矩形。</p>
      <p>护盾：抵消下一次受到的伤害。避邪符：持续数秒，魔物会绕开角色周围的一圈；已经在圈里的会向外走开。</p>
      <p>每枚已获得的徽章提供 1 点属性，在封面「属性分配」里加减；对局中不能重新分配，返回封面后可调整。道具持续时间、冷却缩短、移速和拾取范围各最多 10 点。镇杀也最多 10 级，但每级消耗 2 点：每一次拉出的线，开头都有一段朱砂色镇杀，等级越高这段越长。朱砂只出现在正在拉的线上，圈好后消失，只能斩杀碰到的小怪，不能斩杀首领。</p>
    </div>
  </div>
  <div id="viewer" class="viewer" hidden><img id="viewer-img" alt="" /><button id="viewer-form" class="ink-tab form-preview" type="button">按住查看魔物</button><button id="viewer-close" class="ink-tab" type="button">关闭</button></div>
  <div id="level-select" class="gallery level-select" hidden>
    <div class="gallery-card" role="dialog" aria-labelledby="levels-title">
      <div class="gallery-head"><h2 id="levels-title">选关</h2><button id="levels-close" class="ink-tab" type="button">返回</button></div>
      <div id="level-list" class="level-list"></div>
    </div>
  </div>
  <div id="stats-dialog" class="gallery" hidden>
    <div class="gallery-card stats-card" role="dialog" aria-modal="true" aria-labelledby="stats-title">
      <div class="gallery-head"><h2 id="stats-title">属性</h2><button id="stats-close" class="ink-tab" type="button">返回</button></div>
      <p id="stats-points"></p>
      <div id="stats-list" class="stats-list"></div>
      <p id="stats-note" class="stats-note">点数来自已获得的徽章，可在封面调整，不会永久锁定。对局开始后本局不能重新分配。镇杀每级消耗 2 点。每次拉线都有一段朱砂镇杀，只出现在正在拉出的线上，圈好后消失。</p>
    </div>
  </div>
  <div id="clear-progress-dialog" class="gallery confirm-progress" hidden>
    <div class="gallery-card" role="alertdialog" aria-modal="true" aria-labelledby="clear-progress-title" aria-describedby="clear-progress-copy">
      <h2 id="clear-progress-title">清空所有进度？</h2>
      <p id="clear-progress-copy">关卡进度和图鉴奖励将被清空，剧情记录和局内提示也会一并抹去。属性分配也会一起重置，无法恢复。音乐、音效、角色形态和主角名字会保留。</p>
      <p id="clear-progress-error" role="alert" hidden></p>
      <div class="confirm-actions"><button id="cancel-clear-progress" class="ink-tab" type="button">取消</button><button id="confirm-clear-progress" class="ink-tab" type="button">确认清空</button></div>
    </div>
  </div>
  <div id="avg" class="avg" hidden>
    <div id="avg-stage" class="avg-stage">
      <div class="avg-plate"><img id="avg-bg" alt="" /><img id="avg-bg-next" alt="" hidden /><div id="avg-figure-slot" class="avg-figure-slot is-center is-off" data-anchor="center" data-fade="off" aria-hidden="true"><div class="avg-figure-motion"><div class="avg-figure-speak"><img id="avg-figure" alt="" hidden /><img id="avg-figure-talk" class="avg-figure-diff" alt="" aria-hidden="true" /><img id="avg-figure-blink" class="avg-figure-diff" alt="" aria-hidden="true" /></div></div></div><div id="avg-player-slot" class="avg-figure-slot is-right is-off" data-anchor="right" data-fade="off" aria-hidden="true"><div class="avg-figure-motion"><div class="avg-figure-speak"><img id="avg-player" alt="" hidden /><img id="avg-player-talk" class="avg-figure-diff" alt="" aria-hidden="true" /><img id="avg-player-blink" class="avg-figure-diff" alt="" aria-hidden="true" /></div></div></div></div>
    </div>
    <div class="avg-dock">
      <div class="avg-toolbar"><p id="avg-meta" class="avg-meta"></p><div class="avg-controls"><button id="avg-back" type="button" aria-label="上一句" title="上一句">${icon('back')}<span class="avg-label">上一句</span></button><button id="avg-log" type="button" aria-pressed="false" aria-label="记录" title="记录">${icon('log')}<span class="avg-label">记录</span></button><button id="avg-auto" type="button" aria-pressed="false" aria-label="自动" title="自动"><span class="avg-ico avg-ico-play">${icon('play')}</span><span class="avg-ico avg-ico-pause" hidden>${icon('pause')}</span><span class="avg-label">自动</span></button><button id="avg-hide" type="button" aria-pressed="false" aria-label="隐藏" title="隐藏">${icon('eyeOff')}<span class="avg-label">隐藏</span></button><button id="avg-skip" type="button" aria-label="跳过本段" title="跳过本段">${icon('skip')}<span class="avg-label">跳过本段</span></button><button id="avg-skip-all" type="button" aria-label="全部跳过" title="全部跳过">${icon('skipAll')}<span class="avg-label">全部跳过</span></button><button id="avg-leave" type="button" aria-label="返回" title="返回">${icon('leave')}<span class="avg-label">返回</span></button></div></div>
      <div class="avg-panel is-narration">
        <label id="avg-name" class="avg-name" hidden>你的名字<input id="avg-name-input" type="text" maxlength="12" placeholder="沈照微" aria-label="你的名字" autocomplete="nickname" enterkeyhint="done" /><button id="avg-name-roll" class="name-roll" type="button" aria-label="随机名字" title="随机名字">${dieIcon}</button></label>
        <button id="avg-advance" class="avg-box" type="button" data-voice="narration" aria-roledescription="旁白"><span class="avg-speak-row"><span class="avg-ornament" aria-hidden="true"><span class="avg-ornament-cap"></span><span class="avg-ornament-mid"></span><span class="avg-ornament-cap is-right"></span></span><span id="avg-speaker" class="avg-nameplate" hidden></span></span><span id="avg-text"></span></button>
      </div>
      <div id="avg-choices" class="avg-choices" role="group" aria-label="选择" hidden></div>
    </div>
    <button id="avg-reveal" class="avg-reveal" type="button" hidden aria-label="显示" title="显示">${icon('eye')}<span class="avg-label">显示</span></button>
    <div id="avg-log-panel" class="avg-log" hidden><div class="avg-log-card" role="dialog" aria-label="剧情记录"><div class="avg-log-head"><h2>回溯</h2><button id="avg-log-close" type="button">关闭</button></div><div id="avg-log-list"></div></div></div>
    <div id="avg-chapter" class="avg-chapter" hidden role="status" aria-live="polite" tabindex="-1">
      <div class="avg-chapter-card">
        <p id="avg-chapter-kicker" class="avg-chapter-kicker"></p>
        <img class="avg-chapter-rule" alt="" src="${ui('ink_divider.png')}" />
        <h2 id="avg-chapter-title"></h2>
        <p id="avg-chapter-kind" class="avg-chapter-kind"></p>
      </div>
    </div>
  </div>
  <div id="story" class="gallery" hidden>
    <div class="gallery-card" role="dialog" aria-labelledby="story-title">
      <div class="gallery-head"><h2 id="story-title">剧情</h2><button id="story-close" class="ink-tab" type="button">返回</button></div>
      <p id="story-lead" class="story-lead">巡印者沈照微不能留下。每章先初见，再临别赠物；两关都过了，选关里会打开隐藏关。已读的章可以重看，选择可以再选一次。</p>
      <div id="story-list" class="story-list"></div>
    </div>
  </div>
  <div id="battle-rush" class="battle-rush" hidden aria-hidden="true">
    <div class="battle-rush-lines"></div>
    <div class="battle-rush-black"></div>
  </div>`;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
for (const [name, file] of [['--menu-art', 'main_menu.webp'], ['--page-frame', 'page_frame.webp'], ['--page-frame-band-cap', 'page_frame_band_cap.png'], ['--page-frame-band-tile', 'page_frame_band_tile.png'], ['--parchment', 'parchment_tile.webp'], ['--ink-divider', 'ink_divider.png'], ['--ribbon', 'ribbon_bookmark.png'], ['--wax-red', 'wax_seal_red.png']] as const) {
  document.documentElement.style.setProperty(name, `url('${new URL(ui(file), document.baseURI).href}')`);
}
const canvas = $<HTMLCanvasElement>('#board');
const ctx = canvas.getContext('2d')!;
const overlay = $('#overlay');
const gearButton = $<HTMLButtonElement>('#level-settings');
const theme = lakeTheme;
let game = new Game(72, 48, gameOptionsFor(STAGES[0]));
let current: StageDef = STAGES[0];
let progress: LevelProgress = readLevelProgress();
let tutorial: TutorialMemory = readTutorial();
/** Teaching level opened from 教程. Absent on a normal run, so that run still writes the save. */
let lessonTest: number | undefined;
/** A replay ended during this frame. The menu waits until the frame's events have been applied. */
let returnFromLessonTest = false;
let lesson: Lesson | undefined;
let lessonStep = 0;
let coachAnchor: { x: number; y: number } | undefined;
let placedStep = -1;
let drillOrigin = { x: 0, y: 0 };
let drillGoal = 1;
let route: CapturePlan | undefined;
let routeLeg = 0;
let drillTarget: { x: number; y: number } | undefined;
let drillArrived = false;
let refreshCard = false;
let lastPhase = '';
let heardRetract = false;
let lineMark = 0;
let hadBoss = false;
let hadJump = false;
let audioPercent = 0;
let touchDraw = false;
let drawHeld = false;
const effects: CaptureEffect[] = [];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let hitFlash = 0;
let toastUntil = 0;
let openingFrameAt = performance.now();
const held = new Set<Direction>();
const keyboardHeld = new Set<Direction>();
const pointerDirections = new Map<number, Direction>();
const directionPointers = new Set<number>();
const drawPointers = new Set<number>();
const controlModes = ['two-left', 'two-right', 'one-hand'] as const;
let controlModeIndex = 2;
let joystickPointer: number | undefined;
let joystickPoint: { x: number; y: number } | undefined;
let joystickOrigin: { x: number; y: number } | undefined;
let playerFacing = Math.PI;
const joystickInput = new DragJoystick();
const joystickKeys = new Set<string>();
const restored = new Image();
const ruined = new Image();
restored.decoding = 'async';
ruined.decoding = 'async';
restored.src = `${import.meta.env.BASE_URL}${theme.landscape}`;
if (theme.ruinedLandscape) ruined.src = `${import.meta.env.BASE_URL}${theme.ruinedLandscape}`;
function syncScene() { bindLandscapes(restored, ruined, game.width, game.height); }
syncScene();
const asset = (file: string) => `${import.meta.env.BASE_URL}${file}${artworkRevision(file)}`;
const sameAsset = (src: string, file: string) => {
  try { return new URL(src, location.href).pathname.endsWith(file); }
  catch { return src.split('?')[0].endsWith(file); }
};
const FORM_KEY = CHARACTER_FORM_KEY;
let monsterForm = readCharacterForm() === 'monster';
function markLessonTest() {
  if (lessonTest) document.body.dataset.lessonTest = String(lessonTest);
  else delete document.body.dataset.lessonTest;
}
const chapterOf = (level: { id: number; chapterId?: number }) => level.chapterId ?? level.id;
function pageGameOptions(level: LevelDef) {
  const chapterId = chapterOf(level);
  const spawn = lessonTest === chapterId
    ? lessonPreview(chapterId)?.spawn ?? powerUpSpawnFor(campaignReach(progress), chapterId, tutorial)
    : powerUpSpawnFor(campaignReach(progress), chapterId, tutorial);
  return { ...gameOptionsFor(level, monsterForm), ...spawn };
}
game = new Game(72, 48, pageGameOptions(current));
syncScene();
let previewOtherForm = false;
let viewerCard: GalleryCard | undefined;
const monsterAsset = (level: number, kind: 'restored' | 'ninety' | 'perfect' | 'sealed' | 'mask' | 'portrait' | 'portrait-sealed') =>
  `monster/${level}/${kind}.${kind === 'mask' ? 'png' : 'webp'}`;
const rewardSlot = (id: RewardId): StageSlot => id === 'clear' ? 'meet' : id === 'ninety' ? 'gift' : 'hidden';
const rewardArt = (card: GalleryCard, monster: boolean) => hasFormalCgReward(card.level, monster)
  ? stageCgPath(card.level, rewardSlot(card.id), monster)
  : monster
    ? monsterAsset(card.level, card.id === 'clear' ? 'restored' : card.id) : card.src;
function paintFormPrompt() {
  $('#form-prompt').hidden = hasChosenCharacterForm();
}
function chooseCharacterForm(form: CharacterForm) {
  monsterForm = form === 'monster';
  try { localStorage.setItem(FORM_KEY, form); } catch { /* Storage may be unavailable. */ }
  game.setOpeningFace(gameOptionsFor(current, monsterForm).openingFace);
  loadLevelArt(current);
  paintFormControls();
  story.refreshForm();
  sync();
}
function paintFormControls() {
  paintFormPrompt();
  $('#menu-form').textContent = `角色形态：${monsterForm ? '魔物' : '人形'}`;
  $('#menu-form').setAttribute('aria-pressed', String(monsterForm));
  for (const button of document.querySelectorAll<HTMLButtonElement>('.form-preview')) {
    button.textContent = `按住查看${monsterForm ? '人形' : '魔物'}`;
    button.setAttribute('aria-label', `${button.textContent}，松开还原`);
    button.setAttribute('aria-pressed', String(previewOtherForm));
  }
}
function paintGalleryForm() {
  const form = monsterForm !== previewOtherForm;
  for (const image of document.querySelectorAll<HTMLImageElement>('#gallery-grid .gallery-item img[data-level]')) {
    const card = galleryCards().find(item => item.level === Number(image.dataset.level) && item.id === image.dataset.reward);
    if (card) image.src = asset(rewardArt(card, form));
  }
  if (viewerCard) $<HTMLImageElement>('#viewer-img').src = asset(rewardArt(viewerCard, form));
  paintFormControls();
}
function resetGalleryPreview() { previewOtherForm = false; paintGalleryForm(); }

let codex: Codex = codexForProgress(readCodex(), progress.cleared);
let allocation: StatAllocation = readAllocation(badgePoints(codex));
/** Ranks locked when the current run started. Cover edits keep this until the next run. */
let runAllocation: StatAllocation | null = null;
function allowedStats() { return unlockedStats(campaignReach(progress)); }
/** Stats shown and applied for this run. A replay uses the teaching level's own frontier. */
function panelStats() { return lessonTest ? unlockedStats(lessonTest) : allowedStats(); }
function bindModifiers(target: Game = game) {
  const points = badgePoints(codex);
  const savedAllowed = allowedStats();
  const visible = visibleAllocation(allocation, points, savedAllowed);
  const merged = mergeUnlocked(allocation, visible, savedAllowed);
  if (STAT_IDS.some(id => merged[id] !== allocation[id])) { allocation = merged; writeAllocation(allocation); }
  const runAllowed = lessonTest ? unlockedStats(lessonTest) : savedAllowed;
  target.modifiers = modifiersFor(visibleAllocation(runAllocation ?? allocation, points, runAllowed));
}
bindModifiers();
function runInProgress() {
  return game.phase === 'playing' || game.phase === 'opening' || game.phase === 'paused';
}
let statsOpener: HTMLElement | null = null;
/** Cover stays editable during a paused run. Settings and the in-run panel only write outside a run. */
function statsWritable(opener: HTMLElement | null = statsOpener) {
  if (opener?.id === 'cover-stats') return true;
  return !runInProgress();
}
let battleRushClear = 0;
let battleRushZoom = 0;
function stopBattleRush() {
  window.clearTimeout(battleRushClear);
  window.clearTimeout(battleRushZoom);
  battleRushClear = 0;
  battleRushZoom = 0;
  $('.game-main').classList.remove('is-battle-rush');
  const rush = $('#battle-rush');
  rush.hidden = true;
  rush.classList.remove('is-on');
}
/** Lines, a fast push-in, then a brief black. The level is already underneath, so black lifts onto the board. */
function playBattleRush() {
  stopBattleRush();
  if (reducedMotion.matches) return;
  const stage = $('.game-main');
  const rush = $('#battle-rush');
  rush.hidden = false;
  rush.classList.remove('is-on');
  void rush.offsetWidth;
  rush.classList.add('is-on');
  stage.classList.add('is-battle-rush');
  // Drop the zoom while the frame is black, so the board is full size when the black lifts.
  battleRushZoom = window.setTimeout(() => stage.classList.remove('is-battle-rush'), 310);
  battleRushClear = window.setTimeout(() => {
    rush.hidden = true;
    rush.classList.remove('is-on');
    stage.classList.remove('is-battle-rush');
  }, 420);
}
/** Comic only when the AVG handoff passes `battleRush`. Restart and every other start go straight in. */
function startRun(entry: Partial<AvgLevelEntry> = {}) {
  if (game.phase !== 'ready') return;
  if (entry.battleRush) playBattleRush();
  else stopBattleRush();
  runAllocation = { ...allocation };
  bindModifiers();
  game.start();
  armLesson();
}
let freshNote = '';
const story = mountStory({
  asset,
  useTrack: stem => lakeAudio.useTrack(stem),
  menuMusic: MENU_MUSIC,
  currentMusic: () => current.music,
  onMenu: () => !$('#title-screen').hidden,
  rewardsFor: levelId => rewardsFor(codex, levelId),
  onVictoryDone: () => { refreshCard = true; sync(); },
  onEnterLevel: (levelId, entry) => beginLevel(levelId, 'story', entry),
  onLeave: () => showMenu(),
  shade: () => placeShade(),
  characterForm: () => monsterForm ? 'monster' : 'human',
});
const rewardNames: Record<RewardId, string> = { clear: '初见画像', ninety: '赠物画像', perfect: '亲密画像' };
interface GalleryCard { level: number; id: RewardId; title: string; src: string; blurb: string; locked: string }
function galleryCards(): GalleryCard[] {
  const first: GalleryCard[] = [
    { level: 1, id: 'clear', title: '卢坎 · 初见', src: LEVELS[0].restored, blurb: '初见通关后收下的画像', locked: '未解锁 · 通过本章初见' },
    { level: 1, id: 'ninety', title: '临别赠物', src: LEVELS[0].rewardNinety, blurb: '临别赠物通关后收下的画像', locked: '未解锁 · 通过本章临别赠物' },
    { level: 1, id: 'perfect', title: '隐藏亲密', src: LEVELS[0].rewardPerfect, blurb: '隐藏关通关后收下的画像', locked: '未解锁 · 通过本章隐藏关' },
  ];
  const later = LEVELS.slice(1).flatMap(level => (['clear', 'ninety', 'perfect'] as const).map((id): GalleryCard => ({
    level: level.id,
    id,
    title: `${level.theme} · ${id === 'clear' ? '初见' : id === 'ninety' ? '临别赠物' : '隐藏亲密'}`,
    src: id === 'clear' ? level.restored : id === 'ninety' ? level.rewardNinety! : level.rewardPerfect!,
    blurb: id === 'clear' ? '初见通关后收下的画像' : id === 'ninety' ? '临别赠物通关后收下的画像' : '隐藏关通关后收下的画像',
    locked: id === 'clear' ? '未解锁 · 通过本章初见' : id === 'ninety' ? '未解锁 · 通过本章临别赠物' : '未解锁 · 通过本章隐藏关',
  })));
  return [...first, ...later];
}
function paintCharms() {
  for (const charm of document.querySelectorAll<HTMLButtonElement>('.charm')) {
    const id = charm.dataset.reward as RewardId;
    const open = rewardOpen(current.chapterId, id);
    charm.classList.toggle('unlocked', open);
    charm.classList.toggle('locked', !open);
    charm.setAttribute('aria-pressed', String(open));
    charm.title = open ? `${rewardNames[id]}已解锁` : `${rewardNames[id]}未解锁`;
    const image = charm.querySelector('img');
    if (image) image.src = asset(open ? 'ui/wax_seal_gold.png' : 'ui/wax_seal_red.png');
  }
}
function applyAccent(level: StageDef = current) {
  document.documentElement.style.setProperty('--seal', level.accent);
  const index = document.querySelector('.chapter > span');
  const name = document.querySelector('.chapter p');
  if (index) index.textContent = `${String(current.id).padStart(2, '0')} / ${String(STAGES.length).padStart(2, '0')}`;
  if (name) name.textContent = level.title;
}
function paintCast() {
  $('#mobile-boss-name').textContent = current.names.boss;
  for (const kind of ['straight', 'orbit', 'zigzag', 'boss'] as const) {
    const name = kind === 'straight' ? current.names.straight.join(' / ') : current.names[kind];
    const node = document.querySelector(`[data-kind="${kind}"] .enemy-name`);
    if (node) node.textContent = name;
  }
}
function paintPortrait() {
  const portrait = $<HTMLImageElement>('#portrait-img');
  const freed = game.phase === 'won';
  const src = asset(monsterForm ? monsterAsset(current.chapterId, freed ? 'portrait' : 'portrait-sealed') : freed ? current.portraitRescued : current.portraitSealed);
  if (portrait.getAttribute('src') !== src) portrait.src = src;
  portrait.alt = freed ? `${current.theme}已解开` : `${current.theme}仍被封印`;
  $('#portrait').setAttribute('aria-label', current.theme);
}
function rewardOpen(levelId: number, id: RewardId) {
  return rewardsFor(codex, levelId)[id] === true;
}
function renderGallery() {
  const cards = galleryCards();
  $('#gallery-grid').innerHTML = LEVELS.map(level => {
    const items = cards.filter(card => card.level === level.id).map(item => {
      const open = rewardOpen(level.id, item.id);
      const picture = open
        ? `<img src="${asset(rewardArt(item, monsterForm !== previewOtherForm))}" data-level="${item.level}" data-reward="${item.id}" alt="" loading="lazy" decoding="async" />`
        : `<span class="sealed-plate" aria-hidden="true"><img src="${asset('ui/wax_seal_red.png')}" alt="" /></span>`;
      const note = open ? item.blurb : item.locked;
      return `<button type="button" class="gallery-item ${open ? 'unlocked' : 'locked'}" data-level="${level.id}" data-reward="${item.id}" ${open ? '' : 'disabled'} aria-label="${item.title}，${note}">${picture}<span>${item.title}</span><small>${note}</small></button>`;
    }).join('');
    return `<section class="gallery-level"><h3>${level.title}</h3><div class="gallery-grid">${items}</div></section>`;
  }).join('');
}
function openGallery() {
  if (game.phase === 'playing' || game.phase === 'opening') togglePause();
  previewOtherForm = false; viewerCard = undefined; renderGallery(); paintFormControls(); $('#viewer').hidden = true; $('#gallery').hidden = false; placeShade();
}
function closeGallery() { resetGalleryPreview(); viewerCard = undefined; $('#gallery').hidden = true; $('#viewer').hidden = true; placeShade(); }

function paintAudio() {
  const { musicVolume, sfxVolume } = lakeAudio.prefs;
  for (const [id, volume] of [['music-volume', musicVolume], ['menu-music-volume', musicVolume], ['sfx-volume', sfxVolume], ['menu-sfx-volume', sfxVolume]] as const) {
    const input = document.getElementById(id) as HTMLInputElement | null;
    if (input) input.value = String(Math.round(volume * 100));
  }
}
function closeSystemSettings() {
  $('#system-settings').hidden = true;
  $('#overlay-actions').hidden = false;
}
function openSystemSettings() {
  if (game.phase !== 'paused') return;
  $('#overlay-actions').hidden = true;
  $('#system-settings').hidden = false;
  $('#system-back').focus({ preventScroll: true });
}
const menuItems = () => [...document.querySelectorAll<HTMLButtonElement>('.menu-page .menu-btn')].filter(button => !button.hidden);
function menuMoves(buttons: HTMLButtonElement[]): Record<string, number[]> {
  const at = (name: string) => buttons.findIndex(button => button.id === name);
  const start = at('menu-start');
  const stats = at('cover-stats');
  const levels = at('menu-levels');
  const gallery = at('menu-gallery');
  const story = at('menu-story');
  const settings = at('menu-settings');
  const up = buttons.map((_, i) => i);
  const down = buttons.map((_, i) => i);
  const side = buttons.map((_, i) => i);
  const link = (table: number[], from: number, to: number) => { if (from >= 0 && to >= 0) table[from] = to; };
  link(up, start, gallery);
  link(up, stats, settings);
  link(up, levels, start);
  link(up, story, stats >= 0 ? stats : start);
  link(up, gallery, levels);
  link(up, settings, story);
  link(down, start, levels);
  link(down, stats, story);
  link(down, levels, gallery);
  link(down, story, settings);
  link(down, gallery, start);
  link(down, settings, stats >= 0 ? stats : start);
  link(side, start, stats >= 0 ? stats : start);
  link(side, stats, start);
  link(side, levels, story);
  link(side, story, levels);
  link(side, gallery, settings);
  link(side, settings, gallery);
  return { ArrowUp: up, ArrowDown: down, ArrowLeft: side, ArrowRight: side };
}
const menuConsumed = new Set<string>();
function paintMenu(index?: number) {
  const buttons = menuItems();
  if (!buttons.length) return;
  const current = index ?? Math.max(0, buttons.findIndex(button => button.classList.contains('is-selected')));
  const selected = ((current % buttons.length) + buttons.length) % buttons.length;
  buttons.forEach((button, i) => {
    const on = i === selected;
    button.classList.toggle('is-selected', on);
    if (on) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
}
function paintSealRow() {
  const cleared = clearedChapterCount(progress);
  $('#seal-count').textContent = `已解封 ${cleared}/${LEVELS.length}`;
  $('#seal-row').setAttribute('aria-label', `已解封 ${cleared}/${LEVELS.length}`);
  $('#seal-row').innerHTML = LEVELS.map(level => `<img class="menu-seal" alt="" src="${asset(chapterMainCleared(progress, level.id) ? 'ui/wax_seal_broken.png' : 'ui/wax_seal_red.png')}" />`).join('');
  paintCoverStats();
}
function placeShade() {
  const shade = $('#modal-shade');
  const open = ['#overlay', '#level-select', '#gallery', '#viewer', '#combat-guide', '#stats-dialog', '#clear-progress-dialog', '#story'].map(selector => $(selector)).filter(el => !el.hidden);
  if (!open.length) { shade.hidden = true; return; }
  open.forEach((el, index) => { el.style.zIndex = String(40 + index * 2); });
  shade.style.zIndex = String(40 + (open.length - 1) * 2 - 1);
  shade.hidden = false;
}
function hideMenu() {
  $('#title-screen').hidden = true;
  lakeAudio.useTrack(current.music);
}
/** Drop a tutorial replay so it cannot be resumed or recorded, and rebuild the real frontier underneath. */
function discardLessonTest(): number | undefined {
  if (lessonTest === undefined) return undefined;
  const testedLevel = lessonTest;
  lessonTest = undefined;
  markLessonTest();
  stopBattleRush();
  current = stageById(progress.unlocked);
  game = new Game(72, 48, pageGameOptions(current));
  runAllocation = null;
  bindModifiers();
  clearInput();
  effects.length = 0;
  hitFlash = 0;
  freshNote = '';
  heardRetract = false;
  lineMark = 0;
  hadBoss = false;
  hadJump = false;
  audioPercent = 0;
  $('#toast').classList.remove('visible');
  loadLevelArt(current);
  applyAccent(current);
  syncScene();
  armLesson();
  refreshCard = true;
  lastPhase = '';
  paintLesson();
  paintDrill();
  return testedLevel;
}
function openTutorialShelf() {
  $('#menu-settings-panel').hidden = false;
  $('#menu-settings').setAttribute('aria-expanded', 'true');
  $('#menu-tutorial-list').hidden = false;
  $('#menu-tutorials').setAttribute('aria-expanded', 'true');
}
function showMenu() {
  returnFromLessonTest = false;
  const testedLevel = discardLessonTest();
  closeSystemSettings();
  story.closeAll();
  paintSealRow();
  lakeAudio.useTrack(MENU_MUSIC);
  $('#title-screen').hidden = false;
  if (testedLevel === undefined && (game.phase === 'playing' || game.phase === 'opening')) togglePause();
  else { overlay.hidden = true; placeShade(); }
  if (testedLevel !== undefined) {
    openTutorialShelf();
    const buttons = menuItems();
    const index = buttons.findIndex(button => button.id === 'menu-settings');
    paintMenu(index >= 0 ? index : 0);
    sync();
    $('#menu-tutorial-list').querySelector<HTMLButtonElement>(`button[data-lesson="${testedLevel}"]`)?.focus();
  } else paintMenu(0);
}
function followAudio() {
  lakeAudio.setMood(!$('#title-screen').hidden ? 'calm' : game.phase === 'won' ? 'bright' : game.boss ? 'tense' : 'calm');
  const drawing = (drawHeld || touchDraw) && game.phase === 'playing';
  if (game.retracting && !heardRetract && drawing) lakeAudio.play('rebound');
  if (game.retracting) lakeAudio.play('rewind');
  heardRetract = game.retracting;
  const drawingLine = drawing && !game.retracting && game.trail.length > 1;
  lakeAudio.drawHum(drawingLine);
  if (drawingLine && game.trail.length !== lineMark) {
    if (lineMark <= 1) lakeAudio.play('draw-start');
    else lakeAudio.play('draw-tick');
  }
  lineMark = game.trail.length;
  const jumping = Boolean(game.bossJump);
  if (jumping && !hadJump) lakeAudio.play('boss-jump');
  hadJump = jumping;
  if (game.actorsReady && game.boss && !hadBoss) lakeAudio.play('boss');
  hadBoss = Boolean(game.boss);
}

function clearInput() {
  held.clear(); keyboardHeld.clear(); pointerDirections.clear(); directionPointers.clear(); drawPointers.clear(); drawHeld = false; touchDraw = false;
  joystickPointer = undefined; joystickKeys.clear(); resetJoystick(); syncTouchDrawing();
  syncDirectionButtons();
}
function loadLevelArt(level: LevelDef, withMask = true) {
  const chapterId = chapterOf(level);
  const restoredPath = monsterForm ? monsterAsset(chapterId, 'restored') : level.restored;
  const sealedPath = monsterForm ? monsterAsset(chapterId, 'sealed') : level.sealed;
  if (!sameAsset(restored.src, restoredPath)) restored.src = asset(restoredPath);
  if (!sameAsset(ruined.src, sealedPath)) ruined.src = asset(sealedPath);
  useSpriteSheet(level.sprites);
  if (withMask) loadLevelMask(level);
}
let charMaskImage: HTMLImageElement | undefined;
let auraCanvas: HTMLCanvasElement | undefined;
let maskToken = 0;
let motes: { x: number; y: number; vy: number; r: number; gold: boolean; phase: number }[] = [];
function loadLevelMask(level: LevelDef) {
  const token = ++maskToken;
  charMaskImage = undefined;
  auraCanvas = undefined;
  motes = [];
  game.setCompletionMask(undefined);
  const image = new Image();
  image.decoding = 'async';
  image.onload = () => {
    if (token !== maskToken || !image.naturalWidth) return;
    charMaskImage = image;
    auraCanvas = characterAura(image);
    const scratch = document.createElement('canvas');
    scratch.width = image.naturalWidth; scratch.height = image.naturalHeight;
    const context = scratch.getContext('2d', { willReadFrequently: true });
    if (!context) return;
    context.drawImage(image, 0, 0);
    game.setCompletionMask(maskFromPixels(scratch.width, scratch.height, context.getImageData(0, 0, scratch.width, scratch.height).data, 4));
  };
  image.src = asset(monsterForm ? monsterAsset(chapterOf(level), 'mask') : level.mask);
}
function beginLevel(id: number, how: 'start' | 'retry' | 'story' = 'start', entry: Partial<AvgLevelEntry> = {}) {
  stopBattleRush();
  const stage = stageById(id);
  if (!(lessonTest === stage.chapterId && how !== 'story')) lessonTest = undefined;
  markLessonTest();
  paintCoverStats();
  if (how !== 'story') story.closeAll();
  current = stage;
  const cleared = progress.cleared.includes(id);
  const resume = how === 'retry' || how === 'story';
  const openingKind = stage.slot;
  const showOpening = lessonTest !== stage.chapterId && !resume && !cleared && !story.seen({ levelId: stage.chapterId, kind: openingKind });
  // The opening picks its own stem. Switching to combat here would blip the fight loop first.
  if (showOpening) $('#title-screen').hidden = true;
  else hideMenu();
  $('#combat-guide').hidden = true;
  closeSystemSettings();
  closeGallery(); closeLevels(); clearInput(); freshNote = '';
  applyAccent(current);
  $('#stats-dialog').hidden = true;
  game = new Game(72, 48, pageGameOptions(current));
  // The story can play before the puzzle. The snapshot and the lesson wait until the run actually starts.
  runAllocation = null;
  bindModifiers();
  syncScene();
  effects.length = 0; hitFlash = 0;
  heardRetract = false; lineMark = 0; hadBoss = false; hadJump = false; audioPercent = 0;
  $('#toast').classList.remove('visible');
  openingFrameAt = performance.now();
  loadLevelArt(current, !showOpening);
  if (showOpening) {
    maskToken++;
    charMaskImage = undefined;
    auraCanvas = undefined;
    motes = [];
    game.setCompletionMask(undefined);
    refreshCard = true;
    lastPhase = '';
    lesson = undefined;
    paintLesson();
    story.playOpening(id);
    sync();
    return;
  }
  startRun(entry);
  refreshCard = true;
  sync(); canvas.focus({ preventScroll: true }); render();
}
function beginLessonTest(levelId: number) {
  if (!lessonPreview(levelId)) return;
  lessonTest = levelId;
  beginLevel(stageById((levelId - 1) * 3 + 1).id, 'retry');
}
function restart() { beginLevel(current.id, 'retry'); }
function closeLevels() { $('#level-select').hidden = true; placeShade(); }
function renderLevels() {
  $('#level-list').innerHTML = STAGES.map(level => {
    const open = stageAvailable(progress, level.id);
    const cleared = progress.cleared.includes(level.id);
    const hiddenNote = level.slot === 'hidden' ? (open ? '隐藏关已开放' : '通关本章两关后开放') : '';
    const lockNote = open ? '' : ` ${hiddenNote || '尚未解锁'}`;
    return `<button type="button" data-level="${level.id}" title="${level.tactic}" aria-label="${level.title} · ${level.difficulty}。${level.tactic}${lockNote}" style="--seal:${level.accent}" ${open ? '' : 'disabled'}><img class="level-seal" alt="" src="${asset(cleared ? 'ui/wax_seal_broken.png' : 'ui/wax_seal_red.png')}" /><span class="level-copy"><b>${level.title}${level.slot === 'hidden' && open ? ' · 隐藏' : ''}</b><small>${open ? `${level.difficulty} · ${level.names.boss}` : (hiddenNote || '尚未解锁')}</small></span></button>`;
  }).join('');
}
function openLevels() {
  if (game.phase === 'playing' || game.phase === 'opening') togglePause();
  renderLevels(); $('#level-select').hidden = false; placeShade();
}
function accountOpeningTime() {
  if (game.phase !== 'opening') return;
  const at = performance.now(); game.update(Math.max(0, (at - openingFrameAt) / 1000)); openingFrameAt = at;
}
function togglePause() {
  accountOpeningTime();
  game.togglePause(); clearInput(); sync();
  openingFrameAt = performance.now();
  if (game.phase === 'playing' || game.phase === 'opening') canvas.focus({ preventScroll: true });
}
function confirmOpening() {
  if (!game.confirmOpening()) return false;
  clearInput();
  placedStep = -1;
  syncThreatHold();
  placeDrill();
  sync(); paintDrill(); canvas.focus({ preventScroll: true }); render(); return true;
}

$('#primary').addEventListener('click', () => {
  if (lessonTest && game.phase === 'won') { showMenu(); return; }
  if (game.phase === 'paused') togglePause();
  else if (game.phase === 'ready') startRun();
  else if (game.phase === 'lost') beginLevel(current.id, 'retry');
  else if (game.phase === 'won' && current.slot === 'gift' && current.chapterId === LEVELS.length && LEVELS.every(level => chapterMainCleared(progress, level.id))) beginLevel(1);
  else beginLevel(current.id);
  openingFrameAt = performance.now();
  sync(); canvas.focus({ preventScroll: true }); render();
});
$('#restart').addEventListener('click', restart);
// Safari's text selection and link/image callouts also apply to the header and
// instructions. Block only native selection/menu/drag defaults, never touches;
// real form fields and editable content retain their normal editing behavior.
function isEditableTarget(target: EventTarget | null) {
  const element = target instanceof Element ? target : target instanceof Node ? target.parentElement : null;
  return Boolean(element?.closest('input, textarea, select') || element?.closest<HTMLElement>('[contenteditable]')?.isContentEditable);
}
for (const type of ['contextmenu', 'selectstart', 'dragstart']) $('#app').addEventListener(type, event => {
  if (isEditableTarget(event.target)) return;
  event.preventDefault();
}, { capture: true });
$('#control-mode').addEventListener('click', () => {
  clearInput(); controlModeIndex = (controlModeIndex + 1) % controlModes.length;
  const mode = controlModes[controlModeIndex], single = mode === 'one-hand', panel = $('.touch-controls');
  panel.dataset.mode = mode; panel.classList.toggle('swapped', mode === 'two-right'); panel.classList.toggle('single', single);
  $('.dpad-side').hidden = single; $('.draw-side').hidden = single; $('.joystick-side').hidden = !single;
  const label = single ? '单手 · 自由触控' : mode === 'two-right' ? '双手 · 方向在右' : '双手 · 方向在左';
  $('#control-mode-name').textContent = label; $('#control-mode').setAttribute('aria-label', `切换操作方式，当前${label}`);
});
function bindVolume(id: string, kind: 'music' | 'sfx') {
  document.getElementById(id)?.addEventListener('input', () => {
    lakeAudio.unlock();
    const value = Number((document.getElementById(id) as HTMLInputElement).value) / 100;
    if (kind === 'music') lakeAudio.setMusicVolume(value);
    else lakeAudio.setSfxVolume(value);
    paintAudio();
  });
}
bindVolume('music-volume', 'music');
bindVolume('sfx-volume', 'sfx');
bindVolume('menu-music-volume', 'music');
bindVolume('menu-sfx-volume', 'sfx');
paintAudio();
window.addEventListener('pointerdown', () => lakeAudio.unlock(), { capture: true });
window.addEventListener('keydown', () => lakeAudio.unlock(), { capture: true });
$('#app').addEventListener('pointerdown', event => {
  const button = (event.target as Element | null)?.closest('button');
  if (!button || button.closest('.dpad, .top-controls, .menu-settings') || ['touch-draw', 'joystick', 'primary', 'restart'].includes(button.id)) return;
  lakeAudio.play('click');
}, { capture: true });

const keyDirections: Record<string, Direction> = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};
function menuOpen() {
  return $('#clear-progress-dialog').hidden && $('#combat-guide').hidden && $('#stats-dialog').hidden && !$('#title-screen').hidden && $('#gallery').hidden && $('#level-select').hidden && $('#viewer').hidden && !story.journalOpen() && !story.avgOpen();
}
window.addEventListener('keydown', event => {
  if (story.handleKey(event)) { event.preventDefault(); event.stopImmediatePropagation(); }
}, true);
window.addEventListener('keydown', e => {
  if (!e.ctrlKey && !e.metaKey && !e.altKey && !$('#system-settings').hidden) {
    if (e.code === 'Escape') { e.preventDefault(); closeSystemSettings(); $('#open-system').focus({ preventScroll: true }); return; }
    if (e.code === 'KeyP' && !e.repeat) { e.preventDefault(); closeSystemSettings(); togglePause(); return; }
  }
  if (isEditableTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (story.avgOpen() || story.journalOpen() || !$('#combat-guide').hidden || !$('#stats-dialog').hidden || !$('#title-screen').hidden || !$('#gallery').hidden || !$('#level-select').hidden || !$('#viewer').hidden) return;
  if (e.code === 'Space' && game.phase === 'opening') {
    if (e.target instanceof HTMLButtonElement && !e.target.matches('#touch-draw, #joystick')) return;
    e.preventDefault(); if (!e.repeat) confirmOpening(); return;
  }
  if (keyDirections[e.code] || e.code === 'Space') {
    // Buttons retain normal Space activation; drawing starts from the board.
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return;
    e.preventDefault();
  }
  if (e.repeat) return;
  if (e.code === 'KeyP' || e.code === 'Escape') { closeSystemSettings(); togglePause(); return; }
  if (e.code === 'KeyR') { restart(); return; }
  if (e.code === 'Space' && drawAccepted()) { drawHeld = true; game.resumeDrawing(); }
  const direction = keyDirections[e.code];
  if (direction && game.phase === 'playing' && directionAllowed(direction)) {
    keyboardHeld.add(direction); held.delete(direction); held.add(direction);
  }
});
window.addEventListener('keyup', e => {
  if (story.avgOpen() || story.journalOpen()) return;
  if (menuConsumed.delete(e.code)) return;
  if (e.code === 'Space') {
    drawHeld = false;
    if (!touchDraw) game.beginRetraction();
  }
  const direction = keyDirections[e.code];
  if (direction) { keyboardHeld.delete(direction); releaseDirection(direction); }
});
function backgroundPause() {
  accountOpeningTime();
  if (game.phase === 'playing' || game.phase === 'opening') game.togglePause();
  clearInput(); sync();
}
window.addEventListener('blur', backgroundPause);
document.addEventListener('visibilitychange', () => { if (document.hidden) backgroundPause(); });

function releaseDirection(direction: Direction) {
  if (!keyboardHeld.has(direction) && ![...pointerDirections.values()].includes(direction)) held.delete(direction);
}
const dpad = $('.dpad');
const directionButtons = [...dpad.querySelectorAll<HTMLButtonElement>('[data-dir]')];
function syncDirectionButtons() {
  for (const button of directionButtons) button.classList.toggle('is-held', [...pointerDirections.values()].includes(button.dataset.dir as Direction));
}
function updatePointerDirection(e: PointerEvent) {
  if (!directionPointers.has(e.pointerId)) return;
  // Four 90-degree sectors cover the visual pad plus its invisible margin.
  // Coordinates remain valid under pointer capture and after layout changes.
  const box = dpad.getBoundingClientRect();
  const dx = e.clientX - box.x - box.width / 2, dy = e.clientY - box.y - box.height / 2;
  const radius = Math.max(box.width, box.height) / 2 + 18;
  const direction = Math.hypot(dx, dy) > radius ? undefined : cardinalDirection(dx, dy);
  setPointerDirection(e.pointerId, direction);
}
function setPointerDirection(pointerId: number, direction: Direction | undefined) {
  if (direction && !directionAllowed(direction)) direction = undefined;
  const previous = pointerDirections.get(pointerId);
  if (direction === previous) return;
  pointerDirections.delete(pointerId);
  if (previous) releaseDirection(previous);
  if (direction) {
    pointerDirections.set(pointerId, direction); held.delete(direction); held.add(direction);
  }
  syncDirectionButtons();
}
dpad.addEventListener('pointerdown', e => {
  if (game.phase !== 'playing' || controlModes[controlModeIndex] === 'one-hand') return;
  e.preventDefault(); directionPointers.add(e.pointerId); dpad.setPointerCapture(e.pointerId);
  updatePointerDirection(e);
});
dpad.addEventListener('pointermove', e => {
  if (!directionPointers.has(e.pointerId)) return;
  e.preventDefault(); updatePointerDirection(e);
});
function releaseDirectionPointer(e: PointerEvent) {
  if (e.type === 'lostpointercapture' && e.target !== dpad) return;
  directionPointers.delete(e.pointerId);
  const previous = pointerDirections.get(e.pointerId); pointerDirections.delete(e.pointerId);
  if (previous) releaseDirection(previous);
  syncDirectionButtons();
}
dpad.addEventListener('pointerup', releaseDirectionPointer); dpad.addEventListener('pointercancel', releaseDirectionPointer); dpad.addEventListener('lostpointercapture', releaseDirectionPointer);
const drawButton = $<HTMLButtonElement>('#touch-draw');
drawButton.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (game.phase === 'opening') { confirmOpening(); return; }
  if (game.phase !== 'playing' || controlModes[controlModeIndex] === 'one-hand' || !drawAccepted()) return;
  drawButton.setPointerCapture(e.pointerId); drawPointers.add(e.pointerId); syncTouchDrawing();
});
drawButton.addEventListener('click', () => { if (game.phase === 'opening') confirmOpening(); });
function releaseDrawPointer(e: PointerEvent) {
  if (!drawPointers.delete(e.pointerId)) return;
  syncTouchDrawing();
  if (!touchDraw && !drawHeld) game.beginRetraction();
}
drawButton.addEventListener('pointerup', releaseDrawPointer); drawButton.addEventListener('pointercancel', releaseDrawPointer); drawButton.addEventListener('lostpointercapture', releaseDrawPointer);
const joystick = $<HTMLButtonElement>('#joystick');
function syncTouchDrawing() {
  const wasDrawing = touchDraw;
  touchDraw = drawPointers.size > 0 || joystickKeys.size > 0;
  if (touchDraw && !wasDrawing) game.resumeDrawing();
  $('#touch-draw').setAttribute('aria-pressed', String(touchDraw));
  $('#joystick').setAttribute('aria-pressed', String(joystickPointer !== undefined || joystickKeys.size > 0));
}
function resetJoystick() {
  joystickPoint = undefined; joystickOrigin = undefined; joystickInput.reset();
  $('#joystick').style.removeProperty('--stick-x'); $('#joystick').style.removeProperty('--stick-y');
  $('#joystick').style.removeProperty('--origin-x'); $('#joystick').style.removeProperty('--origin-y');
}
function cardinalDirection(dx: number, dy: number): Direction | undefined {
  if (Math.hypot(dx, dy) < 12) return undefined;
  return Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
}
function updateJoystick(e: PointerEvent) {
  if (e.pointerId !== joystickPointer) return;
  const events = e.getCoalescedEvents?.();
  let changed = false;
  for (const point of events?.length ? events : [e]) {
    changed = joystickInput.move(point.clientX, point.clientY) || changed;
    joystickPoint = { x: point.clientX, y: point.clientY };
  }
  sampleJoystick();
  // A fresh swipe can re-arm movement after a hit or completed retraction.
  if (changed && joystickInput.direction) { held.delete(joystickInput.direction); held.add(joystickInput.direction); }
}
function sampleJoystick() {
  if (joystickPointer === undefined || !joystickPoint || !joystickOrigin) return;
  const box = joystick.getBoundingClientRect(), disc = joystick.querySelector<HTMLElement>('.joystick-disc')!, knob = joystick.querySelector<HTMLElement>('.joystick-knob')!;
  const radius = Math.max(0, (disc.offsetWidth - knob.offsetWidth) / 2 - 10);
  // The ring follows this gesture's touchdown; both visual offsets and movement
  // are independent of the pad's fixed center. Only movement uses local deltas.
  joystick.style.setProperty('--origin-x', `${joystickOrigin.x - box.x}px`); joystick.style.setProperty('--origin-y', `${joystickOrigin.y - box.y}px`);
  const dx = joystickPoint.x - joystickOrigin.x, dy = joystickPoint.y - joystickOrigin.y;
  const ratio = Math.min(1, radius / (Math.hypot(dx, dy) || 1));
  joystick.style.setProperty('--stick-x', `${dx * ratio}px`); joystick.style.setProperty('--stick-y', `${dy * ratio}px`);
  setPointerDirection(joystickPointer, joystickInput.direction);
}
joystick.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (game.phase === 'opening') { confirmOpening(); return; }
  if (game.phase !== 'playing' || controlModes[controlModeIndex] !== 'one-hand' || joystickPointer !== undefined) return;
  joystickPointer = e.pointerId; joystickOrigin = { x: e.clientX, y: e.clientY }; joystickInput.start(e.clientX, e.clientY);
  if (drawAccepted()) drawPointers.add(e.pointerId);
  joystick.setPointerCapture(e.pointerId);
  syncTouchDrawing(); updateJoystick(e);
});
joystick.addEventListener('click', () => { if (game.phase === 'opening') confirmOpening(); });
joystick.addEventListener('pointermove', e => {
  if (e.pointerId !== joystickPointer) return;
  e.preventDefault(); updateJoystick(e);
});
function releaseJoystick(e: PointerEvent) {
  if (e.pointerId !== joystickPointer) return;
  setPointerDirection(e.pointerId, undefined); joystickPointer = undefined; resetJoystick(); releaseDrawPointer(e);
}
joystick.addEventListener('pointerup', releaseJoystick); joystick.addEventListener('pointercancel', releaseJoystick); joystick.addEventListener('lostpointercapture', releaseJoystick);
joystick.addEventListener('keydown', e => {
  if (!['Space', 'Enter'].includes(e.code) || game.phase !== 'playing') return;
  e.preventDefault(); e.stopPropagation(); joystickKeys.add(e.code); syncTouchDrawing();
});
joystick.addEventListener('keyup', e => {
  if (!joystickKeys.delete(e.code)) return;
  e.preventDefault(); e.stopPropagation(); syncTouchDrawing();
  if (!touchDraw && !drawHeld) game.beginRetraction();
});
joystick.addEventListener('blur', () => {
  if (!joystickKeys.size) return;
  joystickKeys.clear(); syncTouchDrawing();
  if (!touchDraw && !drawHeld) game.beginRetraction();
});
window.matchMedia('(max-width: 620px) and (orientation: portrait)').addEventListener('change', () => { clearInput(); });

function notify(message: string, compact = message) {
  $('.toast-full').textContent = message; $('.toast-compact').textContent = compact;
  $('#toast').classList.add('visible'); toastUntil = performance.now() + 2200;
}
function pulseHud(selector: string) {
  const element = $(selector);
  element.classList.remove('hud-pulse');
  void element.offsetWidth;
  element.classList.add('hud-pulse');
}
function handleEvent(event: GameEvent) {
  if (typeof event === 'object') {
    if (event.type === 'bossHit') {
      noteSignal('bossHit');
      effects.push((theme.createBossHitEffect ?? bossHitPulse)(event.hit, reducedMotion.matches));
      notify(`${current.names.boss}受击 · ${event.hit.health}/${event.hit.maxHealth} HP · +${event.hit.points}`, `${current.names.boss} ${event.hit.health}/${event.hit.maxHealth} · +${event.hit.points}`); lakeAudio.play('boss-hit');
    } else if (event.type === 'slay') {
      for (const enemy of event.enemies) effects.push(inkSlayFlash(enemy.x, enemy.y, reducedMotion.matches));
      const points = event.enemies.reduce((sum, enemy) => sum + enemy.points, 0);
      notify(`镇杀 · +${points}`, `镇杀${event.enemies.length} · +${points}`);
      lakeAudio.play('defeat');
    } else if (event.type === 'powerup') {
      noteSignal('pickup');
      const descriptions = {
        slow: '敌人减速 10 秒', stop: '敌人和子弹止步 3 秒', speed: '角色加速 10 秒', bomb: '3 秒后圈内敌人受击', shuffle: '3 秒内重铺为等面积矩形',
        shield: '抵消下一次伤害', ward: '魔物绕开角色 8 秒',
      };
      notify(`获得${POWER_UP_LABELS[event.kind]} · ${descriptions[event.kind]}`, descriptions[event.kind]);
      effects.push(pickupBurst(game.player.x, game.player.y, POWER_UP_COLORS[event.kind], reducedMotion.matches));
      const status = $('#powerup-status');
      status.classList.remove('is-pop'); void status.offsetWidth; status.classList.add('is-pop');
      lakeAudio.play('reward');
    } else {
      noteSignal('defeat');
      for (const enemy of event.enemies) effects.push((theme.createDefeatEffect ?? enemyCelebration)(enemy, reducedMotion.matches));
      const names = event.enemies.map(enemy => enemy.kind === 'straight' ? current.names.straight[0] : enemy.kind === 'boss' ? current.names.boss : current.names[enemy.kind]).join('、');
      const points = event.enemies.reduce((sum, enemy) => sum + enemy.points, 0);
      notify(`圈敌成功 · ${names} +${points}`, `击败${event.enemies.length}敌 · +${points}`); lakeAudio.play('defeat');
    }
  } else if (event === 'characterComplete') {
    notify('封印松动', '封印松动');
    lakeAudio.play('milestone');
  } else if (event === 'capture') {
    noteSignal('capture');
    for (const region of game.lastCapture) effects.push((theme.createCaptureEffect ?? lakeDissolve)(region, reducedMotion.matches));
    if (game.lastCaptureBonus > 0) {
      const bonus = `大圈加成 +${game.lastCaptureBonus}`;
      const text = game.lastCaptureHeal ? `${bonus} · 大圈回血` : bonus;
      notify(text, text);
      pulseHud('#score');
      if (game.lastCaptureHeal) { pulseHud('#lives'); lakeAudio.play('respawn'); }
      lakeAudio.play('reward');
    } else notify('连接成功 · 新的领地已揭开', '领地已扩大');
    lakeAudio.play('capture', Math.max(0.2, game.percent - audioPercent));
  } else if (event === 'partition') {
    notify('通路已连接 · 继续围出闭合区域', '通路已连接，继续圈地'); lakeAudio.play('partition');
  } else if (event === 'hit') {
    hitFlash = 0.85; notify(`受击，生命 −1 · 剩余 ${game.lives} 条生命`, `生命 −1 · 剩余${game.lives}命`);
    if (!reducedMotion.matches) pulseHud('#lives');
    lakeAudio.play('hurt');
  } else if (event === 'won') {
    if (lessonTest) {
      freshNote = '教程试玩不记入进度。';
      effects.push(sealBreak(reducedMotion.matches));
      lakeAudio.play('seal');
    } else {
      const beforeHidden = hiddenUnlocked(progress, current.chapterId);
      const result = applyUnlocks(codex, game, current.id);
      codex = result.codex; writeCodex(codex);
      const unlocked = result.fresh.map(id => current.chapterId === 1 ? rewardNames[id] : `${current.theme}·${rewardNames[id]}`);
      freshNote = unlocked.length ? `新解开：${unlocked.join('、')}` : '这些纪念都已经在图鉴里了。';
      if (result.fresh.length) freshNote += ' 剧情已写入记录。';
      story.noteVictory(current.id, result.fresh);
      progress = noteClear(progress, current.id); writeLevelProgress(progress);
      paintStatEntries();
      effects.push(sealBreak(reducedMotion.matches));
      lakeAudio.play('seal');
      if (!beforeHidden && hiddenUnlocked(progress, current.chapterId)) {
        const hidden = stageById(current.chapterId * 3);
        freshNote += ` ${hidden.title}已在选关开放。`;
        notify(`${current.theme}的隐藏关已在选关开放`, '隐藏关已开放');
      }
      let fanfare = 1.15;
      if (result.fresh.length) lakeAudio.play('reward', 1, fanfare);
    }
  } else if (event === 'lost') lakeAudio.play('gameover');
  else if (event === 'start') lakeAudio.play('level');
  audioPercent = game.percent;
}

function sync() {
  const selecting = game.phase === 'opening', waiting = !game.actorsReady;
  const status = $('#powerup-status');
  const activeEffects = [
    ...game.shielded ? [POWER_UP_LABELS.shield] : [],
    ...POWER_UP_KINDS.filter(kind => kind !== 'shield' && game.powerUpEffects[kind] > 0)
      .map(kind => `${POWER_UP_LABELS[kind]} ${Math.ceil(game.powerUpEffects[kind])}s`),
  ].join(' · ');
  status.hidden = !activeEffects; if (status.textContent !== activeEffects) status.textContent = activeEffects;
  $('#opening-hint').hidden = !selecting;
  if (selecting && game.opening) $('#opening-hint').textContent = `${openingPercent(game.opening, game.width, game.height).toFixed(1)}% · 空格 / 动作键确认 · ${Math.max(0, OPENING_SECONDS - game.opening.elapsed).toFixed(1)}s`;
  drawButton.setAttribute('aria-label', selecting ? '确认起点' : '按住画线，松开收线');
  joystick.setAttribute('aria-label', selecting ? '确认起点' : '单手触控区，任意位置按住滑动画线，松开收线');
  $('.draw-side > span').textContent = selecting ? '点击确认起点' : '按住画线 · 松开收线';
  $('.joystick-side > span').textContent = selecting ? '区域内轻触确认起点' : '任意位置滑动画线 · 松开收线';
  const percent = game.percent;
  $('#percent').innerHTML = `${percent.toFixed(1)}<span>%</span>`;
  $('#progress-fill').style.width = `${Math.min(percent / game.target * 100, 100)}%`;
  $('.progress-track').setAttribute('aria-valuenow', String(Math.min(percent, 75)));
  $('#score').textContent = String(game.score).padStart(6, '0');
  $('#lives').innerHTML = Array.from({ length: 3 }, (_, i) => `<img class="life-wax${i < game.lives ? '' : ' spent'}" alt="" src="${asset('ui/wax_seal_red.png')}">`).join('');
  paintCharms(); paintPortrait(); paintCast();
  $('#lives').setAttribute('aria-label', `剩余 ${game.lives} 条生命`);
  const seconds = Math.floor(game.elapsed);
  $('#elapsed').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const hp = game.boss || waiting ? game.bossHealth : 0;
  const mobileHp = document.getElementById('mobile-boss-hp');
  if (mobileHp) mobileHp.textContent = `${hp} / ${game.bossMaxHealth}`;
  gearButton.disabled = !['playing', 'opening', 'paused'].includes(game.phase);
  if (game.phase === 'won' && effects.length === 0) story.maybeStart();
  overlay.hidden = story.avgOpen() || !$('#title-screen').hidden || game.phase === 'playing' || selecting || (game.phase === 'won' && effects.length > 0);
  placeShade();
  $('#level-title').textContent = current.title;
  const showCard = refreshCard || lastPhase !== game.phase;
  if (lastPhase === game.phase && !refreshCard) return;
  refreshCard = false;
  lastPhase = game.phase;
  if (!showCard) return;
  const labels = { ready: '准备就绪', opening: '选择起点', playing: '探索中', paused: '已暂停', won: '探索完成', lost: '本次探索结束' };
  $('#state-label').textContent = labels[game.phase];
  $('#state-dot').classList.toggle('active', game.phase === 'playing');
  const paused = game.phase === 'paused';
  gearButton.setAttribute('aria-label', paused ? '继续' : '暂停');
  gearButton.setAttribute('aria-expanded', String(paused));
  $<HTMLButtonElement>('#restart').hidden = !paused;
  $<HTMLButtonElement>('#open-system').hidden = !paused;
  if (!paused) closeSystemSettings();
  const hint = $('#overlay-hint');
  hint.hidden = paused;
  hint.textContent = paused ? '' : '方向键移动 · 按住空格画线';
  $<HTMLButtonElement>('#next-level').hidden = true;
  const seal = $<HTMLImageElement>('#overlay-seal');
  const broken = game.phase === 'won';
  seal.src = asset(broken ? 'ui/wax_seal_broken.png' : 'ui/wax_seal_red.png');
  seal.classList.toggle('breaking', broken);
  if (game.phase === 'paused') {
    $('#overlay-kicker').textContent = '暂驻';
    $('#overlay-title').textContent = '印还温着。';
    $('#overlay-copy').textContent = '先把线放下。林风与潮声守着这道印。';
    $('#reward-note').textContent = '';
    $('#primary').innerHTML = `继续探索 ${icon('arrow')}`;
  } else if (game.phase === 'won') {
    const nextButton = $<HTMLButtonElement>('#next-level');
    if (lessonTest) {
      $('#overlay-kicker').textContent = '试玩';
      $('#overlay-title').textContent = '这一关试完了。';
      $('#overlay-copy').textContent = `教程试玩不记入进度。已净化 ${percent.toFixed(1)}% · 得分 ${game.score.toLocaleString()} · 用时 ${$('#elapsed').textContent}`;
      $('#reward-note').textContent = '关卡、徽章和局内提示都保持原样。';
      $('#primary').innerHTML = `返回教程 ${icon('arrow')}`;
      nextButton.hidden = true;
      hint.hidden = false;
      hint.textContent = '返回后仍停在教程列表';
    } else {
      const nextId = nextMainStage(current.id);
      const next = nextId ? stageById(nextId) : undefined;
      const clearedAll = current.slot !== 'hidden' && !next && LEVELS.every(level => chapterMainCleared(progress, level.id));
      $('#overlay-kicker').textContent = clearedAll ? 'ALL CLEAR' : 'SEAL BROKEN';
      $('#overlay-title').textContent = clearedAll ? `${LEVELS.length} 章都解开了。` : '封印解开了。';
      $('#overlay-copy').textContent = clearedAll
        ? `${LEVELS.map(level => level.title.replace(/^第.+?关 · /, '')).join('、')}都已解开。得分 ${game.score.toLocaleString()}。`
        : `这一关的封印碎开。已净化 ${percent.toFixed(1)}% · 得分 ${game.score.toLocaleString()} · 用时 ${$('#elapsed').textContent}`;
      $('#reward-note').textContent = freshNote;
      $('#primary').innerHTML = clearedAll ? `从第一章再来 ${icon('reset')}` : `再玩本关 ${icon('reset')}`;
      nextButton.hidden = !next;
      if (next) nextButton.textContent = `前往${next.title}`;
      hint.hidden = false;
      hint.textContent = clearedAll ? '选关可以重游任意一关，隐藏关也在那里' : current.title;
    }
  } else if (game.phase === 'lost') {
    $('#overlay-kicker').textContent = 'EVERY TRY IS A NEW BEGINNING';
    $('#overlay-title').textContent = '下一次，再远一点。';
    $('#overlay-copy').textContent = `你已揭开 ${percent.toFixed(1)}% ，获得 ${game.score.toLocaleString()} 分。再试一次？`;
    $('#reward-note').textContent = lessonTest ? '教程试玩不记入进度。' : '';
    $('#primary').innerHTML = `重新挑战 ${icon('reset')}`;
  } else if (game.phase === 'opening' || game.phase === 'ready') {
    $('#overlay-kicker').textContent = current.title;
    $('#overlay-title').innerHTML = '封印还在。<br>这一关在等你。';
    $('#overlay-copy').innerHTML = '按空格或动作键选定随机起点，5 秒后自动选定。<br>净化 75%，解开这一关的封印。';
    $('#reward-note').textContent = '';
    $('#primary').innerHTML = `开始探索 ${icon('arrow')}`;
  }
  if (!['playing', 'ready', 'opening'].includes(game.phase)) {
    clearInput();
    $('#primary').focus({ preventScroll: true });
  }
}

function drawPowerUp(context: CanvasRenderingContext2D, item: PowerUp, elapsed: number) {
  const appearance = POWER_UP_COLORS[item.kind];
  context.save(); context.translate(item.x, item.y);
  const pulse = reducedMotion.matches ? 1 : 1 + 0.06 * Math.sin(elapsed * 4);
  context.scale(pulse, pulse); context.shadowColor = appearance; context.shadowBlur = 5;
  context.fillStyle = '#17252b'; context.strokeStyle = appearance; context.lineWidth = 0.15;
  context.beginPath(); context.arc(0, 0, POWER_UP_RADIUS, 0, Math.PI * 2); context.fill(); context.stroke();
  context.shadowBlur = 0; context.strokeStyle = appearance; context.fillStyle = appearance;
  context.lineWidth = 0.18; context.lineCap = 'round'; context.lineJoin = 'round';
  context.beginPath();
  if (item.kind === 'slow') {
    // Hourglass: the two chambers meet in the middle.
    context.moveTo(-0.52, -0.66); context.lineTo(0.52, -0.66);
    context.lineTo(0, 0); context.lineTo(0.52, 0.66); context.lineTo(-0.52, 0.66);
    context.lineTo(0, 0); context.closePath(); context.stroke();
  } else if (item.kind === 'stop') {
    // Snowflake: three crossed axes remain legible on a small screen.
    for (let i = 0; i < 3; i++) {
      const angle = i * Math.PI / 3, x = Math.cos(angle) * 0.68, y = Math.sin(angle) * 0.68;
      context.moveTo(-x, -y); context.lineTo(x, y);
    }
    context.stroke();
  } else if (item.kind === 'bomb') {
    context.arc(0, 0, 0.42, 0, Math.PI * 2); context.stroke();
    context.beginPath(); context.arc(0, 0, 0.12, 0, Math.PI * 2); context.fill();
  } else if (item.kind === 'shuffle') {
    context.strokeRect(-0.46, -0.34, 0.92, 0.68);
    context.beginPath(); context.moveTo(-0.2, 0.5); context.lineTo(0.34, 0.5); context.lineTo(0.16, 0.28); context.moveTo(0.34, 0.5); context.lineTo(0.16, 0.72); context.stroke();
  } else if (item.kind === 'shield') {
    context.moveTo(0, -0.72); context.lineTo(0.56, -0.4); context.lineTo(0.46, 0.12);
    context.quadraticCurveTo(0.18, 0.7, 0, 0.82); context.quadraticCurveTo(-0.18, 0.7, -0.46, 0.12);
    context.lineTo(-0.56, -0.4); context.closePath(); context.stroke();
  } else if (item.kind === 'ward') {
    context.strokeRect(-0.4, -0.7, 0.8, 1.4);
    context.beginPath(); context.moveTo(0, -0.42); context.lineTo(0, 0.46);
    context.moveTo(-0.22, -0.08); context.lineTo(0.22, -0.08);
    context.moveTo(-0.16, 0.24); context.lineTo(0.16, 0.24); context.stroke();
  } else {
    // Lightning bolt for the player speed boost.
    context.moveTo(0.16, -0.78); context.lineTo(-0.52, 0.08); context.lineTo(-0.08, 0.08);
    context.lineTo(-0.18, 0.78); context.lineTo(0.52, -0.18); context.lineTo(0.08, -0.18);
    context.closePath(); context.fill();
  }
  context.restore();
}

function drawHitFeedback(x: number, y: number, scale: number) {
  // Keep the health loss legible when the canvas is scaled down on a phone.
  const unit = Math.max(1, 6.5 * canvas.width / (scale * Math.max(1, canvas.clientWidth)));
  const radius = (1.45 + (reducedMotion.matches ? 0 : hitFlash)) * unit;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#5a1023'; ctx.lineWidth = 0.38 * unit; ctx.stroke();
  ctx.strokeStyle = hitFlash > 0 ? '#ffada3' : '#fff2ce'; ctx.lineWidth = 0.19 * unit; ctx.stroke();
  if (hitFlash <= 0) return;
  const labelX = Math.max(1.8 * unit, Math.min(game.width - 1.8 * unit, x));
  const labelY = y < 4 * unit ? y + 3.2 * unit : y - 3.2 * unit;
  ctx.globalAlpha = Math.min(1, hitFlash * 5);
  ctx.font = `bold ${2.2 * unit}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = 0.45 * unit; ctx.strokeStyle = '#551220'; ctx.fillStyle = '#fff2de';
  ctx.strokeText('−1', labelX, labelY); ctx.fillText('−1', labelX, labelY);
}

function strokeWorldLines(lines: { x: number; y: number }[][], color: string, width: number, glow: string) {
  ctx.save();
  ctx.shadowColor = glow; ctx.shadowBlur = 10;
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const line of lines) {
    if (line.length < 2) continue;
    ctx.beginPath();
    line.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.stroke();
  }
  ctx.restore();
}
function render() {
  const width = canvas.width, height = canvas.height;
  const scale = Math.min(width / game.width, height / game.height);
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate((width - game.width * scale) / 2, (height - game.height * scale) / 2);
  ctx.scale(scale, scale);
  // Restored forest underneath, ruined forest clipped to land that is still corrupted.
  // Both plates use the same world rectangle so a capture reveals the matching pixels.
  ctx.shadowBlur = 0;
  if (!drawLandscape(ctx, restored, game.width, game.height)) {
    ctx.fillStyle = '#12343a'; ctx.fillRect(0, 0, game.width, game.height);
  }
  if (game.characterComplete) drawCharacterAura(ctx);
  const rescue = effects.find(effect => effect.seal);
  if (game.phase !== 'won' && game.territories.length) {
    ctx.save();
    clipPolygons(ctx, game.territories);
    if (!drawLandscape(ctx, ruined, game.width, game.height)) {
      ctx.fillStyle = theme.danger; ctx.fillRect(0, 0, game.width, game.height);
    }
    ctx.restore();
  } else if (rescue && (rescue.cover ?? 0) > 0) {
    ctx.save(); ctx.globalAlpha = rescue.cover ?? 0;
    drawLandscape(ctx, ruined, game.width, game.height); ctx.restore();
  }
  for (const effect of effects) effect.render(ctx);
  if (game.phase === 'opening' && game.opening) {
    ctx.save(); polygonPath(ctx, game.opening.region); ctx.clip();
    drawLandscape(ctx, restored, game.width, game.height);
    ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(0, 0, game.width, game.height); ctx.restore();
    ctx.save(); ctx.strokeStyle = '#ffcf75'; ctx.lineWidth = 0.18; ctx.shadowColor = '#ffcf75'; ctx.shadowBlur = 12;
    polygonPath(ctx, game.opening.region); ctx.stroke(); ctx.restore();
  }
  ctx.save();
  ctx.lineWidth = 1.4 / scale; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = theme.boundary; ctx.shadowColor = theme.boundary; ctx.shadowBlur = 5;
  if (game.phase !== 'won') {
    ctx.beginPath();
    for (const [a, b] of game.boundarySegments) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    ctx.stroke();
  }
  ctx.restore();
  if (game.characterComplete) drawSealMotes(ctx, frameDt);
  if (game.phase !== 'won') {
    const inkWidth = 2.6 / scale;
    if (game.trail.length > 1) {
      const ink = game.strokeInk();
      if (ink.plain.length) strokeWorldLines(ink.plain, theme.trail, inkWidth, theme.trail);
      if (ink.slay.length) strokeWorldLines(ink.slay, SLAY_INK, inkWidth, SLAY_INK_GLOW);
    }
    if (game.powerUpEffects.bomb > 0) {
      ctx.save(); ctx.strokeStyle = '#ff8a6a'; ctx.lineWidth = 0.18; ctx.setLineDash([0.45, 0.28]);
      ctx.beginPath(); ctx.arc(game.player.x, game.player.y, game.bombRadius, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if (game.powerUpEffects.ward > 0) {
      ctx.save(); ctx.strokeStyle = 'rgba(226, 196, 122, 0.7)'; ctx.fillStyle = 'rgba(243, 215, 161, 0.06)';
      ctx.lineWidth = 0.1; ctx.setLineDash([0.32, 0.24]);
      ctx.beginPath(); ctx.arc(game.player.x, game.player.y, WARD_RADIUS, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    if (game.powerUp) drawPowerUp(ctx, game.powerUp, game.elapsed);
    for (const enemy of game.enemies) renderEnemy(ctx, enemy, 0, reducedMotion.matches);
    if (game.boss) renderEnemy(ctx, game.boss, game.bossJump ? 0 : game.bossAttack?.warning ?? 0, reducedMotion.matches, game.bossJump, game.bossFlash, game.bossAttack?.directions, game.bossAttack?.angleOffset, game.bossAttack?.warningAngles);
    for (const hazard of game.hazards) hazard.render(ctx);
    if (game.actorsReady) {
      ctx.save();
      const { x, y } = game.player;
      const direction = [...held].at(-1);
      if (direction) playerFacing = { left: Math.PI, right: 0, up: -Math.PI / 2, down: Math.PI / 2 }[direction];
      renderPlayerSpirit(ctx, x, y, playerFacing, game.trail.length > 0, spiritClock, reducedMotion.matches);
      if (game.shielded) {
        ctx.save(); ctx.strokeStyle = '#d7ebc8'; ctx.lineWidth = 0.12; ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.arc(x, y, 1.7, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      if (game.protection > 0) drawHitFeedback(x, y, scale);
      ctx.restore();
    }
  }
  ctx.restore();
  if (hitFlash > 0 && !reducedMotion.matches) { ctx.fillStyle = `rgba(255,80,100,${hitFlash * 0.2})`; ctx.fillRect(0, 0, width, height); }
}

let previous = performance.now();
let uiClock = 0;
let frameDt = 0;
// A guided drill freezes game.elapsed along with enemies, shots and damage.
// The spirit keeps its own clock so the four frames still cycle until pause.
let spiritClock = 0;
function characterAura(image: HTMLImageElement) {
  const silhouette = document.createElement('canvas');
  silhouette.width = image.naturalWidth; silhouette.height = image.naturalHeight;
  const source = silhouette.getContext('2d');
  if (!source) return undefined;
  source.drawImage(image, 0, 0);
  const pixels = source.getImageData(0, 0, silhouette.width, silhouette.height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const coverage = Math.max(data[i], data[i + 1], data[i + 2]);
    const opacity = data[i + 3] * coverage / 255;
    data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = opacity;
  }
  source.putImageData(pixels, 0, 0);
  const aura = document.createElement('canvas');
  aura.width = silhouette.width; aura.height = silhouette.height;
  const glow = aura.getContext('2d');
  if (!glow) return undefined;
  glow.shadowColor = '#c9a6ff'; glow.shadowBlur = 24; glow.drawImage(silhouette, 0, 0);
  glow.shadowColor = '#e7c56a'; glow.shadowBlur = 12; glow.drawImage(silhouette, 0, 0);
  glow.shadowBlur = 0; glow.globalCompositeOperation = 'destination-out'; glow.drawImage(silhouette, 0, 0);
  return aura;
}
function drawCharacterAura(ctx: CanvasRenderingContext2D) {
  if (!auraCanvas) return;
  const pulse = reducedMotion.matches ? 0.55 : 0.45 + 0.2 * Math.sin(performance.now() / 460);
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = pulse;
  ctx.drawImage(auraCanvas, 0, 0, game.width, game.height);
  ctx.restore();
}
function drawSealMotes(ctx: CanvasRenderingContext2D, dt: number) {
  if (reducedMotion.matches) return;
  while (motes.length < 20) motes.push({ x: Math.random() * game.width, y: Math.random() * game.height, vy: 1.4 + Math.random() * 1.6, r: 0.08 + Math.random() * 0.1, gold: Math.random() < 0.5, phase: Math.random() * Math.PI * 2 });
  ctx.save();
  for (const mote of motes) {
    mote.y -= mote.vy * dt;
    mote.x += Math.sin(mote.phase + mote.y) * 0.35 * dt;
    if (mote.y < -0.4) { mote.y = game.height + 0.4; mote.x = Math.random() * game.width; }
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = mote.gold ? '#f0d48a' : '#d2b0ff';
    ctx.beginPath(); ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function frame(now: number) {
  const at = performance.now(), rawDt = Math.max(0, (now - previous) / 1000);
  const dt = game.phase === 'opening' ? Math.max(0, (at - openingFrameAt) / 1000) : Math.min(rawDt, 0.05);
  frameDt = dt;
  openingFrameAt = at;
  previous = now;
  const coachBefore = game.phase === 'playing' ? { x: game.player.x, y: game.player.y } : undefined;
  const wasOpening = game.phase === 'opening';
  const candidateBefore = game.opening?.candidates;
  sampleJoystick();
  syncThreatHold();
  placeDrill();
  if (!drawAccepted() && (drawHeld || touchDraw)) { drawHeld = false; touchDraw = false; drawPointers.clear(); }
  const requested = [...held].at(-1);
  const direction = directionAllowed(requested) ? requested : undefined;
  const hitsBefore = game.hitsTaken;
  if (game.update(dt, direction, drawAccepted() && (drawHeld || touchDraw)) && (game.hitsTaken === hitsBefore || game.phase !== 'playing')) held.clear();
  if (wasOpening && game.phase === 'playing') { clearInput(); placedStep = -1; }
  syncThreatHold();
  placeDrill();
  for (const effect of effects) effect.update(game.phase === 'paused' ? 0 : dt);
  for (let i = effects.length - 1; i >= 0; i--) if (effects[i].finished) effects.splice(i, 1);
  for (const event of game.events.splice(0)) handleEvent(event);
  followCoach(coachBefore);
  followDrill();
  // A capture can finish the replay and clear the level in one frame. Leave only after that clear has been ignored.
  if (returnFromLessonTest) showMenu();
  paintDrill();
  followAudio();
  if (game.phase !== 'paused') {
    hitFlash = Math.max(0, hitFlash - dt);
    spiritClock += dt;
  }
  if (now > toastUntil) $('#toast').classList.remove('visible');
  uiClock += dt;
  if (uiClock >= 0.1 || lastPhase !== game.phase || (game.phase === 'opening' && candidateBefore !== game.opening?.candidates)) { sync(); uiClock = 0; }
  render();
  requestAnimationFrame(frame);
}
function paintStatEntries() {
  const realOpen = allowedStats().length > 0;
  const runOpen = lessonTest ? unlockedStats(lessonTest).length > 0 : realOpen;
  const cover = $<HTMLButtonElement>('#cover-stats');
  const selected = cover.classList.contains('is-selected');
  cover.hidden = !realOpen;
  $<HTMLButtonElement>('#menu-stats').hidden = !realOpen;
  $<HTMLButtonElement>('#open-stats').hidden = !runOpen;
  $('.menu-start-row').classList.toggle('is-stats', realOpen);
  if (realOpen) return;
  cover.classList.remove('is-selected');
  cover.removeAttribute('aria-current');
  if (!runOpen && !$('#stats-dialog').hidden) { $('#stats-dialog').hidden = true; placeShade(); }
  if (selected) paintMenu(0);
}
function paintCoverStats() {
  paintStatEntries();
  const points = badgePoints(codex);
  const allowed = allowedStats();
  const left = points - spent(visibleAllocation(allocation, points, allowed));
  $('#cover-stats-note').textContent = coverStatNote(points, left, allowed);
}
const STATS_SLAY_NOTE = '镇杀每级消耗 2 点。每次拉线都有一段朱砂镇杀，只出现在正在拉出的线上，圈好后消失。';
function statsNote(locked: boolean, allowed: readonly StatId[]) {
  const slay = allowed.includes('slay') ? STATS_SLAY_NOTE : '';
  if (locked) return `对局中不能重新分配，返回封面后可调整。${slay}`;
  if (runInProgress()) return `点数来自已获得的徽章，可在封面调整，不会永久锁定。当前这局仍使用开局时的分配，这次调整从下一局生效。${slay}`;
  return `点数来自已获得的徽章，可在封面调整，不会永久锁定。对局开始后本局不能重新分配。${slay}`;
}
function paintStats() {
  const points = badgePoints(codex);
  const allowed = panelStats();
  const locked = !statsWritable();
  const source = locked ? (runAllocation ?? allocation) : allocation;
  const shown = visibleAllocation(source, points, allowed);
  const left = points - spent(shown);
  paintCoverStats();
  if (!allowed.length) {
    const copy = statsPanelCopy(points, left, allowed);
    $('#stats-points').textContent = copy.points;
    $('#stats-note').textContent = copy.note;
    $('#stats-list').innerHTML = '';
    return;
  }
  const taught = new Set(lesson ? lessonPreview(lesson.level)?.taughtStats ?? [] : []);
  $('#stats-points').textContent = locked ? `已获得 ${points} 点 · 本局已分配 ${spent(shown)} 点` : `已获得 ${points} 点 · 还可分配 ${left} 点`;
  $('#stats-note').textContent = statsNote(locked, allowed);
  $('#stats-list').innerHTML = allowed.map(id => {
    const value = shown[id];
    const cost = STAT_COST[id];
    const minus = cost === 1 ? '−' : `−${cost}`;
    const plus = cost === 1 ? '+' : `+${cost}`;
    const fresh = taught.has(id);
    return `<div class="stat-row${fresh ? ' is-taught' : ''}"${fresh ? ' title="本关新属性"' : ''}><span>${STAT_LABELS[id]}</span><button class="ink-tab" type="button" data-stat="${id}" data-delta="-1" aria-label="减少${STAT_LABELS[id]}${cost > 1 ? `，退回 ${cost} 点` : ''}" ${locked || value <= 0 ? 'disabled' : ''}>${minus}</button><b>${value}</b><button class="ink-tab" type="button" data-stat="${id}" data-delta="1" aria-label="增加${STAT_LABELS[id]}${cost > 1 ? `，消耗 ${cost} 点` : ''}" ${locked || value >= STAT_CAP || left < cost ? 'disabled' : ''}>${plus}</button><small>${STAT_NOTES[id]}</small></div>`;
  }).join('');
}
function guidedStep(): LessonStep | undefined {
  if (!lesson || lessonStep >= lesson.steps.length || game.phase !== 'playing' || !$('#title-screen').hidden || story.avgOpen()) return undefined;
  const step = lesson.steps[lessonStep];
  return step.drill ? step : undefined;
}
function directionGate(): Direction | 'any' {
  const step = guidedStep();
  if (!step?.drill) return 'any';
  if (!drillArrived) return (drillTarget && approachDirection(game.player, drillTarget, game.boundarySegments)) || 'any';
  if (step.drill !== 'capture') return step.drill;
  if (!route?.legs.length) return 'any';
  return route.legs[Math.min(routeLeg, route.legs.length - 1)].direction;
}
function directionAllowed(direction: Direction | undefined): direction is Direction {
  if (!direction) return false;
  const gate = directionGate();
  return gate === 'any' || gate === direction;
}
function drawAccepted() {
  const step = guidedStep();
  return !step?.drill || (step.drill === 'capture' && drillArrived);
}
function settleDrillStand() {
  const step = guidedStep();
  if (!drillTarget || !step?.drill || readyForDrillStand(game.player, drillTarget, step.drill, game.boundarySegments)) {
    drillArrived = true;
    drillOrigin = { ...game.player };
  }
}
function syncThreatHold() {
  game.holdThreats = !!guidedStep();
}
function placeDrill() {
  const step = guidedStep();
  if (!step?.drill || placedStep === lessonStep) return;
  placedStep = lessonStep;
  clearInput();
  game.trail = [];
  // resumeDrawing clears a private rewind latch; beginRetraction then drops the held draw.
  game.resumeDrawing();
  game.beginRetraction();
  drillArrived = false;
  if (step.drill === 'capture') {
    route = capturePlan(game.boundarySegments, game.territories, game.width, game.height);
    routeLeg = 0;
    drillTarget = route ? { ...route.stand } : undefined;
  } else {
    route = undefined;
    routeLeg = 0;
    const spot = shoreStand(game.boundarySegments, step.drill);
    drillTarget = spot ? { ...spot.point } : undefined;
    drillGoal = movementGoal(spot?.reach ?? 1);
  }
  // The stand is the step's target. The player walks there; the position is not assigned.
  settleDrillStand();
}
function paintLesson() {
  const card = $('#lesson');
  const step = lesson && lessonStep < lesson.steps.length ? lesson.steps[lessonStep] : undefined;
  const show = !!step && game.phase === 'playing' && $('#title-screen').hidden && !story.avgOpen();
  card.hidden = !show;
  card.classList.toggle('is-drill', !!step?.drill && show);
  if (show && step?.drill) card.dataset.drill = step.drill;
  else delete card.dataset.drill;
  if (!show || !step) return;
  const text = $('#lesson-text');
  const shown = step.drill && !drillArrived && drillTarget ? `先沿岛岸走到标记处。\n${step.text}` : step.text;
  if (text.textContent !== shown) text.textContent = shown;
  const last = !lesson || lessonStep >= lesson.steps.length - 1;
  $('#lesson-next').hidden = !!step.drill || last;
  const skip = $('#lesson-skip');
  const label = step.drill ? '跳过' : (last ? '知道了' : '跳过');
  if (skip.textContent !== label) skip.textContent = label;
}
const DRILL_KEYS: Record<string, string[]> = {
  up: ['↑', 'W'], down: ['↓', 'S'], left: ['←', 'A'], right: ['→', 'D'], capture: ['空格'],
};
const DRILL_TOUCH: Record<string, string> = {
  up: '向上滑', down: '向下滑', left: '向左滑', right: '向右滑', capture: '按住滑动',
};
function boardPoint(x: number, y: number) {
  const shell = $('.board-shell').getBoundingClientRect();
  const rect = canvas.getBoundingClientRect();
  // Same world transform as render(): the bitmap fills the canvas, with no extra inset.
  const world = Math.min(canvas.width / game.width, canvas.height / game.height);
  const originX = (canvas.width - game.width * world) / 2;
  const originY = (canvas.height - game.height * world) / 2;
  let scaleX = rect.width / canvas.width;
  let scaleY = rect.height / canvas.height;
  let padX = 0;
  let padY = 0;
  const fit = getComputedStyle(canvas).objectFit;
  if (fit === 'contain' || fit === 'scale-down') {
    const uniform = Math.min(scaleX, scaleY);
    padX = (rect.width - canvas.width * uniform) / 2;
    padY = (rect.height - canvas.height * uniform) / 2;
    scaleX = uniform;
    scaleY = uniform;
  }
  return {
    x: rect.left - shell.left + padX + (originX + x * world) * scaleX,
    y: rect.top - shell.top + padY + (originY + y * world) * scaleY,
    unit: scaleX * world,
    width: shell.width,
    height: shell.height,
  };
}
function paintDrill() {
  const overlay = $('#drill');
  const step = guidedStep();
  const controls = $('.touch-controls');
  overlay.hidden = !step;
  const phoneDrill = !!step && matchMedia('(max-width: 620px) and (orientation: portrait)').matches;
  $('.game-main').classList.toggle('is-phone-drill', phoneDrill);
  if (!step?.drill) {
    delete controls.dataset.drill;
    delete controls.dataset.allow;
    return;
  }
  const allow = directionGate();
  controls.dataset.drill = step.drill;
  if (allow === 'any') delete controls.dataset.allow;
  else controls.dataset.allow = allow;
  const shell = $('.board-shell');
  const width = shell.clientWidth, height = shell.clientHeight;
  for (const node of overlay.querySelectorAll('svg')) node.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const maskBg = document.querySelector('#drill-mask-bg')!;
  const dim = document.querySelector('#drill-dim')!;
  maskBg.setAttribute('width', String(width));
  maskBg.setAttribute('height', String(height));
  dim.setAttribute('width', String(width));
  dim.setAttribute('height', String(height));
  const spot = boardPoint(game.player.x, game.player.y);
  const goal = !drillArrived && drillTarget ? boardPoint(drillTarget.x, drillTarget.y) : spot;
  const radius = Math.max(width < 520 ? 46 : 74, spot.unit * 4.8);
  const hole = document.querySelector('#drill-hole')!;
  const ring = document.querySelector('#drill-ring')!;
  hole.setAttribute('cx', String(spot.x));
  hole.setAttribute('cy', String(spot.y));
  hole.setAttribute('r', String(radius));
  ring.setAttribute('cx', String(goal.x));
  ring.setAttribute('cy', String(goal.y));
  ring.setAttribute('r', String(!drillArrived && drillTarget ? Math.max(18, spot.unit * 1.6) : radius));
  const shownRoute = step.drill === 'capture' && drillArrived ? route : undefined;
  const points = shownRoute ? shownRoute.points.map(point => boardPoint(point.x, point.y)) : [];
  const ink = points.map(point => `${point.x},${point.y}`).join(' ');
  const holePath = document.querySelector('#drill-hole-path')!;
  const inkPath = document.querySelector('#drill-ink-path')!;
  holePath.setAttribute('points', ink);
  inkPath.setAttribute('points', ink);
  holePath.setAttribute('stroke-width', '0');
  // Same world transform as the player sprite, so the guide sits on the route instead of beside it.
  inkPath.setAttribute('stroke-width', String(shownRoute ? Math.max(10, spot.unit * 0.72) : 0));
  const aim = allow === 'any' ? 'up' : allow;
  const vector = directionVector(aim);
  const pointer = document.querySelector('#drill-pointer')!;
  const angle = { right: 0, down: 90, left: 180, up: -90 }[aim];
  const scale = width < 520 ? 0.62 : 0.82;
  let along = radius * 0.62;
  const head = along + 28 * scale;
  const headX = spot.x + vector.x * head;
  const headY = spot.y + vector.y * head;
  if (headX < 4 || headX > width - 4 || headY < 4 || headY > height - 4) along = radius * 0.2;
  const pulse = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1 + 0.06 * Math.sin(performance.now() / 320);
  pointer.setAttribute('visibility', 'visible');
  pointer.setAttribute('transform', `translate(${spot.x + vector.x * along} ${spot.y + vector.y * along}) rotate(${angle}) scale(${scale * pulse})`);
  const plaque = $('#drill-plaque');
  plaque.classList.toggle('is-top', spot.y > height * 0.5);
  plaque.classList.toggle('is-bottom', spot.y <= height * 0.5);
  const copy = $('#drill-text');
  if (copy.textContent !== step.text) copy.textContent = step.text;
  const keys = $('#drill-keys');
  const labels = step.drill === 'capture' ? [...(DRILL_KEYS[aim] ?? []), '空格'] : (DRILL_KEYS[step.drill] ?? []);
  const keyMarkup = labels.map(chip => `<kbd>${chip}</kbd>`).join('') + `<span>${DRILL_TOUCH[step.drill] ?? ''}</span>`;
  if (keys.innerHTML !== keyMarkup) keys.innerHTML = keyMarkup;
}
function armLesson() {
  lesson = lessonTest === current.chapterId ? lessonPreview(current.chapterId)?.lesson : pendingLesson(current.chapterId, campaignReach(progress), tutorial);
  lessonStep = 0;
  coachAnchor = undefined;
  placedStep = -1;
  route = undefined;
  routeLeg = 0;
  drillTarget = undefined;
  drillArrived = false;
  paintLesson();
  paintDrill();
}
function finishLesson() {
  const testing = lessonTest !== undefined;
  const guided = !!lesson?.steps.some(step => step.drill);
  if (!testing && lesson && !tutorial.seen.includes(lesson.level)) {
    tutorial = rememberLesson(tutorial, lesson.level);
    writeTutorial(tutorial);
  }
  lesson = undefined;
  lessonStep = 0;
  placedStep = -1;
  route = undefined;
  routeLeg = 0;
  drillTarget = undefined;
  drillArrived = false;
  game.holdThreats = false;
  if (!testing && guided && game.phase === 'playing') game.protection = Math.max(game.protection, 1.5);
  delete $('.touch-controls').dataset.drill;
  delete $('.touch-controls').dataset.allow;
  paintLesson();
  paintDrill();
  if (testing) returnFromLessonTest = true;
}
function noteSignal(signal: LessonSignal) {
  if (!lesson) return;
  const next = advanceLesson(lesson, lessonStep, signal);
  if (next === lessonStep) return;
  lessonStep = next;
  if (lessonStep >= lesson.steps.length) finishLesson();
  else { placedStep = -1; placeDrill(); paintLesson(); }
}
function followDrill() {
  const step = guidedStep();
  if (!step?.drill) return;
  if (!drillArrived) {
    settleDrillStand();
    if (drillArrived) paintLesson();
    return;
  }
  if (step.drill === 'capture') {
    if (!game.retracting && game.trail.length <= 1) routeLeg = 0;
    const leg = route?.legs[routeLeg];
    const from = route?.points[routeLeg];
    if (leg && from && route && routeLeg < route.legs.length - 1 && game.trail.length > 1) {
      const need = Math.min(leg.distance - 0.05, Math.max(0.8, leg.distance - 1.5));
      if (travelAlong(from, game.player, leg.direction) >= need) routeLeg += 1;
    }
    return;
  }
  const moved = travelAlong(drillOrigin, game.player, step.drill);
  const room = shoreStand(game.boundarySegments, step.drill)?.reach ?? drillGoal;
  if (moved >= drillGoal - 0.08 || (moved >= 0.35 && moved >= room - 0.15)) noteSignal(step.drill);
}
function followCoach(origin?: { x: number; y: number }) {
  if (!lesson || game.phase !== 'playing' || story.avgOpen()) coachAnchor = undefined;
  else {
    if (!coachAnchor) coachAnchor = origin ?? { x: game.player.x, y: game.player.y };
    if (Math.hypot(game.player.x - coachAnchor.x, game.player.y - coachAnchor.y) > 0.35) noteSignal('move');
    if (lesson && game.trail.length > 1) noteSignal('draw');
  }
  paintLesson();
}
function controlShown(el: HTMLElement) {
  return !el.hidden && el.getClientRects().length > 0;
}
function openStats(event?: Event) {
  if (!panelStats().length) return;
  closeSystemSettings();
  if (event?.currentTarget instanceof HTMLElement) statsOpener = event.currentTarget;
  if (game.phase === 'playing' || game.phase === 'opening') togglePause();
  clearInput(); paintStats(); $('#stats-dialog').hidden = false; placeShade();
  $('#stats-close').focus();
}
function closeStats() {
  $('#stats-dialog').hidden = true; placeShade();
  const onCover = !$('#title-screen').hidden;
  const opener = statsOpener;
  const preferred = onCover ? $('#cover-stats') : $('#open-stats');
  const fallback = onCover ? $('#menu-start') : $('#level-settings');
  const target = opener && controlShown(opener) ? opener : (controlShown(preferred) ? preferred : fallback);
  if (onCover) {
    const index = menuItems().indexOf(target as HTMLButtonElement);
    if (index >= 0) paintMenu(index);
  }
  target.focus();
}
$('#open-stats').addEventListener('click', openStats);
$('#menu-stats').addEventListener('click', openStats);
$('#cover-stats').addEventListener('click', openStats);
$('#stats-close').addEventListener('click', closeStats);
$('#lesson-skip').addEventListener('click', event => { event.stopPropagation(); finishLesson(); });
$('#lesson-next').addEventListener('click', event => {
  event.stopPropagation();
  if (!lesson || lesson.steps[lessonStep]?.drill) return;
  lessonStep = advanceLesson(lesson, lessonStep);
  if (!lesson || lessonStep >= lesson.steps.length) finishLesson();
  else paintLesson();
});
$('#stats-list').addEventListener('click', event => {
  if (lessonTest || !statsWritable()) return;
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-stat]');
  if (!button || button.disabled) return;
  const allowed = allowedStats();
  const points = badgePoints(codex);
  const visible = visibleAllocation(allocation, points, allowed);
  const next = adjustAllocation(visible, button.dataset.stat as StatId, Number(button.dataset.delta), points, allowed);
  if (next === visible) return;
  allocation = mergeUnlocked(allocation, next, allowed);
  writeAllocation(allocation);
  // A run already underway keeps the snapshot from startRun. The save is for the next run.
  if (!runAllocation) bindModifiers();
  paintStats();
});
window.addEventListener('keydown', event => {
  if ($('#stats-dialog').hidden || event.code !== 'Escape') return;
  event.preventDefault(); closeStats();
});
function closeCombatGuide() {
  $('#combat-guide').hidden = true; placeShade();
  ($('#title-screen').hidden ? $('#primary') : $('#menu-start')).focus();
}
$('#combat-guide-close').addEventListener('click', closeCombatGuide);
window.addEventListener('keydown', event => {
  if (!$('#combat-guide').hidden && event.code === 'Escape') { event.preventDefault(); closeCombatGuide(); }
});
$('#open-gallery').addEventListener('click', openGallery);
$('#open-levels').addEventListener('click', openLevels);
$('#next-level').addEventListener('click', () => { const next = nextMainStage(current.id); if (!lessonTest && next) beginLevel(next); });
$('#levels-close').addEventListener('click', () => {
  closeLevels();
  if (!$('#title-screen').hidden) return;
  if (game.phase === 'paused') togglePause();
});
$('#menu-start').addEventListener('click', () => {
  const id = progress.unlocked;
  if (game.phase === 'paused' && current.id === id) { hideMenu(); togglePause(); return; }
  if (game.phase === 'ready' && current.id === id && story.seen({ levelId: current.chapterId, kind: current.slot })) {
    hideMenu();
    startRun();
    openingFrameAt = performance.now();
    sync(); canvas.focus({ preventScroll: true }); render();
    return;
  }
  beginLevel(id);
});
$('#menu-levels').addEventListener('click', openLevels);
$('#menu-gallery').addEventListener('click', openGallery);
$('#menu-story').addEventListener('click', () => story.openJournal());
$('#open-story').addEventListener('click', () => story.openJournal());
$('#gallery-story').addEventListener('click', () => story.openJournal());
$('#menu-form').addEventListener('click', () => {
  chooseCharacterForm(monsterForm ? 'human' : 'monster');
});
$('#form-human').addEventListener('click', () => chooseCharacterForm('human'));
$('#form-monster').addEventListener('click', () => chooseCharacterForm('monster'));
for (const button of document.querySelectorAll<HTMLButtonElement>('.form-preview')) {
  const setPreview = (on: boolean) => { previewOtherForm = on; paintGalleryForm(); };
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    event.preventDefault(); button.setPointerCapture(event.pointerId); setPreview(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) button.addEventListener(type, () => setPreview(false));
  button.addEventListener('keydown', event => { if ((event.code === 'Space' || event.code === 'Enter') && !event.repeat) { event.preventDefault(); setPreview(true); } });
  button.addEventListener('keyup', event => { if (event.code === 'Space' || event.code === 'Enter') { event.preventDefault(); setPreview(false); } });
  button.addEventListener('blur', () => setPreview(false));
}
window.addEventListener('blur', resetGalleryPreview);
document.addEventListener('visibilitychange', () => { if (document.hidden) resetGalleryPreview(); });
paintFormControls();
$('#menu-settings').addEventListener('click', () => {
  const panel = $('#menu-settings-panel');
  panel.hidden = !panel.hidden;
  $('#menu-settings').setAttribute('aria-expanded', String(!panel.hidden));
});
$('#menu-tutorials').addEventListener('click', () => {
  const list = $('#menu-tutorial-list');
  list.hidden = !list.hidden;
  $('#menu-tutorials').setAttribute('aria-expanded', String(!list.hidden));
  if (!list.hidden) list.scrollIntoView({ block: 'nearest' });
});
$('#menu-tutorial-list').addEventListener('click', event => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-lesson]');
  if (!button) return;
  beginLessonTest(Number(button.dataset.lesson));
});
gearButton.addEventListener('click', () => {
  closeSystemSettings();
  if (['playing', 'opening', 'paused'].includes(game.phase)) togglePause();
});
$('#open-system').addEventListener('click', openSystemSettings);
$('#system-back').addEventListener('click', () => { closeSystemSettings(); $('#open-system').focus({ preventScroll: true }); });
function closeClearProgress() {
  $('#clear-progress-dialog').hidden = true; placeShade();
  $('#clear-progress').focus({ preventScroll: true });
}
$('#clear-progress').addEventListener('click', () => {
  $('#clear-progress-error').hidden = true;
  $('#clear-progress-dialog').hidden = false; placeShade();
  $('#cancel-clear-progress').focus({ preventScroll: true });
});
$('#cancel-clear-progress').addEventListener('click', closeClearProgress);
$('#confirm-clear-progress').addEventListener('click', () => {
  const keys = [...PROGRESS_STORAGE_KEYS, TUTORIAL_KEY];
  let previous: (string | null)[] = [];
  try {
    previous = keys.map(key => localStorage.getItem(key));
    for (const key of keys) localStorage.removeItem(key);
    if (keys.some(key => localStorage.getItem(key) !== null)) throw new Error('Progress could not be removed');
  } catch {
    try { keys.forEach((key, i) => { if (previous[i] !== undefined && previous[i] !== null) localStorage.setItem(key, previous[i]!); }); } catch { /* Keep the warning visible when storage is unavailable. */ }
    const error = $('#clear-progress-error'); error.textContent = '无法清空进度，请检查浏览器存储设置。'; error.hidden = false; return;
  }
  progress = readLevelProgress(); codex = codexForProgress(readCodex(), progress.cleared);
  story.resetSave(); story.closeAll();
  tutorial = { seen: [] };
  allocation = emptyAllocation();
  runAllocation = null;
  lessonTest = undefined;
  returnFromLessonTest = false;
  markLessonTest();
  current = STAGES[0]; game = new Game(72, 48, pageGameOptions(current));
  armLesson();
  bindModifiers();
  clearInput(); freshNote = ''; effects.length = 0; hitFlash = 0;
  heardRetract = false; lineMark = 0; hadBoss = false; hadJump = false; audioPercent = 0;
  loadLevelArt(current); applyAccent(current); syncScene(); paintSealRow(); renderLevels();
  refreshCard = true; closeClearProgress(); sync(); render();
});
window.addEventListener('keydown', event => {
  if ($('#clear-progress-dialog').hidden) return;
  if (event.key === 'Escape') { event.preventDefault(); closeClearProgress(); }
  if (event.key === 'Tab') {
    event.preventDefault();
    const cancel = $('#cancel-clear-progress'), confirm = $('#confirm-clear-progress');
    (document.activeElement === cancel && !event.shiftKey || document.activeElement !== confirm && event.shiftKey ? confirm : cancel).focus();
  }
}, { capture: true });
$('#home').addEventListener('click', showMenu);
$('#back-menu').addEventListener('click', showMenu);
paintSealRow();
paintMenu(0);
$('.menu-page').addEventListener('pointerover', event => {
  if (!menuOpen()) return;
  const button = (event.target as Element | null)?.closest('button');
  if (!button?.classList.contains('menu-btn')) return;
  const index = menuItems().indexOf(button as HTMLButtonElement);
  if (index >= 0) paintMenu(index);
});
$('.menu-page').addEventListener('focusin', event => {
  const index = menuItems().indexOf(event.target as HTMLButtonElement);
  if (index >= 0) paintMenu(index);
});
window.addEventListener('keydown', event => {
  if (!menuOpen() || isEditableTarget(event.target) || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  if (event.target instanceof Element && event.target.closest('#menu-settings-panel')) return;
  const buttons = menuItems();
  const focused = buttons.indexOf(event.target as HTMLButtonElement);
  const index = focused >= 0 ? focused : Math.max(0, buttons.findIndex(button => button.classList.contains('is-selected')));
  // start | stats (once level 8 unlocks attribute points); levels | story; gallery | settings.
  const moves = menuMoves(buttons);
  const key = ({ KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' } as Record<string, string>)[event.code] ?? event.code;
  if (moves[key]) {
    event.preventDefault();
    const next = moves[key][index]; paintMenu(next);
    buttons[next]?.focus({ preventScroll: true }); buttons[next]?.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (event.code === 'Space' || event.code === 'Enter' || event.code === 'NumpadEnter') {
    event.preventDefault();
    menuConsumed.add(event.code);
    buttons[index]?.click();
  }
});
$('#level-list').addEventListener('click', event => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-level]');
  if (!button || button.disabled) return;
  beginLevel(Number(button.dataset.level));
});
$('#portrait').addEventListener('click', openGallery);
$('#gallery-close').addEventListener('click', closeGallery);
$('#viewer-close').addEventListener('click', () => { resetGalleryPreview(); viewerCard = undefined; $('#viewer').hidden = true; placeShade(); });
$('#charms').addEventListener('click', event => { if ((event.target as Element).closest('.charm')) openGallery(); });
$('#gallery-grid').addEventListener('click', event => {
  const item = (event.target as Element).closest<HTMLButtonElement>('.gallery-item');
  if (!item || item.disabled) return;
  const reward = galleryCards().find(entry => String(entry.level) === item.dataset.level && entry.id === item.dataset.reward);
  if (!reward) return;
  const image = $<HTMLImageElement>('#viewer-img');
  viewerCard = reward; image.src = asset(rewardArt(reward, monsterForm !== previewOtherForm)); image.alt = reward.title; $('#viewer').hidden = false; placeShade();
});
armLesson();
game.setOpeningFace(gameOptionsFor(current, monsterForm).openingFace);
loadLevelArt(current);
applyAccent();
sync();
requestAnimationFrame(frame);
