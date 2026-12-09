/**
 * How Dare You?! (성하체통 — 하후담/장삼 시점 원작 완전판)
 * 단방향 상태 파이프라인 조율기 (Config -> Engine -> Store -> Render -> SFX)
 * - 씬 도입부 -> 동적 머지 미션 -> 클라이맥스 대사 -> 아카이브 영구 해금 -> 다음 씬 진급
 * - 전 씬 완주 후 무한 야사(Free Play) 모드 자동 개방
 * - 2단계 무깜빡임 스틸컷·초상화 로더 (즉시 내장 궁중 아트 -> 200 OK 실사 PNG 인플레이스 교체)
 */

import {
  BOARD_PATTERNS,
  ENERGY_CONFIG,
  GENERATOR_LEVELS,
  INVENTORY_CONFIG,
  MAX_GENERATOR_LEVEL,
  MAX_PLAYER_LEVEL,
  getActiveCrossPair,
  getActiveTreesForSceneAndLevel,
  getItemMeta,
  getMaxTierForLevel,
  getSceneCrossId,
  getSeasonForLevel,
  getTreeCssColor,
  getTreeMeta,
  getUnlockLevelForSceneIndex,
  getXpProgress,
} from './config.js?v=20261209v13';
import {
  activateGenerator,
  applyOfflineEnergyRegen,
  autoMergeAll,
  buyBubble,
  claimGiftFromQueue,
  consumeEnergyItem,
  deliverOrder,
  enterFreePlayMode,
  expandInventory,
  findMatchingBoardCells,
  getNextEnergyCountdownMs,
  performDrop,
  popBubble,
  refillEnergyWithCoins,
  refreshGeneratorCooldowns,
  retrieveFromInventory,
  sellBoardItem,
  setPlayerLevelForTest,
  setupSceneBoard,
  storeInInventory,
  tickBubbles,
  upgradeGenerator,
} from './engine.js?v=20261209v13';
import {
  BoardRenderer,
  getFallbackPortraitDataUrl,
  getFallbackSceneDataUrl,
  renderItemIconSvg,
} from './render.js?v=20261209v13';
import { sfx } from './sfx.js?v=20261209v13';
import {
  exportBackupCode,
  importBackupCode,
  loadState,
  resetState,
  saveState,
} from './store.js?v=20261209v13';
import {
  CHARACTERS,
  STORY_SCENES,
  getChapterById,
} from './story.js?v=20261209v13';

// ================== 앱 전역 상태 ==================
let state = loadState();
let renderer = null;
let selectedKey = null;

// 비주얼 노벨 대화 컨트롤러 상태
const vn = {
  lines: [],
  index: 0,
  fullText: '',
  shownLen: 0,
  typingTimer: null,
  autoPlay: false,
  autoTimer: null,
  replayOnly: false,
  spokenLog: [],
};

// 2단계 무깜빡임 DOM 이미지 프로브 캐시
const probedDomImages = new Map(); // url -> boolean (true: 200 OK 실사 존재)

let toastTimer = null;

// ================== DOM 엘리먼트 참조 ==================
const dom = {
  sceneBadge: document.getElementById('sceneBadge'),
  levelBadge: document.getElementById('levelBadge'),
  xpFill: document.getElementById('xpFill'),
  xpText: document.getElementById('xpText'),
  energyValue: document.getElementById('energyValue'),
  energyTimer: document.getElementById('energyTimer'),
  coinValue: document.getElementById('coinValue'),
  testLevelSelect: document.getElementById('testLevelSelect'),
  archiveCount: document.getElementById('archiveCount'),
  storyPane: document.getElementById('storyPane'),
  recipePopover: document.getElementById('recipePopover'),
  recipePopTitle: document.getElementById('recipePopTitle'),
  recipePopBody: document.getElementById('recipePopBody'),
  btnCloseRecipePop: document.getElementById('btnCloseRecipePop'),
  navButtons: Array.from(document.querySelectorAll('.nav-tab-btn')),

  sceneStillImg: document.getElementById('sceneStillImg'),
  chapterTitleOverlay: document.getElementById('chapterTitleOverlay'),
  sceneTitleOverlay: document.getElementById('sceneTitleOverlay'),
  phaseBadge: document.getElementById('phaseBadge'),
  portraitPrimaryWrap: document.getElementById('portraitPrimaryWrap'),
  portraitPrimaryImg: document.getElementById('portraitPrimaryImg'),
  portraitPrimaryName: document.getElementById('portraitPrimaryName'),
  portraitSecondaryWrap: document.getElementById('portraitSecondaryWrap'),
  portraitSecondaryImg: document.getElementById('portraitSecondaryImg'),
  portraitSecondaryName: document.getElementById('portraitSecondaryName'),

  vnPanel: document.getElementById('vnPanel'),
  vnSpeakerName: document.getElementById('vnSpeakerName'),
  vnSpeakerSub: document.getElementById('vnSpeakerSub'),
  vnProgress: document.getElementById('vnProgress'),
  vnTextBox: document.getElementById('vnTextBox'),
  vnText: document.getElementById('vnText'),
  vnCaret: document.getElementById('vnCaret'),
  vnHint: document.getElementById('vnHint'),
  btnVnAuto: document.getElementById('btnVnAuto'),
  btnVnLog: document.getElementById('btnVnLog'),
  btnVnSkip: document.getElementById('btnVnSkip'),
  btnVnNext: document.getElementById('btnVnNext'),

  missionGuidePanel: document.getElementById('missionGuidePanel'),
  guideTitle: document.getElementById('guideTitle'),
  crossRecipeBox: document.getElementById('crossRecipeBox'),
  btnReplayIntro: document.getElementById('btnReplayIntro'),
  btnOpenLogFromMerge: document.getElementById('btnOpenLogFromMerge'),
  freePlayBar: document.getElementById('freePlayBar'),
  freePlaySelect: document.getElementById('freePlaySelect'),
  btnApplyFreePlayScene: document.getElementById('btnApplyFreePlayScene'),

  ordersList: document.getElementById('ordersList'),
  pixiMount: document.getElementById('pixiMount'),
  boardLockOverlay: document.getElementById('boardLockOverlay'),
  boardLockMsg: document.getElementById('boardLockMsg'),
  btnSkipToMerge: document.getElementById('btnSkipToMerge'),

  inspectorIcon: document.getElementById('inspectorIcon'),
  inspectorName: document.getElementById('inspectorName'),
  inspectorDesc: document.getElementById('inspectorDesc'),
  inspectorActions: document.getElementById('inspectorActions'),

  btnGiftQueue: document.getElementById('btnGiftQueue'),
  giftCountBadge: document.getElementById('giftCountBadge'),
  btnAutoMerge: document.getElementById('btnAutoMerge'),
  btnRefillEnergy: document.getElementById('btnRefillEnergy'),

  toastBar: document.getElementById('toastBar'),

  archiveModal: document.getElementById('archiveModal'),
  archiveSubtitle: document.getElementById('archiveSubtitle'),
  archiveGrid: document.getElementById('archiveGrid'),
  archiveReader: document.getElementById('archiveReader'),

  logModal: document.getElementById('logModal'),
  dialogueLogBody: document.getElementById('dialogueLogBody'),

  settingsModal: document.getElementById('settingsModal'),
  btnThemeWhite: document.getElementById('btnThemeWhite'),
  btnThemeDark: document.getElementById('btnThemeDark'),
  btnVnFontNormal: document.getElementById('btnVnFontNormal'),
  btnVnFontLarge: document.getElementById('btnVnFontLarge'),
  btnVnFontXLarge: document.getElementById('btnVnFontXLarge'),
  chkSfx: document.getElementById('chkSfx'),
  chkHaptic: document.getElementById('chkHaptic'),
  chkProtectOrders: document.getElementById('chkProtectOrders'),
  rngVolume: document.getElementById('rngVolume'),
  chkBgm: document.getElementById('chkBgm'),
  rngTypeSpeed: document.getElementById('rngTypeSpeed'),
  txtBackupCode: document.getElementById('txtBackupCode'),
  btnExportBackup: document.getElementById('btnExportBackup'),
  btnImportBackup: document.getElementById('btnImportBackup'),
  statsSummary: document.getElementById('statsSummary'),
  btnResetGame: document.getElementById('btnResetGame'),

  inventoryModal: document.getElementById('inventoryModal'),
  invCapLabel: document.getElementById('invCapLabel'),
  btnExpandInventory: document.getElementById('btnExpandInventory'),
  inventoryGrid: document.getElementById('inventoryGrid'),
  giftQueueLabel: document.getElementById('giftQueueLabel'),
  btnClaimGift: document.getElementById('btnClaimGift'),
  giftQueueGrid: document.getElementById('giftQueueGrid'),
  retiredGenLabel: document.getElementById('retiredGenLabel'),
  retiredGenGrid: document.getElementById('retiredGenGrid'),
};

// ================== 유틸리티: 단일 비누적 토스트 & 2단계 이미지 로더 ==================

function showToast(msg) {
  if (!dom.toastBar) return;
  dom.toastBar.textContent = msg;
  dom.toastBar.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toastBar.classList.remove('show');
  }, 2400);
}

/**
 * 2단계 무깜빡임 DOM 이미지 바인더:
 * 1) 즉시 내장 궁중 벡터/캔버스 폴백 이미지를 표시
 * 2) 실제 PNG 파일 존재 여부를 1회 비동기 프로브하여 200 OK일 때만 인플레이스 교체
 */
function applyFlickerFreeImage(imgEl, realPath, fallbackDataUrl) {
  if (!imgEl) return;
  if (!realPath) {
    imgEl.src = fallbackDataUrl;
    return;
  }

  if (probedDomImages.get(realPath) === true) {
    imgEl.src = realPath;
    return;
  }

  // 1단계: 즉시 완성 폴백 표시 (빈 화면/깜빡임 제로)
  imgEl.src = fallbackDataUrl;

  if (probedDomImages.get(realPath) === false) {
    return;
  }

  // 2단계: 백그라운드 프로브 (이미지 객체 프리로드로 200 OK 확인)
  const probe = new Image();
  probe.onload = () => {
    probedDomImages.set(realPath, true);
    if (imgEl.dataset.targetPath === realPath) {
      imgEl.src = realPath;
    }
  };
  probe.onerror = () => {
    probedDomImages.set(realPath, false);
  };
  imgEl.dataset.targetPath = realPath;
  probe.src = realPath;
}

