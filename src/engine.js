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
  BOARD_PATTERNS,
  BUBBLE_CONFIG,
  CROSS_RECIPES,
  DROP_PROB,
  ENERGY_CONFIG,
  GENERATOR_LEVELS,
  INVENTORY_CONFIG,
  MAX_GENERATOR_LEVEL,
  MAX_PLAYER_LEVEL,
  XP_REWARDS,
  calcLevelFromXp,
  getActiveCrossPair,
  getActiveTreesForSceneAndLevel,
  getBoardSpecForLevel,
  getItemMeta,
  getMaxTierForLevel,
  getRequiredOrdersForScene,
  getRollingTreeWindow,
  getSceneCrossId,
  getTargetSceneIndexForLevel,
  getXpForLevel,
} from './config.js?v=20261209v13';
import { STORY_SCENES } from './story.js?v=20261209v13';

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

function rollDropItem(treeKey, genLevel = 1, maxTier = 8) {
  if (Math.random() < DROP_PROB.energyChance) {
    return 'energy_1';
  }
  const spec = GENERATOR_LEVELS[Math.min(MAX_GENERATOR_LEVEL, Math.max(1, genLevel || 1))];
  const weights = spec?.tierWeights || DROP_PROB.tierWeights;
  const r = Math.random();
  let acc = 0;
  for (const w of weights) {
    acc += w.prob;
    if (r <= acc) return `${treeKey}_${Math.min(maxTier, w.lv)}`;
  }
  return `${treeKey}_1`;
}

