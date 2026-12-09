/**
 * How Dare You?! (성하체통) 상태 영속성·정규화·이식형 백업 스토어
 * - universal_merge_game_algorithm.md 1절 표준 GameState JSON 스키마 준수
 * - normalizeState()로 경계 밖 셀을 삭제 없이 giftQueue로 안전 이관
 * - TextEncoder -> Base64 멀티바이트 안전 백업 코드 직렬화/복원
 */

import {
  BACKUP_PREFIX,
  BOARD_PATTERNS,
  ENERGY_CONFIG,
  GENERATOR_LEVELS,
  INVENTORY_CONFIG,
  MAX_GENERATOR_LEVEL,
  STATE_VERSION,
  STORAGE_KEY,
  calcLevelFromXp,
  getBoardSpecForLevel,
  getItemMeta,
  getMaxTierForLevel,
  getRequiredOrdersForScene,
  getRollingTreeWindow,
  getTargetSceneIndexForLevel,
  getTreeMeta,
} from './config.js?v=20261209v13';
import {
  applyOfflineEnergyRegen,
  applyRollingTreeProgression,
  ensureOrders,
  setupSceneBoard,
} from './engine.js?v=20261209v13';
import { STORY_SCENES } from './story.js?v=20261209v13';

export function createInitialState() {
  const now = Date.now();
  const state = {
    version: STATE_VERSION,
    xp: 0,
    level: 1,
    coins: 50,
    energy: ENERGY_CONFIG.initial,
    lastEnergyTs: now,
    board: {
      cols: 5,
      rows: 7,
      cells: {},
    },
    giftQueue: [],
    inventory: [],
    inventoryCapacity: INVENTORY_CONFIG.initialCapacity,
    orders: [],
    discovered: ['energy_1'],
    settings: {
      theme: 'white',
      vnFontSize: 'normal',
      sfxEnabled: true,
      sfxVolume: 0.7,
      bgmEnabled: true,
      hapticEnabled: true,
      protectOrderItems: true,
      typewriterSpeed: 22,
    },
    stats: {
      totalMerges: 0,
      totalCrossMerges: 0,
      ordersCompleted: 0,
    },
    // 스토리 & 아카이브 상태
    currentSceneIndex: 0,
    pendingSceneIndex: null,
    scenePhase: 'intro', // 'intro' | 'merge' | 'climax'
    sceneMaxTier: 4,
    sceneOrdersRequired: 3,
    sceneOrdersDone: 0,
    boardPattern: 'standard',
    activeTrees: ['t01', 't02'],
    retiredTrees: [],
    unlockedScenes: [],
    freePlayMode: false,
    freePlaySceneId: '1_1',
    genLevels: {},
  };

  setupSceneBoard(state, 0, { resetPhase: 'intro', preserveEnergyItems: false });
  return state;
}

/**
 * 구버전 세이브 보정, 경계 밖 셀 giftQueue 이관(Clamping), 오프라인 에너지 계산 일괄 수행
 */
