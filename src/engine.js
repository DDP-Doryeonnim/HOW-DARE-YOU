/**
 * How Dare You?! (성하체통) 순수 머지 코어 엔진
 * universal_merge_game_algorithm.md의 모든 핵심 알고리즘을 100% 구현합니다.
 * - 희소 해시맵("r,c") 보드 & 동적 그리드 확장
 * - 8방향 직교 우선 BFS 최단 빈 칸 탐색
 * - 4계층 머지·정제(normal / energy / cross / fuse / gen_fuse)
 * - 3단계 우선순위 연쇄 자동 머지 + 지연 XP 정산(pendingXp)
 * - 1:1 배타 의뢰 매칭(used Set)
 * - 잔여 시간 보존 오프라인 에너지 복원 & 초과 에너지 단조 보호
 */

import {
  CROSS_RECIPES,
  DROP_PROB,
  ENERGY_CONFIG,
  GENERATOR_LEVELS,
  XP_REWARDS,
  calcLevelFromXp,
  getBoardSpecForLevel,
  getItemMeta,
  getSceneCrossId,
  getSceneGeneratorIds,
  getSceneTreeKeys,
} from './config.js';
import { STORY_SCENES } from './story.js';

// ================== 1. 오프라인 에너지 복원 & 단조 보호 ==================

/**
 * 잔여 시간(초 단위 진행도)을 보존하며 오프라인 경과 에너지를 복원합니다.
 */
export function applyOfflineEnergyRegen(state, now = Date.now()) {
  if (!state) return 0;
  const maxE = ENERGY_CONFIG.max;
  if (state.energy >= maxE) {
    state.lastEnergyTs = now;
    return 0;
  }
  const lastTs = Number.isFinite(state.lastEnergyTs) ? state.lastEnergyTs : now;
  const delta = Math.max(0, now - lastTs);
  const gained = Math.floor(delta / ENERGY_CONFIG.regenMs);
  if (gained <= 0) return 0;

  const prev = state.energy;
  const next = Math.min(maxE, prev + gained);
  state.energy = next;

  if (next < maxE) {
    state.lastEnergyTs = lastTs + gained * ENERGY_CONFIG.regenMs;
  } else {
    state.lastEnergyTs = now;
  }
  return next - prev;
}

/**
 * 초과 에너지 감산 방지 (안티-버그 체크리스트 #6)
 * E_next = max(E, min(E_max + E_overcap, E + delta))
 */
export function addEnergySafely(state, delta) {
  const safeDelta = Math.max(0, Math.floor(delta || 0));
  const cap = ENERGY_CONFIG.max + ENERGY_CONFIG.overcap;
  const prev = state.energy;
  state.energy = Math.max(prev, Math.min(cap, prev + safeDelta));
  if (state.energy >= ENERGY_CONFIG.max) {
    state.lastEnergyTs = Date.now();
  }
  return state.energy - prev;
}

export function getNextEnergyCountdownMs(state, now = Date.now()) {
  if (state.energy >= ENERGY_CONFIG.max) return 0;
  const elapsed = Math.max(0, now - (state.lastEnergyTs || now));
  const rem = ENERGY_CONFIG.regenMs - (elapsed % ENERGY_CONFIG.regenMs);
  return rem === ENERGY_CONFIG.regenMs ? ENERGY_CONFIG.regenMs : rem;
}

// ================== 2. 8방향 BFS 최단 빈 칸 탐색 ==================

export function findNearestEmptyCell(board, originKey = '0,0') {
  const { rows, cols, cells } = board;
  const parts = String(originKey).split(',').map(Number);
  const sr = Math.min(rows - 1, Math.max(0, Number.isFinite(parts[0]) ? parts[0] : 0));
  const sc = Math.min(cols - 1, Math.max(0, Number.isFinite(parts[1]) ? parts[1] : 0));
  const startKey = `${sr},${sc}`;

  if (!cells[startKey]) return startKey;

  const visited = new Set([startKey]);
  const queue = [[sr, sc]];
  const dirs = [
    [-1, 0], [1, 0], [0, -1], [0, 1],     // 직교 4방향 우선
    [-1, -1], [-1, 1], [1, -1], [1, 1],   // 대각선 4방향 후순위
  ];

  while (queue.length > 0) {
    const [r, c] = queue.shift();
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const key = `${nr},${nc}`;
      if (visited.has(key)) continue;
      visited.add(key);
      if (!cells[key]) return key;
      queue.push([nr, nc]);
    }
  }
  return null;
}

