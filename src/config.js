/**
 * How Dare You?! (성하체통) 게임 설정 및 머지 트리·조합식 레지스트리
 * universal_merge_game_algorithm.md의 확률 모델, XP 테이블, 생성기 레벨표, 보드 확장표를 준수합니다.
 */

import { STORY_SCENES } from './story.js';

// ================== 핵심 게임 상수 ==================
export const STATE_VERSION = 1;
export const STORAGE_KEY = 'how_dare_you_imperial_merge_v1';
export const BACKUP_PREFIX = 'HDY1:';

export const ENERGY_CONFIG = {
  initial: 1000,
  max: 1000,
  overcap: 5000,
  regenMs: 120000, // 2분마다 1 회복 (오프라인 잔여 시간 보존)
  costPerTap: 1,
  refillCostCoins: 45,
  refillAmount: 100,
};

// 생성기 레벨 스펙: 전체 레벨 공통 최대 20회 연속 생성 / 재충전 쿨타임 10초
// 강화 시 고단계 아이템 드롭 확률이 점진적으로 상승합니다.
export const GENERATOR_LEVELS = {
  1: { maxCharges: 20, cooldownMs: 10000, upgradeCost: 80, tierWeights: [{ lv: 1, prob: 0.50 }, { lv: 2, prob: 0.30 }, { lv: 3, prob: 0.20 }] },
  2: { maxCharges: 20, cooldownMs: 10000, upgradeCost: 180, tierWeights: [{ lv: 1, prob: 0.40 }, { lv: 2, prob: 0.35 }, { lv: 3, prob: 0.25 }] },
  3: { maxCharges: 20, cooldownMs: 10000, upgradeCost: null, tierWeights: [{ lv: 1, prob: 0.30 }, { lv: 2, prob: 0.38 }, { lv: 3, prob: 0.32 }] },
};

// 2단계 드롭 확률 모델: 5% 에너지, 95% 트리 아이템 (Lv.1 50% / Lv.2 30% / Lv.3 20%)
export const DROP_PROB = {
  energyChance: 0.05,
  tierWeights: [
    { lv: 1, prob: 0.50 },
    { lv: 2, prob: 0.30 },
    { lv: 3, prob: 0.20 },
  ],
};

// 누적 XP 테이블 + 초과 시 선형 공차 350 XP
export const XP_TABLE = [0, 100, 240, 420, 650, 950, 1300, 1700, 2200, 2800];
export const XP_LINEAR_STEP = 350;

export const XP_REWARDS = {
  normalMerge: 2,
  firstDiscover: 8,
  crossDiscover: 45,
};

// 레벨 구간별 보드 규격 및 동시 일반 의뢰 슬롯 수
export function getBoardSpecForLevel(level) {
  if (level >= 5) return { cols: 6, rows: 8, orderSlots: 4 };
  if (level >= 3) return { cols: 6, rows: 7, orderSlots: 3 };
  return { cols: 5, rows: 7, orderSlots: 2 };
}

export function calcLevelFromXp(xp) {
  const safeXp = Math.max(0, Math.floor(xp || 0));
  const maxTableXp = XP_TABLE[XP_TABLE.length - 1];
  if (safeXp < maxTableXp) {
    let lv = 1;
    for (let i = 0; i < XP_TABLE.length; i++) {
      if (safeXp >= XP_TABLE[i]) lv = i + 1;
    }
    return lv;
  }
  return XP_TABLE.length + Math.floor((safeXp - maxTableXp) / XP_LINEAR_STEP);
}

export function getXpProgress(xp) {
  const lv = calcLevelFromXp(xp);
  const maxIdx = XP_TABLE.length;
  let curBase, nextBase;
  if (lv < maxIdx) {
    curBase = XP_TABLE[lv - 1];
    nextBase = XP_TABLE[lv];
  } else {
    curBase = XP_TABLE[maxIdx - 1] + (lv - maxIdx) * XP_LINEAR_STEP;
    nextBase = curBase + XP_LINEAR_STEP;
  }
  return {
    level: lv,
    current: Math.max(0, xp - curBase),
    needed: nextBase - curBase,
    ratio: Math.min(1, Math.max(0, (xp - curBase) / (nextBase - curBase))),
  };
}