function getCurrentScene() {
  if (state.freePlayMode) {
    return STORY_SCENES.find((s) => s.id === state.freePlaySceneId) || STORY_SCENES[0];
  }
  const idx = Math.min(STORY_SCENES.length - 1, Math.max(0, state.currentSceneIndex || 0));
  return STORY_SCENES[idx];
}

// ================== 비주얼 노벨 다중 턴 대화 엔진 ==================

function stopVnTimers() {
  if (vn.typingTimer) {
    clearInterval(vn.typingTimer);
    vn.typingTimer = null;
  }
  if (vn.autoTimer) {
    clearTimeout(vn.autoTimer);
    vn.autoTimer = null;
  }
}

function startVnSequence(lines, options = {}) {
  stopVnTimers();
  vn.lines = Array.isArray(lines) ? lines : [];
  vn.index = 0;
  vn.replayOnly = Boolean(options.replayOnly);
  vn.spokenLog = [];

  if (vn.lines.length === 0) {
    finishVnSequence();
    return;
  }

  dom.vnPanel.classList.remove('hidden');
  dom.missionGuidePanel.classList.add('hidden');
  dom.boardLockOverlay.classList.remove('hidden');
  dom.storyPane?.classList.add('mobile-open');
  if (vn.replayOnly) {
    dom.phaseBadge.textContent = '도입부 다시보기';
  }
  setActiveNavTab('story');
  dom.boardLockMsg.textContent =
    state.scenePhase === 'climax'
      ? '클라이맥스 대화를 마치면 다음 원작 장면으로 진급합니다.'
      : '장면 도입부 대화를 완료하면 전용 머지 보드가 개방됩니다.';
  dom.btnSkipToMerge.textContent =
    state.scenePhase === 'climax' ? '클라이맥스 건너뛰기' : '대사 건너뛰고 머지 시작';

  renderCurrentVnLine();
}

function renderCurrentVnLine() {
  stopVnTimers();
  const line = vn.lines[vn.index];
  if (!line) {
    finishVnSequence();
    return;
  }

  vn.spokenLog.push(line);
  vn.fullText = line.text || '';
  vn.shownLen = 0;

  // 발화자 네임플레이트 스타일 분기
  dom.vnSpeakerName.className = 'vn-speaker-name';
  dom.vnText.className = 'vn-text';

  if (line.type === 'narration') {
    dom.vnSpeakerName.textContent = '지문';
    dom.vnSpeakerName.classList.add('narrator');
    dom.vnSpeakerSub.textContent = getCurrentScene().code;
    dom.vnText.classList.add('narrator-text');
  } else if (line.type === 'system') {
    dom.vnSpeakerName.textContent = 'System';
    dom.vnSpeakerName.classList.add('system');
    dom.vnSpeakerSub.textContent = '성하체통 진엔딩 달성';
    dom.vnText.classList.add('system-text');
  } else {
    dom.vnSpeakerName.textContent = line.speaker || '인물';
    const cInfo = line.charId && CHARACTERS[line.charId];
    dom.vnSpeakerSub.textContent = cInfo ? `${cInfo.title} · ${cInfo.actor}` : '';
  }

  dom.vnProgress.textContent = `${vn.index + 1} / ${vn.lines.length}`;
  dom.btnVnNext.textContent =
    vn.index >= vn.lines.length - 1
      ? state.scenePhase === 'climax' && !vn.replayOnly
        ? '다음 장면 ▶'
        : '머지 시작 ▶'
      : '다음 ▶';

  updateSpeakerPortraits(line);

  // 타자기 효과 시작
  dom.vnText.textContent = '';
  dom.vnCaret.style.visibility = 'hidden';
  const speed = Math.max(8, state.settings.typewriterSpeed || 22);
  let tickCount = 0;

  vn.typingTimer = setInterval(() => {
    vn.shownLen += 1;
    dom.vnText.textContent = vn.fullText.slice(0, vn.shownLen);
    tickCount += 1;
    if (tickCount % 4 === 0 && line.type === 'dialogue') {
      sfx.playDialogueTick();
    }
    if (vn.shownLen >= vn.fullText.length) {
      completeCurrentTyping();
    }
  }, speed);
}

function completeCurrentTyping() {
  stopVnTimers();
  vn.shownLen = vn.fullText.length;
  dom.vnText.textContent = vn.fullText;
  dom.vnCaret.style.visibility = 'visible';

  if (vn.autoPlay) {
    vn.autoTimer = setTimeout(() => {
      advanceVn();
    }, 1700);
  }
}

function advanceVn() {
  sfx.unlock();
  if (vn.shownLen < vn.fullText.length) {
    completeCurrentTyping();
    return;
  }
  sfx.playTap();
  vn.index += 1;
  if (vn.index >= vn.lines.length) {
    finishVnSequence();
  } else {
    renderCurrentVnLine();
  }
}

function skipVnSequence() {
  stopVnTimers();
  // 로그 보존을 위해 남은 대사도 기록
  for (let i = vn.index + 1; i < vn.lines.length; i++) {
    vn.spokenLog.push(vn.lines[i]);
  }
  finishVnSequence();
}

function finishVnSequence() {
  stopVnTimers();
  dom.vnPanel.classList.add('hidden');
  dom.missionGuidePanel.classList.remove('hidden');
  dom.boardLockOverlay.classList.add('hidden');
  dom.storyPane?.classList.remove('mobile-open');
  setActiveNavTab('home');
  hidePortraits();
  requestAnimationFrame(() => renderer?.resize(state.board.cols, state.board.rows));

  if (vn.replayOnly) {
    vn.replayOnly = false;
    renderAll();
    return;
  }

  if (state.scenePhase === 'intro') {
    state.scenePhase = 'merge';
    saveState(state);
    renderAll();
    const maxT = state.sceneMaxTier || getMaxTierForLevel(state.level);
    const reqO = state.sceneOrdersRequired || 3;
    showToast(`${getCurrentScene().code} 개시! 일반 의뢰 ${reqO}건 + Lv.${maxT} 크로스 결실을 완성하세요.`);
    return;
  }

  if (state.scenePhase === 'climax') {
    const curScene = getCurrentScene();
    const targetNextIdx =
      Number.isInteger(state.pendingSceneIndex) && state.pendingSceneIndex > state.currentSceneIndex
        ? state.pendingSceneIndex
        : state.currentSceneIndex + 1;
    state.pendingSceneIndex = null;

    for (let i = state.currentSceneIndex; i < Math.min(targetNextIdx, STORY_SCENES.length); i++) {
      const sid = STORY_SCENES[i].id;
      if (!state.unlockedScenes.includes(sid)) {
        state.unlockedScenes.push(sid);
      }
    }
    if (!state.unlockedScenes.includes(curScene.id)) {
      state.unlockedScenes.push(curScene.id);
    }

    if (targetNextIdx < STORY_SCENES.length) {
      const { scene: nextScene, refundCoins } = setupSceneBoard(state, targetNextIdx, {
        resetPhase: 'intro',
        preserveEnergyItems: true,
        preserveActiveItems: true,
      });
      selectedKey = null;
      renderer?.setSelectedKey(null);
      saveState(state);
      renderAll();
      sfx.playSceneClear();
      showToast(
        `${nextScene.code} 진입!${refundCoins > 0 ? ` (은퇴 물품 환급 +${refundCoins} 은자)` : ''}`
      );
      startVnSequence(nextScene.intro);
    } else {
      // Scene 20-3 진엔딩 완료 -> 무한 야사 모드 자동 개방
      enterFreePlayMode(state, '20_3');
      selectedKey = null;
      renderer?.setSelectedKey(null);
      saveState(state);
      renderAll();
      sfx.playSceneClear();
      showToast('★ 전 원작 완주! [무한 야사 모드]와 [황실 서고 아카이브] 전체가 해금되었습니다!');
    }
  }
}

function hidePortraits() {
  dom.portraitPrimaryWrap.classList.add('hidden');
  dom.portraitSecondaryWrap.classList.add('hidden');
  dom.portraitPrimaryWrap.classList.remove('speaking');
  dom.portraitSecondaryWrap.classList.remove('speaking');
}

function updateSpeakerPortraits(line) {
  hidePortraits();
  if (!line || line.type === 'narration' || line.type === 'system') return;

  if (line.charId === 'dual') {
    const c1 = CHARACTERS.hahudam;
    const c2 = CHARACTERS.yumaneum;
    dom.portraitPrimaryWrap.classList.remove('hidden');
    dom.portraitSecondaryWrap.classList.remove('hidden');
    dom.portraitPrimaryWrap.classList.add('speaking');
    dom.portraitSecondaryWrap.classList.add('speaking');
    dom.portraitPrimaryName.textContent = c1.name;
    dom.portraitSecondaryName.textContent = c2.name;
    applyFlickerFreeImage(dom.portraitPrimaryImg, c1.image, getFallbackPortraitDataUrl('hahudam'));
    applyFlickerFreeImage(dom.portraitSecondaryImg, c2.image, getFallbackPortraitDataUrl('yumaneum'));
    return;
  }

  const cInfo = CHARACTERS[line.charId];
  if (!cInfo) return;
  dom.portraitPrimaryWrap.classList.remove('hidden');
  dom.portraitPrimaryWrap.classList.add('speaking');
  dom.portraitPrimaryName.textContent = cInfo.name;
  applyFlickerFreeImage(
    dom.portraitPrimaryImg,
    cInfo.image,
    getFallbackPortraitDataUrl(line.charId)
  );
}

// ================== 보드 상호작용 핸들러 ==================

