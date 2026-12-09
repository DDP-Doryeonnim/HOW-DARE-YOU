/**
 * How Dare You?! (성하체통) 게임 설정 및 20종 마스터 트리·롤링 은퇴 레지스트리
 * - 20개 완전 독립 트리(t01~t20) × 8단계 = 160종 무중복 아이템
 * - Travel Town식 롤링 은퇴(FIFO 슬라이딩 윈도우):
 *   매 레벨업마다 20종 풀에서 신규 트리 1종 합류 & 가장 오래된 트리 자동 은퇴
 * - 레벨별 동시 활성 트리 확장: Lv.1~2(2) / Lv.3~5(3) / Lv.6~10(4) / Lv.11~15(5) / Lv.16+(6)
 * - 레벨별 트리 완성 깊이: Lv.1~5(4) / Lv.6~10(6) / Lv.11~20(7) / Lv.21+(8)
 * - 생성기 전 레벨 20회 연속 생성 / 10초 재충전 통일
 * - 보드 최대 규격 6×8 유지 / 황실 창고 최대 12칸
 */

import { STORY_SCENES } from './story.js?v=20261209v13';
import { MASTER_TREES, getSceneTreePool } from './trees.js?v=20261209v13';

export const STATE_VERSION = 4;
export const MAX_PLAYER_LEVEL = 100;
export const STORAGE_KEY = 'how_dare_you_imperial_merge_v1';
export const BACKUP_PREFIX = 'HDY1:';

export const ENERGY_CONFIG = {
  initial: 1000,
  max: 1000,
  overcap: 5000,
  regenMs: 120000,
  costPerTap: 1,
  refillCostCoins: 45,
  refillAmount: 100,
};

// 생성기 레벨 스펙 (Lv.1~Lv.5): 전 레벨 공통 20회 연속 생성 / 재충전 쿨타임 10초 통일
export const GENERATOR_LEVELS = {
  1: { maxCharges: 20, cooldownMs: 10000, upgradeCost: 80, tierWeights: [{ lv: 1, prob: 0.50 }, { lv: 2, prob: 0.30 }, { lv: 3, prob: 0.20 }] },
  2: { maxCharges: 20, cooldownMs: 10000, upgradeCost: 180, tierWeights: [{ lv: 1, prob: 0.40 }, { lv: 2, prob: 0.35 }, { lv: 3, prob: 0.25 }] },
  3: { maxCharges: 20, cooldownMs: 10000, upgradeCost: 340, tierWeights: [{ lv: 1, prob: 0.30 }, { lv: 2, prob: 0.38 }, { lv: 3, prob: 0.32 }] },
  4: { maxCharges: 20, cooldownMs: 10000, upgradeCost: 580, tierWeights: [{ lv: 1, prob: 0.18 }, { lv: 2, prob: 0.36 }, { lv: 3, prob: 0.34 }, { lv: 4, prob: 0.12 }] },
  5: { maxCharges: 20, cooldownMs: 10000, upgradeCost: null, tierWeights: [{ lv: 1, prob: 0.10 }, { lv: 2, prob: 0.32 }, { lv: 3, prob: 0.38 }, { lv: 4, prob: 0.20 }] },
};
export const MAX_GENERATOR_LEVEL = 5;

export const BOARD_PATTERNS = {
  standard: { id: 'standard', label: '황궁 정전형', desc: '하단 외곽 봉인 · 균형 잡힌 표준 배치' },
  cross_seal: { id: 'cross_seal', label: '십자 봉인형', desc: '중앙 대칭 봉인 · 돌파 시 보너스 개방' },
  rampart: { id: 'rampart', label: '성벽 방어형', desc: '하단 2행 성벽 봉인 · 고단계 보물 매립' },
  labyrinth: { id: 'labyrinth', label: '미궁 체스판형', desc: '체크무늬 산발 봉인 · 에너지 수정 포함' },
  imperial_boss: { id: 'imperial_boss', label: '어전 결전형', desc: '8칸 봉인 · 황금 버블 확률↑ · 보상 1.5배' },
};