/**
 * 보상 지급 안전 규칙: 빈 칸이 있으면 즉시 배치, 풀보드이면 giftQueue 대기열 적재
 */
export function grantBoardReward(state, cellObj, originKey = '0,0') {
  const emptyKey = findNearestEmptyCell(state.board, originKey);
  if (emptyKey) {
    state.board.cells[emptyKey] = { ...cellObj };
    markDiscovered(state, cellObj.id, false);
    return { placed: true, key: emptyKey };
  }
  state.giftQueue.push({ ...cellObj });
  return { placed: false, queued: true };
}

export function claimGiftFromQueue(state) {
  if (!state.giftQueue || state.giftQueue.length === 0) {
    return { ok: false, reason: 'empty_queue' };
  }
  const emptyKey = findNearestEmptyCell(state.board, '0,0');
  if (!emptyKey) {
    return { ok: false, reason: 'full' };
  }
  const item = state.giftQueue.shift();
  state.board.cells[emptyKey] = { ...item };
  markDiscovered(state, item.id, false);
  return { ok: true, key: emptyKey, item };
}

// ================== 3. 생성기 탭 스폰 & 업그레이드 ==================

function rollDropItem(treeKey, genLevel = 1) {
  if (Math.random() < DROP_PROB.energyChance) {
    return 'energy_1';
  }
  const spec = GENERATOR_LEVELS[Math.min(3, Math.max(1, genLevel || 1))];
  const weights = spec?.tierWeights || DROP_PROB.tierWeights;
  const r = Math.random();
  let acc = 0;
  for (const w of weights) {
    acc += w.prob;
    if (r <= acc) return `${treeKey}_${w.lv}`;
  }
  return `${treeKey}_1`;
}

export function activateGenerator(state, key, now = Date.now()) {
  const cell = state.board.cells[key];
  if (!cell) return { ok: false, reason: 'missing' };
  const meta = getItemMeta(cell.id);
  if (!meta || meta.kind !== 'generator') return { ok: false, reason: 'not_generator' };

  const genLv = Math.min(3, Math.max(1, cell.genLevel || 1));
  const spec = GENERATOR_LEVELS[genLv];

  // 1) 쿨타임 만료 확인
  if (cell.cooldownEnd && now >= cell.cooldownEnd) {
    cell.cooldownEnd = 0;
    cell.charges = spec.maxCharges;
  }

  // 2) 가드 검증 (쿨타임 -> 에너지 -> 빈 칸 순서 엄수)
  if (cell.cooldownEnd && now < cell.cooldownEnd) {
    return { ok: false, reason: 'cooldown', remainingMs: cell.cooldownEnd - now };
  }

  applyOfflineEnergyRegen(state, now);
  if (state.energy < ENERGY_CONFIG.costPerTap) {
    return { ok: false, reason: 'energy' };
  }

  const targetKey = findNearestEmptyCell(state.board, key);
  if (!targetKey) {
    return { ok: false, reason: 'full' };
  }

  // 3) 오프라인 타이머 기준점 설정 (만땅 상태에서 최초 소모 시 기록)
  if (state.energy >= ENERGY_CONFIG.max) {
    state.lastEnergyTs = now;
  }
  state.energy -= ENERGY_CONFIG.costPerTap;

  // 4) 충전량 차감 및 쿨타임 진입
  const curCharges = Number.isFinite(cell.charges) ? cell.charges : spec.maxCharges;
  cell.charges = Math.max(0, curCharges - 1);
  if (cell.charges <= 0) {
    cell.cooldownEnd = now + spec.cooldownMs;
  }

  // 5) 2단계 확률 스폰 배치 (생성기 레벨별 가중치 반영)
  const spawnId = rollDropItem(meta.tree, genLv);
  state.board.cells[targetKey] = { id: spawnId };
  markDiscovered(state, spawnId, false);

  return {
    ok: true,
    fromKey: key,
    toKey: targetKey,
    spawnId,
    chargesLeft: cell.charges,
    cooldownEnd: cell.cooldownEnd || 0,
  };
}