function handleCellTap(key) {
  sfx.unlock();
  if (state.scenePhase !== 'merge') return;

  const cell = state.board.cells[key];
  if (!cell) {
    selectedKey = null;
    renderer.setSelectedKey(null);
    renderInspector();
    return;
  }

  // 황금 버블 선택
  if (cell.id === 'bubble') {
    selectedKey = key;
    renderer.setSelectedKey(key);
    sfx.playTap();
    renderInspector();
    return;
  }

  // 봉인된 칸 선택
  if (cell.sealed) {
    selectedKey = key;
    renderer.setSelectedKey(key);
    sfx.playTap();
    renderInspector();
    return;
  }

  const meta = getItemMeta(cell.id);
  if (!meta) return;

  // 생성기 탭 -> 8방향 BFS 스폰
  if (meta.kind === 'generator') {
    selectedKey = key;
    renderer.setSelectedKey(key);
    const res = activateGenerator(state, key, Date.now());
    if (res.ok) {
      saveState(state);
      sfx.playSpawn();
      renderer.syncState(state);
      renderer.triggerBounce(key, 0.16, 0.22);
      renderer.playSpawnFlight(res.fromKey, res.toKey, res.spawnId);
      renderHud();
      renderOrders();
      renderInspector();
    } else {
      sfx.playError();
      if (res.reason === 'cooldown') {
        const sec = Math.max(1, Math.ceil(res.remainingMs / 1000));
        showToast(`생성기 재충전 중입니다 (${sec}초 남음)`);
      } else if (res.reason === 'energy') {
        showToast('에너지가 부족합니다! 상단 [+] 버튼이나 에너지 아이템을 사용하세요.');
      } else if (res.reason === 'full') {
        showToast('보드가 가득 찼습니다! 아이템을 합치거나 [자동 머지]를 눌러 공간을 확보하세요.');
      }
      renderInspector();
    }
    return;
  }

  // 이미 선택된 에너지 아이템을 다시 탭하면 즉시 에너지 수령
  if (meta.kind === 'energy' && selectedKey === key) {
    const res = consumeEnergyItem(state, key);
    if (res.ok) {
      selectedKey = null;
      renderer.setSelectedKey(null);
      saveState(state);
      sfx.playOrderDeliver();
      renderer.playRewardBezier(key, 'topRight', 0xffdf70);
      renderer.playFloatingText(key, `+${res.nominal} ⚡`, 0xffe485);
      showToast(`${meta.name} 수령! 에너지 +${res.nominal}`);
      renderAll();
    }
    return;
  }

  // 일반/특수 아이템 선택
  selectedKey = key;
  renderer.setSelectedKey(key);
  sfx.playTap();
  renderInspector();
}

function handleCellDrop(fromKey, toKey) {
  sfx.unlock();
  if (state.scenePhase !== 'merge') return;

  const res = performDrop(state, fromKey, toKey);
  if (res.action === 'noop') return;

  if (res.action === 'locked') {
    sfx.playError();
    showToast(`Lv.${res.minLevel} 달성 후 조합할 수 있습니다.`);
    return;
  }

  if (res.action === 'sealed_blocked') {
    sfx.playError();
    showToast('봉인된 칸은 같은 그림의 아이템으로 합쳐야 해제됩니다!');
    return;
  }

  if (res.action === 'move' || res.action === 'swap') {
    selectedKey = toKey;
    renderer.setSelectedKey(toKey);
    saveState(state);
    sfx.playTap();
    renderer.syncState(state);
    renderer.triggerBounce(toKey, 0.14, 0.2);
    renderInspector();
    return;
  }

  if (res.action === 'merge') {
    selectedKey = toKey;
    renderer.setSelectedKey(toKey);
    saveState(state);
    renderer.syncState(state);

    const meta = getItemMeta(res.resultId);
    if (res.type === 'cross') {
      sfx.playCrossMerge();
      renderer.playMergeSparks(toKey, res.resultId, true);
      renderer.playRewardBezier(toKey, 'topLeft', 0xffe27a);
      renderer.playFloatingText(toKey, `★ ${meta?.name || '결실 완성!'}`, 0xffe894);
      showToast(`★ 크로스 머지 성공! [${meta?.name}] 완성 — 상단 의뢰에서 납품하세요!`);
    } else if (res.type === 'fuse' || res.type === 'gen_fuse') {
      sfx.playFuse();
      renderer.playMergeSparks(toKey, res.resultId, true);
      renderer.playRewardBezier(toKey, 'topRight', 0xf6dc8b);
      renderer.playFloatingText(toKey, `정제 +${res.coinGain}🪙 +${res.energyGain}⚡`, 0x9bffd4);
      showToast(`중복 정제 보너스! 은자 +${res.coinGain}, 에너지 +${res.energyGain}, XP +${res.xpGain}`);
    } else {
      sfx.playMerge(meta?.lv || 2);
      renderer.playMergeSparks(toKey, res.resultId, (meta?.lv || 1) >= 4 || res.unsealed);
      if (res.unsealed) {
        renderer.playFloatingText(toKey, '✦ 봉인 해제! +15 XP', 0x9bffd4);
        showToast('✦ 금실 봉인 해제! 보드 공간이 개방되었습니다.');
      } else if (res.newlyDiscovered) {
        renderer.playFloatingText(toKey, `신규 발견! +${res.xpGain} XP`, 0xffe894);
      }
      if (res.bubbleKey) {
        renderer.triggerBounce(res.bubbleKey, 0.28, 0.35);
        showToast('✨ 행운의 황금 버블 출현! (30초 내 은자로 복제 가능)');
      }
    }

    renderAll();

    if (res.levelUpInfo) {
      handleLevelUpNotice(res.levelUpInfo);
    }
  }
}

function handleAutoMerge() {
  sfx.unlock();
  if (state.scenePhase !== 'merge') {
    showToast('먼저 현재 대화를 완료해 주세요.');
    return;
  }

  const res = autoMergeAll(state);
  if (res.mergeCount === 0) {
    sfx.playError();
    showToast('현재 자동으로 합칠 수 있는 짝이 없습니다. 생성기를 탭해 보세요!');
    return;
  }

  selectedKey = null;
  renderer.setSelectedKey(null);
  saveState(state);
  renderer.syncState(state);

  // 중복 제거된 셀별 FX 연출
  for (const fx of res.fxTargets) {
    const isBig = fx.type === 'cross' || fx.type === 'fuse';
    renderer.playMergeSparks(fx.key, fx.resultId, isBig);
  }

  if (res.crossCount > 0) {
    sfx.playCrossMerge();
    showToast(`✦ 자동 머지 ${res.mergeCount}회 (핵심 결실 ${res.crossCount}개 완성! +${res.pendingXp} XP)`);
  } else if (res.fuseCount > 0) {
    sfx.playFuse();
    showToast(`✦ 자동 머지 ${res.mergeCount}회 (정제 보너스 +${res.totalCoins}🪙 +${res.totalEnergy}⚡)`);
  } else {
    sfx.playMerge(res.maxResultLv);
    showToast(`✦ 자동 머지 ${res.mergeCount}회 완료! (+${res.pendingXp} XP)`);
  }

  renderAll();

  if (res.levelUpInfo) {
    handleLevelUpNotice(res.levelUpInfo);
  }
}

function handleOrderDeliver(orderId) {
  sfx.unlock();
  if (state.scenePhase !== 'merge') return;

  const res = deliverOrder(state, orderId);
  if (!res.ok) {
    sfx.playError();
    if (res.reason === 'orders_required') {
      showToast(`필수 일반 의뢰를 먼저 완료하세요! (${res.done}/${res.required} 완료)`);
    } else {
      showToast('필요한 아이템이 보드에 부족합니다.');
    }
    return;
  }

  selectedKey = null;
  renderer.setSelectedKey(null);
  saveState(state);
  sfx.playOrderDeliver(res.wasMainMission);

  for (const mk of res.matchedKeys) {
    renderer.playRewardBezier(mk, 'topLeft', 0xf6dc8b);
    renderer.playRewardBezier(mk, 'topRight', 0x6ff5bd);
  }

  renderAll();

  if (res.wasMainMission && !state.freePlayMode) {
    const curScene = getCurrentScene();
    if (res.levelUpInfo) {
      handleLevelUpNotice({ ...res.levelUpInfo, storyAdvance: null });
    }
    showToast(`★ ${curScene.code} 핵심 결실 납품 완료! 클라이맥스 개막`);
    startVnSequence(curScene.climax);
  } else if (res.levelUpInfo) {
    handleLevelUpNotice(res.levelUpInfo);
  } else {
    showToast(
      `의뢰 완료! +${res.order.rewards.coins} 은자, +${res.order.rewards.energy} 에너지, +${res.order.rewards.xp} XP`
    );
  }
}

function handleLevelUpNotice(info) {
  if (!info) return;
  const expandMsg = info.expanded ? ` · 보드 확장(${info.cols}×${info.rows})` : '';
  const newTreeNames = (info.newlyUnlockedTrees || [])
    .map((k) => getTreeMeta(k)?.name)
    .filter(Boolean);
  const retiredNames = (info.retiredTrees || [])
    .map((k) => getTreeMeta(k)?.name)
    .filter(Boolean);
  const treeMsg = newTreeNames.length > 0 ? ` · ✦ 신규 [${newTreeNames.join(', ')}] 합류` : '';
  const retireMsg = retiredNames.length > 0 ? ` · 은퇴 [${retiredNames.join(', ')}]` : '';
  const refundMsg = info.refundCoins > 0 ? ` (+${info.refundCoins}🪙 환급)` : '';
  const storyMsg = info.storyAdvance
    ? ` · 📖 ${info.storyAdvance.toScene ? `${info.storyAdvance.toScene.code} 스토리 개막!` : '최종 진엔딩 개막!'}`
    : '';
  showToast(
    `★ Lv.${info.nextLevel} 승급! (+${info.bonusCoins}🪙 +${info.bonusEnergy}⚡${expandMsg}${treeMsg}${retireMsg}${refundMsg}${storyMsg})`
  );
  renderer?.resize(state.board.cols, state.board.rows);

  // 레벨업으로 새 씬에 도달했다면 결실 제작 여부와 무관하게 자동으로 클라이맥스 -> 다음 씬 스토리 즉시 재생!
  if (info.storyAdvance && !state.freePlayMode) {
    sfx.playSceneClear();
    startVnSequence(info.storyAdvance.fromScene.climax);
  }
}