export function normalizeState(raw) {
  const base = createInitialState();
  if (!raw || typeof raw !== 'object') return base;

  const now = Date.now();
  const xp = Math.max(0, Math.floor(Number(raw.xp) || 0));
  const level = Math.max(1, calcLevelFromXp(xp));
  const spec = getBoardSpecForLevel(level);

  // 보드 최대 규격 6×8 유지
  const cols = Math.min(6, Math.max(spec.cols, Math.floor(Number(raw.board?.cols) || spec.cols)));
  const rows = Math.min(8, Math.max(spec.rows, Math.floor(Number(raw.board?.rows) || spec.rows)));

  const currentSceneIndex = Math.min(STORY_SCENES.length - 1, Math.max(0, Math.floor(Number(raw.currentSceneIndex) || 0)));
  const curSc = STORY_SCENES[currentSceneIndex] || STORY_SCENES[0];
  const validTiers = [4, 6, 7, 8];
  const rawMaxTier = Number(raw.sceneMaxTier);
  const sceneMaxTier = validTiers.includes(rawMaxTier) ? rawMaxTier : getMaxTierForLevel(level);
  const sceneOrdersRequired = Math.max(1, Math.floor(Number(raw.sceneOrdersRequired) || getRequiredOrdersForScene(curSc.chapter, level)));

  const win = getRollingTreeWindow(curSc.id, level);
  const state = {
    version: STATE_VERSION,
    xp,
    level,
    coins: Math.max(0, Math.floor(Number(raw.coins) || 0)),
    energy: Math.max(0, Math.min(ENERGY_CONFIG.max + ENERGY_CONFIG.overcap, Math.floor(Number(raw.energy ?? ENERGY_CONFIG.initial)))),
    lastEnergyTs: Number.isFinite(Number(raw.lastEnergyTs)) ? Number(raw.lastEnergyTs) : now,
    board: { cols, rows, cells: {} },
    giftQueue: Array.isArray(raw.giftQueue)
      ? raw.giftQueue.filter((item) => item && getItemMeta(item.id))
      : [],
    inventory: Array.isArray(raw.inventory)
      ? raw.inventory.filter((item) => item && getItemMeta(item.id))
      : [],
    inventoryCapacity: Math.min(
      INVENTORY_CONFIG.maxCapacity,
      Math.max(INVENTORY_CONFIG.initialCapacity, Math.floor(Number(raw.inventoryCapacity) || INVENTORY_CONFIG.initialCapacity))
    ),
    orders: Array.isArray(raw.orders) ? raw.orders.filter((o) => o && Array.isArray(o.requires)) : [],
    discovered: Array.isArray(raw.discovered)
      ? Array.from(new Set(raw.discovered.filter((id) => getItemMeta(id))))
      : ['energy_1'],
    settings: {
      theme: raw.settings?.theme === 'dark' ? 'dark' : 'white',
      vnFontSize: ['normal', 'large', 'xlarge'].includes(raw.settings?.vnFontSize)
        ? raw.settings.vnFontSize
        : 'normal',
      sfxEnabled: raw.settings?.sfxEnabled !== false,
      sfxVolume: Math.min(1, Math.max(0, Number(raw.settings?.sfxVolume ?? 0.7))),
      bgmEnabled: raw.settings?.bgmEnabled !== false,
      hapticEnabled: raw.settings?.hapticEnabled !== false,
      protectOrderItems: raw.settings?.protectOrderItems !== false,
      typewriterSpeed: Math.min(60, Math.max(8, Number(raw.settings?.typewriterSpeed ?? 22))),
    },
    stats: {
      totalMerges: Math.max(0, Math.floor(Number(raw.stats?.totalMerges) || 0)),
      totalCrossMerges: Math.max(0, Math.floor(Number(raw.stats?.totalCrossMerges) || 0)),
      ordersCompleted: Math.max(0, Math.floor(Number(raw.stats?.ordersCompleted) || 0)),
    },
    currentSceneIndex,
    pendingSceneIndex: Number.isInteger(Number(raw.pendingSceneIndex)) && raw.pendingSceneIndex !== null
      ? Math.min(STORY_SCENES.length, Math.max(0, Number(raw.pendingSceneIndex)))
      : null,
    scenePhase: ['intro', 'merge', 'climax'].includes(raw.scenePhase) ? raw.scenePhase : 'merge',
    sceneMaxTier,
    sceneOrdersRequired,
    sceneOrdersDone: Math.max(0, Math.floor(Number(raw.sceneOrdersDone) || 0)),
    boardPattern: BOARD_PATTERNS[raw.boardPattern] ? raw.boardPattern : (curSc.boardPattern || 'standard'),
    activeTrees: Array.isArray(raw.activeTrees)
      ? raw.activeTrees.filter((k) => Boolean(getTreeMeta(k)))
      : [...win.active],
    retiredTrees: Array.isArray(raw.retiredTrees)
      ? raw.retiredTrees.filter((k) => Boolean(getTreeMeta(k)))
      : [...win.retired],
    unlockedScenes: Array.isArray(raw.unlockedScenes) ? Array.from(new Set(raw.unlockedScenes)) : [],
    freePlayMode: Boolean(raw.freePlayMode),
    freePlaySceneId: STORY_SCENES.some((s) => s.id === raw.freePlaySceneId) ? raw.freePlaySceneId : '1_1',
    genLevels: raw.genLevels && typeof raw.genLevels === 'object' ? { ...raw.genLevels } : {},
  };

  // 경계 보호(Clamping): 경계 밖 셀은 삭제하지 않고 giftQueue로 이관 (봉인·버블 포함 보존)
  const rawCells = raw.board?.cells && typeof raw.board.cells === 'object' ? raw.board.cells : {};
  for (const [key, cell] of Object.entries(rawCells)) {
    if (!cell) continue;
    const parts = key.split(',').map(Number);
    const r = parts[0];
    const c = parts[1];
    const inBounds = Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < rows && c >= 0 && c < cols;

    if (cell.id === 'bubble' && getItemMeta(cell.targetId) && inBounds && Number(cell.expiresAt) > now) {
      state.board.cells[`${r},${c}`] = {
        id: 'bubble',
        targetId: cell.targetId,
        expiresAt: Number(cell.expiresAt),
        costCoins: Math.max(10, Number(cell.costCoins) || 30),
      };
      continue;
    }

    if (!getItemMeta(cell.id)) continue;
    const meta = getItemMeta(cell.id);
    const cleaned = { id: cell.id };
    if (cell.sealed) cleaned.sealed = true;
    if (meta.kind === 'generator') {
      const gLv = Math.min(MAX_GENERATOR_LEVEL, Math.max(1, Math.floor(Number(cell.genLevel) || 1)));
      cleaned.genLevel = gLv;
      cleaned.charges = Number.isFinite(Number(cell.charges))
        ? Math.max(0, Math.min(GENERATOR_LEVELS[gLv].maxCharges, Number(cell.charges)))
        : GENERATOR_LEVELS[gLv].maxCharges;
      cleaned.cooldownEnd = Number.isFinite(Number(cell.cooldownEnd)) ? Number(cell.cooldownEnd) : 0;
    }

    if (inBounds) {
      state.board.cells[`${r},${c}`] = cleaned;
    } else {
      delete cleaned.sealed;
      state.giftQueue.push(cleaned);
    }
  }

  // [버그 복구 가드] 기존 세이브에서 레벨만 오르고 스토리가 멈춰 있었다면 현재 레벨에 맞는 씬으로 즉시 동기화
  // (클라이맥스 감상 중 새로고침한 경우에는 클라이맥스 흐름 보존)
  if (!state.freePlayMode && state.scenePhase !== 'climax') {
    const expectedSceneIdx = getTargetSceneIndexForLevel(state.level);
    if (expectedSceneIdx > state.currentSceneIndex) {
      for (let i = 0; i < expectedSceneIdx; i++) {
        const sid = STORY_SCENES[i].id;
        if (!state.unlockedScenes.includes(sid)) state.unlockedScenes.push(sid);
      }
      setupSceneBoard(state, expectedSceneIdx, {
        resetPhase: 'intro',
        preserveEnergyItems: true,
        preserveActiveItems: true,
      });
    } else {
      // 현재 씬 이전까지의 서고 해금 일관성 보정
      for (let i = 0; i < state.currentSceneIndex; i++) {
        const sid = STORY_SCENES[i].id;
        if (!state.unlockedScenes.includes(sid)) state.unlockedScenes.push(sid);
      }
    }
  }

  // 보드에 유효한 마스터 트리 생성기가 없거나 구버전 세이브인 경우 현재 레벨·진행도 유지한 채 보드 마이그레이션
  const hasMasterGen = Object.values(state.board.cells).some((c) => getItemMeta(c.id)?.kind === 'generator');
  if (!hasMasterGen || Number(raw.version || 1) < STATE_VERSION) {
    setupSceneBoard(state, state.currentSceneIndex, {
      resetPhase: state.scenePhase,
      preserveEnergyItems: true,
      preserveActiveItems: true,
    });
  } else {
    // 현재 레벨 롤링 윈도우와 보드·생성기·의뢰 정합성 자동 보정
    applyRollingTreeProgression(state);
    state.orders = state.orders.filter((o) => o.requires.every((id) => Boolean(getItemMeta(id))));
    ensureOrders(state);
  }

  applyOfflineEnergyRegen(state, now);
  return state;
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    console.warn('[Store] localStorage 저장 실패:', err);
    return false;
  }
}