export function upgradeGenerator(state, key) {
  const cell = state.board.cells[key];
  if (!cell) return { ok: false, reason: 'missing' };
  const meta = getItemMeta(cell.id);
  if (!meta || meta.kind !== 'generator') return { ok: false, reason: 'not_generator' };

  const curLv = Math.min(3, Math.max(1, cell.genLevel || 1));
  const spec = GENERATOR_LEVELS[curLv];
  if (!spec.upgradeCost || curLv >= 3) {
    return { ok: false, reason: 'max_level' };
  }
  if (state.coins < spec.upgradeCost) {
    return { ok: false, reason: 'coins', cost: spec.upgradeCost };
  }

  state.coins -= spec.upgradeCost;
  const nextLv = curLv + 1;
  const nextSpec = GENERATOR_LEVELS[nextLv];
  cell.genLevel = nextLv;
  cell.charges = nextSpec.maxCharges;
  cell.cooldownEnd = 0;

  // 씬 전환 시에도 강화 단계 유지
  if (!state.genLevels) state.genLevels = { t1: 1, t2: 1 };
  if (meta.slotIndex === 1) state.genLevels.t1 = Math.max(state.genLevels.t1 || 1, nextLv);
  if (meta.slotIndex === 2) state.genLevels.t2 = Math.max(state.genLevels.t2 || 1, nextLv);

  return { ok: true, genLevel: nextLv, cost: spec.upgradeCost };
}

export function refreshGeneratorCooldowns(state, now = Date.now()) {
  let changed = false;
  for (const key of Object.keys(state.board.cells)) {
    const cell = state.board.cells[key];
    if (!cell || !cell.cooldownEnd) continue;
    if (now >= cell.cooldownEnd) {
      const spec = GENERATOR_LEVELS[Math.min(3, Math.max(1, cell.genLevel || 1))];
      cell.cooldownEnd = 0;
      cell.charges = spec.maxCharges;
      changed = true;
    }
  }
  return changed;
}

// ================== 4. 4계층 머지 판정 엔진 ==================

export function getMergeResult(idA, idB, playerLevel = 1) {
  if (!idA || !idB) return null;

  // 1) 동일 아이템 판정 (동일 그림 100% 합성 보장)
  if (idA === idB) {
    const meta = getItemMeta(idA);
    if (!meta) return null;

    if (meta.kind === 'item') {
      if (meta.lv < meta.maxLevel) {
        return { resultId: `${meta.tree}_${meta.lv + 1}`, type: 'normal' };
      }
      // 최고 단계 중복 -> 1개 유지 + 보너스 보상 정제
      return {
        resultId: idA,
        type: 'fuse',
        bonusCoins: Math.max(60, Math.round(meta.price * 0.6)),
        bonusEnergy: 35,
        bonusXp: 25,
      };
    }

    if (meta.kind === 'energy') {
      if (meta.lv < meta.maxLevel) {
        return { resultId: `energy_${meta.lv + 1}`, type: 'energy' };
      }
      return {
        resultId: idA,
        type: 'fuse',
        bonusCoins: 40,
        bonusEnergy: 100,
        bonusXp: 15,
      };
    }

    if (meta.kind === 'special') {
      // 특수 완성품(크로스 결실) 중복 -> 퀘스트용 1개 유지 + 대량 보너스
      return {
        resultId: idA,
        type: 'fuse',
        bonusCoins: 250,
        bonusEnergy: 80,
        bonusXp: 55,
      };
    }

    if (meta.kind === 'generator') {
      return {
        resultId: idA,
        type: 'gen_fuse',
        bonusCoins: 100,
        bonusEnergy: 30,
        bonusXp: 20,
      };
    }
  }

  // 2) 이종 아이템 크로스 머지 (양방향 대칭 매칭)
  for (const r of CROSS_RECIPES) {
    if ((r.a === idA && r.b === idB) || (r.a === idB && r.b === idA)) {
      return playerLevel >= r.minLevel
        ? { resultId: r.result, type: 'cross', recipe: r }
        : { locked: true, minLevel: r.minLevel, recipe: r };
    }
  }

  return null;
}

export function markDiscovered(state, itemId, isCross = false) {
  if (!itemId) return 0;
  if (!state.discovered.includes(itemId)) {
    state.discovered.push(itemId);
    return isCross ? XP_REWARDS.crossDiscover : XP_REWARDS.firstDiscover;
  }
  return 0;
}