// ================== UI 렌더링 (HUD / 스토리 / 의뢰 / 인스펙터) ==================

function renderHud() {
  const scene = getCurrentScene();
  const xpInfo = getXpProgress(state.xp);

  dom.sceneBadge.textContent = state.freePlayMode
    ? `야사 · ${scene.id.replace('_', '-')}`
    : `Ch.${scene.chapter} · ${scene.id.replace('_', '-')}`;
  dom.levelBadge.textContent = `Lv.${state.level}`;
  if (dom.testLevelSelect && dom.testLevelSelect.options.length > 0) {
    const clampedLv = Math.min(MAX_PLAYER_LEVEL, Math.max(1, state.level));
    dom.testLevelSelect.value = String(clampedLv);
  }
  dom.xpFill.style.width = `${Math.round(xpInfo.ratio * 100)}%`;
  dom.xpText.textContent = xpInfo.isMax ? 'MAX' : `${xpInfo.current}/${xpInfo.needed}`;
  dom.energyValue.textContent = `${state.energy}`;
  dom.coinValue.textContent = `${state.coins}`;
  dom.archiveCount.textContent = `${state.unlockedScenes.length}/${STORY_SCENES.length}`;

  if (state.energy >= ENERGY_CONFIG.max) {
    dom.energyTimer.textContent = 'MAX';
  } else {
    const remMs = getNextEnergyCountdownMs(state, Date.now());
    const totalSec = Math.ceil(remMs / 1000);
    const m = Math.floor(totalSec / 60);
    const s = String(totalSec % 60).padStart(2, '0');
    dom.energyTimer.textContent = `+1 (${m}:${s})`;
  }

  // 황실 보관 창고 버튼 (임시 창고 + 수령 대기함)
  const invLen = state.inventory?.length || 0;
  const invCap = state.inventoryCapacity || INVENTORY_CONFIG.initialCapacity;
  const qLen = state.giftQueue?.length || 0;
  dom.giftCountBadge.textContent = qLen > 0 ? `${invLen}/${invCap}+${qLen}` : `${invLen}/${invCap}`;
  dom.btnGiftQueue.disabled = false;
}

function renderStoryStage() {
  const scene = getCurrentScene();
  const chapter = getChapterById(scene.chapter);

  dom.chapterTitleOverlay.textContent = `Chapter ${chapter.id} · ${chapter.title} (${chapter.episodes})`;
  dom.sceneTitleOverlay.textContent = scene.title;
  dom.phaseBadge.textContent = vn.replayOnly
    ? '도입부 다시보기'
    : state.freePlayMode
      ? '무한 야사'
      : state.scenePhase === 'intro'
        ? '도입부'
        : state.scenePhase === 'climax'
          ? '클라이맥스'
          : '머지 미션';

  applyFlickerFreeImage(dom.sceneStillImg, scene.image, getFallbackSceneDataUrl(scene));

  // 크로스 머지 조합 가이드 & 활성 트리 목록 (Travel Town 롤링 은퇴 연동 · 4/6/7/8단계 동적 반영)
  const maxTier = state.sceneMaxTier || getMaxTierForLevel(state.level);
  const activeTrees =
    Array.isArray(state.activeTrees) && state.activeTrees.length >= 2
      ? state.activeTrees
      : getActiveTreesForSceneAndLevel(scene.id, state.level);
  const [t1Key, t2Key] = getActiveCrossPair(activeTrees, scene.id, state.level);
  const t1Meta = getTreeMeta(t1Key);
  const t2Meta = getTreeMeta(t2Key);
  const t1Max = getItemMeta(`${t1Key}_${maxTier}`);
  const t2Max = getItemMeta(`${t2Key}_${maxTier}`);
  const crossMeta = getItemMeta(getSceneCrossId(scene.id));

  const ordDone = state.sceneOrdersDone || 0;
  const ordReq = state.sceneOrdersRequired || 3;
  const ordLabel = ordDone >= ordReq ? `의뢰 ${ordReq}/${ordReq} ✓` : `의뢰 ${ordDone}/${ordReq}`;
  const seasonNum = getSeasonForLevel(state.level);
  const patInfo = BOARD_PATTERNS[state.boardPattern || scene.boardPattern] || BOARD_PATTERNS.standard;

  dom.guideTitle.textContent = state.freePlayMode
    ? `무한 야사 (${scene.code} · S${seasonNum} · ${patInfo.label} · ${maxTier}단)`
    : `${scene.code} · S${seasonNum} · ${patInfo.label} (${ordLabel})`;

  const activeChainsHtml = activeTrees
    .map((k, idx) => {
      const tm = getTreeMeta(k);
      if (!tm) return '';
      const isNewest = idx >= activeTrees.length - 2;
      const badge = isNewest ? '핵심' : `활성 ${idx + 1}`;
      return `<div class="tree-chain-card"><div class="tree-chain-title">${badge} · ${tm.name} (${tm.crest})</div><div class="tree-chain-steps">${tm.items.slice(0, maxTier).map((it) => it.name).join(' → ')}</div></div>`;
    })
    .join('');

  dom.crossRecipeBox.innerHTML = `
    <div class="recipe-formula">
      <div class="recipe-node">
        ${renderItemIconSvg(t1Max.id, 34)}
        <div class="recipe-node-name">${t1Max.name}</div>
        <div class="recipe-node-sub">${t1Meta.name} Lv.${maxTier}</div>
      </div>
      <span class="recipe-op">+</span>
      <div class="recipe-node">
        ${renderItemIconSvg(t2Max.id, 34)}
        <div class="recipe-node-name">${t2Max.name}</div>
        <div class="recipe-node-sub">${t2Meta.name} Lv.${maxTier}</div>
      </div>
      <span class="recipe-op">=</span>
      <div class="recipe-node">
        ${renderItemIconSvg(crossMeta.id, 36)}
        <div class="recipe-node-name" style="color:var(--crimson)">★ ${crossMeta.name}</div>
        <div class="recipe-node-sub">활성 2종 Lv.${maxTier} 합성</div>
      </div>
    </div>
    <div class="tree-chains">
      ${activeChainsHtml}
    </div>
  `;

  // 무한 야사 모드 전환기 표시
  if (state.freePlayMode) {
    dom.freePlayBar.classList.remove('hidden');
    if (dom.freePlaySelect.options.length === 0) {
      STORY_SCENES.forEach((sc) => {
        const opt = document.createElement('option');
        opt.value = sc.id;
        opt.textContent = `${sc.code} ${sc.title}`;
        dom.freePlaySelect.appendChild(opt);
      });
    }
    dom.freePlaySelect.value = state.freePlaySceneId || '1_1';
  } else {
    dom.freePlayBar.classList.add('hidden');
  }
}

function renderOrders() {
  const cells = state.board.cells;
  const ordersDone = state.sceneOrdersDone || 0;
  const ordersReq = state.sceneOrdersRequired || 3;

  // 각 의뢰의 납품 준비 상태 계산 후 정렬:
  // 1순위: ★ 결실 (항상 맨 앞 고정)
  // 2순위: 준비 완료된 일반 의뢰 (결실 바로 뒤로 자동 이동!)
  // 3순위: 준비 중인 일반 의뢰 (원래 순서 유지)
  const enriched = state.orders.map((order, origIdx) => {
    const matchedCells = findMatchingBoardCells(cells, order.requires);
    const gateMet = !order.isMainMission || state.freePlayMode || ordersDone >= ordersReq;
    const isReady = Boolean(matchedCells) && gateMet;
    const sortRank = order.isMainMission ? 0 : isReady ? 1 : 2;
    return { order, origIdx, matchedCells, gateMet, isReady, sortRank };
  });

  enriched.sort((a, b) => a.sortRank - b.sortRank || a.origIdx - b.origIdx);

  const html = enriched
    .map(({ order, gateMet, isReady }) => {
      // 개별 요구 아이템 매칭 상태 (used Set 동일 적용 · 텍스트 제거, 2.5D 그림 + 생성기 컬러 도트 + 탭 시 제작 경로)
      const used = new Set();
      const reqHtml = order.requires
        .map((reqId) => {
          const meta = getItemMeta(reqId);
          const found = Object.keys(cells).find(
            (k) => !used.has(k) && cells[k] && !cells[k].sealed && cells[k].id === reqId
          );
          if (found) used.add(found);
          const isCross = meta?.kind === 'special';
          const dotStyle = isCross
            ? ''
            : `style="background:${getTreeCssColor(meta?.hue ?? 30, 78, 52)}"`;
          return `
            <div class="req-icon-slot ${found ? 'matched' : ''}" data-recipe-item="${reqId}" title="클릭하여 제작 경로 보기 (${meta?.name || reqId})">
              ${renderItemIconSvg(reqId, 38)}
              <span class="req-tree-dot ${isCross ? 'cross-dot' : ''}" ${dotStyle} aria-hidden="true"></span>
              ${found ? '<span class="req-check" aria-hidden="true">✓</span>' : ''}
            </div>
          `;
        })
        .join('');

      let btnSlot = '';
      if (isReady) {
        btnSlot = `<button class="btn-deliver ${order.isMainMission ? 'main-btn' : ''}" data-deliver-id="${order.id}" type="button">${order.isMainMission ? '★ 결실 납품' : '배달하기'}</button>`;
      } else if (order.isMainMission && !state.freePlayMode && !gateMet) {
        btnSlot = `<div class="order-pending-label mission-gate-pill">🔒 의뢰 ${ordersDone}/${ordersReq}</div>`;
      } else {
        btnSlot = `<div class="order-pending-label">${order.isMainMission ? '핵심 결실' : '준비 중'}</div>`;
      }

      return `
        <article class="order-card ${order.isMainMission ? 'main-mission' : ''} ${isReady ? 'ready' : ''}" data-order-id="${order.id}">
          <div class="order-top">
            <span class="order-tag">${order.isMainMission ? '★ 결실' : '의뢰'}</span>
            <span class="order-rewards">+${order.rewards.coins}🪙 +${resEnergyLabel(order.rewards.energy)}</span>
          </div>
          <div class="order-reqs">${reqHtml}</div>
          <div class="order-footer-slot">${btnSlot}</div>
        </article>
      `;
    })
    .join('');

  dom.ordersList.innerHTML = html;
}