export const DROP_PROB = {
  energyChance: 0.05,
  tierWeights: [
    { lv: 1, prob: 0.50 },
    { lv: 2, prob: 0.30 },
    { lv: 3, prob: 0.20 },
  ],
};

export const XP_TABLE = [0, 100, 240, 420, 650, 950, 1300, 1700, 2200, 2800];
export const XP_LINEAR_STEP = 350;

export const XP_REWARDS = {
  normalMerge: 2,
  firstDiscover: 8,
  crossDiscover: 45,
};

// 레벨 구간별 보드 규격 (Lv.6 이후 최대 규격 6×8 영구 통일) 및 동시 일반 의뢰 슬롯 수
export function getBoardSpecForLevel(level) {
  const lv = Math.max(1, Math.floor(level || 1));
  if (lv >= 6) return { cols: 6, rows: 8, orderSlots: 4 };
  if (lv >= 3) return { cols: 6, rows: 7, orderSlots: 3 };
  return { cols: 5, rows: 7, orderSlots: 2 };
}

/**
 * 20레벨 단위 5시즌 계산 (S1: Lv.1~20 / S2: 21~40 / S3: 41~60 / S4: 61~80 / S5: 81~100)
 */
export function getSeasonForLevel(level) {
  const lv = Math.min(MAX_PLAYER_LEVEL, Math.max(1, Math.floor(level || 1)));
  return Math.min(5, Math.floor((lv - 1) / 20) + 1);
}

/**
 * 60개 씬(0..59)별 해금 목표 레벨 (20챕터 × 5레벨 = Lv.1~100 완벽 1:1 매핑)
 * - 각 챕터 3개 씬: 1번 씬(+1), 2번 씬(+2), 3번 씬(+4)
 *   예) Ch.1: Lv.1 / Lv.2 / Lv.4 · Ch.2: Lv.6 / Lv.7 / Lv.9 · ... · Ch.20: Lv.96 / Lv.97 / Lv.99
 */
export function getUnlockLevelForSceneIndex(sceneIndex) {
  const idx = Math.min(STORY_SCENES.length - 1, Math.max(0, Math.floor(sceneIndex || 0)));
  const chIdx = Math.floor(idx / 3); // 0..19
  const subIdx = idx % 3; // 0, 1, 2
  const offsets = [1, 2, 4];
  return Math.min(MAX_PLAYER_LEVEL, chIdx * 5 + offsets[subIdx]);
}

/**
 * 현재 플레이어 레벨(Lv.1~100)에 대응하는 스토리 씬 인덱스(0..59) 반환
 */
export function getTargetSceneIndexForLevel(level) {
  const lv = Math.min(MAX_PLAYER_LEVEL, Math.max(1, Math.floor(level || 1)));
  let target = 0;
  for (let i = 0; i < STORY_SCENES.length; i++) {
    if (getUnlockLevelForSceneIndex(i) <= lv) {
      target = i;
    } else {
      break;
    }
  }
  return target;
}

/**
 * 레벨별 보드 동시 출현 트리(생성기) 개수 (2개 -> 최대 6개)
 * Lv.1~2: 2개 / Lv.3~5: 3개 / Lv.6~10: 4개 / Lv.11~15: 5개 / Lv.16+: 6개
 */
export function getMaxActiveTreesForLevel(level) {
  const lv = Math.max(1, Math.floor(level || 1));
  if (lv >= 16) return 6;
  if (lv >= 11) return 5;
  if (lv >= 6) return 4;
  if (lv >= 3) return 3;
  return 2;
}

/**
 * 게임 레벨별 트리 완성 최대 단계:
 * Lv.1~5: 4단계 / Lv.6~10: 6단계 / Lv.11~20: 7단계 / Lv.21+: 8단계
 */
export function getMaxTierForLevel(level) {
  const lv = Math.max(1, Math.floor(level || 1));
  if (lv >= 21) return 8;
  if (lv >= 11) return 7;
  if (lv >= 6) return 6;
  return 4;
}

