/**
 * How Dare You?! (성하체통) 아이템별 고유 2.5D 입체 일러스트 엔진
 * - 모든 아이템(Lv.1~4, 크로스 결실, 에너지 1~3, 생성기)에 숫자 배지 없이도
 *   그림만으로 즉시 구분되는 고유 2.5D 입체 소품 아트를 생성합니다.
 * - 보드(PixiJS 캔버스)와 의뢰 바/인스펙터(DOM <img>)가 100% 동일한 2.5D 이미지를 공유합니다.
 */

import { getItemMeta, getTreeCssColor } from './config.js?v=20261209v13';
import { ART_ID_SPECS, PALETTE_HUES } from './art_specs.js?v=20261209v13';

const canvasCache = new Map();
const dataUrlCache = new Map();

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

  // 4) 신규 5~8단계 및 특화 소품 매핑 (완전 독립 실루엣)
  if (n.includes('황금괴')) return 'gold_ingot';
  if (n.includes('설련화') || n.includes('꽃다발') || n.includes('꽃가지')) return 'lotus_flower';
  if (n.includes('전쟁 북')) return 'war_drum';
  if (n.includes('언월도') || n.includes('장창')) return 'halberd';
  if (n.includes('수레')) return 'imperial_cart';
  if (n.includes('약절구')) return 'jade_mortar';
  if (n.includes('투구')) return 'royal_helmet';
  if (n.includes('갑주')) return 'royal_armor';
  if (n.includes('목걸이') || n.includes('머리장식')) return 'pearl_necklace';
  if (n.includes('찻통')) return 'tea_caddy';
  if (n.includes('비석') || n.includes('석판') || n.includes('옥판')) return 'stone_tablet';
  if (n.includes('족쇄') || n.includes('빗장')) return 'iron_shackle';
  if (n.includes('자물쇠')) return 'padlock_bronze';
  if (n.includes('옥벽') || n.includes('비취벽')) return 'jade_bi_disc';
  if (n.includes('나팔')) return 'gold_trumpet';
  if (n.includes('어좌') || n.includes('성채')) return 'imperial_throne';
  if (n.includes('과일 쟁반') || n.includes('다과상')) return 'tea_table';
  if (n.includes('장막') || n.includes('병풍')) return 'folding_screen';
  if (n.includes('복면')) return 'dark_mask';
  if (n.includes('수저')) return 'silver_spoon';
  if (n.includes('손목시계')) return 'wrist_watch';
  if (n.includes('단검') || n.includes('보검') || n.includes('명검') || n.includes('수호검') || n.includes('용검') || n.includes('의장검') || n.includes('검집') || n.includes('신검') || n.includes('단죄검')) return 'imperial_sword';
  if (n.includes('화살') || n.includes('쇠뇌')) return 'crossbow_arrow';
  if (n.includes('방패') || n.includes('건틀릿')) return 'war_shield';
  if (n.includes('호각') || n.includes('지휘봉') || n.includes('상아 홀')) return 'command_baton';
  if (n.includes('포박 줄')) return 'rope_coil';
  if (n.includes('인두')) return 'iron_brand';
  if (n.includes('깃발') || n.includes('진법') || n.includes('지휘부') || n.includes('암호표') || n.includes('탁본') || n.includes('물증') || n.includes('증거') || n.includes('계책') || n.includes('작전령') || n.includes('매복령') || n.includes('연회보') || n.includes('밀지') || n.includes('명단') || n.includes('지도')) return 'war_banner';

  const byLv = ['silk_pouch', 'scroll_roll', 'jade_pendant', 'imperial_seal', 'gold_ingot', 'jade_bi_disc', 'royal_helmet', 'imperial_crown'];
  return byLv[Math.min(7, Math.max(0, (meta.lv || 1) - 1))];
}

// 씬 내 16개 아이템(8단계×2트리) 완전 중복 방지용 62종 독립 소품 풀
const UNIQUE_BACKUP_PROPS = [
  'ink_bottle', 'tea_leaves', 'red_wax', 'golden_seeds', 'herb_root', 'silk_pouch', 'bookmark', 'bamboo_ruler', 'rope_coil', 'silver_spoon',
  'scroll_roll', 'porcelain_pot', 'folding_fan', 'phoenix_hairpin', 'gold_goblet', 'jade_sprout', 'silver_needles', 'bronze_mirror', 'gold_key', 'fountain_pen', 'tea_caddy', 'iron_shackle', 'dark_mask', 'padlock_bronze',
  'wax_letter', 'steaming_tea', 'wine_flask', 'elixir_bottle', 'bronze_censer', 'hourglass_prop', 'crimson_knot', 'twin_rings', 'crossbow_arrow', 'war_banner', 'command_baton', 'silk_cloth', 'jade_mortar', 'lotus_flower', 'war_drum', 'wrist_watch',
  'imperial_decree', 'imperial_seal', 'jade_pendant', 'command_plaque', 'tiger_tally', 'imperial_sword', 'war_shield', 'palace_lantern', 'imperial_crown', 'pocket_compass', 'wheat_sheaf', 'bound_book', 'lacquer_chest', 'laptop_pair',
  'gold_ingot', 'halberd', 'imperial_cart', 'royal_helmet', 'royal_armor', 'pearl_necklace', 'stone_tablet', 'jade_bi_disc', 'gold_trumpet', 'imperial_throne', 'tea_table', 'folding_screen',
];