/**
 * 의뢰 아이템 그림 클릭 시 어느 생성기에서 어떤 머지 단계를 거쳐 만드는지 즉시 팝오버 안내
 */
function openRecipePopover(itemId) {
  const meta = getItemMeta(itemId);
  if (!meta || !dom.recipePopover) return;

  if (meta.kind === 'special') {
    // 현재 레벨의 활성 트리 최신 2종 + 목표 단계(4/6/7/8)에 맞춘 핵심 결실 제작법
    const sc = getCurrentScene();
    const maxTier = state.sceneMaxTier || getMaxTierForLevel(state.level);
    const [t1Key, t2Key] = getActiveCrossPair(state.activeTrees, meta.sceneId || sc.id, state.level);
    const t1Max = getItemMeta(`${t1Key}_${maxTier}`);
    const t2Max = getItemMeta(`${t2Key}_${maxTier}`);
    const gen1Meta = getItemMeta(`gen_${t1Key}`);
    const gen2Meta = getItemMeta(`gen_${t2Key}`);
    dom.recipePopTitle.textContent = `★ 핵심 결실 제작법 (${maxTier}단계)`;
    dom.recipePopBody.innerHTML = `
      <div class="recipe-pop-cross-grid">
        <div class="recipe-pop-branch">
          <div class="recipe-pop-step">${renderItemIconSvg(gen1Meta.id, 28)}<span>${gen1Meta.name}</span></div>
          <span class="recipe-pop-arrow">→</span>
          <div class="recipe-pop-step">${renderItemIconSvg(t1Max.id, 32)}<span>${t1Max.name}</span></div>
        </div>
        <span class="recipe-pop-arrow">+</span>
        <div class="recipe-pop-branch">
          <div class="recipe-pop-step">${renderItemIconSvg(gen2Meta.id, 28)}<span>${gen2Meta.name}</span></div>
          <span class="recipe-pop-arrow">→</span>
          <div class="recipe-pop-step">${renderItemIconSvg(t2Max.id, 32)}<span>${t2Max.name}</span></div>
        </div>
      </div>
      <div class="recipe-pop-result-row">
        <span class="recipe-pop-arrow">=</span>
        ${renderItemIconSvg(meta.id, 38)}
        <div class="recipe-pop-result-text">
          <span class="recipe-pop-result-name">★ ${meta.name}</span>
          <span class="recipe-pop-result-sub">활성 서로 다른 트리 Lv.${maxTier} 2종 합성 · <span style="white-space:nowrap;">필수 의뢰 ${state.sceneOrdersDone || 0}/${state.sceneOrdersRequired || 3}</span></span>
        </div>
      </div>
    `;
  } else if (meta.kind === 'item') {
    const genId = `gen_${meta.tree}`;
    const genMeta = getItemMeta(genId);
    const steps = [
      `<div class="recipe-pop-step">${renderItemIconSvg(genId, 32)}<span>${genMeta?.name || '생성기'}</span></div>`,
    ];
    for (let lv = 1; lv <= meta.lv; lv++) {
      const stepId = `${meta.tree}_${lv}`;
      const stepMeta = getItemMeta(stepId);
      steps.push(`<span class="recipe-pop-arrow">→</span>`);
      steps.push(
        `<div class="recipe-pop-step ${lv === meta.lv ? 'target' : ''}">${renderItemIconSvg(stepId, 34)}<span>${stepMeta?.name || ''}</span></div>`
      );
    }
    dom.recipePopTitle.textContent = `${meta.name} 제작 경로 (${meta.treeName})`;
    dom.recipePopBody.innerHTML = `
      <div class="recipe-pop-chain">${steps.join('')}</div>
      <div class="recipe-pop-hint">[${genMeta?.name}]을 탭해 나온 같은 그림끼리 합쳐 만드세요.</div>
    `;
  } else {
    return;
  }

  dom.recipePopover.classList.remove('hidden');
}

function closeRecipePopover() {
  dom.recipePopover?.classList.add('hidden');
}

function setActiveNavTab(tabName) {
  dom.navButtons?.forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-nav') === tabName);
  });
}

function navigateBottomTab(tabName) {
  closeRecipePopover();
  const isDesktop = window.innerWidth >= 960;

  // BUG-08 수정: 모바일 도입부/클라이맥스 대화 중 홈 탭 클릭 시 안내 토스트 표시
  if (tabName === 'home' && !isDesktop && !dom.vnPanel.classList.contains('hidden')) {
    showToast('대화를 마치거나 [건너뛰기]를 눌러 머지를 시작하세요.');
    setActiveNavTab('story');
    return;
  }

  // 열려 있는 모달 정리
  dom.archiveModal?.classList.add('hidden');
  dom.settingsModal?.classList.add('hidden');
  dom.logModal?.classList.add('hidden');
  dom.inventoryModal?.classList.add('hidden');

  if (tabName === 'home') {
    dom.storyPane?.classList.remove('mobile-open');
    setActiveNavTab('home');
    requestAnimationFrame(() => renderer?.resize(state.board.cols, state.board.rows));
    return;
  }

  if (tabName === 'story') {
    // BUG-05 수정: 데스크톱(2단 화면)에서는 좌측 스토리 패널 포커스 펄스 + 홈 활성 일관 유지
    if (isDesktop) {
      dom.storyPane?.scrollTo({ top: 0, behavior: 'smooth' });
      dom.storyPane?.classList.remove('focus-pulse');
      void dom.storyPane?.offsetWidth;
      dom.storyPane?.classList.add('focus-pulse');
      setActiveNavTab('home');
      showToast('좌측 스토리·조합식 패널에서 씬과 조합법을 확인하세요.');
      return;
    }
    dom.storyPane?.classList.add('mobile-open');
    setActiveNavTab('story');
    return;
  }

  if (tabName === 'archive') {
    dom.storyPane?.classList.remove('mobile-open');
    setActiveNavTab('archive');
    openArchiveModal();
    return;
  }

  if (tabName === 'settings') {
    dom.storyPane?.classList.remove('mobile-open');
    setActiveNavTab('settings');
    openSettingsModal();
  }
}

function resEnergyLabel(e) {
  return `${e}⚡`;
}

function renderInspector() {
  if (!selectedKey || !state.board.cells[selectedKey]) {
    const maxTier = state.sceneMaxTier || getMaxTierForLevel(state.level);
    dom.inspectorIcon.innerHTML = renderItemIconSvg(getSceneCrossId(getCurrentScene().id), 32);
    dom.inspectorName.textContent = '생성기를 탭해 아이템 소환';
    dom.inspectorDesc.textContent = `같은 그림 머지 · Lv.${maxTier} 2종 크로스 결실`;
    dom.inspectorActions.innerHTML = '';
    return;
  }

  const cell = state.board.cells[selectedKey];

  // 황금 버블 인스펙터
  if (cell.id === 'bubble') {
    const tMeta = getItemMeta(cell.targetId);
    const remSec = Math.max(1, Math.ceil(((cell.expiresAt || Date.now()) - Date.now()) / 1000));
    dom.inspectorIcon.innerHTML = renderItemIconSvg(cell.targetId, 34);
    dom.inspectorName.textContent = `✨ 황금 버블 — ${tMeta?.name || ''}`;
    dom.inspectorDesc.textContent = `${remSec}초 남음 · 은자로 복제하거나 터뜨려 은자 획득`;
    dom.inspectorActions.innerHTML = `
      <button class="vn-mini-btn accent" data-action="buy-bubble" type="button">복제 ${cell.costCoins}🪙</button>
      <button class="vn-mini-btn" data-action="pop-bubble" type="button">+8🪙</button>
    `;
    return;
  }

  const meta = getItemMeta(cell.id);
  if (!meta) return;

  dom.inspectorIcon.innerHTML = renderItemIconSvg(cell.id, 34);

  // 봉인된 칸 인스펙터
  if (cell.sealed) {
    dom.inspectorName.textContent = `🔒 봉인됨 — ${meta.name}`;
    dom.inspectorDesc.textContent = `같은 [${meta.name}]을 이 칸으로 합쳐 봉인을 해제하세요 (+15 XP)`;
    dom.inspectorActions.innerHTML = '';
    return;
  }

  if (meta.kind === 'generator') {
    const gLv = Math.min(MAX_GENERATOR_LEVEL, Math.max(1, cell.genLevel || 1));
    const spec = GENERATOR_LEVELS[gLv];
    dom.inspectorName.textContent = `${meta.name} (Lv.${gLv}/${MAX_GENERATOR_LEVEL})`;
    dom.inspectorDesc.textContent = `충전 ${cell.charges ?? spec.maxCharges}/${spec.maxCharges} · 쿨타임 ${spec.cooldownMs / 1000}초`;
    if (spec.upgradeCost) {
      dom.inspectorActions.innerHTML = `<button class="vn-mini-btn accent" data-action="upgrade-gen" type="button">강화 ${spec.upgradeCost}🪙</button>`;
    } else {
      dom.inspectorActions.innerHTML = `<span class="vn-progress">MAX</span>`;
    }
    return;
  }

  if (meta.kind === 'energy') {
    dom.inspectorName.textContent = `${meta.name} (Lv.${meta.lv}/3)`;
    dom.inspectorDesc.textContent = `사용 시 에너지 +${meta.energyGain} · 같은 아이템과 합쳐 승급 가능`;
    dom.inspectorActions.innerHTML = `
      <button class="vn-mini-btn" data-action="store-inv" type="button">창고</button>
      <button class="vn-mini-btn accent" data-action="use-energy" type="button">수령 +${meta.energyGain}⚡</button>
    `;
    return;
  }

  if (meta.kind === 'special') {
    dom.inspectorName.textContent = `★ ${meta.name}`;
    dom.inspectorDesc.textContent = meta.desc || '필수 의뢰 완료 후 상단 핵심 결실에 납품하세요';
    dom.inspectorActions.innerHTML = `<button class="vn-mini-btn" data-action="store-inv" type="button">창고 보관</button>`;
    return;
  }

  const maxTier = state.sceneMaxTier || getMaxTierForLevel(state.level);
  const sellPrice = Math.max(4, Math.floor((meta.price || 10) * 0.5));
  dom.inspectorName.textContent = `${meta.name} (${meta.treeName} Lv.${meta.lv}/${maxTier})`;
  dom.inspectorDesc.textContent =
    meta.lv >= maxTier
      ? `최고 단계! 다른 트리 Lv.${maxTier}와 크로스 머지하거나 중복 정제 가능`
      : '같은 아이템과 합쳐 다음 단계로 승급';
  dom.inspectorActions.innerHTML = `
    <button class="vn-mini-btn" data-action="store-inv" type="button">창고</button>
    <button class="vn-mini-btn" data-action="sell-item" type="button">판매 +${sellPrice}🪙</button>
  `;
}