function applyMergeTransition(state, fromKey, toKey, mergeRes, deferXp = false) {
  const dstCell = state.board.cells[toKey];
  delete state.board.cells[fromKey];

  let xpGain = 0;
  let coinGain = 0;
  let energyGain = 0;
  let newlyDiscovered = false;

  if (mergeRes.type === 'gen_fuse') {
    const curLv = Math.min(3, Math.max(1, dstCell.genLevel || 1));
    const nextLv = Math.min(3, curLv + 1);
    const spec = GENERATOR_LEVELS[nextLv];
    state.board.cells[toKey] = {
      ...dstCell,
      id: mergeRes.resultId,
      genLevel: nextLv,
      charges: spec.maxCharges,
      cooldownEnd: 0,
    };
    coinGain += mergeRes.bonusCoins || 0;
    energyGain += mergeRes.bonusEnergy || 0;
    xpGain += mergeRes.bonusXp || 0;
  } else {
    state.board.cells[toKey] = { id: mergeRes.resultId };
    if (mergeRes.type === 'normal' || mergeRes.type === 'energy') {
      xpGain += XP_REWARDS.normalMerge;
      const discXp = markDiscovered(state, mergeRes.resultId, false);
      if (discXp > 0) {
        xpGain += discXp;
        newlyDiscovered = true;
      }
    } else if (mergeRes.type === 'cross') {
      xpGain += XP_REWARDS.normalMerge + 10;
      const discXp = markDiscovered(state, mergeRes.resultId, true);
      if (discXp > 0) {
        xpGain += discXp;
        newlyDiscovered = true;
      }
      state.stats.totalCrossMerges += 1;
    } else if (mergeRes.type === 'fuse') {
      coinGain += mergeRes.bonusCoins || 0;
      energyGain += mergeRes.bonusEnergy || 0;
      xpGain += mergeRes.bonusXp || 0;
    }
  }

  state.stats.totalMerges += 1;
  if (coinGain > 0) state.coins += coinGain;
  if (energyGain > 0) addEnergySafely(state, energyGain);

  let levelUpInfo = null;
  if (!deferXp && xpGain > 0) {
    levelUpInfo = grantXp(state, xpGain);
  }

  return {
    type: mergeRes.type,
    resultId: mergeRes.resultId,
    xpGain,
    coinGain,
    energyGain,
    newlyDiscovered,
    levelUpInfo,
  };
}

/**
 * 드래그 드롭 처리: 빈 칸 이동 / 4계층 머지 / 불가 시 위치 스왑
 */
export function performDrop(state, fromKey, toKey) {
  if (!fromKey || !toKey || fromKey === toKey) {
    return { action: 'noop' };
  }
  const src = state.board.cells[fromKey];
  if (!src) return { action: 'noop' };

  const dst = state.board.cells[toKey];
  if (!dst) {
    state.board.cells[toKey] = src;
    delete state.board.cells[fromKey];
    return { action: 'move', fromKey, toKey, itemId: src.id };
  }

  const mergeRes = getMergeResult(src.id, dst.id, state.level);
  if (mergeRes) {
    if (mergeRes.locked) {
      return { action: 'locked', minLevel: mergeRes.minLevel };
    }
    const detail = applyMergeTransition(state, fromKey, toKey, mergeRes, false);
    return {
      action: 'merge',
      fromKey,
      toKey,
      ...detail,
    };
  }

  // 머지 불가 -> 안전 위치 스왑
  state.board.cells[toKey] = src;
  state.board.cells[fromKey] = dst;
  return { action: 'swap', fromKey, toKey };
}

/**
 * 에너지 아이템 수동 소비 (선택 후 사용)
 */
export function consumeEnergyItem(state, key) {
  const cell = state.board.cells[key];
  if (!cell) return { ok: false, reason: 'missing' };
  const meta = getItemMeta(cell.id);
  if (!meta || meta.kind !== 'energy') return { ok: false, reason: 'not_energy' };

  delete state.board.cells[key];
  const gained = addEnergySafely(state, meta.energyGain);
  return { ok: true, key, itemId: meta.id, gained, nominal: meta.energyGain };
}

/**
 * 일반 아이템 판매 (공간 확보용, 생성기·특수 결실은 보호)
 */
export function sellBoardItem(state, key) {
  const cell = state.board.cells[key];
  if (!cell) return { ok: false, reason: 'missing' };
  const meta = getItemMeta(cell.id);
  if (!meta) return { ok: false, reason: 'unknown' };
  if (meta.kind === 'generator' || meta.kind === 'special') {
    return { ok: false, reason: 'protected' };
  }
  const price = Math.max(4, Math.floor((meta.price || 10) * 0.5));
  delete state.board.cells[key];
  state.coins += price;
  return { ok: true, key, itemId: meta.id, coins: price };
}