function getUniquePropKind(meta) {
  if (!meta) return 'jade_pendant';
  if (meta.kind !== 'item' || !meta.sceneId) return resolvePropKind(meta);
  if (resolvedScenePropMap.has(meta.id)) return resolvedScenePropMap.get(meta.id);

  // 해당 씬의 전체 16개 아이템(t1_1~8, t2_1~8)을 일괄 배정하여 100% 독립 실루엣 보장
  const scene = STORY_SCENES.find((s) => s.id === meta.sceneId);
  if (!scene) return resolvePropKind(meta);

  const [t1Key, t2Key] = getSceneTreeKeys(scene.id);
  const sceneItemIds = [];
  for (let lv = 1; lv <= 8; lv++) sceneItemIds.push(`${t1Key}_${lv}`);
  for (let lv = 1; lv <= 8; lv++) sceneItemIds.push(`${t2Key}_${lv}`);
  const used = new Set();

  for (const id of sceneItemIds) {
    const m = getItemMeta(id);
    if (!m) continue;
    let kind = resolvePropKind(m);
    if (used.has(kind)) {
      const fallbackOrder = [
        ...(m.lv >= 7 ? ['imperial_throne', 'imperial_crown', 'jade_bi_disc', 'imperial_seal', 'imperial_decree', 'gold_trumpet', 'royal_armor', 'halberd'] : []),
        ...(m.lv >= 5 && m.lv <= 6 ? ['gold_ingot', 'pearl_necklace', 'tea_table', 'folding_screen', 'royal_helmet', 'stone_tablet', 'war_drum', 'lotus_flower', 'jade_mortar', 'imperial_cart', 'tea_caddy'] : []),
        ...(m.lv === 4 ? ['command_plaque', 'tiger_tally', 'imperial_sword', 'pocket_compass', 'palace_lantern', 'war_shield'] : []),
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
 * 테스트·검증용: 특정 아이템의 최종 배정 2.5D 소품 타입 키를 반환합니다.
 */
export function getResolvedPropKind(itemId) {
  const meta = getItemMeta(itemId);
  if (!meta) return 'jade_pendant';
  if (meta.artId && ART_ID_SPECS[meta.artId]) {
    const sp = ART_ID_SPECS[meta.artId];
    return `${sp.base}:${sp.pal}:${sp.orn}`;
  }
  return meta.artId || meta.id;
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

  // 단계별 고급 후광 연출 (숫자 대신 시각적 위엄으로 고단계 구분)
  if (meta?.kind === 'special') {
    drawAuraGlow(ctx, 'rgba(255, 210, 88, 0.52)', 58);
  } else if (meta?.kind === 'item' && lv >= 7) {
    drawAuraGlow(ctx, 'rgba(255, 205, 72, 0.45)', 56);
  } else if (meta?.kind === 'item' && lv >= 5) {
    drawAuraGlow(ctx, 'rgba(130, 224, 198, 0.3)', 52);
  } else if (meta?.kind === 'item' && lv === 4) {
    drawAuraGlow(ctx, 'rgba(242, 198, 78, 0.24)', 48);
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

    // -------- 37~56. 신규 20종 완전 독립 2.5D 고급 소품 렌더러 --------
    case 'gold_ingot': {
      drawGroundShadow(ctx, 36, 38, 10);
      // 원보(황금괴) 입체 배 모양
      ctx.fillStyle = make3DGrad(ctx, -38, -6, 38, 28, goldL, goldM, goldD);
      ctx.beginPath();
      ctx.moveTo(-38, -8); ctx.quadraticCurveTo(-28, 28, 0, 30);
      ctx.quadraticCurveTo(28, 28, 38, -8);
      ctx.quadraticCurveTo(18, 6, 0, 4); ctx.quadraticCurveTo(-18, 6, -38, -8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fff6cc'; ctx.lineWidth = 2; ctx.stroke();
      // 중앙 볼록 금덩이
      ctx.fillStyle = make3DGrad(ctx, -18, -24, 18, 4, '#fff9d6', goldL, goldM);
      ctx.beginPath(); ctx.ellipse(0, -8, 19, 13, 0, 0, Math.PI * 2); ctx.fill();
      drawGloss(ctx, -6, -13, 7, 3.5, -0.3, 0.7);
      break;
    }
    case 'lotus_flower': {
      drawGroundShadow(ctx, 38, 34, 9);
      // 연꽃/설련화 다층 꽃잎
      for (let i = -2; i <= 2; i++) {
        ctx.save(); ctx.rotate(i * 0.42);
        ctx.fillStyle = make3DGrad(ctx, -12, -34, 12, 12, '#fff5f8', i === 0 ? cLight : '#f5b8c8', cMain);
        ctx.beginPath(); ctx.moveTo(0, -34); ctx.quadraticCurveTo(18, -10, 0, 18); ctx.quadraticCurveTo(-18, -10, 0, -34); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = goldM; ctx.beginPath(); ctx.arc(0, 8, 9, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'war_drum': {
      drawGroundShadow(ctx, 40, 36, 10);
      // 나무 받침 X다리
      ctx.strokeStyle = '#63371a'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-24, 34); ctx.lineTo(20, 8); ctx.moveTo(24, 34); ctx.lineTo(-20, 8); ctx.stroke();
      // 붉은 북 몸통
      ctx.fillStyle = make3DGrad(ctx, -34, -26, 34, 22, crimL, crimM, crimD);
      ctx.beginPath(); ctx.ellipse(0, -4, 34, 26, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2.4; ctx.stroke();
      // 북면 가죽
      ctx.fillStyle = '#f5e4c3'; ctx.beginPath(); ctx.ellipse(-10, -4, 18, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = goldD; ctx.lineWidth = 2; ctx.stroke();
      break;
    }
    case 'halberd': {
      drawGroundShadow(ctx, 42, 32, 8);
      ctx.save(); ctx.rotate(-0.65);
      // 긴 창대
      ctx.fillStyle = '#5c3318'; rRect(ctx, -3.5, -36, 7, 82, 3); ctx.fill();
      // 초승달 언월도 칼날
      ctx.fillStyle = make3DGrad(ctx, -8, -46, 26, -4, '#ffffff', '#bfd4e6', '#5e768c');
      ctx.beginPath();
      ctx.moveTo(0, -48); ctx.quadraticCurveTo(28, -32, 18, -2); ctx.quadraticCurveTo(10, -18, 2, -16);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#eef6ff'; ctx.lineWidth = 1.5; ctx.stroke();
      // 붉은 술
      ctx.fillStyle = crimM; ctx.beginPath(); ctx.arc(0, -12, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }
    case 'imperial_cart': {
      drawGroundShadow(ctx, 40, 40, 9);
      // 수레 몸체 + 곡식 자루
      ctx.fillStyle = '#e8d2a0'; ctx.beginPath(); ctx.ellipse(-2, -12, 24, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, -34, -10, 32, 18, '#b57b42', '#824f22', '#4a2a0e');
      rRect(ctx, -34, -8, 62, 24, 5); ctx.fill();
      ctx.strokeStyle = goldM; ctx.lineWidth = 1.8; ctx.stroke();
      // 수레 바퀴
      [-16, 16].forEach((wx) => {
        ctx.fillStyle = '#3d220c'; ctx.beginPath(); ctx.arc(wx, 22, 13, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = goldM; ctx.lineWidth = 3; ctx.stroke();
      });
      break;
    }
    case 'jade_mortar': {
      drawGroundShadow(ctx, 38, 32, 9);
      // 절구공이
      ctx.save(); ctx.rotate(0.45);
      ctx.fillStyle = '#d4e8dc'; rRect(ctx, -5, -42, 10, 38, 5); ctx.fill();
      ctx.restore();
      // 비취 약절구 몸체
      ctx.fillStyle = make3DGrad(ctx, -28, -10, 28, 30, '#a3f0cf', '#2ca378', '#13573e');
      ctx.beginPath(); ctx.moveTo(-28, -8); ctx.quadraticCurveTo(-24, 30, 0, 32); ctx.quadraticCurveTo(24, 30, 28, -8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#d9ffed'; ctx.beginPath(); ctx.ellipse(0, -8, 27, 7, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'royal_helmet': {
      drawGroundShadow(ctx, 40, 34, 9);
      // 상단 붉은 깃 장식
      ctx.fillStyle = crimM; ctx.beginPath(); ctx.moveTo(0, -44); ctx.quadraticCurveTo(14, -30, 0, -22); ctx.quadraticCurveTo(-14, -30, 0, -44); ctx.fill();
      // 황금 투구 돔
      ctx.fillStyle = make3DGrad(ctx, -28, -26, 28, 24, goldL, goldM, goldD);
      ctx.beginPath(); ctx.arc(0, 2, 28, Math.PI, 0); ctx.lineTo(32, 24); ctx.lineTo(-32, 24); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fff5cc'; ctx.lineWidth = 2; ctx.stroke();
      // 안면 T자 슬릿
      ctx.fillStyle = '#29151a'; ctx.fillRect(-14, 2, 28, 6); ctx.fillRect(-4, 2, 8, 20);
      drawGloss(ctx, -10, -14, 8, 4, -0.4, 0.55);
      break;
    }
    case 'royal_armor': {
      drawGroundShadow(ctx, 42, 36, 10);
      // 어깨 견갑 + 갑주 흉갑
      ctx.fillStyle = make3DGrad(ctx, -34, -26, 34, 30, cLight, cMain, cDark);
      ctx.beginPath();
      ctx.moveTo(-16, -28); ctx.lineTo(-38, -14); ctx.lineTo(-30, 4); ctx.lineTo(-22, 0);
      ctx.lineTo(-24, 32); ctx.lineTo(24, 32); ctx.lineTo(22, 0); ctx.lineTo(30, 4); ctx.lineTo(38, -14); ctx.lineTo(16, -28);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2.4; ctx.stroke();
      // 호심경(중앙 원형 방어판)
      ctx.fillStyle = goldL; ctx.beginPath(); ctx.arc(0, -4, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = goldD; ctx.lineWidth = 2; ctx.stroke();
      break;
    }
    case 'pearl_necklace': {
      drawGroundShadow(ctx, 38, 34, 9);
      const pts = 11;
      for (let i = 0; i < pts; i++) {
        const a = Math.PI * 0.15 + (Math.PI * 0.7 * i) / (pts - 1);
        const px = Math.cos(a) * 28;
        const py = Math.sin(a) * 28 - 4;
        ctx.fillStyle = '#fff9f0'; ctx.beginPath(); ctx.arc(px, py, 6.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d4c2a8'; ctx.lineWidth = 1.2; ctx.stroke();
      }
      // 중앙 보석 펜던트
      ctx.fillStyle = make3DGrad(ctx, -10, 14, 10, 38, cLight, cMain, cDark);
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(12, 26); ctx.lineTo(0, 40); ctx.lineTo(-12, 26); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 1.8; ctx.stroke();
      break;
    }
    case 'tea_caddy': {
      drawGroundShadow(ctx, 40, 28, 9);
      // 원통형 청자 찻통
      ctx.fillStyle = make3DGrad(ctx, -22, -22, 22, 28, cLight, cMain, cDark);
      rRect(ctx, -22, -20, 44, 50, 10); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = goldM; rRect(ctx, -16, -30, 32, 12, 5); ctx.fill();
      ctx.fillStyle = '#fff7e6'; rRect(ctx, -11, -8, 22, 26, 4); ctx.fill();
      drawGloss(ctx, -11, -6, 4, 14, 0, 0.35);
      break;
    }
    case 'stone_tablet': {
      drawGroundShadow(ctx, 42, 32, 9);
      // 기단 받침 + 비석
      ctx.fillStyle = '#5c5852'; rRect(ctx, -32, 22, 64, 14, 4); ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, -22, -34, 22, 24, '#e0dcd5', '#a6a095', '#69635a');
      ctx.beginPath(); ctx.moveTo(-22, 22); ctx.lineTo(-22, -24); ctx.quadraticCurveTo(0, -40, 22, -24); ctx.lineTo(22, 22); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = goldM; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#4a433b'; ctx.lineWidth = 2;
      [-8, 0, 8].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, -16); ctx.lineTo(x, 12); ctx.stroke(); });
      break;
    }
    case 'iron_shackle': {
      drawGroundShadow(ctx, 36, 36, 9);
      ctx.strokeStyle = '#738294'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(-20, 4, 14, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(20, 4, 14, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#b4c2d1'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(6, 4); ctx.stroke();
      break;
    }
    case 'padlock_bronze': {
      drawGroundShadow(ctx, 40, 30, 9);
      // 고리
      ctx.strokeStyle = goldM; ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.arc(0, -14, 16, Math.PI, 0); ctx.stroke();
      // 몸체
      ctx.fillStyle = make3DGrad(ctx, -24, -10, 24, 32, goldL, goldM, goldD);
      rRect(ctx, -24, -10, 48, 40, 8); ctx.fill();
      ctx.strokeStyle = '#fff5cc'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#381e0a'; ctx.beginPath(); ctx.arc(0, 6, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-2.5, 8, 5, 11);
      break;
    }
    case 'jade_bi_disc': {
      drawGroundShadow(ctx, 40, 34, 9);
      // 천자 옥벽(대형 원형 비취 옥판)
      ctx.fillStyle = make3DGrad(ctx, -36, -36, 36, 36, '#c2ffe4', '#2eb886', '#0e5940');
      ctx.beginPath(); ctx.arc(0, 0, 35, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#faf6ef'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = goldM; ctx.lineWidth = 2.5; ctx.stroke();
      drawGloss(ctx, -14, -15, 10, 5, -0.5, 0.55);
      break;
    }
    case 'gold_trumpet': {
      drawGroundShadow(ctx, 38, 36, 9);
      ctx.save(); ctx.rotate(-0.45);
      ctx.fillStyle = make3DGrad(ctx, -38, -14, 34, 18, goldL, goldM, goldD);
      ctx.beginPath(); ctx.moveTo(-38, -4); ctx.lineTo(14, -8); ctx.lineTo(34, -22); ctx.lineTo(34, 22); ctx.lineTo(14, 8); ctx.lineTo(-38, 4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fff6cc'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.restore();
      break;
    }
    case 'imperial_throne': {
      drawGroundShadow(ctx, 42, 40, 10);
      // 용상 등받이 + 팔걸이
      ctx.fillStyle = make3DGrad(ctx, -34, -36, 34, 28, goldL, goldM, goldD);
      rRect(ctx, -30, -34, 60, 44, 10); ctx.fill();
      ctx.strokeStyle = '#fff5cc'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = crimM; rRect(ctx, -22, -26, 44, 30, 6); ctx.fill();
      // 좌석 받침
      ctx.fillStyle = goldM; rRect(ctx, -36, 4, 72, 24, 6); ctx.fill();
      ctx.strokeStyle = '#fff5cc'; ctx.lineWidth = 2; ctx.stroke();
      break;
    }
    case 'tea_table': {
      drawGroundShadow(ctx, 40, 40, 9);
      // 궁중 소반(다과상) + 다기 2잔
      ctx.fillStyle = '#5c2c16';
      rRect(ctx, -28, 12, 8, 22, 3); ctx.fill();
      rRect(ctx, 20, 12, 8, 22, 3); ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, -38, -2, 38, 16, '#b85c34', '#7a3118', '#421508');
      rRect(ctx, -38, 0, 76, 15, 6); ctx.fill();
      ctx.strokeStyle = goldM; ctx.lineWidth = 2; ctx.stroke();
      // 찻잔 두 개
      ctx.fillStyle = cLight; rRect(ctx, -22, -16, 16, 16, 4); ctx.fill();
      ctx.fillStyle = '#e8f5ff'; rRect(ctx, 6, -20, 18, 20, 5); ctx.fill();
      break;
    }
    case 'folding_screen': {
      drawGroundShadow(ctx, 40, 40, 9);
      // 3폭 금장 병풍
      [[-36, -24, 22], [-11, -28, 22], [14, -24, 22]].forEach(([x, y, w], i) => {
        ctx.fillStyle = make3DGrad(ctx, x, y, x + w, y + 54, '#fff4d4', i === 1 ? cLight : '#e6c57a', '#9c7128');
        rRect(ctx, x, y, w, 54, 3); ctx.fill();
        ctx.strokeStyle = '#6b4214'; ctx.lineWidth = 2; ctx.stroke();
      });
      break;
    }
    case 'dark_mask': {
      drawGroundShadow(ctx, 36, 32, 9);
      ctx.fillStyle = make3DGrad(ctx, -32, -18, 32, 20, '#4f5566', '#282c38', '#12141a');
      ctx.beginPath(); ctx.moveTo(-34, -12); ctx.quadraticCurveTo(0, -24, 34, -12); ctx.quadraticCurveTo(28, 18, 0, 22); ctx.quadraticCurveTo(-28, 18, -34, -12); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = goldM; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#faf6ef';
      ctx.beginPath(); ctx.ellipse(-13, -2, 8, 4, 0.2, 0, Math.PI * 2); ctx.ellipse(13, -2, 8, 4, -0.2, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'silver_spoon': {
      drawGroundShadow(ctx, 38, 32, 8);
      ctx.save(); ctx.rotate(-0.65);
      ctx.fillStyle = make3DGrad(ctx, -10, -40, 10, 40, '#ffffff', '#c8d6e5', '#768699');
      rRect(ctx, -3, -10, 6, 48, 3); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -24, 12, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }
    case 'wrist_watch': {
      drawGroundShadow(ctx, 40, 26, 8);
      ctx.fillStyle = '#5c3820'; rRect(ctx, -10, -38, 20, 76, 6); ctx.fill();
      ctx.fillStyle = goldM; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fffdf7'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#24171c'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -9); ctx.moveTo(0, 0); ctx.lineTo(7, 4); ctx.stroke();
      break;
    }

    // -------- 신규 25종 마스터 트리 전용 독립 2.5D 소품 렌더러 --------
    case 'calligraphy_brush': {
      drawGroundShadow(ctx, 38, 34, 8);
      ctx.save(); ctx.rotate(-0.65);
      ctx.fillStyle = make3DGrad(ctx, -5, -42, 5, 16, '#c48b52', '#7d4d25', '#42240d');
      rRect(ctx, -5, -42, 10, 58, 4); ctx.fill();
      ctx.fillStyle = goldM; rRect(ctx, -6, 12, 12, 8, 2); ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, -8, 20, 8, 44, '#f5efe6', '#3a3430', '#121010');
      ctx.beginPath(); ctx.moveTo(-6, 20); ctx.quadraticCurveTo(-9, 34, 0, 44); ctx.quadraticCurveTo(9, 34, 6, 20); ctx.closePath(); ctx.fill();
      ctx.restore();
      break;
    }
    case 'tea_whisk': {
      drawGroundShadow(ctx, 40, 28, 9);
      ctx.fillStyle = make3DGrad(ctx, -12, 10, 12, 34, '#e6c88a', '#b58d48', '#6b4e1e');
      rRect(ctx, -11, 10, 22, 24, 5); ctx.fill();
      ctx.strokeStyle = '#d4b06a'; ctx.lineWidth = 2.2;
      for (let x = -22; x <= 22; x += 5.5) {
        ctx.beginPath(); ctx.moveTo(x * 0.45, 10); ctx.quadraticCurveTo(x * 1.15, -14, x * 0.85, -34); ctx.stroke();
      }
      ctx.fillStyle = crimM; rRect(ctx, -12, 8, 24, 5, 2); ctx.fill();
      break;
    }
    case 'grape_bunch': {
      drawGroundShadow(ctx, 40, 28, 9);
      ctx.fillStyle = '#3ab56b'; ctx.beginPath(); ctx.ellipse(-10, -28, 12, 6, -0.4, 0, Math.PI * 2); ctx.fill();
      const berries = [[-14,-12],[0,-14],[14,-12],[-10,0],[4,0],[16,0],[-5,13],[8,13],[0,24]];
      berries.forEach(([bx, by]) => {
        const bg = ctx.createRadialGradient(bx - 3, by - 3, 2, bx, by, 10);
        bg.addColorStop(0, '#e8a8ff'); bg.addColorStop(0.5, '#7e2fa3'); bg.addColorStop(1, '#3b0e52');
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(bx, by, 9.5, 0, Math.PI * 2); ctx.fill();
      });
      break;
    }
    case 'fruit_platter': {
      drawGroundShadow(ctx, 38, 40, 10);
      ctx.fillStyle = make3DGrad(ctx, -38, 6, 38, 28, goldL, goldM, goldD);
      ctx.beginPath(); ctx.ellipse(0, 16, 38, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff6b78'; ctx.beginPath(); ctx.arc(-14, 2, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5c242'; ctx.beginPath(); ctx.arc(14, 2, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#52c97a'; ctx.beginPath(); ctx.arc(0, -10, 13, 0, Math.PI * 2); ctx.fill();
      drawGloss(ctx, -4, -14, 4, 2.5, -0.3, 0.6);
      break;
    }
    case 'cipher_wheel': {
      drawGroundShadow(ctx, 40, 34, 9);
      ctx.fillStyle = make3DGrad(ctx, -34, -34, 34, 34, goldL, goldM, goldD);
      ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff5cc'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = cMain; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 1.8;
      for (let a = 0; a < 8; a++) {
        const rad = (Math.PI * 2 * a) / 8;
        ctx.beginPath(); ctx.moveTo(Math.cos(rad) * 10, Math.sin(rad) * 10); ctx.lineTo(Math.cos(rad) * 32, Math.sin(rad) * 32); ctx.stroke();
      }
      ctx.fillStyle = goldL; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'listen_tube': {
      drawGroundShadow(ctx, 38, 36, 9);
      ctx.save(); ctx.rotate(-0.4);
      ctx.fillStyle = make3DGrad(ctx, -36, -12, 36, 12, cLight, cMain, cDark);
      rRect(ctx, -36, -10, 72, 20, 8); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = goldM; ctx.beginPath(); ctx.ellipse(34, 0, 7, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }
    case 'chalk_line': {
      drawGroundShadow(ctx, 38, 34, 9);
      ctx.fillStyle = make3DGrad(ctx, -28, -14, 28, 22, cLight, cMain, cDark);
      rRect(ctx, -28, -12, 56, 30, 12); ctx.fill();
      ctx.strokeStyle = goldM; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#1d1f26'; ctx.beginPath(); ctx.arc(-10, 3, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff5d6'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(18, 3); ctx.lineTo(40, -14); ctx.stroke();
      break;
    }
    case 'water_level': {
      drawGroundShadow(ctx, 36, 40, 8);
      ctx.fillStyle = make3DGrad(ctx, -40, -12, 40, 16, '#d99e5b', '#9c632b', '#573312');
      rRect(ctx, -40, -12, 80, 26, 6); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#8ef5c8'; rRect(ctx, -16, -6, 32, 14, 7); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 1, 4.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'coin_string': {
      drawGroundShadow(ctx, 38, 34, 9);
      [[-14, 8], [0, -6], [14, 8]].forEach(([cx, cy]) => {
        ctx.fillStyle = make3DGrad(ctx, cx - 14, cy - 14, cx + 14, cy + 14, goldL, goldM, goldD);
        ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5c2614'; ctx.fillRect(cx - 4, cy - 4, 8, 8);
      });
      ctx.strokeStyle = crimM; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-14, 8); ctx.lineTo(0, -6); ctx.lineTo(14, 8); ctx.stroke();
      break;
    }
    case 'abacus': {
      drawGroundShadow(ctx, 40, 38, 9);
      ctx.fillStyle = '#6b3b19'; rRect(ctx, -38, -24, 76, 50, 6); ctx.fill();
      ctx.fillStyle = '#faf0dc'; rRect(ctx, -32, -18, 64, 38, 3); ctx.fill();
      ctx.fillStyle = '#6b3b19'; ctx.fillRect(-34, -4, 68, 5);
      for (let x = -22; x <= 22; x += 11) {
        ctx.strokeStyle = '#99754d'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x, -18); ctx.lineTo(x, 20); ctx.stroke();
        ctx.fillStyle = goldM;
        ctx.beginPath(); ctx.ellipse(x, -11, 4.5, 3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(x, 8, 4.5, 3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(x, 15, 4.5, 3, 0, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'shuriken': {
      drawGroundShadow(ctx, 38, 30, 8);
      ctx.fillStyle = make3DGrad(ctx, -34, -34, 34, 34, '#e6f0fa', '#7d92a8', '#2f3d4d');
      drawStarPoly(ctx, 0, 0, 4, 36, 11); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#1c1116'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'dart_tube': {
      drawGroundShadow(ctx, 38, 34, 8);
      ctx.save(); ctx.rotate(-0.55);
      ctx.fillStyle = make3DGrad(ctx, -8, -36, 8, 36, cLight, cMain, cDark);
      rRect(ctx, -9, -34, 18, 68, 6); ctx.fill();
      ctx.strokeStyle = goldM; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#e0ecfa';
      [-4, 0, 4].forEach((dx) => { ctx.fillRect(dx - 1, -44, 2, 12); });
      ctx.restore();
      break;
    }
    case 'arrowhead': {
      drawGroundShadow(ctx, 38, 28, 8);
      ctx.fillStyle = make3DGrad(ctx, -20, -34, 20, 32, '#eef6ff', '#8ea3b8', '#3c4c5c');
      ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(24, 14); ctx.lineTo(6, 8); ctx.lineTo(0, 32); ctx.lineTo(-6, 8); ctx.lineTo(-24, 14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();
      break;
    }
    case 'gauntlet': {
      drawGroundShadow(ctx, 40, 30, 9);
      ctx.fillStyle = make3DGrad(ctx, -22, -32, 22, 32, '#dbe6f2', '#7a8ea3', '#384654');
      rRect(ctx, -20, -18, 40, 46, 12); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2; ctx.stroke();
      [-12, -4, 4, 12].forEach((fx) => {
        ctx.fillStyle = '#a5b7c9'; rRect(ctx, fx - 3.5, -34, 7, 20, 3); ctx.fill();
      });
      break;
    }
    case 'war_whistle': {
      drawGroundShadow(ctx, 38, 30, 8);
      ctx.fillStyle = make3DGrad(ctx, -26, -16, 26, 20, goldL, goldM, goldD);
      ctx.beginPath(); ctx.arc(-6, 4, 18, 0, Math.PI * 2); ctx.fill();
      rRect(ctx, 4, -10, 26, 12, 4); ctx.fill();
      ctx.strokeStyle = '#fff5cc'; ctx.lineWidth = 1.8; ctx.stroke();
      break;
    }
    case 'signal_torch': {
      drawAuraGlow(ctx, 'rgba(255, 142, 42, 0.45)', 46);
      drawGroundShadow(ctx, 42, 24, 8);
      ctx.fillStyle = '#6b3e1b'; rRect(ctx, -6, 0, 12, 38, 4); ctx.fill();
      ctx.fillStyle = '#404854'; rRect(ctx, -14, -8, 28, 12, 4); ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, 0, -40, 0, -6, '#fff8c4', '#ff9824', '#d92818');
      ctx.beginPath(); ctx.moveTo(0, -42); ctx.quadraticCurveTo(22, -20, 10, -6); ctx.lineTo(-10, -6); ctx.quadraticCurveTo(-22, -20, 0, -42); ctx.fill();
      break;
    }
    case 'fortress_model': {
      drawGroundShadow(ctx, 40, 40, 9);
      ctx.fillStyle = make3DGrad(ctx, -34, -14, 34, 30, cLight, cMain, cDark);
      rRect(ctx, -34, -10, 68, 38, 4); ctx.fill();
      // 성벽 치첩
      for (let x = -34; x <= 26; x += 15) ctx.fillRect(x, -20, 10, 12);
      ctx.fillStyle = '#26141a'; ctx.beginPath(); ctx.arc(0, 28, 12, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 1.8; ctx.stroke();
      break;
    }
    case 'oil_lamp': {
      drawAuraGlow(ctx, 'rgba(255, 190, 72, 0.35)', 42);
      drawGroundShadow(ctx, 38, 34, 9);
      ctx.fillStyle = make3DGrad(ctx, -30, 0, 30, 28, goldL, goldM, goldD);
      ctx.beginPath(); ctx.moveTo(-30, 6); ctx.quadraticCurveTo(-20, 28, 0, 28); ctx.quadraticCurveTo(24, 28, 34, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff9d2e'; ctx.beginPath(); ctx.moveTo(32, -16); ctx.quadraticCurveTo(40, -4, 32, 4); ctx.quadraticCurveTo(24, -4, 32, -16); ctx.fill();
      break;
    }
    case 'desk_lamp': {
      drawAuraGlow(ctx, 'rgba(255, 224, 130, 0.42)', 48);
      drawGroundShadow(ctx, 42, 28, 8);
      ctx.fillStyle = goldD; rRect(ctx, -18, 28, 36, 8, 4); ctx.fill();
      ctx.fillStyle = goldM; rRect(ctx, -4, -6, 8, 34, 3); ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, -26, -34, 26, -4, '#fff8d4', '#f2c95a', '#b57b1b');
      ctx.beginPath(); ctx.moveTo(-16, -34); ctx.lineTo(16, -34); ctx.lineTo(28, -4); ctx.lineTo(-28, -4); ctx.closePath(); ctx.fill();
      break;
    }
    case 'chrono_orb': {
      drawAuraGlow(ctx, 'rgba(130, 170, 255, 0.5)', 54);
      drawGroundShadow(ctx, 40, 32, 9);
      ctx.strokeStyle = goldL; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, 38, 14, -0.45, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 38, 14, 0.45, 0, Math.PI * 2); ctx.stroke();
      const cg = ctx.createRadialGradient(-8, -8, 3, 0, 0, 24);
      cg.addColorStop(0, '#e8f4ff'); cg.addColorStop(0.5, '#4b74e0'); cg.addColorStop(1, '#1a2366');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'red_petals': {
      drawGroundShadow(ctx, 36, 32, 9);
      [[-14, 4, -0.5], [14, 6, 0.6], [0, -10, 0.1], [-4, 14, -0.2]].forEach(([px, py, rot]) => {
        ctx.save(); ctx.translate(px, py); ctx.rotate(rot);
        ctx.fillStyle = make3DGrad(ctx, -10, -14, 10, 14, '#ff8e9e', crimM, crimD);
        ctx.beginPath(); ctx.moveTo(0, -15); ctx.quadraticCurveTo(14, 0, 0, 15); ctx.quadraticCurveTo(-14, 0, 0, -15); ctx.fill();
        ctx.restore();
      });
      break;
    }
    case 'palanquin': {
      drawGroundShadow(ctx, 42, 40, 9);
      ctx.fillStyle = make3DGrad(ctx, -28, -14, 28, 30, crimL, crimM, crimD);
      rRect(ctx, -26, -12, 52, 42, 6); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = goldM;
      ctx.beginPath(); ctx.moveTo(-36, -12); ctx.quadraticCurveTo(0, -38, 36, -12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff5d4'; rRect(ctx, -12, -2, 24, 20, 4); ctx.fill();
      break;
    }
    case 'coffee_cup': {
      drawGroundShadow(ctx, 38, 30, 9);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(22, 4, 10, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke();
      ctx.fillStyle = make3DGrad(ctx, -24, -14, 24, 26, '#ffffff', '#efe5d8', '#c7b59e');
      rRect(ctx, -22, -12, 44, 38, 10); ctx.fill();
      ctx.fillStyle = '#5c3418'; ctx.beginPath(); ctx.ellipse(0, -10, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'coffee_mill': {
      drawGroundShadow(ctx, 40, 30, 9);
      ctx.fillStyle = make3DGrad(ctx, -22, -2, 22, 32, '#c4834b', '#874c20', '#4a250a');
      rRect(ctx, -22, 0, 44, 32, 6); ctx.fill();
      ctx.fillStyle = goldM; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-26, -18); ctx.lineTo(26, -18); ctx.lineTo(18, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = goldD; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, -30); ctx.lineTo(20, -30); ctx.stroke();
      break;
    }
    case 'tablet_pen': {
      drawGroundShadow(ctx, 38, 36, 9);
      ctx.fillStyle = '#242b38'; rRect(ctx, -34, -24, 68, 48, 7); ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, -30, -20, 30, 20, '#a6f0ff', '#4895d9', '#254275');
      rRect(ctx, -29, -19, 58, 38, 4); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(8, 12); ctx.lineTo(34, -22); ctx.stroke();
      break;
    }
    case 'family_frame': {
      drawGroundShadow(ctx, 40, 36, 9);
      ctx.fillStyle = make3DGrad(ctx, -34, -28, 34, 30, goldL, goldM, goldD);
      rRect(ctx, -34, -28, 68, 56, 8); ctx.fill();
      ctx.fillStyle = '#fff5e4'; rRect(ctx, -26, -20, 52, 40, 4); ctx.fill();
      ctx.fillStyle = crimM; ctx.beginPath(); ctx.arc(-9, -4, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38588f'; ctx.beginPath(); ctx.arc(9, -4, 7, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'ending_medal': {
      drawAuraGlow(ctx, 'rgba(255, 215, 92, 0.55)', 56);
      drawGroundShadow(ctx, 42, 34, 9);
      ctx.fillStyle = crimM;
      ctx.beginPath(); ctx.moveTo(-14, 16); ctx.lineTo(-22, 42); ctx.lineTo(-4, 34); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(14, 16); ctx.lineTo(22, 42); ctx.lineTo(4, 34); ctx.closePath(); ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, -30, -32, 30, 28, goldL, goldM, goldD);
      drawStarPoly(ctx, 0, -2, 10, 34, 26); ctx.fill();
      ctx.fillStyle = '#fff7d4'; drawStarPoly(ctx, 0, -2, 5, 16, 7); ctx.fill();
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

    // -------- 20종 마스터 트리 전용 100% 독립 2.5D 생성기 일러스트 (중복·유사 형태 0%) --------
    default: {
      drawGeneratorArt(ctx, meta);
      break;
    }
  }
}

/**
 * 20개 마스터 트리 생성기(gen_t01 ~ gen_t20)를 각각의 테마에 맞는
 * 완전히 다른 2.5D 입체 오브젝트로 렌더링합니다.
 */
function drawGeneratorArt(ctx, meta) {
  const treeKey = meta?.tree || 't01';
  const hue = meta?.hue ?? 32;
  const cLight = getTreeCssColor(hue, 80, 68);
  const cMain = getTreeCssColor(hue, 72, 48);
  const cDark = getTreeCssColor(hue, 68, 26);
  const goldL = '#fff1b5';
  const goldM = '#e2b646';
  const goldD = '#8e6214';
  const crimL = '#e84c5e';
  const crimM = '#ad1e32';
  const crimD = '#590b17';

  drawGroundShadow(ctx, 43, 38, 10, 0.28);

  switch (treeKey) {
    // 1. 문방·비밀전갈: 붓과 두루마리가 꽂힌 원통 필통
    case 't01': {
      // 꽂힌 붓 2자루 + 두루마리
      ctx.save(); ctx.rotate(-0.22);
      ctx.fillStyle = '#5c3318'; rRect(ctx, -18, -44, 7, 46, 3); ctx.fill();
      ctx.fillStyle = '#f5efe6'; ctx.beginPath(); ctx.ellipse(-14.5, -45, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.save(); ctx.rotate(0.24);
      ctx.fillStyle = '#f5e6c8'; rRect(ctx, 8, -42, 14, 46, 4); ctx.fill();
      ctx.fillStyle = crimM; ctx.fillRect(8, -26, 14, 6);
      ctx.restore();
      // 필통 원통 본체
      ctx.fillStyle = make3DGrad(ctx, -28, -14, 28, 36, '#d96c43', '#9e3819', '#521808');
      rRect(ctx, -26, -12, 52, 48, 10); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = '#3b1206'; ctx.beginPath(); ctx.ellipse(0, -12, 24, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = goldM; ctx.fillRect(-26, 10, 52, 6);
      break;
    }

    // 2. 황실 다도: 찻주전자 얹힌 원형 청자 다도 화로
    case 't02': {
      // 하단 원형 청자 화로
      ctx.fillStyle = make3DGrad(ctx, -32, 6, 32, 36, '#7de0ba', '#238c68', '#0e4733');
      ctx.beginPath(); ctx.ellipse(0, 22, 32, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ff7b38'; ctx.beginPath(); ctx.ellipse(0, 24, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
      // 위에 얹힌 백자 찻주전자
      ctx.strokeStyle = '#d4e8f2'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(20, -4, 11, -1.2, 1.2); ctx.stroke();
      ctx.fillStyle = make3DGrad(ctx, -22, -24, 22, 12, '#ffffff', '#dff0f7', '#8cb0c4');
      ctx.beginPath(); ctx.ellipse(0, -4, 22, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2d7a64'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = goldM; ctx.beginPath(); ctx.arc(0, -23, 5, 0, Math.PI * 2); ctx.fill();
      // 김
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-8, -28); ctx.quadraticCurveTo(-13, -38, -5, -45); ctx.moveTo(8, -28); ctx.quadraticCurveTo(13, -38, 5, -45); ctx.stroke();
      break;
    }

    // 3. 야간 잠입·인장: 붉은 옥새가 올라간 흑칠 인장궤
    case 't03': {
      ctx.fillStyle = make3DGrad(ctx, -36, -6, 36, 36, '#4f2430', '#290e16', '#140509');
      rRect(ctx, -34, -4, 68, 38, 8); ctx.fill();
      ctx.strokeStyle = goldM; ctx.lineWidth = 2.4; ctx.stroke();
      // 위에 놓인 붉은 옥새
      ctx.fillStyle = make3DGrad(ctx, -18, -32, 18, -2, crimL, crimM, crimD);
      rRect(ctx, -18, -22, 36, 20, 4); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -26, 11, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2; ctx.stroke();
      // 중앙 황금 자물쇠 고리
      ctx.fillStyle = goldL; ctx.beginPath(); ctx.arc(0, 15, 7, 0, Math.PI * 2); ctx.fill();
      break;
    }

    // 4. 후궁 장신구: 거울이 서 있는 봉황 화장 경대
    case 't04': {
      // 서랍장 베이스
      ctx.fillStyle = make3DGrad(ctx, -34, 8, 34, 36, '#f280b2', '#b8326a', '#611334');
      rRect(ctx, -34, 8, 68, 28, 6); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = goldL;
      ctx.beginPath(); ctx.arc(-14, 22, 3.5, 0, Math.PI * 2); ctx.arc(14, 22, 3.5, 0, Math.PI * 2); ctx.fill();
      // 타원형 황금 거울
      ctx.fillStyle = goldM; ctx.beginPath(); ctx.ellipse(0, -14, 23, 25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = make3DGrad(ctx, -16, -30, 16, 4, '#fff7fc', '#d4e8f7', '#89a8c4');
      ctx.beginPath(); ctx.ellipse(0, -14, 17, 19, 0, 0, Math.PI * 2); ctx.fill();
      drawGloss(ctx, -6, -21, 5, 9, -0.4, 0.7);
      break;
    }

    // 5. 궁중 연회: 붉은 비단 덮개 묶인 대연회 술독
    case 't05': {
      // 둥근 황금 술항아리
      ctx.fillStyle = make3DGrad(ctx, -34, -12, 34, 36, '#ffe49e', '#d6972b', '#7a4b0b');
      ctx.beginPath(); ctx.ellipse(0, 10, 33, 28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff5cc'; ctx.lineWidth = 2; ctx.stroke();
      // 붉은 비단 천 덮개
      ctx.fillStyle = make3DGrad(ctx, -26, -34, 26, -6, crimL, crimM, crimD);
      ctx.beginPath(); ctx.moveTo(-22, -26); ctx.lineTo(22, -26); ctx.lineTo(30, -4); ctx.lineTo(-30, -4); ctx.closePath(); ctx.fill();
      // 묶음 금끈
      ctx.fillStyle = goldL; rRect(ctx, -24, -14, 48, 6, 3); ctx.fill();
      // 전면 '酒' 마름모 라벨
      ctx.fillStyle = '#fff8e6'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(14, 14); ctx.lineTo(0, 28); ctx.lineTo(-14, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = crimM; ctx.beginPath(); ctx.arc(0, 14, 5, 0, Math.PI * 2); ctx.fill();
      break;
    }

    // 6. 밀정·첩보: 지붕 달린 전서구 새장(비둘기 집)
    case 't06': {
      // 뾰족한 기와 지붕
      ctx.fillStyle = make3DGrad(ctx, -38, -38, 38, -8, '#b388f5', '#6838b5', '#34146b');
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(38, -10); ctx.lineTo(-38, -10); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2.2; ctx.stroke();
      // 집 몸체
      ctx.fillStyle = make3DGrad(ctx, -28, -10, 28, 36, '#dfd0fa', '#9168d4', '#4d2b8a');
      rRect(ctx, -26, -10, 52, 46, 6); ctx.fill();
      ctx.strokeStyle = goldM; ctx.lineWidth = 2; ctx.stroke();
      // 아치형 출입구 + 흰 비둘기 실루엣
      ctx.fillStyle = '#241142';
      ctx.beginPath(); ctx.arc(0, 8, 12, Math.PI, 0); ctx.lineTo(12, 26); ctx.lineTo(-12, 26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 14, 6, 0, Math.PI * 2); ctx.fill();
      break;
    }

    // 7. 농업·구휼: 황금 벼이삭이 넘치는 목재 곡식 곳간/뒤주
    case 't07': {
      // 넘치는 벼이삭 다발
      ctx.fillStyle = goldM;
      for (let x = -22; x <= 22; x += 11) {
        ctx.beginPath(); ctx.ellipse(x, -18, 8, 15, x * 0.015, 0, Math.PI * 2); ctx.fill();
      }
      // 나무 곡식 통 (가로 띠)
      ctx.fillStyle = make3DGrad(ctx, -32, -12, 32, 36, '#a5de62', '#5c9e24', '#2c570c');
      ctx.beginPath(); ctx.moveTo(-34, -10); ctx.lineTo(34, -10); ctx.lineTo(26, 36); ctx.lineTo(-26, 36); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = '#75461b'; ctx.fillRect(-31, 2, 62, 6); ctx.fillRect(-28, 18, 56, 6);
      break;
    }

    // 8. 치수·토목: 푸른 물결 위 회전 목재 물레방아 수차
    case 't08': {
      // 수차 바퀴
      ctx.strokeStyle = '#9c632b'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(0, -4, 28, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#d49a59'; ctx.lineWidth = 4;
      for (let a = 0; a < 8; a++) {
        const rad = (Math.PI * 2 * a) / 8;
        ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(Math.cos(rad) * 34, -4 + Math.sin(rad) * 34); ctx.stroke();
      }
      ctx.fillStyle = goldL; ctx.beginPath(); ctx.arc(0, -4, 8, 0, Math.PI * 2); ctx.fill();
      // 하단 푸른 물결
      ctx.fillStyle = make3DGrad(ctx, -38, 16, 38, 38, '#94ebff', '#229bd6', '#0e4c7a');
      ctx.beginPath(); ctx.moveTo(-38, 22); ctx.quadraticCurveTo(-18, 12, 0, 22); ctx.quadraticCurveTo(18, 32, 38, 20);
      ctx.lineTo(38, 38); ctx.lineTo(-38, 38); ctx.closePath(); ctx.fill();
      break;
    }

    // 9. 재정·장부: 뚜껑 열려 금화가 넘치는 황금 보물상자
    case 't09': {
      // 열린 뚜껑
      ctx.fillStyle = make3DGrad(ctx, -34, -36, 34, -8, '#9c5a22', '#6b3710', '#3d1c05');
      rRect(ctx, -34, -34, 68, 24, 10); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2.2; ctx.stroke();
      // 쏟아지는 금화 더미
      [[-20,-6],[-8,-12],[6,-10],[20,-6],[0,-4]].forEach(([gx, gy]) => {
        ctx.fillStyle = goldL; ctx.beginPath(); ctx.arc(gx, gy, 9, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = goldD; ctx.lineWidth = 1.4; ctx.stroke();
      });
      // 상자 하단
      ctx.fillStyle = make3DGrad(ctx, -36, 0, 36, 36, '#e0a938', '#a86e14', '#593605');
      rRect(ctx, -36, 0, 72, 36, 7); ctx.fill();
      ctx.strokeStyle = '#fff5cc'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = crimM; rRect(ctx, -8, 6, 16, 14, 3); ctx.fill();
      break;
    }

    // 10. 의술·해독: 서랍 9칸이 배열된 전통 한약장
    case 't10': {
      ctx.fillStyle = make3DGrad(ctx, -34, -30, 34, 36, '#73d495', '#2a874f', '#124527');
      rRect(ctx, -34, -28, 68, 64, 8); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2.2; ctx.stroke();
      // 3x3 한약 서랍 칸
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const sx = -26 + c * 18;
          const sy = -20 + r * 18;
          ctx.fillStyle = '#e8f5e9'; rRect(ctx, sx, sy, 15, 14, 2); ctx.fill();
          ctx.fillStyle = goldD; ctx.beginPath(); ctx.arc(sx + 7.5, sy + 7, 2.5, 0, Math.PI * 2); ctx.fill();
        }
      }
      break;
    }

    // 11. 암살·독극: 쌍단검이 교차된 흑철 암기 거치대
    case 't11': {
      // 어두운 팔각 배경판
      ctx.fillStyle = make3DGrad(ctx, -34, -34, 34, 34, '#7d4ba3', '#3d1c59', '#190929');
      ctx.beginPath(); ctx.arc(0, 2, 34, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c996ff'; ctx.lineWidth = 2.2; ctx.stroke();
      // 교차된 은빛 단검 2자루
      [-0.75, 0.75].forEach((rot) => {
        ctx.save(); ctx.rotate(rot);
        ctx.fillStyle = '#e8f2ff'; ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(6, 10); ctx.lineTo(-6, 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = goldM; rRect(ctx, -13, 8, 26, 6, 2); ctx.fill();
        ctx.fillStyle = '#1b0d24'; rRect(ctx, -4, 14, 8, 16, 2); ctx.fill();
        ctx.restore();
      });
      break;
    }

    // 12. 온천·치유: 김이 모락모락 나는 원형 옥온천탕
    case 't12': {
      // 나무 욕조 테두리
      ctx.fillStyle = make3DGrad(ctx, -38, -6, 38, 36, '#c78a50', '#875123', '#4a290c');
      ctx.beginPath(); ctx.ellipse(0, 14, 38, 24, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2; ctx.stroke();
      // 에메랄드 온천수
      ctx.fillStyle = make3DGrad(ctx, -30, -2, 30, 22, '#a3fff0', '#2cc4b0', '#127065');
      ctx.beginPath(); ctx.ellipse(0, 8, 30, 16, 0, 0, Math.PI * 2); ctx.fill();
      // 하얀 수증기 3줄기
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      [-14, 0, 14].forEach((sx, i) => {
        ctx.beginPath(); ctx.moveTo(sx, 2); ctx.quadraticCurveTo(sx - 6, -14, sx + 5, -28 - (i === 1 ? 8 : 0)); ctx.stroke();
      });
      ctx.lineCap = 'butt';
      break;
    }

    // 13. 병기·무구: 대장간 강철 모루와 망치
    case 't13': {
      // 망치
      ctx.save(); ctx.rotate(-0.45);
      ctx.fillStyle = '#7a4920'; rRect(ctx, -4, -36, 8, 36, 3); ctx.fill();
      ctx.fillStyle = '#536c87'; rRect(ctx, -18, -42, 36, 14, 4); ctx.fill();
      ctx.restore();
      // 강철 모루 본체
      ctx.fillStyle = make3DGrad(ctx, -38, -4, 38, 36, '#9cb6d1', '#486687', '#1e3045');
      ctx.beginPath();
      ctx.moveTo(-40, 2); ctx.lineTo(36, 2); ctx.lineTo(24, 16); ctx.lineTo(20, 34);
      ctx.lineTo(-22, 34); ctx.lineTo(-18, 16); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2; ctx.stroke();
      break;
    }

    // 14. 군령·병권: 붉은 군기가 꽂힌 대장군 지휘 막사
    case 't14': {
      // 상단 깃대 & 군기
      ctx.strokeStyle = goldM; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(0, -14); ctx.stroke();
      ctx.fillStyle = crimM; ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(26, -34); ctx.lineTo(0, -24); ctx.closePath(); ctx.fill();
      // 뾰족한 천막 몸체
      ctx.fillStyle = make3DGrad(ctx, -36, -18, 36, 36, '#ff6e63', '#bd2020', '#690c0c');
      ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(38, 34); ctx.lineTo(-38, 34); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2.2; ctx.stroke();
      // 천막 입구
      ctx.fillStyle = '#290808'; ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(13, 34); ctx.lineTo(-13, 34); ctx.closePath(); ctx.fill();
      break;
    }

    // 15. 성문·방어: 봉화가 불타는 석조 성루 망루
    case 't15': {
      // 불타오르는 봉화 불꽃
      ctx.fillStyle = make3DGrad(ctx, 0, -44, 0, -14, '#fff7b2', '#ff8c24', '#d92616');
      ctx.beginPath(); ctx.moveTo(0, -44); ctx.quadraticCurveTo(18, -26, 10, -14); ctx.lineTo(-10, -14); ctx.quadraticCurveTo(-18, -26, 0, -44); ctx.fill();
      // 석조 성루
      ctx.fillStyle = make3DGrad(ctx, -32, -14, 32, 36, '#d99a6c', '#945831', '#4f2a13');
      ctx.beginPath(); ctx.moveTo(-26, -14); ctx.lineTo(26, -14); ctx.lineTo(34, 36); ctx.lineTo(-34, 36); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2; ctx.stroke();
      // 성문 아치
      ctx.fillStyle = '#24120a'; ctx.beginPath(); ctx.arc(0, 36, 13, Math.PI, 0); ctx.fill();
      break;
    }

    // 16. 고대 유적: 황금빛이 새어 나오는 고대 석조 아치 제단
    case 't16': {
      // 아치 기둥 & 상인방
      ctx.fillStyle = make3DGrad(ctx, -36, -34, 36, 36, '#f0e2a8', '#b09a4c', '#5e4f1e');
      rRect(ctx, -36, -34, 72, 14, 4); ctx.fill();
      rRect(ctx, -30, -20, 14, 56, 3); ctx.fill();
      rRect(ctx, 16, -20, 14, 56, 3); ctx.fill();
      ctx.strokeStyle = '#fff5cc'; ctx.lineWidth = 1.8; ctx.stroke();
      // 중앙 빛나는 유적 보석
      drawAuraGlow(ctx, 'rgba(255, 224, 96, 0.55)', 24);
      ctx.fillStyle = '#fff7cc'; drawStarPoly(ctx, 0, 8, 4, 13, 5); ctx.fill();
      break;
    }

    // 17. 서재·소설 원고: 색색의 고서가 꽂힌 2단 목재 책장
    case 't17': {
      ctx.fillStyle = make3DGrad(ctx, -36, -34, 36, 36, '#b5743c', '#75421a', '#3d1e08');
      rRect(ctx, -34, -32, 68, 68, 6); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2; ctx.stroke();
      // 2단 선반 배경 + 컬러 책등
      [-24, 6].forEach((sy, row) => {
        ctx.fillStyle = '#261308'; ctx.fillRect(-28, sy, 56, 24);
        const colors = row === 0 ? ['#d9414e', '#3885c9', '#e0a938', '#3ba87a', '#9c52b8'] : ['#e0a938', '#d9414e', '#469e8a', '#596ec9', '#c96b38'];
        colors.forEach((col, i) => {
          ctx.fillStyle = col; rRect(ctx, -26 + i * 10.8, sy + 2, 9, 21, 2); ctx.fill();
        });
      });
      break;
    }

    // 18. 시공·현대의 기억: 푸른 문자판과 톱니가 있는 천문 괘종시계
    case 't18': {
      ctx.fillStyle = make3DGrad(ctx, -28, -36, 28, 38, '#7d92e8', '#384ba8', '#182259');
      rRect(ctx, -24, -14, 48, 52, 8); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2.2; ctx.stroke();
      // 원형 시계 머리
      ctx.fillStyle = goldM; ctx.beginPath(); ctx.arc(0, -14, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#eef5ff'; ctx.beginPath(); ctx.arc(0, -14, 18, 0, Math.PI * 2); ctx.fill();
      // 시계 바늘
      ctx.strokeStyle = '#182259'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, -26); ctx.moveTo(0, -14); ctx.lineTo(10, -10); ctx.stroke();
      // 황금 시계추
      ctx.fillStyle = goldL; ctx.beginPath(); ctx.arc(0, 22, 7, 0, Math.PI * 2); ctx.fill();
      break;
    }

    // 19. 혼례·영원한 서약: 붉은 비단 휘장과 황금 지붕의 혼례 꽃가마
    case 't19': {
      // 가마 손잡이 막대
      ctx.fillStyle = goldM; rRect(ctx, -44, 14, 88, 6, 3); ctx.fill();
      // 가마 몸체
      ctx.fillStyle = make3DGrad(ctx, -28, -14, 28, 32, crimL, crimM, crimD);
      rRect(ctx, -26, -12, 52, 42, 6); ctx.fill();
      ctx.strokeStyle = goldL; ctx.lineWidth = 2.2; ctx.stroke();
      // 곡선 황금 지붕
      ctx.fillStyle = make3DGrad(ctx, -38, -36, 38, -10, goldL, goldM, goldD);
      ctx.beginPath(); ctx.moveTo(-36, -12); ctx.quadraticCurveTo(0, -40, 36, -12); ctx.closePath(); ctx.fill();
      // 중앙 '囍' 느낌 황금 창문
      ctx.fillStyle = '#fff5d1'; rRect(ctx, -12, -2, 24, 20, 4); ctx.fill();
      ctx.fillStyle = crimM; ctx.beginPath(); ctx.arc(0, 8, 5, 0, Math.PI * 2); ctx.fill();
      break;
    }

    // 20. 새로운 아침·조화: 모던 에스프레소 커피 머신
    default: {
      // 크롬/민트 커피 머신 본체
      ctx.fillStyle = make3DGrad(ctx, -32, -34, 32, 36, '#8ce8f5', '#2a9ab0', '#114d5c');
      rRect(ctx, -30, -32, 60, 68, 10); ctx.fill();
      ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = 2.2; ctx.stroke();
      // 추출 공간 어두운 홈
      ctx.fillStyle = '#182b33'; rRect(ctx, -22, -6, 44, 34, 5); ctx.fill();
      // 압력 게이지 원형
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, -19, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = crimM; ctx.beginPath(); ctx.arc(0, -19, 3, 0, Math.PI * 2); ctx.fill();
      // 추출 중인 하얀 커피잔
      ctx.fillStyle = '#ffffff'; rRect(ctx, -11, 8, 22, 18, 5); ctx.fill();
      ctx.fillStyle = '#63371a'; ctx.fillRect(-2, -6, 4, 15);
      break;
    }
  }

  // 모든 생성기 우측 상단 공통: 한눈에 "탭 가능한 생성기"임을 알리는 황금 번개 뱃지
  ctx.fillStyle = '#a31d30';
  ctx.beginPath(); ctx.arc(34, -34, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff3b8'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffe985';
  ctx.beginPath();
  ctx.moveTo(36, -42); ctx.lineTo(28, -33); ctx.lineTo(34, -33);
  ctx.lineTo(32, -26); ctx.lineTo(40, -35); ctx.lineTo(34, -35);
  ctx.closePath(); ctx.fill();
}

/**
 * 아이템 ID에 해당하는 128x128 2.5D 일러스트 캔버스를 반환합니다 (캐시됨).
 * 160종 전 아이템이 각자 고유한 (base + palette + ornament)를 적용받아 중복 0%를 보장합니다.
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

  const spec = meta?.artId && ART_ID_SPECS[meta.artId];
  if (spec) {
    const palHue = PALETTE_HUES[spec.pal] ?? meta.hue ?? 32;
    const styledMeta = { ...meta, hue: palHue };
    if (spec.orn === 'halo') {
      drawAuraGlow(ctx, 'rgba(255, 210, 88, 0.48)', 56);
    } else if (spec.orn === 'sparkle') {
      drawAuraGlow(ctx, 'rgba(135, 228, 200, 0.3)', 50);
    }
    drawProp(ctx, spec.base, styledMeta);
    // 고유 장식 레이어 (보석/링/술/리본으로 160종 완전 차별화)
    if (spec.orn === 'gem') {
      ctx.fillStyle = '#ff4d6a';
      ctx.strokeStyle = '#fff3b8';
      ctx.lineWidth = 1.6;
      drawStarPoly(ctx, 28, -28, 4, 10, 4.5);
      ctx.fill(); ctx.stroke();
    } else if (spec.orn === 'ring') {
      ctx.strokeStyle = 'rgba(242, 198, 78, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.stroke();
    } else if (spec.orn === 'tassel') {
      ctx.strokeStyle = '#c4273d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(24, 16); ctx.lineTo(28, 40); ctx.moveTo(24, 16); ctx.lineTo(18, 38); ctx.stroke();
      ctx.fillStyle = '#f6dc8b'; ctx.beginPath(); ctx.arc(24, 16, 4.5, 0, Math.PI * 2); ctx.fill();
    } else if (spec.orn === 'ribbon') {
      ctx.fillStyle = '#c4273d';
      ctx.beginPath(); ctx.moveTo(-28, -28); ctx.lineTo(-14, -24); ctx.lineTo(-24, -14); ctx.closePath(); ctx.fill();
    }
  } else {
    const propKind = meta?.kind === 'energy' ? meta.id : meta?.kind === 'special' ? 'cross_relic' : `gen_${meta?.genShape || 'box'}`;
    drawProp(ctx, propKind, meta);
  }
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