export function loadState() {
  try {
    const rawStr = localStorage.getItem(STORAGE_KEY);
    if (!rawStr) {
      const init = createInitialState();
      saveState(init);
      return init;
    }
    const parsed = JSON.parse(rawStr);
    const normalized = normalizeState(parsed);
    saveState(normalized);
    return normalized;
  } catch (err) {
    console.warn('[Store] 세이브 로드 실패, 초기 상태로 복구합니다:', err);
    const init = createInitialState();
    saveState(init);
    return init;
  }
}

export function resetState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (_) {}
  const init = createInitialState();
  saveState(init);
  return init;
}

/**
 * TextEncoder -> Base64 UTF-8 안전 백업 코드 생성
 */
export function exportBackupCode(state) {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return BACKUP_PREFIX + btoa(binary);
}

/**
 * 백업 코드 복원 -> normalizeState() 검증 통과 시 적용
 */
export function importBackupCode(code) {
  if (!code || typeof code !== 'string') {
    throw new Error('백업 코드가 비어 있습니다.');
  }
  const trimmed = code.trim();
  if (!trimmed.startsWith(BACKUP_PREFIX)) {
    throw new Error(`유효하지 않은 백업 코드 형식입니다. (${BACKUP_PREFIX} 접두어 필요)`);
  }
  const b64 = trimmed.slice(BACKUP_PREFIX.length);
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const json = new TextDecoder().decode(bytes);
  const parsed = JSON.parse(json);
  const normalized = normalizeState(parsed);
  saveState(normalized);
  return normalized;
}
