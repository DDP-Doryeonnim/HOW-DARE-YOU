/**
 * How Dare You?! (성하체통) 상태 영속성·정규화·이식형 백업 스토어
 * - universal_merge_game_algorithm.md 1절 표준 GameState JSON 스키마 준수
 * - normalizeState()로 경계 밖 셀을 삭제 없이 giftQueue로 안전 이관
 * - TextEncoder -> Base64 멀티바이트 안전 백업 코드 직렬화/복원
 */

import {
  BACKUP_PREFIX,
  ENERGY_CONFIG,
  GENERATOR_LEVELS,
  STATE_VERSION,
  STORAGE_KEY,
  calcLevelFromXp,
  getBoardSpecForLevel,
  getItemMeta,
} from './config.js';
import {
  applyOfflineEnergyRegen,
  ensureOrders,
  setupSceneBoard,
} from './engine.js';
import { STORY_SCENES } from './story.js';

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
    orders: [],
    discovered: ['energy_1'],
    settings: {
      theme: 'white',
      sfxEnabled: true,
      sfxVolume: 0.7,
      bgmEnabled: true,
      hapticEnabled: true,
      typewriterSpeed: 22,
    },
    stats: {
      totalMerges: 0,
      totalCrossMerges: 0,
      ordersCompleted: 0,
    },
    // 스토리 & 아카이브 상태
    currentSceneIndex: 0,
    scenePhase: 'intro', // 'intro' | 'merge' | 'climax'
    unlockedScenes: [],
    freePlayMode: false,
    freePlaySceneId: '1_1',
    genLevels: { t1: 1, t2: 1 },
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

  const cols = Math.max(spec.cols, Math.min(8, Math.floor(Number(raw.board?.cols) || spec.cols)));
  const rows = Math.max(spec.rows, Math.min(10, Math.floor(Number(raw.board?.rows) || spec.rows)));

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
    orders: Array.isArray(raw.orders) ? raw.orders.filter((o) => o && Array.isArray(o.requires)) : [],
    discovered: Array.isArray(raw.discovered)
      ? Array.from(new Set(raw.discovered.filter((id) => getItemMeta(id))))
      : ['energy_1'],
    settings: {
      theme: raw.settings?.theme === 'dark' ? 'dark' : 'white',
      sfxEnabled: raw.settings?.sfxEnabled !== false,
      sfxVolume: Math.min(1, Math.max(0, Number(raw.settings?.sfxVolume ?? 0.7))),
      bgmEnabled: raw.settings?.bgmEnabled !== false,
      hapticEnabled: raw.settings?.hapticEnabled !== false,
      typewriterSpeed: Math.min(60, Math.max(8, Number(raw.settings?.typewriterSpeed ?? 22))),
    },
    stats: {
      totalMerges: Math.max(0, Math.floor(Number(raw.stats?.totalMerges) || 0)),
      totalCrossMerges: Math.max(0, Math.floor(Number(raw.stats?.totalCrossMerges) || 0)),
      ordersCompleted: Math.max(0, Math.floor(Number(raw.stats?.ordersCompleted) || 0)),
    },
    currentSceneIndex: Math.min(STORY_SCENES.length - 1, Math.max(0, Math.floor(Number(raw.currentSceneIndex) || 0))),
    scenePhase: ['intro', 'merge', 'climax'].includes(raw.scenePhase) ? raw.scenePhase : 'merge',
    unlockedScenes: Array.isArray(raw.unlockedScenes) ? Array.from(new Set(raw.unlockedScenes)) : [],
    freePlayMode: Boolean(raw.freePlayMode),
    freePlaySceneId: STORY_SCENES.some((s) => s.id === raw.freePlaySceneId) ? raw.freePlaySceneId : '1_1',
    genLevels: {
      t1: Math.min(3, Math.max(1, Math.floor(Number(raw.genLevels?.t1) || 1))),
      t2: Math.min(3, Math.max(1, Math.floor(Number(raw.genLevels?.t2) || 1))),
    },
  };

  // 경계 보호(Clamping): 경계 밖 셀은 삭제하지 않고 giftQueue로 이관
  const rawCells = raw.board?.cells && typeof raw.board.cells === 'object' ? raw.board.cells : {};
  for (const [key, cell] of Object.entries(rawCells)) {
    if (!cell || !getItemMeta(cell.id)) continue;
    const meta = getItemMeta(cell.id);
    const cleaned = { id: cell.id };
    if (meta.kind === 'generator') {
      const gLv = Math.min(3, Math.max(1, Math.floor(Number(cell.genLevel) || 1)));
      cleaned.genLevel = gLv;
      cleaned.charges = Number.isFinite(Number(cell.charges))
        ? Math.max(0, Math.min(GENERATOR_LEVELS[gLv].maxCharges, Number(cell.charges)))
        : GENERATOR_LEVELS[gLv].maxCharges;
      cleaned.cooldownEnd = Number.isFinite(Number(cell.cooldownEnd)) ? Number(cell.cooldownEnd) : 0;
    }

    const parts = key.split(',').map(Number);
    const r = parts[0];
    const c = parts[1];
    if (Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < rows && c >= 0 && c < cols) {
      state.board.cells[`${r},${c}`] = cleaned;
    } else {
      state.giftQueue.push(cleaned);
    }
  }

  // 보드에 생성기가 하나도 없는 예외 상태 복구
  const hasGenerator = Object.values(state.board.cells).some((c) => getItemMeta(c.id)?.kind === 'generator');
  if (!hasGenerator) {
    setupSceneBoard(state, state.currentSceneIndex, { resetPhase: state.scenePhase, preserveEnergyItems: true });
  } else {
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