/**
 * 씬 통과를 위한 필수 일반 의뢰 완료 목표치 (20챕터 60씬 호흡에 맞춘 밸런싱)
 */
export function getRequiredOrdersForScene(chapter = 1, level = 1) {
  const ch = Math.max(1, Math.floor(chapter || 1));
  const base = ch <= 2 ? 3 : ch <= 5 ? 4 : ch <= 10 ? 5 : ch <= 15 ? 6 : 7;
  const lvBonus = level >= 51 ? 2 : level >= 21 ? 1 : 0;
  return Math.min(10, base + lvBonus);
}

// 황실 보관 창고 (임시 인벤토리: 기본 4칸 -> 최대 16칸, Lv.100 6트리 동시 운용 지원)
export const INVENTORY_CONFIG = {
  initialCapacity: 4,
  maxCapacity: 16,
  expandCosts: [100, 150, 200, 260, 320, 400, 480, 560, 650, 750, 860, 980],
};

// 고단계 머지 보너스 황금 버블 설정
export const BUBBLE_CONFIG = {
  minLv: 4,
  spawnChance: 0.28,
  durationMs: 30000,
  popRewardCoins: 8,
};

export function getXpForLevel(level) {
  const lv = Math.min(MAX_PLAYER_LEVEL, Math.max(1, Math.floor(level || 1)));
  const maxIdx = XP_TABLE.length;
  if (lv <= maxIdx) return XP_TABLE[lv - 1];
  // Lv.11~100 완만한 구간별 스텝 (Lv.11~30: 350 / Lv.31~60: 450 / Lv.61~100: 550)
  let total = XP_TABLE[maxIdx - 1];
  for (let i = maxIdx + 1; i <= lv; i++) {
    total += i <= 30 ? 350 : i <= 60 ? 450 : 550;
  }
  return total;
}

export function calcLevelFromXp(xp) {
  const safeXp = Math.max(0, Math.floor(xp || 0));
  for (let lv = MAX_PLAYER_LEVEL; lv >= 1; lv--) {
    if (safeXp >= getXpForLevel(lv)) return lv;
  }
  return 1;
}

export function getXpProgress(xp) {
  const lv = calcLevelFromXp(xp);
  if (lv >= MAX_PLAYER_LEVEL) {
    return { level: MAX_PLAYER_LEVEL, current: 1, needed: 1, ratio: 1, isMax: true };
  }
  const curBase = getXpForLevel(lv);
  const nextBase = getXpForLevel(lv + 1);
  return {
    level: lv,
    current: Math.max(0, xp - curBase),
    needed: Math.max(1, nextBase - curBase),
    ratio: Math.min(1, Math.max(0, (xp - curBase) / Math.max(1, nextBase - curBase))),
    isMax: false,
  };
}

// ================== 아이템 & 20종 마스터 트리 & 크로스 조합식 등록 ==================
export const ITEMS = {};
export const TREES = {};
export const CROSS_RECIPES = [];

// 1) 에너지 아이템 (energy_1 ~ energy_3)
const ENERGY_ITEMS = [
  { lv: 1, name: '약차 한 모금', value: 15, price: 8 },
  { lv: 2, name: '황실 인삼차', value: 40, price: 20 },
  { lv: 3, name: '불로 영약단', value: 100, price: 50 },
];
ENERGY_ITEMS.forEach((e) => {
  const id = `energy_${e.lv}`;
  ITEMS[id] = {
    id,
    kind: 'energy',
    tree: 'energy',
    lv: e.lv,
    maxLevel: 3,
    name: e.name,
    energyGain: e.value,
    price: e.price,
    hue: 48,
    artId: id,
    shape: 'energy',
    sceneId: null,
    assetPath: `./assets/items/${id}.png`,
  };
});