function renderAll() {
  renderHud();
  renderStoryStage();
  renderOrders();
  renderInspector();
  renderer?.syncState(state);
}

// ================== 모달: 황실 서고 아카이브 · 대사 로그 · 설정 ==================

function openArchiveModal() {
  dom.archiveReader.classList.add('hidden');
  dom.archiveGrid.classList.remove('hidden');
  dom.archiveSubtitle.textContent = `해금된 원작 장면: ${state.unlockedScenes.length} / ${STORY_SCENES.length} (20챕터 · 60씬 완결판)`;

  let lastCh = -1;
  const parts = [];
  STORY_SCENES.forEach((sc, idx) => {
    if (sc.chapter !== lastCh) {
      lastCh = sc.chapter;
      const ch = getChapterById(sc.chapter);
      parts.push(
        `<div class="archive-chapter-header"><span>Ch.${ch.id} · ${ch.title}</span><span class="archive-ch-sub">${ch.episodes} · ${ch.levelRange || ''}</span></div>`
      );
    }
    const unlocked = state.unlockedScenes.includes(sc.id) || state.freePlayMode;
    const isCurrent = !state.freePlayMode && idx === (state.currentSceneIndex || 0);
    const unlockLv = getUnlockLevelForSceneIndex(idx);
    const statusLabel = unlocked ? '✓ 해금' : isCurrent ? '▶ 진행 중' : `🔒 Lv.${unlockLv}`;
    const thumb = probedDomImages.get(sc.image) === true ? sc.image : getFallbackSceneDataUrl(sc);
    parts.push(`
      <div class="archive-card ${unlocked ? '' : 'locked'}" data-archive-scene="${sc.id}">
        <img class="archive-thumb" src="${thumb}" data-real-src="${sc.image}" alt="${sc.title}" />
        <div class="archive-meta">
          <div class="archive-code">${sc.code} ${statusLabel}</div>
          <div class="archive-title">${sc.title}</div>
        </div>
      </div>
    `);
  });
  dom.archiveGrid.innerHTML = parts.join('');

  // 아카이브 썸네일에도 2단계 실사 자동 교체 적용
  dom.archiveGrid.querySelectorAll('img[data-real-src]').forEach((img) => {
    const real = img.getAttribute('data-real-src');
    const scId = img.closest('[data-archive-scene]')?.getAttribute('data-archive-scene');
    const sc = STORY_SCENES.find((s) => s.id === scId);
    if (sc) applyFlickerFreeImage(img, real, getFallbackSceneDataUrl(sc));
  });

  dom.archiveModal.classList.remove('hidden');
}

