/**
 * How Dare You?! (성하체통) 아이템별 고유 2.5D 입체 일러스트 엔진
 * - 모든 아이템(Lv.1~4, 크로스 결실, 에너지 1~3, 생성기)에 숫자 배지 없이도
 *   그림만으로 즉시 구분되는 고유 2.5D 입체 소품 아트를 생성합니다.
 * - 보드(PixiJS 캔버스)와 의뢰 바/인스펙터(DOM <img>)가 100% 동일한 2.5D 이미지를 공유합니다.
 */

import { getItemMeta, getSceneTreeKeys, getTreeCssColor } from './config.js';
import { STORY_SCENES } from './story.js';

const canvasCache = new Map();
const dataUrlCache = new Map();
const resolvedScenePropMap = new Map(); // itemId -> unique propKind within its scene

// ================== 2.5D 기본 도형 & 음영 헬퍼 ==================

function rRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawGroundShadow(ctx, y = 40, rx = 34, ry = 10, alpha = 0.24) {
  const g = ctx.createRadialGradient(0, y, 2, 0, y, rx);
  g.addColorStop(0, `rgba(24, 14, 18, ${alpha})`);
  g.addColorStop(0.7, `rgba(24, 14, 18, ${alpha * 0.45})`);
  g.addColorStop(1, 'rgba(24, 14, 18, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawStarPoly(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

function drawAuraGlow(ctx, color, r = 52) {
  const g = ctx.createRadialGradient(0, -2, 8, 0, -2, r);
  g.addColorStop(0, 'rgba(255, 245, 195, 0.52)');
  g.addColorStop(0.55, color);
  g.addColorStop(1, 'rgba(255, 220, 120, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -2, r, 0, Math.PI * 2);
  ctx.fill();
}

function make3DGrad(ctx, x0, y0, x1, y1, light, mid, dark) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, light);
  g.addColorStop(0.5, mid);
  g.addColorStop(1, dark);
  return g;
}

function drawGloss(ctx, x, y, rx, ry, rot = -0.35, alpha = 0.45) {
  ctx.save();
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ================== 아이템명 -> 고유 2.5D 소품 타입 매핑 ==================

function resolvePropKind(meta) {
  if (!meta) return 'jade_pendant';
  if (meta.kind === 'energy') return `energy_${meta.lv}`;
  if (meta.kind === 'special') return 'cross_relic';
  if (meta.kind === 'generator') return `gen_${meta.shape || 'box'}`;

  const n = meta.name || '';

  // 1) 문방사우·문서·서적·계약·장부
  if (n.includes('먹물') || n.includes('먹선')) return 'ink_bottle';
  if (n.includes('두루마리') || n.includes('배치도') || n.includes('설계도') || n.includes('좌석도') || n.includes('관계도') || n.includes('진형도')) return 'scroll_roll';
  if (n.includes('서찰') || n.includes('편지') || n.includes('서신') || n.includes('밀서') || n.includes('쪽지') || n.includes('메모지') || n.includes('탄원서')) return 'wax_letter';
  if (n.includes('밀약서') || n.includes('상소문') || n.includes('어명') || n.includes('칙서') || n.includes('선포문') || n.includes('조서') || n.includes('유조') || n.includes('자백서') || n.includes('지령서') || n.includes('계약서') || n.includes('화친서') || n.includes('개혁안')) return 'imperial_decree';
  if (n.includes('장부') || n.includes('명부') || n.includes('비사록') || n.includes('설화집') || n.includes('소설책') || n.includes('초판본') || n.includes('족보') || n.includes('연판장') || n.includes('원고') || n.includes('기록') || n.includes('책')) return 'bound_book';
  if (n.includes('원고함')) return 'lacquer_chest';
  if (n.includes('책갈피')) return 'bookmark';
  if (n.includes('만년필')) return 'fountain_pen';
  if (n.includes('노트북')) return 'laptop_pair';
  if (n.includes('초상화')) return 'portrait_frame';
  if (n.includes('대나무 자')) return 'bamboo_ruler';

  // 2) 다도·술·식량·약재·온천
  if (n.includes('찻잎')) return 'tea_leaves';
  if (n.includes('백자') || n.includes('다기') || n.includes('은주전자')) return 'porcelain_pot';
  if (n.includes('약차') || n.includes('매화차') || n.includes('커피잔')) return 'steaming_tea';
  if (n.includes('다과상')) return 'tea_tray';
  if (n.includes('금잔') || n.includes('술잔') || n.includes('옥잔')) return 'gold_goblet';
  if (n.includes('과실주') || n.includes('술병')) return 'wine_flask';
  if (n.includes('씨앗') || n.includes('볍씨')) return 'golden_seeds';
  if (n.includes('묘목')) return 'jade_sprout';
  if (n.includes('벼이삭')) return 'wheat_sheaf';
  if (n.includes('군량미')) return 'grain_sack';
  if (n.includes('약초 뿌리')) return 'herb_root';
  if (n.includes('약탕기')) return 'medicine_pot';
  if (n.includes('은침')) return 'silver_needles';
  if (n.includes('영약') || n.includes('해독제') || n.includes('독약')) return 'elixir_bottle';
  if (n.includes('향로') || n.includes('재가루') || n.includes('안신향')) return 'bronze_censer';
  if (n.includes('타월') || n.includes('수건') || n.includes('침의') || n.includes('침구') || n.includes('예물')) return 'silk_cloth';
  if (n.includes('향낭') || n.includes('입욕제') || n.includes('주머니')) return 'silk_pouch';
  if (n.includes('옥침')) return 'jade_pillow';

  // 3) 인장·옥패·패·열쇠·거울·시계·등불
  if (n.includes('촛농') || n.includes('인주')) return 'red_wax';
  if (n.includes('인장') || n.includes('옥새') || n.includes('금보') || n.includes('어보')) return 'imperial_seal';
  if (n.includes('영패') || n.includes('지휘패') || n.includes('맹세패') || n.includes('약속패')) return 'command_plaque';
  if (n.includes('옥패') || n.includes('통행패') || n.includes('증표') || n.includes('부적')) return 'jade_pendant';
  if (n.includes('병부')) return 'tiger_tally';
  if (n.includes('부채') || n.includes('병풍')) return 'folding_fan';
  if (n.includes('비녀') || n.includes('노리개')) return 'phoenix_hairpin';
  if (n.includes('면류관')) return 'imperial_crown';
  if (n.includes('예복') || n.includes('용포')) return 'royal_robe';
  if (n.includes('매듭') || n.includes('비단 끈')) return 'crimson_knot';
  if (n.includes('가락지') || n.includes('반지')) return 'twin_rings';
  if (n.includes('청동 거울')) return 'bronze_mirror';
  if (n.includes('등잔') || n.includes('등불') || n.includes('신호등') || n.includes('횃불') || n.includes('신호탄')) return 'palace_lantern';
  if (n.includes('열쇠')) return 'gold_key';
  if (n.includes('모래시계')) return 'hourglass_prop';
  if (n.includes('회중시계') || n.includes('나침반')) return 'pocket_compass';
  if (n.includes('비파')) return 'pipa_lute';

  // 4) 무구·군사·심문
  if (n.includes('단검') || n.includes('보검') || n.includes('명검') || n.includes('수호검') || n.includes('용검') || n.includes('의장검') || n.includes('검집')) return 'imperial_sword';
  if (n.includes('화살') || n.includes('쇠뇌')) return 'crossbow_arrow';
  if (n.includes('방패') || n.includes('투구') || n.includes('건틀릿')) return 'war_shield';
  if (n.includes('호각') || n.includes('지휘봉') || n.includes('상아 홀')) return 'command_baton';
  if (n.includes('포박 줄')) return 'rope_coil';
  if (n.includes('인두')) return 'iron_brand';
  if (n.includes('깃발') || n.includes('진법') || n.includes('지휘부') || n.includes('암호표') || n.includes('탁본') || n.includes('물증') || n.includes('증거') || n.includes('계책') || n.includes('작전령') || n.includes('매복령') || n.includes('연회보') || n.includes('밀지') || n.includes('명단')) return 'war_banner';

  const byLv = ['silk_pouch', 'scroll_roll', 'jade_pendant', 'imperial_seal'];
  return byLv[Math.min(3, Math.max(0, (meta.lv || 1) - 1))];
}

// 씬 내 중복 방지용 예비 고유 소품 풀 (모든 아이템이 같은 씬 안에서 100% 다른 그림을 갖도록 보장)
const UNIQUE_BACKUP_PROPS = [
  'silk_pouch', 'red_wax', 'ink_bottle', 'tea_leaves', 'golden_seeds', 'herb_root', 'bookmark',
  'scroll_roll', 'wax_letter', 'folding_fan', 'phoenix_hairpin', 'porcelain_pot', 'gold_goblet', 'jade_sprout', 'silver_needles', 'bronze_mirror', 'gold_key', 'fountain_pen',
  'steaming_tea', 'wine_flask', 'elixir_bottle', 'bronze_censer', 'hourglass_prop', 'crimson_knot', 'twin_rings', 'crossbow_arrow', 'war_banner', 'command_baton', 'silk_cloth',
  'imperial_decree', 'imperial_seal', 'jade_pendant', 'command_plaque', 'tiger_tally', 'imperial_sword', 'war_shield', 'palace_lantern', 'imperial_crown', 'pocket_compass', 'wheat_sheaf', 'bound_book', 'lacquer_chest', 'laptop_pair',
];

function getUniquePropKind(meta) {
  if (!meta) return 'jade_pendant';
  if (meta.kind !== 'item' || !meta.sceneId) return resolvePropKind(meta);
  if (resolvedScenePropMap.has(meta.id)) return resolvedScenePropMap.get(meta.id);

  // 해당 씬의 8개 아이템(t1_1~4, t2_1~4)을 일괄 배정하여 100% 중복 차단
  const scene = STORY_SCENES.find((s) => s.id === meta.sceneId);
  if (!scene) return resolvePropKind(meta);

  const [t1Key, t2Key] = getSceneTreeKeys(scene.id);
  const sceneItemIds = [
    `${t1Key}_1`, `${t1Key}_2`, `${t1Key}_3`, `${t1Key}_4`,
    `${t2Key}_1`, `${t2Key}_2`, `${t2Key}_3`, `${t2Key}_4`,
  ];
  const used = new Set();

  for (const id of sceneItemIds) {
    const m = getItemMeta(id);
    let kind = resolvePropKind(m);
    if (used.has(kind)) {
      // 동일 씬 내 중복 발생 시 같은 티어 분위기의 미사용 고유 소품으로 대체
      const fallbackOrder = [
        ...(m.lv === 4 ? ['command_plaque', 'imperial_seal', 'imperial_decree', 'imperial_crown', 'tiger_tally', 'imperial_sword', 'pocket_compass', 'palace_lantern'] : []),
        ...(m.lv === 3 ? ['jade_pendant', 'wax_letter', 'steaming_tea', 'elixir_bottle', 'bronze_censer', 'war_banner', 'crimson_knot', 'hourglass_prop'] : []),
        ...(m.lv === 2 ? ['scroll_roll', 'bound_book', 'folding_fan', 'phoenix_hairpin', 'porcelain_pot', 'gold_goblet', 'bronze_mirror', 'gold_key'] : []),
        ...UNIQUE_BACKUP_PROPS,
      ];
      kind = fallbackOrder.find((k) => !used.has(k)) || kind;
    }
    used.add(kind);
    resolvedScenePropMap.set(id, kind);
  }
  return resolvedScenePropMap.get(meta.id);
}

/**
 * 테스트·검증용: 특정 아이템의 최종 배정 2.5D 소품 타입을 반환합니다.
 */
export function getResolvedPropKind(itemId) {
  return getUniquePropKind(getItemMeta(itemId));
}

// ================== 2.5D 개별 소품 렌더러 ==================

function drawProp(ctx, propKind, meta) {
  const hue = meta?.hue ?? 32;
  const lv = meta?.lv ?? 1;
  const cLight = getTreeCssColor(hue, 80, 68);
  const cMain = getTreeCssColor(hue, 72, 48);
  const cDark = getTreeCssColor(hue, 68, 26);
  const goldL = '#fff1b5';
  const goldM = '#e2b646';
  const goldD = '#8e6214';
  const crimL = '#e84c5e';
  const crimM = '#ad1e32';
  const crimD = '#590b17';

  // Lv.4 아이템은 은은한 황금 후광으로 최고 단계 직관 표시 (숫자 대신 시각적 화려함)
  if (meta?.kind === 'item' && lv >= 4) {
    drawAuraGlow(ctx, 'rgba(242, 198, 78, 0.34)', 54);
  } else if (meta?.kind === 'special') {
    drawAuraGlow(ctx, 'rgba(255, 210, 88, 0.5)', 58);
  }

  switch (propKind) {
    // -------- 에너지 1, 2, 3 --------
    case 'energy_1': {
      drawGroundShadow(ctx, 36, 26, 8);
      // 2.5D 호박빛 에너지 구슬
      const g = ctx.createRadialGradient(-8, -10, 4, 0, 0, 30);
      g.addColorStop(0, '#fff9d6');
      g.addColorStop(0.45, '#f6be32');
      g.addColorStop(1, '#a8550c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffe999';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      drawGloss(ctx, -9, -11, 8, 5, -0.5, 0.55);
      // 번개 마크
      ctx.fillStyle = '#4a1b04';
      ctx.beginPath();
      ctx.moveTo(4, -15); ctx.lineTo(-10, 2); ctx.lineTo(0, 2);
      ctx.lineTo(-4, 15); ctx.lineTo(10, -2); ctx.lineTo(0, -2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'energy_2': {
      drawGroundShadow(ctx, 38, 30, 9);
      // 2.5D 황실 인삼차 보주(이중 링)
      ctx.strokeStyle = goldM;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, 2, 36, 20, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      const g = ctx.createRadialGradient(-9, -10, 4, 0, 0, 32);
      g.addColorStop(0, '#fffce0');
      g.addColorStop(0.5, '#ffae24');
      g.addColorStop(1, '#9c3a08');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff0a8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      drawGloss(ctx, -10, -12, 9, 5, -0.5, 0.6);
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.moveTo(5, -16); ctx.lineTo(-11, 2); ctx.lineTo(0, 2);
      ctx.lineTo(-5, 16); ctx.lineTo(11, -2); ctx.lineTo(0, -2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'energy_3': {
      drawAuraGlow(ctx, 'rgba(255, 198, 54, 0.45)', 54);
      drawGroundShadow(ctx, 40, 34, 10);
      // 2.5D 불로 영약단 (팔각 금관 보주)
      ctx.fillStyle = make3DGrad(ctx, -32, -32, 32, 32, '#fff5ba', '#ff9b19', '#8a2308');
      drawStarPoly(ctx, 0, 0, 8, 40, 28);
      ctx.fill();
      ctx.strokeStyle = '#fff5cc';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#fffef0';
      ctx.beginPath();
      ctx.moveTo(6, -18); ctx.lineTo(-13, 2); ctx.lineTo(0, 2);
      ctx.lineTo(-6, 18); ctx.lineTo(13, -2); ctx.lineTo(0, -2);
      ctx.closePath();
      ctx.fill();
      break;
    }

    // -------- 크로스 머지 핵심 결실 (황실 옥새·쌍룡 보패) --------
    case 'cross_relic': {
      drawGroundShadow(ctx, 44, 38, 11, 0.3);
      // 붉은 비단 술
      ctx.strokeStyle = crimM;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-10, 26); ctx.lineTo(-15, 45);
      ctx.moveTo(0, 28); ctx.lineTo(0, 48);
      ctx.moveTo(10, 26); ctx.lineTo(15, 45);
      ctx.stroke();
      // 황금 8각 용패 몸체 (두께 + 전면)
      ctx.fillStyle = goldD;
      drawStarPoly(ctx, 0, 5, 8, 42, 31);
      ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, -34, -36, 34, 36, goldL, goldM, '#a8741a');
      drawStarPoly(ctx, 0, -1, 8, 41, 30);
      ctx.fill();
      ctx.strokeStyle = '#fff7cc';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // 중앙 홍옥 보석
      const gem = ctx.createRadialGradient(-5, -7, 3, 0, -1, 20);
      gem.addColorStop(0, '#ff8e9c');
      gem.addColorStop(0.5, crimM);
      gem.addColorStop(1, crimD);
      ctx.fillStyle = gem;
      ctx.beginPath();
      ctx.arc(0, -1, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      drawGloss(ctx, -6, -8, 6, 3.5, -0.45, 0.65);
      // 중앙 금빛 별 문양
      ctx.fillStyle = '#fff5cc';
      drawStarPoly(ctx, 0, -1, 4, 10, 4);
      ctx.fill();
      break;
    }

    // -------- 1. 벼루와 먹물병 --------
    case 'ink_bottle': {
      drawGroundShadow(ctx, 38, 34, 10);
      // 흑옥 벼루 받침 (입체)
      ctx.fillStyle = '#1b1d24';
      rRect(ctx, -34, 6, 68, 24, 9);
      ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, -32, -4, 32, 22, '#4a5060', '#2b303c', '#181b22');
      rRect(ctx, -34, 0, 68, 22, 9);
      ctx.fill();
      ctx.strokeStyle = goldM;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // 먹물 웅덩이
      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.ellipse(-6, 11, 20, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      drawGloss(ctx, -11, 9, 7, 2.2, 0, 0.35);
      // 도자기 먹물병 (우측)
      ctx.fillStyle = make3DGrad(ctx, 4, -30, 32, 12, cLight, cMain, cDark);
      ctx.beginPath();
      ctx.arc(16, -6, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // 병목 & 마개
      ctx.fillStyle = cDark;
      rRect(ctx, 10, -30, 12, 10, 3);
      ctx.fill();
      ctx.fillStyle = crimM;
      rRect(ctx, 11, -36, 10, 7, 3);
      ctx.fill();
      drawGloss(ctx, 10, -12, 5, 3, -0.4, 0.5);
      break;
    }

    // -------- 2. 한지 두루마리 --------
    case 'scroll_roll': {
      drawGroundShadow(ctx, 38, 36, 9);
      ctx.save();
      ctx.rotate(-0.22);
      // 양쪽 나무 축 (입체)
      ctx.fillStyle = '#5c3318';
      rRect(ctx, -44, -15, 11, 30, 4);
      ctx.fill();
      rRect(ctx, 33, -15, 11, 30, 4);
      ctx.fill();
      ctx.fillStyle = goldM;
      ctx.fillRect(-45, -13, 4, 26);
      ctx.fillRect(41, -13, 4, 26);
      // 한지 본체 (원통 그라데이션)
      ctx.fillStyle = make3DGrad(ctx, 0, -22, 0, 22, '#fffdf5', '#f2e4c4', '#c9b086');
      rRect(ctx, -35, -20, 70, 40, 6);
      ctx.fill();
      ctx.strokeStyle = '#a88753';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // 테마 컬러 비단 띠
      ctx.fillStyle = make3DGrad(ctx, -6, -20, 6, 20, cLight, cMain, cDark);
      ctx.fillRect(-7, -21, 14, 42);
      // 금장 버클
      ctx.fillStyle = goldL;
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = goldD;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      drawGloss(ctx, -18, -11, 12, 4, 0, 0.5);
      ctx.restore();
      break;
    }

    // -------- 3. 밀랍 봉인 서찰 --------
    case 'wax_letter': {
      drawGroundShadow(ctx, 38, 36, 10);
      // 봉투 그림자 두께
      ctx.fillStyle = '#a38760';
      rRect(ctx, -37, -18, 74, 50, 7);
      ctx.fill();
      // 봉투 본체
      ctx.fillStyle = make3DGrad(ctx, -36, -24, 36, 28, '#fffaf0', '#f0dfc0', '#d1b588');
      rRect(ctx, -37, -24, 74, 50, 7);
      ctx.fill();
      ctx.strokeStyle = '#b08e5a';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 봉투 덮개 V 라인
      ctx.fillStyle = make3DGrad(ctx, 0, -24, 0, 8, '#fffdf7', '#e8d4ad', '#cfb280');
      ctx.beginPath();
      ctx.moveTo(-36, -22); ctx.lineTo(0, 6); ctx.lineTo(36, -22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ba9762';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // 붉은 밀랍 봉인 (입체)
      const wax = ctx.createRadialGradient(-3, 2, 2, 0, 6, 14);
      wax.addColorStop(0, crimL);
      wax.addColorStop(0.6, crimM);
      wax.addColorStop(1, crimD);
      ctx.fillStyle = wax;
      ctx.beginPath();
      ctx.arc(0, 6, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      drawGloss(ctx, -4, 1, 4, 2.5, -0.4, 0.55);
      break;
    }

    // -------- 4. 황실 밀약서 / 어명서 (금장 두루마리 펼침) --------
    case 'imperial_decree': {
      drawGroundShadow(ctx, 42, 40, 10);
      // 황금 어명서 펼친 판
      ctx.fillStyle = goldD;
      rRect(ctx, -40, -22, 80, 54, 7);
      ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, -38, -26, 38, 26, '#fff3bf', '#f0c75e', '#c98e22');
      rRect(ctx, -40, -26, 80, 52, 7);
      ctx.fill();
      ctx.strokeStyle = '#fff7d4';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // 양쪽 비단 축
      ctx.fillStyle = make3DGrad(ctx, -46, -32, -34, 32, crimL, crimM, crimD);
      rRect(ctx, -46, -32, 11, 64, 5);
      ctx.fill();
      rRect(ctx, 35, -32, 11, 64, 5);
      ctx.fill();
      // 내부 서예 먹선 표현
      ctx.strokeStyle = 'rgba(74, 36, 12, 0.72)';
      ctx.lineWidth = 2.4;
      for (let x = -22; x <= 22; x += 11) {
        ctx.beginPath();
        ctx.moveTo(x, -15);
        ctx.lineTo(x, 12);
        ctx.stroke();
      }
      // 붉은 어보 도장
      ctx.fillStyle = crimM;
      rRect(ctx, -10, 4, 20, 18, 3);
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      break;
    }

    // -------- 5. 고서 / 장부 --------
    case 'bound_book': {
      drawGroundShadow(ctx, 40, 36, 10);
      // 책 페이지 두께
      ctx.fillStyle = '#efe3cc';
      rRect(ctx, -30, -24, 62, 58, 6);
      ctx.fill();
      ctx.strokeStyle = '#b89f74';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // 표지 (입체 시프트)
      ctx.fillStyle = make3DGrad(ctx, -34, -30, 28, 28, cLight, cMain, cDark);
      rRect(ctx, -34, -30, 60, 56, 6);
      ctx.fill();
      ctx.strokeStyle = goldM;
      ctx.lineWidth = 2;
      ctx.stroke();
      // 선장본 실 매듭
      ctx.strokeStyle = '#fff5dc';
      ctx.lineWidth = 2;
      for (let y = -18; y <= 14; y += 11) {
        ctx.beginPath();
        ctx.moveTo(-34, y); ctx.lineTo(-22, y);
        ctx.stroke();
      }
      // 흰 제목 띠
      ctx.fillStyle = '#fffaf0';
      rRect(ctx, -10, -22, 24, 36, 3);
      ctx.fill();
      ctx.strokeStyle = goldD;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      drawGloss(ctx, -16, -20, 10, 4, -0.3, 0.3);
      break;
    }

    // -------- 6. 찻잎 다발 --------
    case 'tea_leaves': {
      drawGroundShadow(ctx, 36, 30, 9);
      const drawLeaf = (rot, sx, sy, lColor, dColor) => {
        ctx.save();
        ctx.rotate(rot);
        ctx.scale(sx, sy);
        ctx.fillStyle = make3DGrad(ctx, -18, -32, 18, 26, lColor, '#2e9e6e', dColor);
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.quadraticCurveTo(26, -8, 0, 28);
        ctx.quadraticCurveTo(-26, -8, 0, -34);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#b4f5d2';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // 잎맥
        ctx.strokeStyle = 'rgba(230, 255, 240, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -24); ctx.lineTo(0, 20);
        ctx.stroke();
        ctx.restore();
      };
      drawLeaf(-0.55, 0.85, 0.85, '#7de0ab', '#185e41');
      drawLeaf(0.55, 0.85, 0.85, '#6cd49c', '#145238');
      drawLeaf(0, 1, 1, '#9cf2c2', '#1d7550');
      // 붉은 묶음 끈
      ctx.fillStyle = crimM;
      rRect(ctx, -11, 14, 22, 7, 3);
      ctx.fill();
      break;
    }

    // -------- 7. 청화 백자 다기(주전자) --------
    case 'porcelain_pot': {
      drawGroundShadow(ctx, 38, 34, 10);
      // 손잡이
      ctx.strokeStyle = '#d6e3eb';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(24, 0, 15, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      // 주둥이
      ctx.strokeStyle = '#e8f1f7';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-22, 4); ctx.quadraticCurveTo(-36, -2, -39, -16);
      ctx.stroke();
      ctx.lineCap = 'butt';
      // 백자 몸체
      const body = ctx.createRadialGradient(-9, -8, 4, 0, 4, 30);
      body.addColorStop(0, '#ffffff');
      body.addColorStop(0.6, '#e1eef5');
      body.addColorStop(1, '#9eb7c7');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(0, 4, 28, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7395b0';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // 청화 무늬 띠
      ctx.strokeStyle = '#2d689e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 6, 26, 7, 0, 0.2, Math.PI - 0.2);
      ctx.stroke();
      // 뚜껑 & 꼭지
      ctx.fillStyle = '#f5fafd';
      ctx.beginPath();
      ctx.ellipse(0, -18, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2d689e';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = goldM;
      ctx.beginPath();
      ctx.arc(0, -26, 5, 0, Math.PI * 2);
      ctx.fill();
      drawGloss(ctx, -10, -4, 8, 5, -0.4, 0.7);
      break;
    }

    // -------- 8. 해독 약차 / 매화차 / 커피잔 (김이 피어오르는 잔) --------
    case 'steaming_tea': {
      drawGroundShadow(ctx, 38, 32, 9);
      // 받침 접시
      ctx.fillStyle = make3DGrad(ctx, -34, 18, 34, 30, '#e3d5ba', '#b89f74', '#7a6342');
      ctx.beginPath();
      ctx.ellipse(0, 24, 34, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // 잔 몸체
      ctx.fillStyle = make3DGrad(ctx, -26, -8, 26, 24, cLight, cMain, cDark);
      ctx.beginPath();
      ctx.moveTo(-25, -8);
      ctx.quadraticCurveTo(-24, 24, 0, 25);
      ctx.quadraticCurveTo(24, 24, 25, -8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2;
      ctx.stroke();
      // 찻물 수면
      ctx.fillStyle = '#3dc48f';
      ctx.beginPath();
      ctx.ellipse(0, -8, 23, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      // 피어오르는 김 3줄기
      ctx.strokeStyle = 'rgba(255, 250, 230, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      [-10, 0, 10].forEach((sx, i) => {
        ctx.beginPath();
        ctx.moveTo(sx, -16);
        ctx.quadraticCurveTo(sx - 5, -26, sx + 4, -36 - (i === 1 ? 5 : 0));
        ctx.stroke();
      });
      ctx.lineCap = 'butt';
      drawGloss(ctx, -12, 4, 6, 9, -0.15, 0.35);
      break;
    }

    // -------- 9. 황제의 옥패 / 통행패 / 영패 --------
    case 'jade_pendant': {
      drawGroundShadow(ctx, 42, 30, 9);
      // 상단 붉은 매듭
      ctx.strokeStyle = crimM;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, -40); ctx.lineTo(0, -24);
      ctx.stroke();
      ctx.fillStyle = crimM;
      ctx.beginPath();
      ctx.arc(0, -32, 6, 0, Math.PI * 2);
      ctx.fill();
      // 하단 황금 술
      ctx.strokeStyle = goldM;
      ctx.lineWidth = 3;
      [-7, 0, 7].forEach((tx) => {
        ctx.beginPath();
        ctx.moveTo(tx * 0.4, 24); ctx.lineTo(tx, 43);
        ctx.stroke();
      });
      // 옥패 입체 두께 + 본체
      ctx.fillStyle = cDark;
      ctx.beginPath();
      ctx.arc(0, 4, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, -24, -24, 24, 24, cLight, cMain, cDark);
      ctx.beginPath();
      ctx.arc(0, 0, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      // 중앙 구멍 (옥벽 스타일)
      ctx.fillStyle = 'rgba(255, 250, 235, 0.9)';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = goldM;
      ctx.lineWidth = 2;
      ctx.stroke();
      drawGloss(ctx, -10, -11, 8, 4.5, -0.5, 0.55);
      break;
    }

    // -------- 9-B. 황실 영패 / 지휘패 (세로 직사각 금장 어패) --------
    case 'command_plaque': {
      drawGroundShadow(ctx, 44, 30, 9);
      // 상단 붉은 매듭 고리
      ctx.strokeStyle = crimM;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -37, 6, 0, Math.PI * 2);
      ctx.stroke();
      // 입체 뒷면 두께
      ctx.fillStyle = goldD;
      rRect(ctx, -22, -26, 44, 62, 9);
      ctx.fill();
      // 황금 테두리 패 본체
      ctx.fillStyle = make3DGrad(ctx, -22, -30, 22, 32, cLight, cMain, cDark);
      rRect(ctx, -22, -30, 44, 60, 9);
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      // 내부 금장 테두리 & 마름모 문장
      ctx.strokeStyle = 'rgba(255, 244, 200, 0.75)';
      ctx.lineWidth = 1.4;
      rRect(ctx, -16, -24, 32, 48, 6);
      ctx.stroke();
      ctx.fillStyle = goldL;
      ctx.beginPath();
      ctx.moveTo(0, -14); ctx.lineTo(10, 0); ctx.lineTo(0, 14); ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      // 하단 술
      ctx.strokeStyle = goldM;
      ctx.lineWidth = 2.6;
      [-5, 0, 5].forEach((tx) => {
        ctx.beginPath(); ctx.moveTo(tx * 0.5, 30); ctx.lineTo(tx, 44); ctx.stroke();
      });
      drawGloss(ctx, -8, -16, 6, 10, -0.2, 0.4);
      break;
    }

    // -------- 10. 붉은 촛농 / 인주 --------
    case 'red_wax': {
      drawGroundShadow(ctx, 36, 32, 9);
      // 붉은 밀랍 웅덩이
      ctx.fillStyle = make3DGrad(ctx, -28, -14, 28, 28, crimL, crimM, crimD);
      ctx.beginPath();
      ctx.moveTo(-28, 8);
      ctx.bezierCurveTo(-36, -12, -12, -26, 2, -20);
      ctx.bezierCurveTo(22, -28, 38, -6, 30, 12);
      ctx.bezierCurveTo(24, 30, -18, 32, -28, 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ff9ca8';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // 안쪽 찍힌 링
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 4, 13, 0, Math.PI * 2);
      ctx.stroke();
      drawGloss(ctx, -10, -6, 7, 3.5, -0.4, 0.55);
      break;
    }

    // -------- 11. 황실 인장 / 옥새 --------
    case 'imperial_seal': {
      drawGroundShadow(ctx, 42, 36, 10);
      // 받침 3D 정육면체
      ctx.fillStyle = goldD;
      rRect(ctx, -30, 4, 60, 28, 6);
      ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, -30, -4, 30, 24, goldL, goldM, '#a17018');
      rRect(ctx, -30, -4, 60, 26, 6);
      ctx.fill();
      ctx.strokeStyle = '#fff5cc';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 상단 용머리 손잡이
      ctx.fillStyle = make3DGrad(ctx, -16, -34, 16, -2, cLight, cMain, cDark);
      ctx.beginPath();
      ctx.moveTo(-16, -4);
      ctx.quadraticCurveTo(-20, -34, 0, -36);
      ctx.quadraticCurveTo(20, -34, 16, -4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2;
      ctx.stroke();
      // 정면 붉은 보석
      ctx.fillStyle = crimM;
      rRect(ctx, -10, 3, 20, 12, 3);
      ctx.fill();
      drawGloss(ctx, -8, -22, 6, 3.5, -0.3, 0.5);
      break;
    }

    // -------- 12. 비단 부채 / 병풍 --------
    case 'folding_fan': {
      drawGroundShadow(ctx, 38, 34, 9);
      // 부채살 + 비단 부채면
      ctx.fillStyle = make3DGrad(ctx, -40, -30, 40, 24, cLight, cMain, cDark);
      ctx.beginPath();
      ctx.moveTo(0, 30);
      ctx.arc(0, 30, 56, Math.PI * 1.15, Math.PI * 1.85);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // 금빛 부채살 선
      ctx.strokeStyle = 'rgba(255, 240, 190, 0.55)';
      ctx.lineWidth = 1.4;
      for (let a = 1.25; a <= 1.75; a += 0.125) {
        ctx.beginPath();
        ctx.moveTo(0, 30);
        ctx.lineTo(Math.cos(Math.PI * a) * 52, 30 + Math.sin(Math.PI * a) * 52);
        ctx.stroke();
      }
      // 매화 꽃 점 장식
      ctx.fillStyle = '#ffe5ec';
      [[-14, -10], [8, -16], [20, -4]].forEach(([fx, fy]) => {
        ctx.beginPath();
        ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });
      // 부채 축
      ctx.fillStyle = goldM;
      ctx.beginPath();
      ctx.arc(0, 28, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // -------- 13. 옥비녀 / 봉황 비녀 --------
    case 'phoenix_hairpin': {
      drawGroundShadow(ctx, 38, 34, 9);
      ctx.save();
      ctx.rotate(-0.55);
      // 비녀 대
      ctx.fillStyle = make3DGrad(ctx, -42, -3, 30, 3, goldL, goldM, goldD);
      ctx.beginPath();
      ctx.moveTo(-44, 0); ctx.lineTo(24, -4); ctx.lineTo(24, 4);
      ctx.closePath();
      ctx.fill();
      // 화려한 보석 꽃머리
      ctx.fillStyle = make3DGrad(ctx, 10, -18, 42, 18, cLight, cMain, cDark);
      drawStarPoly(ctx, 26, 0, 6, 19, 10);
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff5d1';
      ctx.beginPath();
      ctx.arc(26, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // 진주 술
      ctx.fillStyle = '#fff6e6';
      ctx.beginPath();
      ctx.arc(24, 12, 4, 0, Math.PI * 2);
      ctx.arc(26, 22, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // -------- 14. 금잔 / 백옥 술잔 --------
    case 'gold_goblet': {
      drawGroundShadow(ctx, 40, 28, 9);
      // 잔 받침
      ctx.fillStyle = make3DGrad(ctx, -20, 26, 20, 36, goldL, goldM, goldD);
      ctx.beginPath();
      ctx.ellipse(0, 30, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      // 기둥
      ctx.fillStyle = goldM;
      ctx.fillRect(-5, 10, 10, 20);
      // 잔 컵
      ctx.fillStyle = make3DGrad(ctx, -26, -28, 26, 12, cLight, cMain, cDark);
      ctx.beginPath();
      ctx.moveTo(-26, -24);
      ctx.quadraticCurveTo(-24, 14, 0, 15);
      ctx.quadraticCurveTo(24, 14, 26, -24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // 붉은 술 수면
      ctx.fillStyle = crimM;
      ctx.beginPath();
      ctx.ellipse(0, -23, 23, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      drawGloss(ctx, -11, -8, 6, 10, -0.15, 0.45);
      break;
    }

    // -------- 15. 과실주 / 황금 술병 --------
    case 'wine_flask': {
      drawGroundShadow(ctx, 40, 30, 9);
      // 호리병 몸체
      ctx.fillStyle = make3DGrad(ctx, -26, -12, 26, 36, cLight, cMain, cDark);
      ctx.beginPath();
      ctx.arc(0, 12, 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -16, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2;
      ctx.stroke();
      // 마개
      ctx.fillStyle = crimM;
      rRect(ctx, -6, -38, 12, 10, 4);
      ctx.fill();
      // 허리 붉은 끈
      ctx.fillStyle = goldM;
      rRect(ctx, -13, -7, 26, 6, 3);
      ctx.fill();
      drawGloss(ctx, -10, 8, 6, 10, -0.25, 0.45);
      break;
    }

    // -------- 16. 마른 씨앗 / 개량 볍씨 --------
    case 'golden_seeds': {
      drawGroundShadow(ctx, 36, 32, 9);
      const seeds = [[-16, 6, -0.4], [0, -10, 0.1], [16, 8, 0.5], [-4, 14, -0.1]];
      seeds.forEach(([x, y, rot]) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.fillStyle = make3DGrad(ctx, -12, -16, 12, 16, '#fff0b0', '#dba235', '#7d5210');
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#6b430b';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        drawGloss(ctx, -3, -5, 3, 6, -0.2, 0.5);
        ctx.restore();
      });
      break;
    }

    // -------- 17. 내성 묘목 --------
    case 'jade_sprout': {
      drawGroundShadow(ctx, 38, 30, 9);
      // 흙 화분/받침
      ctx.fillStyle = make3DGrad(ctx, -20, 14, 20, 34, '#a87648', '#754b27', '#422811');
      ctx.beginPath();
      ctx.ellipse(0, 26, 24, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // 줄기
      ctx.strokeStyle = '#3bb56d';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 24); ctx.quadraticCurveTo(2, 0, 0, -16);
      ctx.stroke();
      // 양쪽 새싹 잎
      [-1, 1].forEach((dir) => {
        ctx.save();
        ctx.translate(0, -10);
        ctx.rotate(dir * 0.65);
        ctx.fillStyle = make3DGrad(ctx, -14, -22, 14, 10, '#a8f7bf', '#35b868', '#156134');
        ctx.beginPath();
        ctx.ellipse(dir * 12, -8, 16, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d4ffe1';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      });
      break;
    }

    // -------- 18. 황금 풍년 벼이삭 --------
    case 'wheat_sheaf': {
      drawGroundShadow(ctx, 40, 32, 9);
      [-0.28, 0, 0.28].forEach((rot) => {
        ctx.save();
        ctx.rotate(rot);
        ctx.strokeStyle = goldD;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 34); ctx.lineTo(0, -34);
        ctx.stroke();
        for (let y = -28; y <= 6; y += 9) {
          ctx.fillStyle = make3DGrad(ctx, -8, y - 5, 8, y + 5, goldL, goldM, goldD);
          ctx.beginPath();
          ctx.ellipse(-6, y, 5, 8, -0.5, 0, Math.PI * 2);
          ctx.ellipse(6, y, 5, 8, 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });
      ctx.fillStyle = crimM;
      rRect(ctx, -12, 12, 24, 8, 3);
      ctx.fill();
      break;
    }

    // -------- 19. 약초 뿌리 --------
    case 'herb_root': {
      drawGroundShadow(ctx, 38, 30, 9);
      // 인삼/약초 뿌리 몸체
      ctx.fillStyle = make3DGrad(ctx, -18, -12, 18, 34, '#f2dfb8', '#c7a268', '#7d5d2f');
      ctx.beginPath();
      ctx.moveTo(-10, -10);
      ctx.quadraticCurveTo(-18, 12, -14, 32);
      ctx.lineTo(-4, 24);
      ctx.lineTo(0, 34);
      ctx.lineTo(8, 22);
      ctx.lineTo(16, 30);
      ctx.quadraticCurveTo(18, 10, 10, -10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6b4d23';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // 상단 푸른 약초 잎
      ctx.fillStyle = '#3dc47e';
      ctx.beginPath();
      ctx.ellipse(-10, -22, 12, 7, -0.5, 0, Math.PI * 2);
      ctx.ellipse(10, -22, 12, 7, 0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // -------- 20. 약탕기 / 청동 향로 --------
    case 'medicine_pot':
    case 'bronze_censer': {
      drawGroundShadow(ctx, 40, 34, 10);
      // 세 다리
      ctx.fillStyle = '#5c3c1e';
      rRect(ctx, -22, 18, 8, 16, 3); ctx.fill();
      rRect(ctx, 14, 18, 8, 16, 3); ctx.fill();
      rRect(ctx, -4, 22, 8, 14, 3); ctx.fill();
      // 양쪽 고리 귀
      ctx.strokeStyle = goldM;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(-28, -4, 9, 0, Math.PI * 2);
      ctx.arc(28, -4, 9, 0, Math.PI * 2);
      ctx.stroke();
      // 솥 몸체
      ctx.fillStyle = make3DGrad(ctx, -28, -18, 28, 24, cLight, cMain, cDark);
      ctx.beginPath();
      ctx.ellipse(0, 4, 28, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2;
      ctx.stroke();
      // 뚜껑 + 연기
      ctx.fillStyle = goldM;
      ctx.beginPath();
      ctx.arc(0, -18, 10, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-6, -26); ctx.quadraticCurveTo(-12, -36, -4, -44);
      ctx.moveTo(6, -26); ctx.quadraticCurveTo(12, -36, 4, -44);
      ctx.stroke();
      drawGloss(ctx, -10, -2, 8, 5, -0.35, 0.45);
      break;
    }

    // -------- 21. 은침 세트 --------
    case 'silver_needles': {
      drawGroundShadow(ctx, 38, 34, 9);
      // 비단 천 받침
      ctx.fillStyle = make3DGrad(ctx, -34, -22, 34, 28, crimL, crimM, crimD);
      rRect(ctx, -34, -22, 68, 48, 8);
      ctx.fill();
      ctx.strokeStyle = goldM;
      ctx.lineWidth = 2;
      ctx.stroke();
      // 은침 4개 나란히
      [-18, -6, 6, 18].forEach((nx) => {
        ctx.strokeStyle = '#e8f3ff';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(nx, -14); ctx.lineTo(nx, 20);
        ctx.stroke();
        ctx.fillStyle = goldL;
        ctx.beginPath();
        ctx.arc(nx, -14, 3.8, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }

    // -------- 22. 해독 영약 / 독약 병 --------
    case 'elixir_bottle': {
      drawGroundShadow(ctx, 40, 28, 9);
      // 유리/옥 플라스크
      ctx.fillStyle = make3DGrad(ctx, -24, -8, 24, 32, cLight, cMain, cDark);
      ctx.beginPath();
      ctx.arc(0, 10, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff3cf';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // 병목 + 코르크
      ctx.fillStyle = cDark;
      rRect(ctx, -8, -26, 16, 16, 4);
      ctx.fill();
      ctx.fillStyle = goldM;
      rRect(ctx, -10, -34, 20, 9, 4);
      ctx.fill();
      // 반짝이는 약액 기포
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(-7, 6, 4.5, 0, Math.PI * 2);
      ctx.arc(7, 15, 3, 0, Math.PI * 2);
      ctx.fill();
      drawGloss(ctx, -9, 2, 6, 10, -0.3, 0.5);
      break;
    }

    // -------- 23. 단검 / 천자의 보검 / 승리의 용검 --------
    case 'imperial_sword': {
      drawGroundShadow(ctx, 40, 34, 9);
      ctx.save();
      ctx.rotate(-0.68);
      // 칼날 (은빛 입체)
      ctx.fillStyle = make3DGrad(ctx, -6, -46, 6, 14, '#ffffff', '#c5d7e8', '#687f96');
      ctx.beginPath();
      ctx.moveTo(0, -48); ctx.lineTo(9, -30); ctx.lineTo(7, 12);
      ctx.lineTo(-7, 12); ctx.lineTo(-9, -30);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#eef6ff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // 황금 코등이
      ctx.fillStyle = make3DGrad(ctx, -20, 8, 20, 18, goldL, goldM, goldD);
      rRect(ctx, -20, 9, 40, 9, 4);
      ctx.fill();
      // 손잡이 + 보석 끝장식
      ctx.fillStyle = cMain;
      rRect(ctx, -5, 18, 10, 20, 3);
      ctx.fill();
      ctx.fillStyle = goldL;
      ctx.beginPath();
      ctx.arc(0, 40, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    // -------- 24. 호랑이 병부 --------
    case 'tiger_tally': {
      drawGroundShadow(ctx, 38, 36, 10);
      // 황금/청동 웅크린 호랑이 실루엣 병부
      ctx.fillStyle = goldD;
      rRect(ctx, -34, -12, 68, 36, 14);
      ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, -34, -22, 34, 24, goldL, goldM, '#9c6c15');
      ctx.beginPath();
      ctx.moveTo(-34, 18);
      ctx.quadraticCurveTo(-36, -12, -16, -22);
      ctx.lineTo(14, -20);
      ctx.quadraticCurveTo(36, -14, 34, 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff5cc';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 중앙 분할선 + 붉은 호랑이 문양
      ctx.strokeStyle = crimM;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -18); ctx.lineTo(0, 18);
      ctx.stroke();
      ctx.fillStyle = crimM;
      ctx.beginPath();
      ctx.arc(-15, -4, 4, 0, Math.PI * 2);
      ctx.fill();
      drawGloss(ctx, 8, -10, 12, 4, 0.2, 0.5);
      break;
    }

    // -------- 25. 방패 / 투구 --------
    case 'war_shield': {
      drawGroundShadow(ctx, 42, 30, 9);
      ctx.fillStyle = make3DGrad(ctx, -30, -34, 30, 34, cLight, cMain, cDark);
      ctx.beginPath();
      ctx.moveTo(0, -36);
      ctx.lineTo(30, -20);
      ctx.quadraticCurveTo(28, 16, 0, 38);
      ctx.quadraticCurveTo(-28, 16, -30, -20);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 3;
      ctx.stroke();
      // 중앙 황금 문장
      ctx.fillStyle = goldM;
      ctx.beginPath();
      ctx.arc(0, -2, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff5cc';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      drawGloss(ctx, -10, -16, 8, 4, -0.4, 0.45);
      break;
    }

    // -------- 26. 궁중 등불 / 봉화 횃불 --------
    case 'palace_lantern': {
      drawAuraGlow(ctx, 'rgba(255, 168, 56, 0.42)', 48);
      drawGroundShadow(ctx, 42, 26, 8);
      // 위아래 금장 뚜껑
      ctx.fillStyle = goldM;
      rRect(ctx, -15, -34, 30, 8, 3); ctx.fill();
      rRect(ctx, -15, 22, 30, 8, 3); ctx.fill();
      // 붉은/황금 등불 몸체
      const lg = ctx.createRadialGradient(0, -4, 4, 0, -4, 28);
      lg.addColorStop(0, '#fff7c2');
      lg.addColorStop(0.5, '#ff8e38');
      lg.addColorStop(1, crimM);
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.ellipse(0, -5, 26, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2;
      ctx.stroke();
      // 등불 살 곡선
      ctx.strokeStyle = 'rgba(130, 30, 12, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, -5, 12, 27, 0, 0, Math.PI * 2);
      ctx.stroke();
      // 술
      ctx.strokeStyle = crimM;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 30); ctx.lineTo(0, 44);
      ctx.stroke();
      break;
    }

    // -------- 27. 천자의 면류관 / 진주 면류관 --------
    case 'imperial_crown': {
      drawGroundShadow(ctx, 38, 34, 9);
      // 면류관 윗판
      ctx.fillStyle = '#24141c';
      rRect(ctx, -38, -26, 76, 12, 4);
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2;
      ctx.stroke();
      // 황금 관 본체
      ctx.fillStyle = make3DGrad(ctx, -26, -14, 26, 22, goldL, goldM, goldD);
      ctx.beginPath();
      ctx.moveTo(-26, 22); ctx.lineTo(-22, -14); ctx.lineTo(22, -14); ctx.lineTo(26, 22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff5cc';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 진주 면류 드리움
      [-26, -13, 0, 13, 26].forEach((px) => {
        ctx.strokeStyle = goldL;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px, -14); ctx.lineTo(px, 8);
        ctx.stroke();
        ctx.fillStyle = '#fff8eb';
        ctx.beginPath();
        ctx.arc(px, 8, 3.4, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }

    // -------- 28. 동심결 매듭 / 붉은 비단 끈 --------
    case 'crimson_knot': {
      drawGroundShadow(ctx, 40, 28, 9);
      ctx.strokeStyle = crimM;
      ctx.lineWidth = 5;
      // 사방 고리
      ctx.beginPath();
      ctx.arc(0, -18, 10, 0, Math.PI * 2);
      ctx.arc(0, 14, 10, 0, Math.PI * 2);
      ctx.arc(-16, -2, 10, 0, Math.PI * 2);
      ctx.arc(16, -2, 10, 0, Math.PI * 2);
      ctx.stroke();
      // 중앙 매듭 마름모
      ctx.fillStyle = make3DGrad(ctx, -14, -16, 14, 12, crimL, crimM, crimD);
      ctx.beginPath();
      ctx.moveTo(0, -16); ctx.lineTo(15, -2); ctx.lineTo(0, 12); ctx.lineTo(-15, -2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2;
      ctx.stroke();
      // 하단 술
      ctx.strokeStyle = crimL;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-4, 24); ctx.lineTo(-7, 42);
      ctx.moveTo(4, 24); ctx.lineTo(7, 42);
      ctx.stroke();
      break;
    }

    // -------- 29. 쌍가락지 / 영원한 구원의 반지 --------
    case 'twin_rings': {
      drawGroundShadow(ctx, 36, 34, 9);
      const drawRing = (cx, cy, strokeC) => {
        ctx.strokeStyle = goldD;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 3, 18, 16, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = strokeC;
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 18, 16, 0, 0, Math.PI * 2);
        ctx.stroke();
      };
      drawRing(-11, 2, goldM);
      drawRing(11, -2, goldL);
      // 보석 세팅
      ctx.fillStyle = crimL;
      drawStarPoly(ctx, 11, -18, 4, 9, 4.5);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      break;
    }

    // -------- 30. 청동 거울 / 나침반 / 회중시계 --------
    case 'bronze_mirror':
    case 'pocket_compass': {
      drawGroundShadow(ctx, 40, 32, 9);
      // 상단 고리
      ctx.strokeStyle = goldM;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -34, 7, 0, Math.PI * 2);
      ctx.stroke();
      // 외곽 황금 케이스
      ctx.fillStyle = make3DGrad(ctx, -30, -28, 30, 32, goldL, goldM, goldD);
      ctx.beginPath();
      ctx.arc(0, 2, 31, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff5cc';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 거울/나침반 판
      ctx.fillStyle = propKind === 'bronze_mirror'
        ? make3DGrad(ctx, -22, -20, 22, 24, '#e6f2f5', '#9ec2cc', '#4f7380')
        : '#1d2236';
      ctx.beginPath();
      ctx.arc(0, 2, 23, 0, Math.PI * 2);
      ctx.fill();
      if (propKind === 'pocket_compass') {
        // 바늘
        ctx.fillStyle = crimL;
        ctx.beginPath();
        ctx.moveTo(0, -16); ctx.lineTo(5, 2); ctx.lineTo(-5, 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e8edf5';
        ctx.beginPath();
        ctx.moveTo(0, 20); ctx.lineTo(5, 2); ctx.lineTo(-5, 2); ctx.closePath(); ctx.fill();
      } else {
        drawGloss(ctx, -8, -8, 9, 4, -0.6, 0.7);
      }
      break;
    }

    // -------- 31. 모래시계 --------
    case 'hourglass_prop': {
      drawGroundShadow(ctx, 42, 28, 8);
      // 상하 나무/황금 판
      ctx.fillStyle = goldM;
      rRect(ctx, -24, -36, 48, 8, 3); ctx.fill();
      rRect(ctx, -24, 28, 48, 8, 3); ctx.fill();
      // 유리병
      ctx.fillStyle = 'rgba(215, 240, 255, 0.78)';
      ctx.beginPath();
      ctx.moveTo(-19, -28); ctx.lineTo(19, -28); ctx.lineTo(4, 0); ctx.lineTo(19, 28);
      ctx.lineTo(-19, 28); ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff8e0';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 황금 모래
      ctx.fillStyle = goldM;
      ctx.beginPath();
      ctx.moveTo(-12, -16); ctx.lineTo(12, -16); ctx.lineTo(0, -2); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-15, 26); ctx.lineTo(15, 26); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill();
      break;
    }

    // -------- 32. 황금 열쇠 --------
    case 'gold_key': {
      drawGroundShadow(ctx, 38, 34, 9);
      ctx.save();
      ctx.rotate(-0.45);
      ctx.strokeStyle = goldM;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(-22, 0, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = make3DGrad(ctx, -10, -4, 38, 4, goldL, goldM, goldD);
      rRect(ctx, -8, -4, 44, 8, 3);
      ctx.fill();
      ctx.fillRect(18, 4, 6, 12);
      ctx.fillRect(28, 4, 6, 9);
      ctx.restore();
      break;
    }

    // -------- 33. 향낭 / 은자 주머니 --------
    case 'silk_pouch': {
      drawGroundShadow(ctx, 40, 30, 9);
      // 주머니 몸체
      ctx.fillStyle = make3DGrad(ctx, -26, -10, 26, 32, cLight, cMain, cDark);
      ctx.beginPath();
      ctx.moveTo(-12, -18);
      ctx.quadraticCurveTo(-32, 6, -22, 26);
      ctx.quadraticCurveTo(0, 36, 22, 26);
      ctx.quadraticCurveTo(32, 6, 12, -18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2;
      ctx.stroke();
      // 주름 입구
      ctx.fillStyle = cLight;
      ctx.beginPath();
      ctx.moveTo(-12, -18); ctx.lineTo(-18, -32); ctx.lineTo(0, -26);
      ctx.lineTo(18, -32); ctx.lineTo(12, -18);
      ctx.closePath();
      ctx.fill();
      // 황금 조임 끈
      ctx.fillStyle = goldM;
      rRect(ctx, -14, -20, 28, 6, 3);
      ctx.fill();
      drawGloss(ctx, -10, 4, 6, 9, -0.2, 0.35);
      break;
    }

    // -------- 34. 비단 수건 / 침의 / 혼례 예복 --------
    case 'silk_cloth':
    case 'royal_robe': {
      drawGroundShadow(ctx, 40, 36, 10);
      ctx.fillStyle = make3DGrad(ctx, -34, -26, 34, 30, cLight, cMain, cDark);
      ctx.beginPath();
      ctx.moveTo(-14, -30);
      ctx.lineTo(-38, -10);
      ctx.lineTo(-28, 6);
      ctx.lineTo(-20, 0);
      ctx.lineTo(-24, 30);
      ctx.lineTo(24, 30);
      ctx.lineTo(20, 0);
      ctx.lineTo(28, 6);
      ctx.lineTo(38, -10);
      ctx.lineTo(14, -30);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // 옷깃 V & 허리띠
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, -28); ctx.lineTo(2, -4); ctx.lineTo(10, -28);
      ctx.stroke();
      ctx.fillStyle = goldM;
      ctx.fillRect(-20, 2, 40, 7);
      break;
    }

    // -------- 35. 쇠뇌 / 신호 화살 --------
    case 'crossbow_arrow': {
      drawGroundShadow(ctx, 38, 34, 9);
      ctx.save();
      ctx.rotate(-0.55);
      // 활대
      ctx.strokeStyle = '#7d4d25';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, -4, 30, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      // 화살대
      ctx.strokeStyle = goldM;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -38); ctx.lineTo(0, 34);
      ctx.stroke();
      // 화살촉
      ctx.fillStyle = '#dce8f5';
      ctx.beginPath();
      ctx.moveTo(0, -44); ctx.lineTo(9, -28); ctx.lineTo(-9, -28);
      ctx.closePath();
      ctx.fill();
      // 붉은 깃
      ctx.fillStyle = crimM;
      ctx.beginPath();
      ctx.moveTo(0, 20); ctx.lineTo(-11, 34); ctx.lineTo(0, 30); ctx.lineTo(11, 34);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }

    // -------- 36. 현대식 노트북 / 만년필 / 기타 특수 --------
    case 'laptop_pair': {
      drawGroundShadow(ctx, 38, 38, 9);
      // 화면
      ctx.fillStyle = '#2d3345';
      rRect(ctx, -30, -26, 60, 38, 5);
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = make3DGrad(ctx, -26, -22, 26, 8, '#8be0ff', '#4b86c9', '#2b4075');
      rRect(ctx, -26, -22, 52, 30, 3);
      ctx.fill();
      // 키보드 베이스
      ctx.fillStyle = '#d4dae3';
      ctx.beginPath();
      ctx.moveTo(-32, 12); ctx.lineTo(32, 12); ctx.lineTo(40, 26); ctx.lineTo(-40, 26);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'fountain_pen': {
      drawGroundShadow(ctx, 38, 32, 8);
      ctx.save();
      ctx.rotate(-0.65);
      ctx.fillStyle = make3DGrad(ctx, -7, -36, 7, 16, cLight, cMain, cDark);
      rRect(ctx, -7, -36, 14, 52, 6);
      ctx.fill();
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // 금 펜촉
      ctx.fillStyle = goldL;
      ctx.beginPath();
      ctx.moveTo(-6, 16); ctx.lineTo(6, 16); ctx.lineTo(0, 38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'lacquer_chest':
    case 'grain_sack':
    case 'tea_tray':
    case 'jade_pillow':
    case 'portrait_frame':
    case 'bookmark':
    case 'bamboo_ruler':
    case 'command_baton':
    case 'rope_coil':
    case 'iron_brand':
    case 'pipa_lute':
    case 'war_banner': {
      drawGroundShadow(ctx, 40, 36, 10);
      // 세부 변주형 2.5D 황실 보물함 / 군기 / 족자함
      if (propKind === 'war_banner') {
        ctx.strokeStyle = goldM;
        ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(-22, -38); ctx.lineTo(-22, 38); ctx.stroke();
        ctx.fillStyle = make3DGrad(ctx, -20, -34, 34, 14, cLight, cMain, cDark);
        ctx.beginPath();
        ctx.moveTo(-20, -34); ctx.lineTo(34, -20); ctx.lineTo(22, -4); ctx.lineTo(34, 12); ctx.lineTo(-20, 14);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = goldL; ctx.lineWidth = 2; ctx.stroke();
      } else if (propKind === 'command_baton' || propKind === 'bamboo_ruler') {
        ctx.save();
        ctx.rotate(-0.55);
        ctx.fillStyle = make3DGrad(ctx, -9, -38, 9, 38, cLight, cMain, cDark);
        rRect(ctx, -9, -38, 18, 76, 8);
        ctx.fill();
        ctx.strokeStyle = goldL; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
      } else {
        // 칠기 보함/액자/다과상
        ctx.fillStyle = cDark;
        rRect(ctx, -34, -14, 68, 44, 8);
        ctx.fill();
        ctx.fillStyle = make3DGrad(ctx, -34, -22, 34, 24, cLight, cMain, cDark);
        rRect(ctx, -34, -22, 68, 44, 8);
        ctx.fill();
        ctx.strokeStyle = goldL;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = goldL;
        rRect(ctx, -10, -4, 20, 12, 4);
        ctx.fill();
        drawGloss(ctx, -14, -14, 14, 4, 0, 0.35);
      }
      break;
    }

    // -------- 생성기 (트리별 고유 3D 용기/보함 — 동일 가방 금지) --------
    default: {
      drawGroundShadow(ctx, 42, 38, 11, 0.32);
      const shape = meta?.shape || 'box';
      ctx.fillStyle = make3DGrad(ctx, -36, -34, 36, 36, cLight, cMain, cDark);
      ctx.strokeStyle = goldL;
      ctx.lineWidth = 3;

      if (shape === 'tea' || shape === 'herb' || shape === 'censer' || shape === 'goblet') {
        // 팔각 청자/옥 다기 보함
        ctx.beginPath();
        ctx.moveTo(-26, -24); ctx.lineTo(26, -24); ctx.lineTo(38, 2);
        ctx.lineTo(26, 32); ctx.lineTo(-26, 32); ctx.lineTo(-38, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = goldL;
        ctx.beginPath(); ctx.arc(0, -32, 8, 0, Math.PI * 2); ctx.fill();
      } else if (shape === 'blade' || shape === 'shield' || shape === 'tally') {
        // 육각 병부 무기고 함
        ctx.beginPath();
        ctx.moveTo(0, -38); ctx.lineTo(36, -18); ctx.lineTo(30, 22);
        ctx.lineTo(0, 36); ctx.lineTo(-30, 22); ctx.lineTo(-36, -18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (shape === 'scroll' || shape === 'book' || shape === 'ledger') {
        // 황실 금장 서함 (원통형 어서함)
        rRect(ctx, -36, -26, 72, 56, 14);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = goldM;
        ctx.fillRect(-36, -4, 72, 9);
      } else {
        // 지붕형 황실 옥궤
        ctx.beginPath();
        ctx.moveTo(-28, -30); ctx.lineTo(28, -30); ctx.lineTo(38, -8);
        ctx.lineTo(34, 30); ctx.lineTo(-34, 30); ctx.lineTo(-38, -8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 중앙 황금 문장 & 번개 스폰 엠블럼
      ctx.fillStyle = goldL;
      ctx.beginPath();
      ctx.arc(0, 4, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = goldD;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#3a140c';
      ctx.beginPath();
      ctx.moveTo(3, -5); ctx.lineTo(-6, 5); ctx.lineTo(0, 5);
      ctx.lineTo(-3, 13); ctx.lineTo(6, 3); ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();
      drawGloss(ctx, -14, -18, 12, 4.5, -0.2, 0.35);
      break;
    }
  }
}

/**
 * 아이템 ID에 해당하는 128x128 2.5D 일러스트 캔버스를 반환합니다 (캐시됨).
 */
export function getItemArtCanvas(itemId) {
  if (canvasCache.has(itemId)) return canvasCache.get(itemId);

  const meta = getItemMeta(itemId);
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.save();
  ctx.translate(64, 64);
  const propKind = getUniquePropKind(meta);
  drawProp(ctx, propKind, meta);
  ctx.restore();

  canvasCache.set(itemId, canvas);
  return canvas;
}

/**
 * DOM UI(의뢰 바, 조합 가이드, 인스펙터)에서 보드와 100% 동일한 2.5D 그림을 쓰기 위한 Data URL 반환
 */
export function getItemDataUrl(itemId) {
  if (dataUrlCache.has(itemId)) return dataUrlCache.get(itemId);
  const canvas = getItemArtCanvas(itemId);
  const url = canvas.toDataURL('image/png');
  dataUrlCache.set(itemId, url);
  return url;
}