// 2) 20종 완전 독립 마스터 트리 (t01 ~ t20, 각 8단계 = 160종 고유 아이템 + 20종 고유 생성기)
MASTER_TREES.forEach((tDef, idx) => {
  const genId = `gen_${tDef.key}`;
  TREES[tDef.key] = {
    key: tDef.key,
    index: idx,
    name: tDef.name,
    genId,
    maxLevel: tDef.items.length,
    hue: tDef.hue,
    genShape: tDef.genShape,
    crest: tDef.crest,
    items: tDef.items,
  };

  ITEMS[genId] = {
    id: genId,
    kind: 'generator',
    tree: tDef.key,
    treeName: tDef.name,
    lv: 1,
    maxLevel: MAX_GENERATOR_LEVEL,
    name: `${tDef.name} 함`,
    price: 50,
    hue: tDef.hue,
    genShape: tDef.genShape,
    crest: tDef.crest,
    artId: genId,
    shape: tDef.genShape,
    assetPath: `./assets/items/${genId}.png`,
  };

  tDef.items.forEach((itemDef, i) => {
    const lv = i + 1;
    const itemId = `${tDef.key}_${lv}`;
    ITEMS[itemId] = {
      id: itemId,
      kind: 'item',
      tree: tDef.key,
      treeName: tDef.name,
      lv,
      maxLevel: tDef.items.length,
      name: itemDef.name,
      artId: itemDef.artId,
      price: Math.min(960, 10 * Math.pow(2, lv - 1)),
      hue: tDef.hue,
      shape: tDef.genShape,
      assetPath: `./assets/items/${itemId}.png`,
    };
  });
});

// 3) 전 23개 씬별 크로스 머지 핵심 결실 등록 (각 씬의 메인 마스터 트리 2종 조합)
STORY_SCENES.forEach((sc) => {
  const pool = getSceneTreePool(sc.id);
  const t1Key = pool[0];
  const t2Key = pool[1];
  const crossId = `cross_s${sc.id}`;

  ITEMS[crossId] = {
    id: crossId,
    kind: 'special',
    tree: `cross_${sc.id}`,
    lv: 9,
    maxLevel: 9,
    name: sc.cross.name,
    desc: sc.cross.desc,
    price: 260,
    hue: 45,
    artId: 'cross_relic',
    shape: 'cross',
    sceneId: sc.id,
    chapter: sc.chapter,
    assetPath: `./assets/items/s${sc.id}_cross.png`,
  };

  for (const tier of [4, 6, 7, 8]) {
    CROSS_RECIPES.push({
      id: `recipe_${sc.id}_t${tier}`,
      sceneId: sc.id,
      requiredTier: tier,
      a: `${t1Key}_${tier}`,
      b: `${t2Key}_${tier}`,
      result: crossId,
      minLevel: 1,
      name: sc.cross.name,
    });
  }
});

export function getItemMeta(id) {
  return ITEMS[id] || null;
}

export function getTreeMeta(treeKey) {
  return TREES[treeKey] || null;
}

/**
 * 시즌(S1~S5)별 20종 마스터 트리 결정론적 순열(Permutation) 생성
 * - 스토리 씬이 전환되어도 Travel Town식 FIFO 롤링 은퇴 연속성이 끊기지 않도록
 *   시즌 단위로 일관된 20종 해금 순열을 유지합니다.
 *   (S1: Lv.1~20 동안 t01~t20 20종 전부 중복 없이 순차 등장 / S2~S5: 매 시즌 새로운 20종 순열 셔플)
 */
export function getTreeSequenceForScene(sceneId, season = 1) {
  const allKeys = MASTER_TREES.map((t) => t.key);
  const sNum = Math.min(5, Math.max(1, Math.floor(season || 1)));

  let seed = (sNum * 199 + 137) >>> 0;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (sNum === 1) {
    // 시즌 1(Lv.1~20): Ch.1 대표 t01(어필), t02(황실 다도)로 시작 -> 나머지 18종 셔플로 20/20 완주
    const rest = allKeys.filter((k) => k !== 't01' && k !== 't02');
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(nextRand() * (i + 1));
      const tmp = rest[i];
      rest[i] = rest[j];
      rest[j] = tmp;
    }
    return ['t01', 't02', ...rest];
  }

  // S2~S5: 20종 전체 완전 셔플 (매 시즌 완전히 다른 순서로 순환)
  const shuffled = [...allKeys];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }
  return shuffled;
}