export function activateGenerator(state, key, now = Date.now()) {
  const cell = state.board.cells[key];
  if (!cell) return { ok: false, reason: 'missing' };
  const meta = getItemMeta(cell.id);
  if (!meta || meta.kind !== 'generator') return { ok: false, reason: 'not_generator' };

  const genLv = Math.min(MAX_GENERATOR_LEVEL, Math.max(1, cell.genLevel || 1));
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

  // 5) 2단계 확률 스폰 배치 (생성기 Lv.1~5 가중치 반영)
  const maxTier = state.sceneMaxTier || getMaxTierForLevel(state.level);
  const spawnId = rollDropItem(meta.tree, genLv, maxTier);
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

  const curLv = Math.min(MAX_GENERATOR_LEVEL, Math.max(1, cell.genLevel || 1));
  const spec = GENERATOR_LEVELS[curLv];
  if (!spec.upgradeCost || curLv >= MAX_GENERATOR_LEVEL) {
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

  // 씬 전환 시에도 트리별 강화 단계 유지
  if (!state.genLevels) state.genLevels = {};
  state.genLevels[meta.tree] = Math.max(state.genLevels[meta.tree] || 1, nextLv);

  return { ok: true, genLevel: nextLv, cost: spec.upgradeCost };
}

export function refreshGeneratorCooldowns(state, now = Date.now()) {
  let changed = false;
  for (const key of Object.keys(state.board.cells)) {
    const cell = state.board.cells[key];
    if (!cell || !cell.cooldownEnd) continue;
    if (now >= cell.cooldownEnd) {
      const spec = GENERATOR_LEVELS[Math.min(MAX_GENERATOR_LEVEL, Math.max(1, cell.genLevel || 1))];
      cell.cooldownEnd = 0;
      cell.charges = spec.maxCharges;
      changed = true;
    }
  }
  return changed;
}

// ================== 4. 4계층 머지 판정 엔진 ==================

export function getMergeResult(
  idA,
  idB,
  playerLevel = 1,
  sceneMaxTier = 4,
  activeSceneId = null,
  activeTrees = null
) {
  if (!idA || !idB || idA === 'bubble' || idB === 'bubble') return null;
  const maxTier = Math.max(4, Math.min(8, sceneMaxTier || 4));

  // 1) 동일 아이템 판정 (동일 그림 100% 합성 보장)
  if (idA === idB) {
    const meta = getItemMeta(idA);
    if (!meta) return null;

    if (meta.kind === 'item') {
      const capLv = Math.min(meta.maxLevel, maxTier);
      if (meta.lv < capLv) {
        return { resultId: `${meta.tree}_${meta.lv + 1}`, type: 'normal' };
      }
      // 현재 씬의 최고 단계 중복 -> 1개 유지 + 보너스 보상 정제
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

  // 2) 동적 활성 트리 크로스 머지: 서로 다른 활성 트리 2종의 최고 단계(maxTier) 합성 -> 현재 씬 핵심 결실
  const metaA = getItemMeta(idA);
  const metaB = getItemMeta(idB);
  if (
    activeSceneId &&
    metaA &&
    metaB &&
    metaA.kind === 'item' &&
    metaB.kind === 'item' &&
    metaA.tree !== metaB.tree &&
    metaA.lv === maxTier &&
    metaB.lv === maxTier
  ) {
    const activeOk =
      !Array.isArray(activeTrees) ||
      activeTrees.length < 2 ||
      (activeTrees.includes(metaA.tree) && activeTrees.includes(metaB.tree));
    const crossId = getSceneCrossId(activeSceneId);
    if (activeOk && getItemMeta(crossId)) {
      return {
        resultId: crossId,
        type: 'cross',
        recipe: {
          sceneId: activeSceneId,
          requiredTier: maxTier,
          a: idA,
          b: idB,
          result: crossId,
          name: getItemMeta(crossId).name,
        },
      };
    }
  }

  // 3) 레거시 정적 크로스 레시피 폴백
  for (const r of CROSS_RECIPES) {
    if (r.requiredTier && r.requiredTier !== maxTier) continue;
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
  const wasSealed = Boolean(dstCell?.sealed);
  delete state.board.cells[fromKey];

  let xpGain = wasSealed ? 15 : 0;
  let coinGain = 0;
  let energyGain = 0;
  let newlyDiscovered = false;

  if (mergeRes.type === 'gen_fuse') {
    const curLv = Math.min(MAX_GENERATOR_LEVEL, Math.max(1, dstCell.genLevel || 1));
    const nextLv = Math.min(MAX_GENERATOR_LEVEL, curLv + 1);
    const spec = GENERATOR_LEVELS[nextLv];
    state.board.cells[toKey] = {
      ...dstCell,
      id: mergeRes.resultId,
      sealed: false,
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

  // 고단계 일반 머지 보너스: 황금 버블 생성 (어전 결전형 보드에서는 확률 38%로 상향)
  let bubbleKey = null;
  if (!deferXp && mergeRes.type === 'normal') {
    const resMeta = getItemMeta(mergeRes.resultId);
    const bubbleChance =
      state.boardPattern === 'imperial_boss' ? 0.38 : BUBBLE_CONFIG.spawnChance;
    if (resMeta && resMeta.lv >= BUBBLE_CONFIG.minLv && Math.random() < bubbleChance) {
      const emptyKey = findNearestEmptyCell(state.board, toKey);
      if (emptyKey) {
        const now = Date.now();
        state.board.cells[emptyKey] = {
          id: 'bubble',
          targetId: mergeRes.resultId,
          expiresAt: now + BUBBLE_CONFIG.durationMs,
          costCoins: Math.max(25, Math.min(260, Math.round(resMeta.price * 0.55))),
        };
        bubbleKey = emptyKey;
      }
    }
  }

  return {
    type: mergeRes.type,
    resultId: mergeRes.resultId,
    xpGain,
    coinGain,
    energyGain,
    newlyDiscovered,
    unsealed: wasSealed,
    bubbleKey,
    levelUpInfo,
  };
}

/**
 * 드래그 드롭 처리: 빈 칸 이동 / 봉인 해제 포함 4계층 머지 / 불가 시 위치 스왑
 */
export function performDrop(state, fromKey, toKey) {
  if (!fromKey || !toKey || fromKey === toKey) {
    return { action: 'noop' };
  }
  const src = state.board.cells[fromKey];
  if (!src || src.sealed || src.id === 'bubble') return { action: 'noop' };

  const dst = state.board.cells[toKey];
  if (!dst) {
    state.board.cells[toKey] = src;
    delete state.board.cells[fromKey];
    return { action: 'move', fromKey, toKey, itemId: src.id };
  }

  if (dst.id === 'bubble') {
    return { action: 'noop' };
  }

  const maxTier = state.sceneMaxTier || getMaxTierForLevel(state.level);
  const curScene = getActiveSceneForOrders(state);
  const mergeRes = getMergeResult(
    src.id,
    dst.id,
    state.level,
    maxTier,
    curScene.id,
    state.activeTrees
  );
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

  // 봉인된 칸은 머지가 불가능하면 스왑 불가
  if (dst.sealed) {
    return { action: 'sealed_blocked' };
  }

  // 머지 불가 -> 안전 위치 스왑
  state.board.cells[toKey] = src;
  state.board.cells[fromKey] = dst;
  return { action: 'swap', fromKey, toKey };
}

// ================== 황금 버블 & 황실 보관 창고 액션 ==================

export function buyBubble(state, key) {
  const cell = state.board.cells[key];
  if (!cell || cell.id !== 'bubble') return { ok: false, reason: 'missing' };
  const cost = Math.max(10, cell.costCoins || 30);
  if (state.coins < cost) return { ok: false, reason: 'coins', cost };
  state.coins -= cost;
  state.board.cells[key] = { id: cell.targetId };
  markDiscovered(state, cell.targetId, false);
  return { ok: true, key, itemId: cell.targetId, cost };
}

export function popBubble(state, key) {
  const cell = state.board.cells[key];
  if (!cell || cell.id !== 'bubble') return { ok: false, reason: 'missing' };
  delete state.board.cells[key];
  state.coins += BUBBLE_CONFIG.popRewardCoins;
  return { ok: true, key, coins: BUBBLE_CONFIG.popRewardCoins };
}

export function tickBubbles(state, now = Date.now()) {
  const poppedKeys = [];
  for (const [k, cell] of Object.entries(state.board.cells)) {
    if (cell && cell.id === 'bubble' && cell.expiresAt && now >= cell.expiresAt) {
      delete state.board.cells[k];
      state.coins += BUBBLE_CONFIG.popRewardCoins;
      poppedKeys.push(k);
    }
  }
  return { poppedKeys, coins: poppedKeys.length * BUBBLE_CONFIG.popRewardCoins };
}

export function storeInInventory(state, key) {
  const cell = state.board.cells[key];
  if (!cell || cell.sealed || cell.id === 'bubble') return { ok: false, reason: 'invalid' };
  const meta = getItemMeta(cell.id);
  if (!meta || meta.kind === 'generator') return { ok: false, reason: 'protected' };

  if (!Array.isArray(state.inventory)) state.inventory = [];
  const cap = state.inventoryCapacity || INVENTORY_CONFIG.initialCapacity;
  if (state.inventory.length >= cap) return { ok: false, reason: 'full_inventory', cap };

  delete state.board.cells[key];
  state.inventory.push({ id: cell.id });
  return { ok: true, key, itemId: cell.id };
}

export function retrieveFromInventory(state, index) {
  if (!Array.isArray(state.inventory) || index < 0 || index >= state.inventory.length) {
    return { ok: false, reason: 'missing' };
  }
  const emptyKey = findNearestEmptyCell(state.board, '0,0');
  if (!emptyKey) return { ok: false, reason: 'full_board' };
  const [item] = state.inventory.splice(index, 1);
  state.board.cells[emptyKey] = { id: item.id };
  return { ok: true, key: emptyKey, item };
}

export function expandInventory(state) {
  const curCap = state.inventoryCapacity || INVENTORY_CONFIG.initialCapacity;
  if (curCap >= INVENTORY_CONFIG.maxCapacity) return { ok: false, reason: 'max' };
  const costIdx = Math.max(0, curCap - INVENTORY_CONFIG.initialCapacity);
  const cost = INVENTORY_CONFIG.expandCosts[costIdx] ?? 350;
  if (state.coins < cost) return { ok: false, reason: 'coins', cost };
  state.coins -= cost;
  state.inventoryCapacity = curCap + 1;
  return { ok: true, capacity: state.inventoryCapacity, cost };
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
  let unsealedCount = 0;
  let maxResultLv = 1;
  const fxMap = new Map(); // 중복 셀 FX 제거

  const maxTier = state.sceneMaxTier || getMaxTierForLevel(state.level);
  const protectOrders = state.settings?.protectOrderItems !== false;

  // 현재 활성 의뢰가 요구 중인 아이템 셀을 1:1(used Set)로 보호 예약
  const computeProtectedKeys = () => {
    const locked = new Set();
    if (!protectOrders || !Array.isArray(state.orders)) return locked;
    const keys = Object.keys(state.board.cells);
    for (const ord of state.orders) {
      for (const reqId of ord.requires || []) {
        const found = keys.find(
          (k) =>
            !locked.has(k) &&
            state.board.cells[k] &&
            !state.board.cells[k].sealed &&
            state.board.cells[k].id === reqId
        );
        if (found) locked.add(found);
      }
    }
    return locked;
  };

  let guard = 0;
  while (guard < 200) {
    guard += 1;
    const protectedKeys = computeProtectedKeys();
    const keys = Object.keys(state.board.cells).filter((k) => {
      const cell = state.board.cells[k];
      if (!cell || cell.id === 'bubble') return false;
      if (protectedKeys.has(k)) return false;
      const meta = getItemMeta(cell.id);
      return meta && meta.kind !== 'generator';
    });

    let pickPriority1 = null; // normal / energy
    let pickPriority2 = null; // cross
    let pickPriority3 = null; // fuse

    outer: for (let i = 0; i < keys.length; i++) {
      const kA = keys[i];
      const cellA = state.board.cells[kA];
      for (let j = i + 1; j < keys.length; j++) {
        const kB = keys[j];
        const cellB = state.board.cells[kB];
        // 둘 다 봉인된 칸이면 합칠 수 없음
        if (cellA.sealed && cellB.sealed) continue;

        const curScene = getActiveSceneForOrders(state);
        const res = getMergeResult(
          cellA.id,
          cellB.id,
          state.level,
          maxTier,
          curScene.id,
          state.activeTrees
        );
        if (!res || res.locked) continue;

        // 봉인된 칸이 있다면 봉인 칸을 대상(toKey)으로 삼아 봉인 해제
        const fromKey = cellA.sealed ? kB : kB;
        const toKey = cellA.sealed ? kA : cellB.sealed ? kB : kA;
        const realFrom = toKey === kB ? kA : fromKey;

        if (res.type === 'normal' || res.type === 'energy') {
          pickPriority1 = { fromKey: realFrom, toKey, res };
          break outer; // 1순위 발견 시 즉시 선택
        }
        if (res.type === 'cross' && !pickPriority2) {
          pickPriority2 = { fromKey: realFrom, toKey, res };
        }
        if (res.type === 'fuse' && !pickPriority3) {
          pickPriority3 = { fromKey: realFrom, toKey, res };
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
    if (detail.unsealed) unsealedCount += 1;

    const meta = getItemMeta(detail.resultId);
    if (meta && meta.lv > maxResultLv) maxResultLv = meta.lv;

    fxMap.set(chosen.toKey, {
      key: chosen.toKey,
      resultId: detail.resultId,
      type: detail.type,
      unsealed: detail.unsealed,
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
    unsealedCount,
    pendingXp,
    totalCoins,
    totalEnergy,
    maxResultLv,
    fxTargets: Array.from(fxMap.values()),
    levelUpInfo,
  };
}

// ================== 6. XP 성장 · 보드 확장 · 1:1 배타 의뢰 매칭 ==================

/**
 * Travel Town식 롤링 은퇴(Rolling Retirement) 동기화 엔진
 * - 현재 씬 & 레벨의 슬라이딩 윈도우(2~6종)를 기준으로:
 *   1) 윈도우에서 밀려난 구형 생성기를 보드/대기함에서 은퇴 처리 (state.retiredTrees에 기록)
 *   2) 은퇴 트리의 잔여 보드 아이템·봉인 타일·버블을 50% 은자로 깔끔히 환급 정리
 *   3) 새로 해금된 트리의 생성기를 상단 1행(빈 자리 우선)에 배치
 *   4) 은퇴 트리를 요구하는 구형 의뢰를 즉시 새 활성 트리 의뢰로 교체
 */
export function applyRollingTreeProgression(state, options = {}) {
  const { resetRetiredList = false } = options;
  const sc = getActiveSceneForOrders(state);
  const lv = Math.max(1, state.level || 1);
  const win = getRollingTreeWindow(sc.id, lv);
  const nextActive = win.active;
  const nextActiveSet = new Set(nextActive);
  const prevActive = Array.isArray(state.activeTrees) ? [...state.activeTrees] : [];

  if (!Array.isArray(state.retiredTrees) || resetRetiredList) {
    state.retiredTrees = [...win.retired];
  } else {
    for (const rk of win.retired) {
      if (!state.retiredTrees.includes(rk) && !nextActiveSet.has(rk)) {
        state.retiredTrees.push(rk);
      }
    }
    // 혹시 순환(Lv.20+)으로 다시 복귀한 트리는 은퇴 목록에서 제외
    state.retiredTrees = state.retiredTrees.filter((k) => !nextActiveSet.has(k));
  }

  const newlyUnlockedTrees = nextActive.filter((k) => !prevActive.includes(k));
  const retiredThisStep = prevActive.filter((k) => !nextActiveSet.has(k));

  let refundCoins = 0;
  const freedGenCoords = [];

  // 1) 보드 위 은퇴 생성기·은퇴 아이템·은퇴 버블 정리 (은자 50% 안전 환급)
  for (const [k, cell] of Object.entries(state.board.cells)) {
    if (!cell) continue;
    if (cell.id === 'bubble') {
      const tMeta = getItemMeta(cell.targetId);
      if (tMeta && tMeta.kind === 'item' && !nextActiveSet.has(tMeta.tree)) {
        delete state.board.cells[k];
        refundCoins += BUBBLE_CONFIG.popRewardCoins;
      }
      continue;
    }

    const meta = getItemMeta(cell.id);
    if (!meta) continue;
    if (meta.kind === 'generator' && !nextActiveSet.has(meta.tree)) {
      delete state.board.cells[k];
      freedGenCoords.push(k);
      if (!retiredThisStep.includes(meta.tree)) {
        retiredThisStep.push(meta.tree);
      }
    } else if (meta.kind === 'item' && !nextActiveSet.has(meta.tree)) {
      delete state.board.cells[k];
      refundCoins += Math.max(4, Math.floor((meta.price || 10) * 0.5));
    }
  }

  if (refundCoins > 0) {
    state.coins += refundCoins;
  }

  // 2) 수령 대기함(giftQueue)에 남아있는 은퇴 생성기 제거 (은퇴 생성기 재등장 방지)
  if (Array.isArray(state.giftQueue) && state.giftQueue.length > 0) {
    state.giftQueue = state.giftQueue.filter((item) => {
      const m = getItemMeta(item?.id);
      if (m && m.kind === 'generator' && !nextActiveSet.has(m.tree)) return false;
      return true;
    });
  }

  // 3) 현재 활성 트리(nextActive) 생성기가 보드에 정확히 1개씩 존재하도록 보장
  const existingGenTrees = new Set();
  for (const cell of Object.values(state.board.cells)) {
    const m = getItemMeta(cell?.id);
    if (m && m.kind === 'generator' && nextActiveSet.has(m.tree)) {
      existingGenTrees.add(m.tree);
    }
  }

  const cols = state.board.cols;
  nextActive.forEach((tKey, idx) => {
    if (existingGenTrees.has(tKey)) return;
    const gLv = Math.min(MAX_GENERATOR_LEVEL, Math.max(1, state.genLevels?.[tKey] || 1));
    const genObj = {
      id: `gen_${tKey}`,
      genLevel: gLv,
      charges: GENERATOR_LEVELS[gLv].maxCharges,
      cooldownEnd: 0,
    };

    // 은퇴로 비워진 생성기 자리를 우선 재사용, 없으면 상단 1행 빈 자리 -> BFS
    const preferredCoord =
      freedGenCoords.length > 0
        ? freedGenCoords.shift()
        : nextActive.length === 2
          ? idx === 0
            ? '0,0'
            : `0,${cols - 1}`
          : `0,${Math.min(cols - 1, idx)}`;

    if (!state.board.cells[preferredCoord]) {
      state.board.cells[preferredCoord] = genObj;
      markDiscovered(state, genObj.id, false);
    } else {
      grantBoardReward(state, genObj, preferredCoord);
    }
  });

  state.activeTrees = [...nextActive];
  // 씬 진행 중 목표 단계가 갑자기 상승해 제작 중이던 결실이 깨지지 않도록 현재 씬 maxTier는 씬 전환 시 갱신
  if (!state.sceneMaxTier) {
    state.sceneMaxTier = getMaxTierForLevel(lv);
  }

  // 4) 은퇴 트리를 요구하는 구형 의뢰 제거 후, 신규 해금 트리 우선으로 의뢰 재충원
  ensureOrders(state, { preferTrees: newlyUnlockedTrees });

  return {
    activeTrees: [...nextActive],
    newlyUnlockedTrees,
    retiredTrees: retiredThisStep,
    refundCoins,
  };
}

export function grantXp(state, amount, options = {}) {
  const { suppressStoryTrigger = false } = options;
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
  state.board.cols = Math.min(6, Math.max(prevCols, spec.cols));
  state.board.rows = Math.min(8, Math.max(prevRows, spec.rows));
  const expanded = state.board.cols !== prevCols || state.board.rows !== prevRows;

  // Travel Town식 롤링 은퇴: 매 레벨업마다 신규 트리 1종 합류 & 가장 오래된 트리 자동 은퇴!
  const roll = applyRollingTreeProgression(state);

  // [핵심 버그 수정] 레벨업과 스토리 진행 1:1 연동:
  // 결실을 제작하지 않더라도 레벨이 다음 씬 해금 기준에 도달하면 자동으로 클라이맥스 -> 다음 씬 도입부 개막!
  let storyAdvance = null;
  if (!suppressStoryTrigger && !state.freePlayMode && state.scenePhase === 'merge') {
    const curIdx = Math.min(STORY_SCENES.length - 1, Math.max(0, state.currentSceneIndex || 0));
    const targetIdx = getTargetSceneIndexForLevel(nextLevel);
    const hitMaxEnding = nextLevel >= MAX_PLAYER_LEVEL && curIdx === STORY_SCENES.length - 1;

    if (targetIdx > curIdx || hitMaxEnding) {
      const curScene = STORY_SCENES[curIdx];
      const nextSceneIdx = hitMaxEnding ? STORY_SCENES.length : targetIdx;
      // 건너뛴 중간 씬이 있다면 서고 누락 방지를 위해 자동 해금 기록
      for (let i = curIdx; i < Math.min(nextSceneIdx, STORY_SCENES.length); i++) {
        const sid = STORY_SCENES[i].id;
        if (!state.unlockedScenes.includes(sid)) {
          state.unlockedScenes.push(sid);
        }
      }
      state.scenePhase = 'climax';
      state.pendingSceneIndex = nextSceneIdx;
      storyAdvance = {
        fromScene: curScene,
        toScene: nextSceneIdx < STORY_SCENES.length ? STORY_SCENES[nextSceneIdx] : null,
        isFinale: hitMaxEnding,
      };
    }
  }

  return {
    prevLevel,
    nextLevel,
    expanded,
    cols: state.board.cols,
    rows: state.board.rows,
    bonusCoins,
    bonusEnergy,
    newlyUnlockedTrees: roll.newlyUnlockedTrees,
    retiredTrees: roll.retiredTrees,
    refundCoins: roll.refundCoins,
    storyAdvance,
  };
}

/**
 * 테스트용 레벨 즉시 전환 (Lv.1~100 지원: 해당 레벨에 대응하는 챕터·씬·서고·보드 기믹·롤링 은퇴 100% 연동)
 */
export function setPlayerLevelForTest(state, targetLevel) {
  const targetLv = Math.min(MAX_PLAYER_LEVEL, Math.max(1, Math.floor(Number(targetLevel) || 1)));
  const targetXp = getXpForLevel(targetLv);
  const spec = getBoardSpecForLevel(targetLv);
  const matchedSceneIdx = getTargetSceneIndexForLevel(targetLv);

  state.xp = targetXp;
  state.level = targetLv;
  state.board.cols = spec.cols;
  state.board.rows = spec.rows;
  state.pendingSceneIndex = null;

  // 서고 해금 상태도 현재 도달 씬 이전까지 정확히 동기화
  state.unlockedScenes = STORY_SCENES.slice(0, matchedSceneIdx).map((s) => s.id);

  const res = setupSceneBoard(state, matchedSceneIdx, {
    resetPhase: 'merge',
    preserveEnergyItems: true,
    preserveActiveItems: false,
  });
  return {
    ...res,
    level: targetLv,
    activeTrees: [...state.activeTrees],
    retiredTrees: [...(state.retiredTrees || [])],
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
    // 봉인된 칸이나 버블은 의뢰 납품 대상에서 제외
    const found = keys.find(
      (k) => !used.has(k) && cells[k] && !cells[k].sealed && cells[k].id === reqId
    );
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

export function generateDynamicOrder(state, existingOrders = [], options = {}) {
  const sc = getActiveSceneForOrders(state);
  const lv = Math.max(1, state.level || 1);
  // 현재 보드에서 활성화된 모든 마스터 트리(2~6종)에서 골고루 복합 의뢰 출제!
  const activeTrees =
    Array.isArray(state.activeTrees) && state.activeTrees.length >= 2
      ? state.activeTrees
      : getActiveTreesForSceneAndLevel(sc.id, lv);
  const preferTrees = Array.isArray(options.preferTrees)
    ? options.preferTrees.filter((t) => activeTrees.includes(t))
    : [];

  // 이미 보드에 떠 있는 의뢰와 중복되지 않도록 시그니처 수집
  const existingSigs = new Set(
    existingOrders
      .filter((o) => o && !o.isMainMission && Array.isArray(o.requires))
      .map((o) => o.requires.slice().sort().join('+'))
  );

  // 레벨 및 씬 최대 단계(4/6/7/8)에 비례해 의뢰 개수·요구 단계 난이도 상승
  const maxTier = Math.max(4, Math.min(8, state.sceneMaxTier || getMaxTierForLevel(lv)));
  const pickRecipe = () => {
    let reqCount = 1;
    let tierPool = [2];
    if (lv === 1) {
      reqCount = 1;
      tierPool = [2, 2, 3];
    } else if (lv === 2) {
      reqCount = Math.random() < 0.5 ? 2 : 1;
      tierPool = [2, 2, 3];
    } else if (lv <= 5) {
      reqCount = Math.random() < 0.78 ? 2 : 1;
      tierPool = [2, 3, 3, Math.min(maxTier, 4)];
    } else if (lv <= 10) {
      reqCount = Math.random() < 0.75 ? 2 : 3;
      tierPool = [3, 4, 4, 5, Math.min(maxTier, 5)];
    } else if (lv <= 20) {
      reqCount = Math.random() < 0.6 ? 2 : 3;
      tierPool = [4, 5, 5, 6, Math.min(maxTier, 6)];
    } else if (lv <= 70) {
      reqCount = Math.random() < 0.4 ? 2 : 3;
      tierPool = [5, 6, 6, 7, Math.min(maxTier, 7)];
    } else {
      // Lv.71~100 대서사 구간: 3~4종 복합 황실 특명 출제
      reqCount = Math.random() < 0.45 ? 4 : 3;
      tierPool = [5, 6, 7, 7, Math.min(maxTier, 8)];
    }

    const reqs = [];
    const pickedTrees = new Set();
    for (let i = 0; i < reqCount; i++) {
      // 신규 해금 트리가 있으면 첫 슬롯에 우선 배정하여 새 트리 체감을 높임
      let treeKey;
      if (i === 0 && preferTrees.length > 0 && Math.random() < 0.75) {
        treeKey = preferTrees[Math.floor(Math.random() * preferTrees.length)];
      } else {
        const unseen = activeTrees.filter((t) => !pickedTrees.has(t));
        const poolChoice = unseen.length > 0 && Math.random() < 0.85 ? unseen : activeTrees;
        treeKey = poolChoice[Math.floor(Math.random() * poolChoice.length)];
      }
      pickedTrees.add(treeKey);
      const reqLv = Math.min(maxTier, tierPool[Math.floor(Math.random() * tierPool.length)]);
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
  const isBoss = scene.boardPattern === 'imperial_boss';
  const mult = isBoss ? 1.5 : 1;
  return {
    id: `mission_${scene.id}`,
    isMainMission: true,
    sceneId: scene.id,
    title: `${scene.code} 핵심 결실`,
    requires: [crossId],
    rewards: {
      xp: Math.round(120 * mult),
      coins: Math.round(110 * mult),
      energy: Math.round(55 * mult),
    },
  };
}

export function ensureOrders(state, options = {}) {
  const sc = getActiveSceneForOrders(state);
  const lv = state.level || 1;
  const spec = getBoardSpecForLevel(lv);
  const maxTier = Math.max(4, Math.min(8, state.sceneMaxTier || getMaxTierForLevel(lv)));
  const activeSet = new Set(
    Array.isArray(state.activeTrees) && state.activeTrees.length >= 2
      ? state.activeTrees
      : getActiveTreesForSceneAndLevel(sc.id, lv)
  );

  if (!Array.isArray(state.orders)) state.orders = [];

  // 스토리 모드에서는 항상 씬 메인 미션을 최상단에 고정
  let mainOrder = state.orders.find((o) => o.isMainMission && o.sceneId === sc.id);
  const rawNormals = state.orders.filter((o) => !o.isMainMission && o.sceneId === sc.id);

  // 은퇴한 트리 또는 현재 최대 단계를 초과하는 불가능 의뢰 + 중복 의뢰 즉시 정리
  const seenNormalSigs = new Set();
  const normals = [];
  for (const ord of rawNormals) {
    const reqs = Array.isArray(ord.requires) ? ord.requires : [];
    const isValid =
      reqs.length > 0 &&
      reqs.every((id) => {
        const m = getItemMeta(id);
        return m && m.kind === 'item' && activeSet.has(m.tree) && m.lv <= maxTier;
      });
    if (!isValid) continue;
    const sig = reqs.slice().sort().join('+');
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
    normals.push(generateDynamicOrder(state, normals, options));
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
  const wasMainMission = Boolean(order.isMainMission);

  // 씬 통과 2중 게이트: 필수 일반 의뢰 완료 전에는 핵심 결실 납품 잠금
  if (wasMainMission && !state.freePlayMode) {
    const reqCnt = state.sceneOrdersRequired || 3;
    const doneCnt = state.sceneOrdersDone || 0;
    if (doneCnt < reqCnt) {
      return { ok: false, reason: 'orders_required', done: doneCnt, required: reqCnt };
    }
  }

  const matchedKeys = findMatchingBoardCells(state.board.cells, order.requires);
  if (!matchedKeys) return { ok: false, reason: 'unmatched' };

  // 매칭된 정확한 셀만 제거
  for (const k of matchedKeys) {
    delete state.board.cells[k];
  }

  state.coins += order.rewards.coins;
  addEnergySafely(state, order.rewards.energy);
  state.stats.ordersCompleted += 1;

  // 일반 의뢰 완료 시 현재 씬 필수 의뢰 카운트 먼저 증가 (레벨업 스토리 트리거와 일관성 유지)
  if (!wasMainMission && !state.freePlayMode) {
    state.sceneOrdersDone = (state.sceneOrdersDone || 0) + 1;
  }

  const levelUpInfo = grantXp(state, order.rewards.xp, {
    suppressStoryTrigger: wasMainMission,
  });

  if (wasMainMission && !state.freePlayMode) {
    // 스토리 메인 미션 완료 -> 클라이맥스 대사로 전환
    state.orders.splice(idx, 1);
    state.scenePhase = 'climax';
    state.pendingSceneIndex = Math.min(STORY_SCENES.length, (state.currentSceneIndex || 0) + 1);
    if (!state.unlockedScenes.includes(order.sceneId)) {
      state.unlockedScenes.push(order.sceneId);
    }
  } else {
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
  const { resetPhase = 'intro', preserveEnergyItems = true, preserveActiveItems = false } = options;
  const clampedIdx = Math.min(STORY_SCENES.length - 1, Math.max(0, sceneIndex));
  const scene = STORY_SCENES[clampedIdx];

  state.currentSceneIndex = clampedIdx;
  state.scenePhase = resetPhase;
  state.freePlayMode = false;
  state.pendingSceneIndex = null;
  state.sceneMaxTier = getMaxTierForLevel(state.level || 1);
  state.sceneOrdersRequired = getRequiredOrdersForScene(scene.chapter, state.level || 1);
  state.sceneOrdersDone = 0;
  const patternId = BOARD_PATTERNS[scene.boardPattern] ? scene.boardPattern : 'standard';
  state.boardPattern = patternId;

  const spec = getBoardSpecForLevel(state.level || 1);
  state.board.cols = Math.min(6, Math.max(state.board.cols || spec.cols, spec.cols));
  state.board.rows = Math.min(8, Math.max(state.board.rows || spec.rows, spec.rows));

  // 새 씬의 활성 트리 윈도우 선계산 (보존할 활성 아이템 판별용)
  const win = getRollingTreeWindow(scene.id, state.level || 1);
  const activeTrees = win.active;
  const activeSet = new Set(activeTrees);
  const nextCrossId = getSceneCrossId(scene.id);

  const newCells = {};
  let refundCoins = 0;

  // 이전 씬 아이템 정리:
  // - 에너지 아이템 보존
  // - preserveActiveItems=true일 때는 새 씬 활성 트리 아이템 및 이미 만든 핵심 결실(새 씬 결실로 승계)도 손실 없이 보존!
  // - 은퇴한 트리 잔여 아이템만 50% 은자로 안전 환급
  for (const [k, cell] of Object.entries(state.board.cells || {})) {
    if (!cell) continue;
    const meta = getItemMeta(cell.id);
    if (!meta) continue;
    const [r, c] = k.split(',').map(Number);
    const inBounds = r >= 0 && r < state.board.rows && c >= 0 && c < state.board.cols;

    if (preserveEnergyItems && meta.kind === 'energy' && inBounds) {
      newCells[k] = cell;
    } else if (preserveActiveItems && meta.kind === 'special' && inBounds && getItemMeta(nextCrossId)) {
      newCells[k] = { id: nextCrossId };
    } else if (preserveActiveItems && meta.kind === 'item' && !cell.sealed && activeSet.has(meta.tree) && inBounds) {
      newCells[k] = { id: cell.id };
    } else if (meta.kind === 'item') {
      refundCoins += Math.max(4, Math.floor((meta.price || 10) * 0.5));
    }
  }
  if (refundCoins > 0) state.coins += refundCoins;

  state.board.cells = newCells;

  // 현재 씬 & 레벨의 롤링 은퇴 윈도우에 맞는 2~6종 마스터 트리 생성기 배치
  state.activeTrees = [...activeTrees];
  state.retiredTrees = [...win.retired];
  const [t1Key, t2Key] = getActiveCrossPair(activeTrees, scene.id, state.level || 1);

  const placeSafe = (prefKey, cellObj) => {
    if (!state.board.cells[prefKey]) {
      state.board.cells[prefKey] = cellObj;
      markDiscovered(state, cellObj.id, false);
    } else {
      grantBoardReward(state, cellObj, prefKey);
    }
  };

  // 생성기 배치 좌표 계산: 2개일 때 양끝, 3~6개일 때 상단 1행에 균등 배치
  const cols = state.board.cols;
  const genCoords =
    activeTrees.length === 2
      ? ['0,0', `0,${cols - 1}`]
      : activeTrees.map((_, idx) => `0,${Math.min(cols - 1, idx)}`);

  activeTrees.forEach((tKey, idx) => {
    const gLv = Math.min(MAX_GENERATOR_LEVEL, Math.max(1, state.genLevels?.[tKey] || 1));
    placeSafe(genCoords[idx], {
      id: `gen_${tKey}`,
      genLevel: gLv,
      charges: GENERATOR_LEVELS[gLv].maxCharges,
      cooldownEnd: 0,
    });
  });

  // 씬 진입 직후 바로 머지를 체험할 수 있도록 활성 핵심 2종 Lv.1 스타터 2쌍 배치
  placeSafe('1,0', { id: `${t1Key}_1` });
  placeSafe('1,1', { id: `${t1Key}_1` });
  placeSafe(`1,${cols - 1}`, { id: `${t2Key}_1` });
  placeSafe(`1,${cols - 2}`, { id: `${t2Key}_1` });

  // 5종 보드 기믹 패턴 (Lv.6+ 6×8 보드에서 씬별 지형·봉인·보너스 변주)
  if (state.sceneMaxTier >= 6) {
    const rLast = state.board.rows - 1;
    const rPrev = state.board.rows - 2;
    const rMid = Math.floor(state.board.rows / 2);
    const cLast = state.board.cols - 1;
    const cMidL = Math.floor(cols / 2) - 1;
    const cMidR = Math.floor(cols / 2);
    const subKey = activeTrees[0] !== t1Key && activeTrees[0] !== t2Key ? activeTrees[0] : t1Key;

    let sealSlots = [];
    if (patternId === 'cross_seal') {
      sealSlots = [
        { key: `${rMid},${cMidL}`, id: `${t1Key}_2` },
        { key: `${rMid},${cMidR}`, id: `${t2Key}_2` },
        { key: `${rMid - 1},${cMidL}`, id: `${t1Key}_1` },
        { key: `${rMid - 1},${cMidR}`, id: `${t2Key}_1` },
        { key: `${rLast},0`, id: `${subKey}_2` },
        { key: `${rLast},${cLast}`, id: `${t2Key}_2` },
      ];
    } else if (patternId === 'rampart') {
      sealSlots = [
        { key: `${rLast},0`, id: `${t1Key}_3` },
        { key: `${rLast},1`, id: `${t1Key}_2` },
        { key: `${rLast},${cLast - 1}`, id: `${t2Key}_2` },
        { key: `${rLast},${cLast}`, id: `${t2Key}_3` },
        { key: `${rPrev},0`, id: `${subKey}_2` },
        { key: `${rPrev},${cLast}`, id: `${t2Key}_1` },
      ];
    } else if (patternId === 'labyrinth') {
      sealSlots = [
        { key: `${rLast},0`, id: `${t1Key}_2` },
        { key: `${rLast},2`, id: `${subKey}_2` },
        { key: `${rLast},${cLast}`, id: `${t2Key}_2` },
        { key: `${rPrev},1`, id: `${t1Key}_1` },
        { key: `${rPrev},${cLast - 1}`, id: `${t2Key}_1` },
      ];
      // 미궁 체스판 보너스: 중앙 에너지 수정 1개
      placeSafe(`${rMid},${cMidL}`, { id: 'energy_2' });
    } else if (patternId === 'imperial_boss') {
      sealSlots = [
        { key: `${rLast},0`, id: `${t1Key}_3` },
        { key: `${rLast},1`, id: `${t1Key}_2` },
        { key: `${rLast},${cLast - 1}`, id: `${t2Key}_2` },
        { key: `${rLast},${cLast}`, id: `${t2Key}_3` },
        { key: `${rPrev},0`, id: `${t1Key}_1` },
        { key: `${rPrev},${cLast}`, id: `${t2Key}_1` },
        { key: `${rMid},${cMidL}`, id: `${subKey}_2` },
        { key: `${rMid},${cMidR}`, id: `${t2Key}_2` },
      ];
    } else {
      sealSlots = [
        { key: `${rLast},0`, id: `${t1Key}_2` },
        { key: `${rLast},${cLast}`, id: `${t2Key}_2` },
        { key: `${rPrev},0`, id: `${t1Key}_1` },
        { key: `${rPrev},${cLast}`, id: `${t2Key}_1` },
      ];
      if (state.sceneMaxTier >= 7) {
        sealSlots.push({ key: `${rLast},1`, id: `${t1Key}_3` });
        sealSlots.push({ key: `${rLast},${cLast - 1}`, id: `${t2Key}_3` });
      }
    }

    for (const sl of sealSlots) {
      if (!state.board.cells[sl.key]) {
        state.board.cells[sl.key] = { id: sl.id, sealed: true };
      }
    }
  }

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
  state.sceneMaxTier = getMaxTierForLevel(state.level || 1);

  const win = getRollingTreeWindow(scene.id, state.level || 1);
  const activeTrees = win.active;
  state.activeTrees = [...activeTrees];
  state.retiredTrees = [...win.retired];
  const [t1Key, t2Key] = getActiveCrossPair(activeTrees, scene.id, state.level || 1);

  // 기존 생성기 제거 후 새 씬의 활성 생성기 2~6종 배치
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

  const cols = state.board.cols;
  activeTrees.forEach((tKey, idx) => {
    const gLv = Math.min(MAX_GENERATOR_LEVEL, Math.max(1, state.genLevels?.[tKey] || 1));
    const pref = activeTrees.length === 2 ? (idx === 0 ? '0,0' : `0,${cols - 1}`) : `0,${Math.min(cols - 1, idx)}`;
    placeOrQueue(pref, {
      id: `gen_${tKey}`,
      genLevel: gLv,
      charges: GENERATOR_LEVELS[gLv].maxCharges,
      cooldownEnd: 0,
    });
  });

  grantBoardReward(state, { id: `${t1Key}_1` }, '1,0');
  grantBoardReward(state, { id: `${t2Key}_1` }, `1,${cols - 1}`);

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