// ================== 5. 3단계 우선순위 연쇄 자동 머지 (지연 XP 정산) ==================

export function autoMergeAll(state) {
  let pendingXp = 0;
  let totalCoins = 0;
  let totalEnergy = 0;
  let mergeCount = 0;
  let crossCount = 0;
  let fuseCount = 0;
  let maxResultLv = 1;
  const fxMap = new Map(); // 중복 셀 FX 제거

  let guard = 0;
  while (guard < 200) {
    guard += 1;
    const keys = Object.keys(state.board.cells).filter((k) => {
      const cell = state.board.cells[k];
      if (!cell) return false;
      const meta = getItemMeta(cell.id);
      return meta && meta.kind !== 'generator';
    });

    let pickPriority1 = null; // normal / energy
    let pickPriority2 = null; // cross
    let pickPriority3 = null; // fuse

    outer: for (let i = 0; i < keys.length; i++) {
      const kA = keys[i];
      const idA = state.board.cells[kA].id;
      for (let j = i + 1; j < keys.length; j++) {
        const kB = keys[j];
        const idB = state.board.cells[kB].id;
        const res = getMergeResult(idA, idB, state.level);
        if (!res || res.locked) continue;

        if (res.type === 'normal' || res.type === 'energy') {
          pickPriority1 = { fromKey: kB, toKey: kA, res };
          break outer; // 1순위 발견 시 즉시 선택
        }
        if (res.type === 'cross' && !pickPriority2) {
          pickPriority2 = { fromKey: kB, toKey: kA, res };
        }
        if (res.type === 'fuse' && !pickPriority3) {
          pickPriority3 = { fromKey: kB, toKey: kA, res };
        }
      }
    }

    const chosen = pickPriority1 || pickPriority2 || pickPriority3;
    if (!chosen) break;

    const detail = applyMergeTransition(state, chosen.fromKey, chosen.toKey, chosen.res, true);
    pendingXp += detail.xpGain;
    totalCoins += detail.coinGain;
    totalEnergy += detail.energyGain;
    mergeCount += 1;
    if (detail.type === 'cross') crossCount += 1;
    if (detail.type === 'fuse') fuseCount += 1;

    const meta = getItemMeta(detail.resultId);
    if (meta && meta.lv > maxResultLv) maxResultLv = meta.lv;

    fxMap.set(chosen.toKey, {
      key: chosen.toKey,
      resultId: detail.resultId,
      type: detail.type,
    });
  }

  // 루프 종료 후 누적 XP 일괄 정산 (보드 확장·레벨업 1회 안전 실행)
  let levelUpInfo = null;
  if (pendingXp > 0) {
    levelUpInfo = grantXp(state, pendingXp);
  }

  return {
    mergeCount,
    crossCount,
    fuseCount,
    pendingXp,
    totalCoins,
    totalEnergy,
    maxResultLv,
    fxTargets: Array.from(fxMap.values()),
    levelUpInfo,
  };
}

// ================== 6. XP 성장 · 보드 확장 · 1:1 배타 의뢰 매칭 ==================

export function grantXp(state, amount) {
  const safeAmt = Math.max(0, Math.floor(amount || 0));
  if (safeAmt <= 0) return null;

  const prevLevel = state.level;
  state.xp += safeAmt;
  const nextLevel = calcLevelFromXp(state.xp);

  if (nextLevel <= prevLevel) return null;

  state.level = nextLevel;
  const levelsGained = nextLevel - prevLevel;
  const bonusCoins = levelsGained * 30;
  const bonusEnergy = levelsGained * 35;
  state.coins += bonusCoins;
  addEnergySafely(state, bonusEnergy);

  const prevCols = state.board.cols;
  const prevRows = state.board.rows;
  const spec = getBoardSpecForLevel(nextLevel);
  state.board.cols = Math.max(prevCols, spec.cols);
  state.board.rows = Math.max(prevRows, spec.rows);
  const expanded = state.board.cols !== prevCols || state.board.rows !== prevRows;

  // 새로 해금된 일반 의뢰 슬롯 자동 충원
  ensureOrders(state);

  return {
    prevLevel,
    nextLevel,
    expanded,
    cols: state.board.cols,
    rows: state.board.rows,
    bonusCoins,
    bonusEnergy,
  };
}