/**
 * Travel Town식 5시즌 롤링 은퇴(FIFO 슬라이딩 윈도우) 계산 (Lv.1 ~ Lv.100)
 * - 매 레벨업마다 신규 트리 1종이 투입되고, 슬롯 상한(2~6)에 맞춰 가장 오래된 트리가 자동 은퇴합니다.
 * - 20레벨 단위(S1~S5)로 새로운 시즌 순열이 열려 100레벨까지 끊임없이 새로운 조합이 출현합니다.
 */
export function getRollingTreeWindow(sceneId, level) {
  const lv = Math.min(MAX_PLAYER_LEVEL, Math.max(1, Math.floor(level || 1)));
  const season = getSeasonForLevel(lv);
  const seq = getTreeSequenceForScene(sceneId, season);
  const total = seq.length; // 20
  const count = getMaxActiveTreesForLevel(lv);
  const seasonLv = ((lv - 1) % 20) + 1; // 1..20
  const endExclusive = season === 1 ? seasonLv + 1 : seasonLv + count - 1;
  const startIdx = Math.max(0, endExclusive - count);

  const active = [];
  for (let i = 0; i < count; i++) {
    active.push(seq[(startIdx + i) % total]);
  }

  const activeSet = new Set(active);
  const retired = [];
  for (let j = 0; j < startIdx; j++) {
    const k = seq[j % total];
    if (!activeSet.has(k) && !retired.includes(k)) {
      retired.push(k);
    }
  }

  return { active, retired, sequence: seq, season, startIdx, endExclusive };
}

/**
 * 현재 씬 & 레벨에 따라 보드에 동시 배치할 활성 트리 키 목록 반환 (2 ~ 6종)
 */
export function getActiveTreesForSceneAndLevel(sceneId, level) {
  return getRollingTreeWindow(sceneId, level).active;
}

/**
 * 현재 씬 & 레벨 기준 이미 은퇴한 트리 키 목록 반환
 */
export function getRetiredTreesForSceneAndLevel(sceneId, level) {
  return getRollingTreeWindow(sceneId, level).retired;
}

/**
 * 현재 활성 트리 중 핵심 결실 크로스 머지 대표 조합 2종 반환 (최신 해금 2종)
 */
export function getActiveCrossPair(activeTrees, sceneId = '1_1', level = 1) {
  const list =
    Array.isArray(activeTrees) && activeTrees.length >= 2
      ? activeTrees
      : getActiveTreesForSceneAndLevel(sceneId, level);
  return [list[list.length - 2], list[list.length - 1]];
}

/**
 * 현재 씬의 대표 시작 트리 2종 반환 (레거시 호환)
 */
export function getSceneTreeKeys(sceneId) {
  const pool = getSceneTreePool(sceneId);
  return [pool[0], pool[1]];
}

export function getSceneGeneratorIds(sceneId, level = 1) {
  return getActiveTreesForSceneAndLevel(sceneId, level).map((k) => `gen_${k}`);
}

export function getSceneCrossId(sceneId) {
  return `cross_s${sceneId}`;
}

export function getTreeColorHex(hue, lightness = 54) {
  const h = ((hue % 360) + 360) % 360;
  const s = 0.72;
  const l = lightness / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; b = 0; }
  else if (h < 120) { r = x; g = c; b = 0; }
  else if (h < 180) { r = 0; g = c; b = x; }
  else if (h < 240) { r = 0; g = x; b = c; }
  else if (h < 300) { r = x; g = 0; b = c; }
  else { r = c; g = 0; b = x; }
  const ri = Math.round((r + m) * 255);
  const gi = Math.round((g + m) * 255);
  const bi = Math.round((b + m) * 255);
  return (ri << 16) | (gi << 8) | bi;
}

export function getTreeCssColor(hue, sat = 68, light = 54) {
  return `hsl(${((hue % 360) + 360) % 360}, ${sat}%, ${light}%)`;
}