// ================== 아이템 & 생성기 & 크로스 조합식 자동 빌드 ==================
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
    shape: 'energy',
    sceneId: null,
    assetPath: `./assets/items/${id}.png`,
  };
});

// 2) 씬별 동적 트리(4단계 × 2종) + 전용 생성기 + 크로스 머지 결실 등록
// 안티-버그 체크리스트 #4: 같은 씬의 두 트리는 색상환에서 최소 60° 이상 분리
STORY_SCENES.forEach((sc) => {
  const t1Key = `s${sc.id}_t1`;
  const t2Key = `s${sc.id}_t2`;

  // 색상환 최소 60° 분리 검증 보정
  let hue1 = sc.tree1.hue % 360;
  let hue2 = sc.tree2.hue % 360;
  const diff = Math.abs(hue1 - hue2);
  if (Math.min(diff, 360 - diff) < 60) {
    hue2 = (hue1 + 135) % 360;
  }

  const registerTree = (treeKey, treeDef, hue, slotIndex) => {
    const genId = `gen_${treeKey}`;
    TREES[treeKey] = {
      key: treeKey,
      name: treeDef.name,
      genId,
      maxLevel: 4,
      hue,
      shape: treeDef.shape,
      sceneId: sc.id,
      chapter: sc.chapter,
      slotIndex,
    };

    // 생성기 메타
    ITEMS[genId] = {
      id: genId,
      kind: 'generator',
      tree: treeKey,
      lv: 1,
      maxLevel: 3,
      name: `${treeDef.name} 함`,
      price: 50,
      hue,
      shape: treeDef.shape,
      sceneId: sc.id,
      chapter: sc.chapter,
      slotIndex,
      assetPath: `./assets/items/${genId}.png`,
    };

    // Lv.1 ~ Lv.4 아이템 메타
    treeDef.items.forEach((itemName, idx) => {
      const lv = idx + 1;
      const itemId = `${treeKey}_${lv}`;
      ITEMS[itemId] = {
        id: itemId,
        kind: 'item',
        tree: treeKey,
        treeName: treeDef.name,
        lv,
        maxLevel: 4,
        name: itemName,
        price: 10 * Math.pow(2, lv - 1),
        hue,
        shape: treeDef.shape,
        sceneId: sc.id,
        chapter: sc.chapter,
        assetPath: `./assets/items/${itemId}.png`,
      };
    });
  };

  registerTree(t1Key, sc.tree1, hue1, 1);
  registerTree(t2Key, sc.tree2, hue2, 2);

  // 크로스 머지 결실 아이템
  const crossId = `cross_s${sc.id}`;
  ITEMS[crossId] = {
    id: crossId,
    kind: 'special',
    tree: `cross_${sc.id}`,
    lv: 5,
    maxLevel: 5,
    name: sc.cross.name,
    desc: sc.cross.desc,
    price: 220,
    hue: 45,
    shape: 'cross',
    sceneId: sc.id,
    chapter: sc.chapter,
    assetPath: `./assets/items/s${sc.id}_cross.png`,
  };

  CROSS_RECIPES.push({
    id: `recipe_${sc.id}`,
    sceneId: sc.id,
    a: `${t1Key}_4`,
    b: `${t2Key}_4`,
    result: crossId,
    minLevel: 1,
    name: sc.cross.name,
  });
});

export function getItemMeta(id) {
  return ITEMS[id] || null;
}

export function getSceneTreeKeys(sceneId) {
  return [`s${sceneId}_t1`, `s${sceneId}_t2`];
}

export function getSceneGeneratorIds(sceneId) {
  return [`gen_s${sceneId}_t1`, `gen_s${sceneId}_t2`];
}

export function getSceneCrossId(sceneId) {
  return `cross_s${sceneId}`;
}

export function getTreeColorHex(hue, lightness = 54) {
  // HSL -> RGB hex 숫자 변환 (PixiJS 스파크/파티클 색상 동기화용)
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