/**
 * 다중 요구 아이템 1:1 배타 매칭 (안티-버그 체크리스트 #8: used Set)
 */
export function findMatchingBoardCells(cells, requires) {
  if (!requires || requires.length === 0) return null;
  const used = new Set();
  const matched = [];
  const keys = Object.keys(cells);

  for (const reqId of requires) {
    const found = keys.find((k) => !used.has(k) && cells[k] && cells[k].id === reqId);
    if (!found) return null;
    used.add(found);
    matched.push(found);
  }
  return matched;
}

function getActiveSceneForOrders(state) {
  if (state.freePlayMode) {
    const sc = STORY_SCENES.find((s) => s.id === state.freePlaySceneId) || STORY_SCENES[0];
    return sc;
  }
  const idx = Math.min(STORY_SCENES.length - 1, Math.max(0, state.currentSceneIndex || 0));
  return STORY_SCENES[idx];
}

let orderSeq = 1;

export function generateDynamicOrder(state, existingOrders = []) {
  const sc = getActiveSceneForOrders(state);
  const activeTrees = getSceneTreeKeys(sc.id);
  const lv = Math.max(1, state.level || 1);

  // 이미 보드에 떠 있는 의뢰와 중복되지 않도록 시그니처 수집
  const existingSigs = new Set(
    existingOrders
      .filter((o) => o && !o.isMainMission && Array.isArray(o.requires))
      .map((o) => o.requires.slice().sort().join('+'))
  );

  // 레벨에 비례해 의뢰 개수·요구 단계 난이도 상승 (다양한 트리·티어 조합)
  const pickRecipe = () => {
    let reqCount = 1;
    let tierPool = [2];
    if (lv === 1) {
      reqCount = 1;
      tierPool = [2, 2, 3];
    } else if (lv === 2) {
      reqCount = Math.random() < 0.5 ? 2 : 1;
      tierPool = [2, 2, 3];
    } else if (lv === 3) {
      reqCount = Math.random() < 0.7 ? 2 : 1;
      tierPool = [2, 3, 3];
    } else if (lv <= 5) {
      reqCount = Math.random() < 0.85 ? 2 : 3;
      tierPool = [2, 3, 3, 4];
    } else {
      reqCount = Math.random() < 0.55 ? 3 : 2;
      tierPool = [3, 3, 4, 4];
    }

    const reqs = [];
    for (let i = 0; i < reqCount; i++) {
      // 다중 요구 시 두 트리가 골고루 섞이도록 유도
      const treeKey =
        reqCount >= 2 && i === 1 && Math.random() < 0.65
          ? activeTrees.find((t) => !reqs[0]?.startsWith(t)) || activeTrees[1]
          : activeTrees[Math.floor(Math.random() * activeTrees.length)];
      const reqLv = tierPool[Math.floor(Math.random() * tierPool.length)];
      reqs.push(`${treeKey}_${reqLv}`);
    }
    return reqs;
  };

  let requires = pickRecipe();
  for (let attempt = 0; attempt < 14; attempt++) {
    const sig = requires.slice().sort().join('+');
    if (!existingSigs.has(sig)) break;
    requires = pickRecipe();
  }

  let sumReq = 0;
  for (const id of requires) {
    const m = getItemMeta(id);
    sumReq += m?.lv || 2;
  }

  return {
    id: `ord_${Date.now().toString(36)}_${orderSeq++}`,
    isMainMission: false,
    sceneId: sc.id,
    title: '황궁 조달 의뢰',
    requires,
    rewards: {
      xp: 40 + 14 * sumReq,
      coins: 25 + 18 * sumReq,
      energy: 12 + 3 * sumReq,
    },
  };
}

export function createMainMissionOrder(scene) {
  const crossId = getSceneCrossId(scene.id);
  return {
    id: `mission_${scene.id}`,
    isMainMission: true,
    sceneId: scene.id,
    title: `${scene.code} 핵심 결실`,
    requires: [crossId],
    rewards: {
      xp: 110,
      coins: 95,
      energy: 50,
    },
  };
}