function openArchiveSceneReader(sceneId) {
  const scIdx = STORY_SCENES.findIndex((s) => s.id === sceneId);
  const sc = scIdx >= 0 ? STORY_SCENES[scIdx] : null;
  if (!sc) return;
  const unlocked = state.unlockedScenes.includes(sc.id) || state.freePlayMode;
  if (!unlocked) {
    const unlockLv = getUnlockLevelForSceneIndex(scIdx);
    showToast(`Lv.${unlockLv} 달성 또는 이전 씬 결실 완료 시 서고에서 열람할 수 있습니다.`);
    return;
  }

  dom.archiveGrid.classList.add('hidden');
  dom.archiveReader.classList.remove('hidden');

  const formatLines = (arr) =>
    arr
      .map(
        (l) => `
      <div class="log-entry ${l.type === 'narration' ? 'narration' : ''}">
        <div class="log-speaker">${l.speaker}</div>
        <div class="log-text">${l.text}</div>
      </div>
    `
      )
      .join('');

  dom.archiveReader.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
      <button id="btnBackArchiveGrid" class="vn-mini-btn" type="button">← 목록으로</button>
      <span style="font-size:12px;color:#f6dc8b;font-weight:700;">Ch.${sc.chapter} · ${sc.code} ${sc.title}</span>
    </div>
    <img id="archiveReaderImg" class="archive-reader-img" alt="${sc.title}" />
    <div style="font-size:12px;color:#d4af37;font-weight:700;">[도입부 원문]</div>
    ${formatLines(sc.intro)}
    <div style="font-size:12px;color:#d4af37;font-weight:700;margin-top:6px;">[클라이맥스 원문]</div>
    ${formatLines(sc.climax)}
  `;

  const rImg = document.getElementById('archiveReaderImg');
  applyFlickerFreeImage(rImg, sc.image, getFallbackSceneDataUrl(sc));
  document.getElementById('btnBackArchiveGrid')?.addEventListener('click', () => {
    dom.archiveReader.classList.add('hidden');
    dom.archiveGrid.classList.remove('hidden');
  });
}

function openLogModal() {
  const sc = getCurrentScene();
  const lines = vn.spokenLog.length > 0 ? vn.spokenLog : sc.intro;
  dom.dialogueLogBody.innerHTML = lines
    .map(
      (l) => `
    <div class="log-entry ${l.type === 'narration' ? 'narration' : ''}">
      <div class="log-speaker">${l.speaker}</div>
      <div class="log-text">${l.text}</div>
    </div>
  `
    )
    .join('');
  dom.logModal.classList.remove('hidden');
}

function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'white';
  state.settings.theme = next;
  document.body.dataset.theme = next;
  dom.btnThemeWhite?.classList.toggle('active', next === 'white');
  dom.btnThemeDark?.classList.toggle('active', next === 'dark');
  renderer?.setTheme(next);
}

function applyVnFontSize(size) {
  const next = ['normal', 'large', 'xlarge'].includes(size) ? size : 'normal';
  state.settings.vnFontSize = next;
  document.body.dataset.vnFont = next;
  dom.btnVnFontNormal?.classList.toggle('active', next === 'normal');
  dom.btnVnFontLarge?.classList.toggle('active', next === 'large');
  dom.btnVnFontXLarge?.classList.toggle('active', next === 'xlarge');
}

function openInventoryModal() {
  const inv = state.inventory || [];
  const cap = state.inventoryCapacity || INVENTORY_CONFIG.initialCapacity;
  const q = state.giftQueue || [];

  dom.invCapLabel.textContent = `임시 창고 (${inv.length} / ${cap}칸)`;
  if (cap >= INVENTORY_CONFIG.maxCapacity) {
    dom.btnExpandInventory.textContent = '최대 확장 완료';
    dom.btnExpandInventory.disabled = true;
  } else {
    const cost = INVENTORY_CONFIG.expandCosts[Math.max(0, cap - INVENTORY_CONFIG.initialCapacity)] ?? 350;
    dom.btnExpandInventory.textContent = `+1칸 확장 (${cost}🪙)`;
    dom.btnExpandInventory.disabled = false;
  }

  const slots = [];
  for (let i = 0; i < cap; i++) {
    if (i < inv.length) {
      const m = getItemMeta(inv[i].id);
      slots.push(`
        <button class="inv-slot" data-inv-index="${i}" type="button" title="클릭하여 보드로 꺼내기">
          ${renderItemIconSvg(inv[i].id, 42)}
          <span class="inv-slot-name">${m?.name || inv[i].id}</span>
        </button>
      `);
    } else {
      slots.push(`<div class="inv-slot empty"><span class="inv-slot-name">빈 칸</span></div>`);
    }
  }
  dom.inventoryGrid.innerHTML = slots.join('');

  dom.giftQueueLabel.textContent = `수령 대기함 (${q.length}개)`;
  dom.btnClaimGift.disabled = q.length === 0;
  dom.giftQueueGrid.innerHTML =
    q.length === 0
      ? `<div class="inv-slot empty" style="grid-column:span 4;aspect-ratio:auto;padding:12px;"><span class="inv-slot-name">대기 중인 보상이 없습니다</span></div>`
      : q
          .slice(0, 8)
          .map((item) => {
            const m = getItemMeta(item.id);
            return `
              <div class="inv-slot" data-claim-gift="1" title="클릭하여 보드로 꺼내기">
                ${renderItemIconSvg(item.id, 40)}
                <span class="inv-slot-name">${m?.name || item.id}</span>
              </div>
            `;
          })
          .join('');

  // Travel Town식 은퇴 생성기 명예 보관함 (5시즌 정보 포함)
  const retired = Array.isArray(state.retiredTrees) ? state.retiredTrees : [];
  const curSeason = getSeasonForLevel(state.level);
  if (dom.retiredGenLabel) {
    dom.retiredGenLabel.textContent = `은퇴한 생성기 (시즌 ${curSeason} 명예 보관함 · ${retired.length}/20)`;
  }
  if (dom.retiredGenGrid) {
    dom.retiredGenGrid.innerHTML =
      retired.length === 0
        ? `<div class="inv-slot empty" style="grid-column:span 4;aspect-ratio:auto;padding:12px;"><span class="inv-slot-name">아직 은퇴한 생성기가 없습니다 (Lv.2부터 순차 은퇴)</span></div>`
        : retired
            .map((tKey) => {
              const genId = `gen_${tKey}`;
              const tm = getTreeMeta(tKey);
              return `
                <div class="inv-slot retired" title="${tm?.name || tKey} (은퇴 완료 · 의뢰 제외)">
                  ${renderItemIconSvg(genId, 40)}
                  <span class="inv-slot-name">${tm?.name || tKey}</span>
                </div>
              `;
            })
            .join('');
  }

  dom.inventoryModal?.classList.remove('hidden');
}

function openSettingsModal() {
  applyTheme(state.settings.theme || 'white');
  applyVnFontSize(state.settings.vnFontSize || 'normal');
  if (dom.chkSfx) dom.chkSfx.checked = state.settings.sfxEnabled !== false;
  if (dom.chkHaptic) dom.chkHaptic.checked = state.settings.hapticEnabled !== false;
  if (dom.chkProtectOrders) dom.chkProtectOrders.checked = state.settings.protectOrderItems !== false;
  dom.rngVolume.value = String(state.settings.sfxVolume ?? 0.7);
  dom.chkBgm.checked = state.settings.bgmEnabled !== false;
  dom.rngTypeSpeed.value = String(state.settings.typewriterSpeed ?? 22);
  dom.statsSummary.innerHTML = `
    <span>총 머지: <b>${state.stats.totalMerges}</b>회</span>
    <span>크로스 머지: <b>${state.stats.totalCrossMerges}</b>회</span>
    <span>완료 의뢰: <b>${state.stats.ordersCompleted}</b>건</span>
    <span>도감 발견: <b>${state.discovered.length}</b>종</span>
  `;
  dom.settingsModal.classList.remove('hidden');
}

// ================== 이벤트 바인딩 & 부팅 ==================

function bindEvents() {
  // 테스트용 상단 레벨 선택 콤보박스 초기화 (Lv.1 ~ Lv.100 즉시 전환 · 20챕터 60씬 연동)
  if (dom.testLevelSelect) {
    dom.testLevelSelect.innerHTML = '';
    for (let lv = 1; lv <= MAX_PLAYER_LEVEL; lv++) {
      const season = getSeasonForLevel(lv);
      const opt = document.createElement('option');
      opt.value = String(lv);
      opt.textContent = `Lv.${lv} · S${season}`;
      dom.testLevelSelect.appendChild(opt);
    }
    dom.testLevelSelect.addEventListener('change', () => {
      const targetLv = Math.min(MAX_PLAYER_LEVEL, Math.max(1, Number(dom.testLevelSelect.value) || 1));
      const res = setPlayerLevelForTest(state, targetLv);
      selectedKey = null;
      renderer?.setSelectedKey(null);
      renderer?.resize(state.board.cols, state.board.rows);
      saveState(state);
      renderAll();
      const pat = BOARD_PATTERNS[state.boardPattern]?.label || '표준';
      showToast(
        `Lv.${targetLv} · ${res.scene.code} (${res.activeTrees.length}트리 · ${pat} · ${state.board.cols}×${state.board.rows})`
      );
    });
  }

  // VN 대화창 클릭 및 키보드 진행 (모든 리스너 null-safe 가드)
  dom.vnTextBox?.addEventListener('click', advanceVn);
  dom.btnVnNext?.addEventListener('click', advanceVn);
  dom.btnVnSkip?.addEventListener('click', skipVnSequence);
  dom.btnSkipToMerge?.addEventListener('click', skipVnSequence);
  dom.btnVnLog?.addEventListener('click', openLogModal);
  dom.btnOpenLogFromMerge?.addEventListener('click', openLogModal);

  dom.btnVnAuto?.addEventListener('click', () => {
    vn.autoPlay = !vn.autoPlay;
    dom.btnVnAuto?.classList.toggle('active', vn.autoPlay);
    showToast(vn.autoPlay ? '대사 자동 재생 켜짐' : '대사 자동 재생 꺼짐');
    if (vn.autoPlay && vn.shownLen >= vn.fullText.length) {
      vn.autoTimer = setTimeout(advanceVn, 900);
    }
  });

  dom.btnReplayIntro?.addEventListener('click', () => {
    startVnSequence(getCurrentScene().intro, { replayOnly: true });
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      closeRecipePopover();
      [dom.archiveModal, dom.logModal, dom.settingsModal, dom.inventoryModal].forEach((m) => {
        if (m && !m.classList.contains('hidden')) {
          m.classList.add('hidden');
          if (m === dom.archiveModal || m === dom.settingsModal) setActiveNavTab('home');
        }
      });
      return;
    }
    if (dom.vnPanel && !dom.vnPanel.classList.contains('hidden')) {
      if (e.code === 'Space' || e.code === 'Enter') {
        if (document.activeElement?.tagName !== 'TEXTAREA' && document.activeElement?.tagName !== 'INPUT') {
          e.preventDefault();
          advanceVn();
        }
      }
    }
  });

  // 의뢰 납품 버튼 및 아이템 그림 제작 경로 팝오버 위임
  dom.ordersList?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-deliver-id]');
    if (btn) {
      closeRecipePopover();
      handleOrderDeliver(btn.getAttribute('data-deliver-id'));
      return;
    }
    const slot = e.target.closest('[data-recipe-item]');
    if (slot) {
      sfx.playTap();
      openRecipePopover(slot.getAttribute('data-recipe-item'));
    }
  });

  dom.btnCloseRecipePop?.addEventListener('click', closeRecipePopover);
  dom.pixiMount?.addEventListener('pointerdown', closeRecipePopover);

  // 인스펙터 액션 위임 (생성기 강화 / 에너지 수령 / 판매)
  dom.inspectorActions?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn || !selectedKey) return;
    const act = btn.getAttribute('data-action');
    sfx.unlock();

    if (act === 'upgrade-gen') {
      const res = upgradeGenerator(state, selectedKey);
      if (res.ok) {
        saveState(state);
        sfx.playCrossMerge();
        renderer.playMergeSparks(selectedKey, state.board.cells[selectedKey].id, true);
        showToast(`생성기 Lv.${res.genLevel} 강화 완료! (고단계 드롭 확률 상승 · 20회/10초)`);
        renderAll();
      } else {
        sfx.playError();
        showToast(`은자가 부족합니다 (${res.cost} 은자 필요)`);
      }
    } else if (act === 'use-energy') {
      const res = consumeEnergyItem(state, selectedKey);
      if (res.ok) {
        const prevKey = selectedKey;
        selectedKey = null;
        renderer.setSelectedKey(null);
        saveState(state);
        sfx.playOrderDeliver();
        renderer.playRewardBezier(prevKey, 'topRight', 0xffe485);
        showToast(`에너지 +${res.nominal} 충전 완료!`);
        renderAll();
      }
    } else if (act === 'buy-bubble') {
      const res = buyBubble(state, selectedKey);
      if (res.ok) {
        saveState(state);
        sfx.playCrossMerge();
        renderer.syncState(state);
        renderer.playMergeSparks(res.key, res.itemId, true);
        showToast(`✨ 황금 버블 복제 성공! [${getItemMeta(res.itemId)?.name}] 획득 (-${res.cost}🪙)`);
        renderAll();
      } else {
        sfx.playError();
        showToast(`은자가 부족합니다 (${res.cost} 은자 필요)`);
      }
    } else if (act === 'pop-bubble') {
      const res = popBubble(state, selectedKey);
      if (res.ok) {
        const prevKey = selectedKey;
        selectedKey = null;
        renderer.setSelectedKey(null);
        saveState(state);
        sfx.playTap();
        renderer.playRewardBezier(prevKey, 'topRight', 0xf6dc8b);
        showToast(`황금 버블 해제 (+${res.coins} 은자)`);
        renderAll();
      }
    } else if (act === 'store-inv') {
      const res = storeInInventory(state, selectedKey);
      if (res.ok) {
        selectedKey = null;
        renderer.setSelectedKey(null);
        saveState(state);
        sfx.playTap();
        showToast(`[${getItemMeta(res.itemId)?.name}]을(를) 황실 창고에 보관했습니다.`);
        renderAll();
      } else if (res.reason === 'full_inventory') {
        sfx.playError();
        showToast(`창고가 가득 찼습니다 (${res.cap}칸). 창고에서 칸을 확장할 수 있습니다.`);
      }
    } else if (act === 'sell-item') {
      const res = sellBoardItem(state, selectedKey);
      if (res.ok) {
        const prevKey = selectedKey;
        selectedKey = null;
        renderer.setSelectedKey(null);
        saveState(state);
        sfx.playTap();
        renderer.playRewardBezier(prevKey, 'topRight', 0xf6dc8b);
        showToast(`아이템 판매 (+${res.coins} 은자)`);
        renderAll();
      }
    }
  });

  // 자동 머지 & 황실 창고 모달 & 에너지 충전
  dom.btnAutoMerge?.addEventListener('click', handleAutoMerge);

  dom.btnGiftQueue?.addEventListener('click', () => {
    sfx.unlock();
    sfx.playTap();
    openInventoryModal();
  });

  dom.inventoryGrid?.addEventListener('click', (e) => {
    const slot = e.target.closest('[data-inv-index]');
    if (!slot) return;
    const idx = Number(slot.getAttribute('data-inv-index'));
    const res = retrieveFromInventory(state, idx);
    if (res.ok) {
      saveState(state);
      sfx.playSpawn();
      renderer.syncState(state);
      renderer.triggerBounce(res.key, 0.24, 0.28);
      showToast(`[${getItemMeta(res.item.id)?.name}]을(를) 보드로 꺼냈습니다.`);
      renderAll();
      openInventoryModal();
    } else if (res.reason === 'full_board') {
      sfx.playError();
      showToast('보드에 빈 칸이 없습니다.');
    }
  });

  dom.btnExpandInventory?.addEventListener('click', () => {
    const res = expandInventory(state);
    if (res.ok) {
      saveState(state);
      sfx.playCrossMerge();
      showToast(`황실 창고가 ${res.capacity}칸으로 확장되었습니다! (-${res.cost}🪙)`);
      renderHud();
      openInventoryModal();
    } else if (res.reason === 'coins') {
      sfx.playError();
      showToast(`은자가 부족합니다 (${res.cost} 은자 필요)`);
    }
  });

  const handleClaimGiftAction = () => {
    sfx.unlock();
    const res = claimGiftFromQueue(state);
    if (res.ok) {
      saveState(state);
      sfx.playSpawn();
      renderer.syncState(state);
      renderer.triggerBounce(res.key, 0.25, 0.3);
      showToast(`수령 대기함에서 [${getItemMeta(res.item.id)?.name || '아이템'}] 배치 완료!`);
      renderAll();
      openInventoryModal();
    } else if (res.reason === 'full') {
      sfx.playError();
      showToast('보드에 빈 칸이 없습니다.');
    }
  };
  dom.btnClaimGift?.addEventListener('click', handleClaimGiftAction);
  dom.giftQueueGrid?.addEventListener('click', (e) => {
    if (e.target.closest('[data-claim-gift]')) handleClaimGiftAction();
  });

  dom.btnRefillEnergy?.addEventListener('click', () => {
    sfx.unlock();
    const res = refillEnergyWithCoins(state);
    if (res.ok) {
      saveState(state);
      sfx.playOrderDeliver();
      showToast(`은자 ${res.cost} 소모 -> 에너지 +${ENERGY_CONFIG.refillAmount} 충전!`);
      renderHud();
    } else {
      sfx.playError();
      showToast(`은자가 부족합니다 (${res.cost} 은자 필요)`);
    }
  });

  // 무한 야사 모드 씬 생성기 교체
  dom.btnApplyFreePlayScene?.addEventListener('click', () => {
    const targetId = dom.freePlaySelect?.value;
    const sc = enterFreePlayMode(state, targetId);
    selectedKey = null;
    renderer.setSelectedKey(null);
    saveState(state);
    sfx.playSceneClear();
    showToast(`무한 야사 테마 전환: ${sc.code} ${sc.title}`);
    renderAll();
  });

  // 최하단 고정 네비게이션 탭 바 이벤트 (홈 / 스토리 / 서고 / 설정)
  dom.navButtons?.forEach((btn) => {
    btn?.addEventListener('click', () => {
      sfx.unlock();
      sfx.playTap();
      navigateBottomTab(btn.getAttribute('data-nav'));
    });
  });

  dom.archiveGrid?.addEventListener('click', (e) => {
    const card = e.target.closest('[data-archive-scene]');
    if (!card) return;
    openArchiveSceneReader(card.getAttribute('data-archive-scene'));
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn?.addEventListener('click', () => {
      const id = btn.getAttribute('data-close-modal');
      document.getElementById(id)?.classList.add('hidden');
      if (id === 'archiveModal' || id === 'settingsModal') {
        setActiveNavTab('home');
      }
    });
  });

  [dom.archiveModal, dom.logModal, dom.settingsModal, dom.inventoryModal].forEach((backdrop) => {
    backdrop?.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        backdrop.classList.add('hidden');
        if (backdrop === dom.archiveModal || backdrop === dom.settingsModal) {
          setActiveNavTab('home');
        }
      }
    });
  });

  // 설정 변경 (테마 화이트/다크, 효과음, 모바일 진동, 음량, BGM, 타자기 속도)
  [dom.btnThemeWhite, dom.btnThemeDark].forEach((btn) => {
    btn?.addEventListener('click', () => {
      const nextTheme = btn.getAttribute('data-theme-opt') || 'white';
      applyTheme(nextTheme);
      saveState(state);
      showToast(nextTheme === 'white' ? '화이트 테마로 전환되었습니다.' : '다크 테마로 전환되었습니다.');
    });
  });

  [dom.btnVnFontNormal, dom.btnVnFontLarge, dom.btnVnFontXLarge].forEach((btn) => {
    btn?.addEventListener('click', () => {
      const nextSize = btn.getAttribute('data-vn-font-opt') || 'normal';
      applyVnFontSize(nextSize);
      saveState(state);
      const label = nextSize === 'xlarge' ? '아주 크게' : nextSize === 'large' ? '크게' : '기본';
      showToast(`스토리 대사 글자 크기: ${label}`);
    });
  });

  dom.chkSfx?.addEventListener('change', () => {
    state.settings.sfxEnabled = dom.chkSfx.checked;
    sfx.configure(state.settings);
    saveState(state);
  });
  dom.chkHaptic?.addEventListener('change', () => {
    state.settings.hapticEnabled = dom.chkHaptic.checked;
    sfx.configure(state.settings);
    saveState(state);
    if (dom.chkHaptic.checked) sfx.vibrate(18);
  });
  dom.chkProtectOrders?.addEventListener('change', () => {
    state.settings.protectOrderItems = dom.chkProtectOrders.checked;
    saveState(state);
    showToast(dom.chkProtectOrders.checked ? '자동 머지 의뢰 보호 켜짐' : '자동 머지 의뢰 보호 꺼짐');
  });
  dom.rngVolume?.addEventListener('input', () => {
    state.settings.sfxVolume = Number(dom.rngVolume.value);
    sfx.configure(state.settings);
    saveState(state);
  });
  dom.chkBgm?.addEventListener('change', () => {
    state.settings.bgmEnabled = dom.chkBgm.checked;
    sfx.configure(state.settings);
    saveState(state);
  });
  dom.rngTypeSpeed?.addEventListener('input', () => {
    state.settings.typewriterSpeed = Number(dom.rngTypeSpeed.value);
    saveState(state);
  });

  // 백업 코드 내보내기 / 복원
  dom.btnExportBackup?.addEventListener('click', async () => {
    const code = exportBackupCode(state);
    if (dom.txtBackupCode) dom.txtBackupCode.value = code;
    try {
      await navigator.clipboard.writeText(code);
      showToast('백업 코드가 생성되어 클립보드에 복사되었습니다!');
    } catch (_) {
      showToast('백업 코드가 생성되었습니다. 텍스트 영역에서 복사하세요.');
    }
  });

  dom.btnImportBackup?.addEventListener('click', () => {
    try {
      const loaded = importBackupCode(dom.txtBackupCode?.value || '');
      state = loaded;
      selectedKey = null;
      renderer.setSelectedKey(null);
      applyTheme(state.settings.theme || 'white');
      applyVnFontSize(state.settings.vnFontSize || 'normal');
      sfx.configure(state.settings);
      dom.settingsModal?.classList.add('hidden');
      renderAll();
      if (state.scenePhase === 'intro') startVnSequence(getCurrentScene().intro);
      else if (state.scenePhase === 'climax') startVnSequence(getCurrentScene().climax);
      showToast('백업 코드로부터 세이브가 성공적으로 복원되었습니다!');
    } catch (err) {
      sfx.playError();
      showToast(`복원 실패: ${err.message}`);
    }
  });

  dom.btnResetGame?.addEventListener('click', () => {
    if (!window.confirm('정말 모든 진행 상황과 아카이브를 초기화하고 처음부터 시작할까요?')) return;
    state = resetState();
    selectedKey = null;
    renderer.setSelectedKey(null);
    applyTheme(state.settings.theme || 'white');
    applyVnFontSize(state.settings.vnFontSize || 'normal');
    sfx.configure(state.settings);
    dom.settingsModal?.classList.add('hidden');
    renderer?.resize(state.board.cols, state.board.rows);
    renderAll();
    startVnSequence(getCurrentScene().intro);
    showToast('세이브가 초기화되었습니다. Scene 1-1부터 다시 시작합니다.');
  });
}

async function bootstrap() {
  applyTheme(state.settings.theme || 'white');
  applyVnFontSize(state.settings.vnFontSize || 'normal');
  sfx.configure(state.settings);
  bindEvents();

  renderer = new BoardRenderer(dom.pixiMount, {
    onTap: handleCellTap,
    onDrop: handleCellDrop,
  });

  await renderer.init();
  renderer.setTheme(state.settings.theme || 'white');
  renderer.resize(state.board.cols, state.board.rows);

  // ResizeObserver + 0px 흔들림 가드 연동
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      renderer?.resize(state.board.cols, state.board.rows);
    });
    ro.observe(dom.pixiMount);
  }
  window.addEventListener('resize', () => {
    requestAnimationFrame(() => renderer?.resize(state.board.cols, state.board.rows));
  });

  renderAll();

  // 저장된 페이즈에 따라 대화창 자동 복원
  const curScene = getCurrentScene();
  if (!state.freePlayMode && state.scenePhase === 'intro') {
    startVnSequence(curScene.intro);
  } else if (!state.freePlayMode && state.scenePhase === 'climax') {
    startVnSequence(curScene.climax);
  } else {
    dom.vnPanel.classList.add('hidden');
    dom.missionGuidePanel.classList.remove('hidden');
    dom.boardLockOverlay.classList.add('hidden');
    dom.storyPane?.classList.remove('mobile-open');
  }

  // 1초 주기 타이머: 오프라인/실시간 에너지 회복 · 생성기 쿨타임 · 황금 버블 만료 정산
  setInterval(() => {
    const now = Date.now();
    const energyGained = applyOfflineEnergyRegen(state, now);
    const cdRefreshed = refreshGeneratorCooldowns(state, now);
    const bubbleRes = tickBubbles(state, now);
    if (energyGained > 0 || cdRefreshed || bubbleRes.poppedKeys.length > 0) {
      saveState(state);
    }
    if (bubbleRes.poppedKeys.length > 0) {
      if (selectedKey && bubbleRes.poppedKeys.includes(selectedKey)) {
        selectedKey = null;
        renderer?.setSelectedKey(null);
      }
      showToast(`황금 버블 만료 -> 은자 +${bubbleRes.coins} 획득!`);
    }
    renderHud();
    const hasTimerCell = Object.values(state.board.cells).some(
      (c) => (c.cooldownEnd && c.cooldownEnd > now) || c.id === 'bubble'
    );
    if (hasTimerCell || cdRefreshed || bubbleRes.poppedKeys.length > 0) {
      renderer?.syncState(state);
      renderInspector();
    }
  }, 1000);

  // 디버그/테스트 검증용 전역 훅 (읽기/점검 편의)
  window.__HDY_DEBUG__ = {
    getState: () => state,
    getSceneCount: () => STORY_SCENES.length,
    renderer,
    jumpToScene: (idx) => {
      setupSceneBoard(state, idx, { resetPhase: 'intro', preserveEnergyItems: true });
      saveState(state);
      renderAll();
      startVnSequence(getCurrentScene().intro);
    },
  };
}

bootstrap().catch((err) => {
  console.error('[How Dare You?!] 부팅 오류:', err);
  showToast(`초기화 오류: ${err.message}`);
});