export function ensureOrders(state) {
  const sc = getActiveSceneForOrders(state);
  const spec = getBoardSpecForLevel(state.level || 1);

  if (!Array.isArray(state.orders)) state.orders = [];

  // 스토리 모드에서는 항상 씬 메인 미션을 최상단에 고정
  let mainOrder = state.orders.find((o) => o.isMainMission && o.sceneId === sc.id);
  const rawNormals = state.orders.filter((o) => !o.isMainMission && o.sceneId === sc.id);

  // BUG-02 수정: 기존 세이브에 중복 일반 의뢰가 남아 있으면 고유 의뢰만 유지하고 나머지는 재추첨
  const seenNormalSigs = new Set();
  const normals = [];
  for (const ord of rawNormals) {
    const sig = (ord.requires || []).slice().sort().join('+');
    if (seenNormalSigs.has(sig)) continue;
    seenNormalSigs.add(sig);
    normals.push(ord);
  }

  if (!state.freePlayMode && !mainOrder) {
    mainOrder = createMainMissionOrder(sc);
  }

  // 무한 야사 모드에서는 크로스 결실 특별 의뢰도 1개 제공
  if (state.freePlayMode && !mainOrder) {
    mainOrder = {
      ...createMainMissionOrder(sc),
      title: `야사 비보 제작 (${sc.code})`,
    };
  }

  while (normals.length < spec.orderSlots) {
    normals.push(generateDynamicOrder(state, normals));
  }
  while (normals.length > spec.orderSlots) {
    normals.pop();
  }

  state.orders = mainOrder ? [mainOrder, ...normals] : normals;
}

export function deliverOrder(state, orderId) {
  const idx = state.orders.findIndex((o) => o.id === orderId);
  if (idx < 0) return { ok: false, reason: 'missing' };

  const order = state.orders[idx];
  const matchedKeys = findMatchingBoardCells(state.board.cells, order.requires);
  if (!matchedKeys) return { ok: false, reason: 'unmatched' };

  // 매칭된 정확한 셀만 제거
  for (const k of matchedKeys) {
    delete state.board.cells[k];
  }

  state.coins += order.rewards.coins;
  addEnergySafely(state, order.rewards.energy);
  const levelUpInfo = grantXp(state, order.rewards.xp);
  state.stats.ordersCompleted += 1;

  const wasMainMission = Boolean(order.isMainMission);

  if (wasMainMission && !state.freePlayMode) {
    // 스토리 메인 미션 완료 -> 클라이맥스 대사로 전환
    state.orders.splice(idx, 1);
    state.scenePhase = 'climax';
    if (!state.unlockedScenes.includes(order.sceneId)) {
      state.unlockedScenes.push(order.sceneId);
    }
  } else {
    // 일반 의뢰 또는 무한 야사 모드 특별 의뢰 -> 신규 의뢰로 교체
    state.orders.splice(idx, 1);
    ensureOrders(state);
  }

  return {
    ok: true,
    order,
    matchedKeys,
    wasMainMission,
    levelUpInfo,
  };
}

// ================== 7. 씬 전환 & 무한 야사 모드 보드 구성 ==================

export function setupSceneBoard(state, sceneIndex, options = {}) {
  const { resetPhase = 'intro', preserveEnergyItems = true } = options;
  const clampedIdx = Math.min(STORY_SCENES.length - 1, Math.max(0, sceneIndex));
  const scene = STORY_SCENES[clampedIdx];

  state.currentSceneIndex = clampedIdx;
  state.scenePhase = resetPhase;
  state.freePlayMode = false;

  const spec = getBoardSpecForLevel(state.level || 1);
  state.board.cols = Math.max(state.board.cols || spec.cols, spec.cols);
  state.board.rows = Math.max(state.board.rows || spec.rows, spec.rows);

  const newCells = {};
  let refundCoins = 0;

  // 이전 씬 아이템 정리 (에너지 아이템 보존, 잔여 일반 아이템은 소량 은자 환급)
  for (const [k, cell] of Object.entries(state.board.cells || {})) {
    const meta = getItemMeta(cell.id);
    if (!meta) continue;
    if (preserveEnergyItems && meta.kind === 'energy') {
      const [r, c] = k.split(',').map(Number);
      if (r >= 0 && r < state.board.rows && c >= 0 && c < state.board.cols) {
        newCells[k] = cell;
      }
    } else if (meta.kind === 'item') {
      refundCoins += Math.max(2, Math.floor(meta.price * 0.25));
    }
  }
  if (refundCoins > 0) state.coins += refundCoins;

  state.board.cells = newCells;

  // 현재 씬 전용 생성기 2종 배치
  const [gen1Id, gen2Id] = getSceneGeneratorIds(scene.id);
  const [t1Key, t2Key] = getSceneTreeKeys(scene.id);
  const gen1Lv = Math.min(3, Math.max(1, state.genLevels?.t1 || 1));
  const gen2Lv = Math.min(3, Math.max(1, state.genLevels?.t2 || 1));

  const placeSafe = (prefKey, cellObj) => {
    if (!state.board.cells[prefKey]) {
      state.board.cells[prefKey] = cellObj;
      markDiscovered(state, cellObj.id, false);
    } else {
      grantBoardReward(state, cellObj, prefKey);
    }
  };

  placeSafe('0,0', {
    id: gen1Id,
    genLevel: gen1Lv,
    charges: GENERATOR_LEVELS[gen1Lv].maxCharges,
    cooldownEnd: 0,
  });
  placeSafe(`0,${state.board.cols - 1}`, {
    id: gen2Id,
    genLevel: gen2Lv,
    charges: GENERATOR_LEVELS[gen2Lv].maxCharges,
    cooldownEnd: 0,
  });

  // 씬 진입 직후 바로 머지를 체험할 수 있도록 각 트리 Lv.1 스타터 2쌍 배치
  placeSafe('1,0', { id: `${t1Key}_1` });
  placeSafe('1,1', { id: `${t1Key}_1` });
  placeSafe(`1,${state.board.cols - 1}`, { id: `${t2Key}_1` });
  placeSafe(`1,${state.board.cols - 2}`, { id: `${t2Key}_1` });

  // 현재 씬 전용 메인 미션 + 일반 동적 의뢰 생성
  state.orders = [];
  ensureOrders(state);

  return { scene, refundCoins };
}

export function enterFreePlayMode(state, sceneId = '1_1') {
  const scene = STORY_SCENES.find((s) => s.id === sceneId) || STORY_SCENES[0];
  state.freePlayMode = true;
  state.freePlaySceneId = scene.id;
  state.scenePhase = 'merge';

  // 기존 생성기 교체 (보드 위 일반/에너지 아이템은 유지 가능하되, 씬 전환 시 깔끔하게 새 생성기 보장)
  const [gen1Id, gen2Id] = getSceneGeneratorIds(scene.id);
  const [t1Key, t2Key] = getSceneTreeKeys(scene.id);
  const gen1Lv = Math.min(3, Math.max(1, state.genLevels?.t1 || 1));
  const gen2Lv = Math.min(3, Math.max(1, state.genLevels?.t2 || 1));

  // 기존 생성기 제거 후 새 씬 생성기 2종 배치
  for (const [k, cell] of Object.entries(state.board.cells)) {
    const meta = getItemMeta(cell.id);
    if (meta && meta.kind === 'generator') {
      delete state.board.cells[k];
    }
  }

  const placeOrQueue = (prefKey, cellObj) => {
    if (!state.board.cells[prefKey]) {
      state.board.cells[prefKey] = cellObj;
    } else {
      grantBoardReward(state, cellObj, prefKey);
    }
  };

  placeOrQueue('0,0', {
    id: gen1Id,
    genLevel: gen1Lv,
    charges: GENERATOR_LEVELS[gen1Lv].maxCharges,
    cooldownEnd: 0,
  });
  placeOrQueue(`0,${state.board.cols - 1}`, {
    id: gen2Id,
    genLevel: gen2Lv,
    charges: GENERATOR_LEVELS[gen2Lv].maxCharges,
    cooldownEnd: 0,
  });

  // 빈 칸이 여유 있으면 스타터 1쌍 배치
  grantBoardReward(state, { id: `${t1Key}_1` }, '1,0');
  grantBoardReward(state, { id: `${t2Key}_1` }, `1,${state.board.cols - 1}`);

  state.orders = [];
  ensureOrders(state);
  return scene;
}

export function refillEnergyWithCoins(state) {
  if (state.coins < ENERGY_CONFIG.refillCostCoins) {
    return { ok: false, reason: 'coins', cost: ENERGY_CONFIG.refillCostCoins };
  }
  state.coins -= ENERGY_CONFIG.refillCostCoins;
  const gained = addEnergySafely(state, ENERGY_CONFIG.refillAmount);
  return { ok: true, cost: ENERGY_CONFIG.refillCostCoins, gained };
}
