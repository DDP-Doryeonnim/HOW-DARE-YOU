/**
 * How Dare You?! (성하체통) PixiJS v8 7레이어 WebGL 보드 렌더러
 * - 7레이어 Z-Order: frameLayer -> bgLayer -> highlightLayer -> auraLayer -> itemLayer -> fxLayer -> dragLayer
 * - 2단계 무깜빡임 텍스처 로더 (즉시 2.5D 동양 궁중 벡터 캔버스 프리로드 -> 200 OK 외부 PNG 인플레이스 교체, bounceT 보존)
 * - 통합 포인터 상태 머신 (touch-action: none, setPointerCapture, 터치 > 12px / 마우스 > 8px)
 * - Delta-Time 독립 모션 (포물선 스폰, 탄성 바운스, 지수 감쇠 파티클, 2차 베지어 보상 흡수)
 * - 인라인 SVG 고유 ID 생성기 (안티-버그 #7)
 */

import {
  GENERATOR_LEVELS,
  getItemMeta,
  getTreeColorHex,
  getTreeCssColor,
} from './config.js';
import { getMergeResult } from './engine.js';
import { CHARACTERS, getChapterById } from './story.js';

let svgUidCounter = 1;

// ================== 2.5D 궁중 아이콘 드로잉 유틸리티 ==================

function drawShapePath(ctx, shape, s, hue, lv, isGen) {
  const cMain = getTreeCssColor(hue, 68, isGen ? 42 : 48 + lv * 3);
  const cLight = getTreeCssColor(hue, 78, isGen ? 64 : 68 + lv * 3);
  const cDark = getTreeCssColor(hue, 65, 22);
  const gold = '#f5d27a';
  const goldDark = '#9e7426';

  ctx.save();
  ctx.translate(s / 2, s / 2);

  // 바닥 그림자 (2.5D 입체감)
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.31, s * 0.31, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isGen) {
    // 트리별 고유 3D 생성기 실루엣 (동일 가방 형태 금지, 안티-버그 #4)
    const gBody = ctx.createLinearGradient(-s * 0.3, -s * 0.3, s * 0.3, s * 0.32);
    gBody.addColorStop(0, cLight);
    gBody.addColorStop(0.55, cMain);
    gBody.addColorStop(1, cDark);

    // 기단/몸체 (shape에 따라 함·항아리·족자통·옥궤·전술함으로 차별화)
    ctx.fillStyle = gBody;
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3.2;

    if (shape === 'tea' || shape === 'herb' || shape === 'censer' || shape === 'goblet') {
      // 궁중 청자/칠기 다기함 (팔각 항아리형)
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, -s * 0.2);
      ctx.lineTo(s * 0.24, -s * 0.2);
      ctx.lineTo(s * 0.34, 0.02 * s);
      ctx.lineTo(s * 0.24, s * 0.28);
      ctx.lineTo(-s * 0.24, s * 0.28);
      ctx.lineTo(-s * 0.34, 0.02 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 뚜껑 꼭지
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.arc(0, -s * 0.28, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'blade' || shape === 'shield' || shape === 'tally') {
      // 병부·무기고 칠기 갑주함 (육각 방패형)
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.35);
      ctx.lineTo(s * 0.32, -s * 0.18);
      ctx.lineTo(s * 0.28, s * 0.18);
      ctx.lineTo(0, s * 0.32);
      ctx.lineTo(-s * 0.28, s * 0.18);
      ctx.lineTo(-s * 0.32, -s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (shape === 'scroll' || shape === 'book' || shape === 'ledger') {
      // 어서고 족자 서함 (원통형 금장 서통)
      roundRect(ctx, -s * 0.31, -s * 0.24, s * 0.62, s * 0.5, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = gold;
      ctx.fillRect(-s * 0.31, -s * 0.05, s * 0.62, s * 0.08);
    } else {
      // 황실 옥궤 / 보석함 (사다리꼴 지붕형 보함)
      ctx.beginPath();
      ctx.moveTo(-s * 0.27, -s * 0.26);
      ctx.lineTo(s * 0.27, -s * 0.26);
      ctx.lineTo(s * 0.35, -s * 0.08);
      ctx.lineTo(s * 0.31, s * 0.27);
      ctx.lineTo(-s * 0.31, s * 0.27);
      ctx.lineTo(-s * 0.35, -s * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 중앙 금장 문양
    ctx.fillStyle = gold;
    ctx.strokeStyle = goldDark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, s * 0.03, s * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 생성기 번개/생산 심볼
    ctx.fillStyle = '#33160c';
    ctx.font = `700 ${Math.round(s * 0.16)}px "Noto Serif KR", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('勅', 0, s * 0.04);

    ctx.restore();
    return;
  }

  // 크로스 머지 핵심 결실 (황실 옥새/보패)
  if (shape === 'cross') {
    const grad = ctx.createRadialGradient(-s * 0.08, -s * 0.1, s * 0.04, 0, 0, s * 0.4);
    grad.addColorStop(0, '#fff5c4');
    grad.addColorStop(0.45, '#e8b948');
    grad.addColorStop(0.85, '#9d1d2e');
    grad.addColorStop(1, '#4c0b16');

    // 외곽 팔각 후광
    ctx.fillStyle = 'rgba(245, 210, 122, 0.28)';
    drawStar(ctx, 0, 0, 8, s * 0.42, s * 0.29);
    ctx.fill();

    // 본체 황금 보패
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#fff0b3';
    ctx.lineWidth = 3;
    drawStar(ctx, 0, 0, 6, s * 0.34, s * 0.24);
    ctx.fill();
    ctx.stroke();

    // 중앙 붉은 옥인
    ctx.fillStyle = '#8e1326';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffdf85';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fff5cc';
    ctx.font = `700 ${Math.round(s * 0.17)}px "Noto Serif KR", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('命', 0, 1);
    ctx.restore();
    return;
  }

  // 에너지 아이템
  if (shape === 'energy') {
    const gE = ctx.createRadialGradient(-s * 0.06, -s * 0.08, 3, 0, 0, s * 0.34);
    gE.addColorStop(0, '#fff7cc');
    gE.addColorStop(0.55, '#f2b830');
    gE.addColorStop(1, '#b56312');
    ctx.fillStyle = gE;
    ctx.strokeStyle = '#fff1b0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, s * (0.23 + lv * 0.035), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 번개 기운
    ctx.fillStyle = '#4a1b05';
    ctx.beginPath();
    ctx.moveTo(s * 0.04, -s * 0.17);
    ctx.lineTo(-s * 0.1, s * 0.02);
    ctx.lineTo(0, s * 0.02);
    ctx.lineTo(-s * 0.05, s * 0.18);
    ctx.lineTo(s * 0.11, -s * 0.03);
    ctx.lineTo(0, -s * 0.03);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  // 일반 트리 아이템 (Lv.1 ~ Lv.4 단계별 크기·장식·광택 상승)
  const scale = 0.78 + lv * 0.065;
  ctx.scale(scale, scale);

  // Lv.3~4 뒤쪽 후광 링
  if (lv >= 3) {
    ctx.strokeStyle = lv === 4 ? 'rgba(245,210,122,0.85)' : 'rgba(255,255,255,0.38)';
    ctx.lineWidth = lv === 4 ? 3 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2);
    ctx.stroke();
  }

  const grad = ctx.createLinearGradient(-s * 0.28, -s * 0.28, s * 0.28, s * 0.28);
  grad.addColorStop(0, cLight);
  grad.addColorStop(0.55, cMain);
  grad.addColorStop(1, cDark);
  ctx.fillStyle = grad;
  ctx.strokeStyle = lv >= 3 ? gold : 'rgba(255,244,214,0.8)';
  ctx.lineWidth = lv >= 3 ? 2.8 : 2;

  switch (shape) {
    case 'scroll':
    case 'book':
    case 'ledger':
      // 두루마리 / 고서
      roundRect(ctx, -s * 0.28, -s * 0.2, s * 0.56, s * 0.4, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = gold;
      ctx.fillRect(-s * 0.33, -s * 0.22, s * 0.08, s * 0.44);
      ctx.fillRect(s * 0.25, -s * 0.22, s * 0.08, s * 0.44);
      // 붉은 매듭
      ctx.fillStyle = '#b91c2e';
      ctx.fillRect(-s * 0.05, -s * 0.21, s * 0.1, s * 0.42);
      break;

    case 'tea':
    case 'goblet':
    case 'censer':
      // 다기 / 옥잔 / 향로
      ctx.beginPath();
      ctx.moveTo(-s * 0.26, -s * 0.16);
      ctx.quadraticCurveTo(-s * 0.28, s * 0.22, 0, s * 0.24);
      ctx.quadraticCurveTo(s * 0.28, s * 0.22, s * 0.26, -s * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 잔 테두리 하이라이트
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.16, s * 0.24, s * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'seal':
    case 'tally':
    case 'crown':
      // 인장 / 병부 / 면류관
      roundRect(ctx, -s * 0.25, -s * 0.1, s * 0.5, s * 0.34, 6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.16, -s * 0.1);
      ctx.lineTo(0, -s * 0.3);
      ctx.lineTo(s * 0.16, -s * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;

    case 'blade':
    case 'shield':
      // 검 / 방패
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.34);
      ctx.lineTo(s * 0.18, -s * 0.08);
      ctx.lineTo(s * 0.12, s * 0.26);
      ctx.lineTo(0, s * 0.34);
      ctx.lineTo(-s * 0.12, s * 0.26);
      ctx.lineTo(-s * 0.18, -s * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = gold;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.24);
      ctx.lineTo(0, s * 0.22);
      ctx.stroke();
      break;

    case 'fan':
    case 'knot':
      // 비단 부채 / 동심결 매듭
      ctx.beginPath();
      ctx.moveTo(0, s * 0.24);
      ctx.arc(0, s * 0.24, s * 0.42, Math.PI * 1.15, Math.PI * 1.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;

    case 'jade':
    case 'mirror':
    case 'compass':
      // 옥패 / 청동거울 / 나침반
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1b1116';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = gold;
      ctx.stroke();
      break;

    case 'lantern':
    case 'hourglass':
      // 등불 / 모래시계
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.24, s * 0.29, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = gold;
      ctx.fillRect(-s * 0.14, -s * 0.31, s * 0.28, s * 0.07);
      ctx.fillRect(-s * 0.14, s * 0.24, s * 0.28, s * 0.07);
      break;

    default:
      // 약초 / 벼이삭 (잎사귀형 보물)
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.32);
      ctx.quadraticCurveTo(s * 0.32, -s * 0.05, 0, s * 0.3);
      ctx.quadraticCurveTo(-s * 0.32, -s * 0.05, 0, -s * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
  }

  // 상단 광택 하이라이트
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(-s * 0.08, -s * 0.12, s * 0.11, s * 0.05, -0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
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

/**
 * DOM용 인라인 SVG 아이콘 생성기 (안티-버그 #7: 모든 그라데이션 ID 고유화)
 */
export function renderItemIconSvg(itemId, size = 34) {
  const meta = getItemMeta(itemId);
  if (!meta) return '';
  const uid = `hdyg_${svgUidCounter++}`;
  const c1 = getTreeCssColor(meta.hue, 78, 66);
  const c2 = getTreeCssColor(meta.hue, 68, 34);
  const isCross = meta.kind === 'special';
  const isEnergy = meta.kind === 'energy';
  const isGen = meta.kind === 'generator';

  const label = isCross
    ? '★'
    : isEnergy
      ? '⚡'
      : isGen
        ? '勅'
        : ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ'][Math.min(3, Math.max(0, (meta.lv || 1) - 1))];

  return `
    <svg width="${size}" height="${size}" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${uid}_bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${isCross ? '#fff0a8' : isEnergy ? '#ffe07d' : c1}"/>
          <stop offset="100%" stop-color="${isCross ? '#9e192d' : isEnergy ? '#b85d10' : c2}"/>
        </linearGradient>
      </defs>
      ${
        isCross
          ? `<polygon points="24,3 30,15 44,17 34,27 36,41 24,34 12,41 14,27 4,17 18,15" fill="url(#${uid}_bg)" stroke="#ffea9f" stroke-width="2.2"/>`
          : `<rect x="5" y="5" width="38" height="38" rx="${isGen ? 8 : 13}" fill="url(#${uid}_bg)" stroke="${meta.lv >= 3 || isGen ? '#f5d27a' : 'rgba(255,244,214,0.72)'}" stroke-width="2.2"/>`
      }
      <text x="24" y="29" text-anchor="middle" fill="#fff8e7" font-size="${isCross ? 16 : 15}" font-weight="700" font-family="Noto Serif KR, serif">${label}</text>
    </svg>
  `.trim();
}

/**
 * 씬 스틸컷 미로드/폴백 시 즉시 표시할 동양 궁중 16:9 벡터 캔버스 데이터 URL
 */
const sceneFallbackCache = new Map();
export function getFallbackSceneDataUrl(scene) {
  if (sceneFallbackCache.has(scene.id)) return sceneFallbackCache.get(scene.id);
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  const ch = getChapterById(scene.chapter);
  const [p1, p2] = ch.palette;

  const bg = ctx.createLinearGradient(0, 0, 640, 360);
  bg.addColorStop(0, '#130b10');
  bg.addColorStop(0.5, p1);
  bg.addColorStop(1, '#180d14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, 360);

  // 달빛 원형 아우라
  const moon = ctx.createRadialGradient(480, 96, 12, 480, 96, 160);
  moon.addColorStop(0, 'rgba(255, 232, 168, 0.75)');
  moon.addColorStop(0.45, 'rgba(212, 175, 55, 0.22)');
  moon.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(0, 0, 640, 360);

  // 궁전 기와 지붕 실루엣
  ctx.fillStyle = 'rgba(12, 6, 10, 0.72)';
  ctx.beginPath();
  ctx.moveTo(0, 360);
  ctx.lineTo(0, 270);
  ctx.lineTo(90, 250);
  ctx.lineTo(155, 200);
  ctx.quadraticCurveTo(230, 175, 320, 195);
  ctx.quadraticCurveTo(420, 170, 500, 205);
  ctx.lineTo(560, 245);
  ctx.lineTo(640, 260);
  ctx.lineTo(640, 360);
  ctx.closePath();
  ctx.fill();

  // 금선 액자 테두리
  ctx.strokeStyle = p2;
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 612, 332);

  // 장면 타이틀 서예 느낌 오버레이
  ctx.fillStyle = 'rgba(255, 240, 204, 0.92)';
  ctx.font = '700 18px "Noto Serif KR", serif';
  ctx.fillText(`Chapter ${scene.chapter} · ${scene.code}`, 34, 54);
  ctx.font = '700 24px "Noto Serif KR", serif';
  ctx.fillText(scene.title, 34, 90);
  ctx.fillStyle = 'rgba(245, 210, 122, 0.75)';
  ctx.font = '500 14px "Noto Sans KR", sans-serif';
  ctx.fillText(`《성하체통(成何体统)》 · ${ch.title}`, 34, 118);

  const url = canvas.toDataURL('image/png');
  sceneFallbackCache.set(scene.id, url);
  return url;
}

/**
 * 캐릭터 초상화 미로드/폴백 시 즉시 표시할 3:4 궁중 초상화 캔버스 데이터 URL
 */
const charFallbackCache = new Map();
export function getFallbackPortraitDataUrl(charId) {
  if (charFallbackCache.has(charId)) return charFallbackCache.get(charId);
  const info = CHARACTERS[charId] || {
    name: charId || '인물',
    title: '황궁 인물',
    color: '#d4af37',
    accent: '#6b1d28',
  };
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 320);
  g.addColorStop(0, info.accent);
  g.addColorStop(1, '#120a0e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 240, 320);

  // 후광
  const halo = ctx.createRadialGradient(120, 110, 10, 120, 110, 110);
  halo.addColorStop(0, 'rgba(255,236,184,0.45)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 240, 320);

  // 궁중 인물 실루엣
  ctx.fillStyle = 'rgba(20, 10, 14, 0.72)';
  ctx.beginPath();
  ctx.arc(120, 106, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(46, 320);
  ctx.quadraticCurveTo(54, 185, 120, 174);
  ctx.quadraticCurveTo(186, 185, 194, 320);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = info.color;
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 224, 304);

  ctx.fillStyle = '#fff5dc';
  ctx.textAlign = 'center';
  ctx.font = '700 22px "Noto Serif KR", serif';
  ctx.fillText(info.name, 120, 266);
  ctx.fillStyle = info.color;
  ctx.font = '500 13px "Noto Sans KR", sans-serif';
  ctx.fillText(info.title, 120, 290);

  const url = canvas.toDataURL('image/png');
  charFallbackCache.set(charId, url);
  return url;
}

// ================== PixiJS v8 7레이어 보드 렌더러 클래스 ==================

export class BoardRenderer {
  constructor(mountEl, callbacks = {}) {
    this.mountEl = mountEl;
    this.callbacks = callbacks; // { onTap, onDrop, onSelectChange }
    this.app = null;
    this.ready = false;

    // 7레이어 컨테이너 (Z-Order 엄수)
    this.layers = {};

    // 텍스처 캐시 (2단계 무깜빡임 파이프라인)
    this.textures = new Map();
    this.probedAssets = new Set();

    // 보드 기하 캐시 (0px 흔들림 리사이즈 가드)
    this.lastW = 0;
    this.lastH = 0;
    this.lastCols = 0;
    this.lastRows = 0;
    this.cellSize = 56;
    this.pad = 4;
    this.originX = 0;
    this.originY = 0;

    // 스프라이트 & 애니메이션 상태
    this.cellViews = new Map(); // key -> { container, sprite, badge, chargeText, cooldownOverlay, id, bounceT, bounceDur, bounceAmp }
    this.auraViews = new Map();
    this.selectedKey = null;
    this.latestState = null;

    // 통합 포인터 상태 머신
    this.pointer = {
      active: false,
      pointerId: null,
      pointerType: 'mouse',
      startX: 0,
      startY: 0,
      curX: 0,
      curY: 0,
      fromKey: null,
      dragging: false,
      dragSprite: null,
      mergeTargets: new Set(),
      hoverKey: null,
    };

    // Delta-Time 모션 큐
    this.flyers = [];    // 포물선 스폰 비행
    this.particles = []; // 머지 스파크 (지수 감쇠 0.93)
    this.beziers = [];   // 2차 베지어 보상 흡수
    this.floaters = [];  // 떠다니는 텍스트
    this.auraClock = 0;
  }

  async init() {
    if (typeof window.PIXI === 'undefined') {
      throw new Error('PixiJS v8 CDN 로드에 실패했습니다.');
    }
    const PIXI = window.PIXI;
    this.app = new PIXI.Application();

    const rect = this.mountEl.getBoundingClientRect();
    const initW = Math.max(260, Math.floor(rect.width || 360));
    const initH = Math.max(300, Math.floor(rect.height || 440));

    await this.app.init({
      width: initW,
      height: initH,
      backgroundAlpha: 0,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
    });

    const canvas = this.app.canvas;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    this.mountEl.innerHTML = '';
    this.mountEl.appendChild(canvas);

    // 7레이어 씬 그래프 구축
    const layerNames = ['frameLayer', 'bgLayer', 'highlightLayer', 'auraLayer', 'itemLayer', 'fxLayer', 'dragLayer'];
    for (const name of layerNames) {
      const c = new PIXI.Container();
      c.label = name;
      this.layers[name] = c;
      this.app.stage.addChild(c);
    }

    this._bindPointerEvents(canvas);
    this.app.ticker.add((ticker) => this._tick(ticker));
    this.ready = true;
  }

  /**
   * 2단계 무깜빡임 텍스처 로더:
   * 1단계: 내장 2.5D 동양 궁중 캔버스 텍스처 즉시 반환
   * 2단계: 외부 PNG 1회 비동기 프로브 -> 200 OK 시 bounceT 유지한 채 인플레이스 교체
   */
  getTextureForItem(itemId) {
    if (this.textures.has(itemId)) {
      return this.textures.get(itemId);
    }
    const PIXI = window.PIXI;
    const meta = getItemMeta(itemId);
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    if (meta) {
      drawShapePath(ctx, meta.shape, 128, meta.hue, meta.lv || 1, meta.kind === 'generator');
    } else {
      drawShapePath(ctx, 'jade', 128, 45, 1, false);
    }

    const tex = PIXI.Texture.from(canvas);
    this.textures.set(itemId, tex);

    // 2단계: 백그라운드 외부 PNG 1회 프로브
    if (meta && meta.assetPath && !this.probedAssets.has(itemId)) {
      this.probedAssets.add(itemId);
      this._probeExternalItemTexture(itemId, meta.assetPath);
    }
    return tex;
  }

  async _probeExternalItemTexture(itemId, assetPath) {
    try {
      const resp = await fetch(assetPath, { method: 'HEAD' });
      if (!resp.ok) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = assetPath;
      });
      if (!this.ready || !window.PIXI) return;
      const newTex = window.PIXI.Texture.from(img);
      this.textures.set(itemId, newTex);
      // 진행 중인 bounceT 상태를 보존하며 인플레이스 텍스처 교체
      for (const view of this.cellViews.values()) {
        if (view.id === itemId && view.sprite) {
          view.sprite.texture = newTex;
        }
      }
    } catch (_) {
      // 미존재 시 내장 2.5D 텍스처 유지 (무깜빡임)
    }
  }

  resize(cols, rows) {
    if (!this.ready || !this.app) return;
    const rect = this.mountEl.getBoundingClientRect();
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    if (w < 60 || h < 60) return;

    // 0px 흔들림 리사이즈 가드
    if (
      Math.abs(w - this.lastW) <= 1 &&
      Math.abs(h - this.lastH) <= 1 &&
      cols === this.lastCols &&
      rows === this.lastRows
    ) {
      return;
    }

    this.lastW = w;
    this.lastH = h;
    this.lastCols = cols;
    this.lastRows = rows;

    this.app.renderer.resize(w, h);

    const framePad = 12;
    const availW = Math.max(120, w - framePad * 2);
    const availH = Math.max(120, h - framePad * 2);
    this.pad = cols >= 6 ? 4 : 5;

    const maxCellW = Math.floor((availW - this.pad * (cols - 1)) / cols);
    const maxCellH = Math.floor((availH - this.pad * (rows - 1)) / rows);
    this.cellSize = Math.max(36, Math.min(82, Math.min(maxCellW, maxCellH)));

    const gridW = cols * this.cellSize + (cols - 1) * this.pad;
    const gridH = rows * this.cellSize + (rows - 1) * this.pad;
    this.originX = Math.floor((w - gridW) / 2);
    this.originY = Math.floor((h - gridH) / 2);

    this._redrawStaticBoard(cols, rows, gridW, gridH);
    if (this.latestState) {
      this.syncState(this.latestState, true);
    }
  }

  _redrawStaticBoard(cols, rows, gridW, gridH) {
    const PIXI = window.PIXI;
    this.layers.frameLayer.removeChildren();
    this.layers.bgLayer.removeChildren();

    // 레이어 1: 칠기 황금 액자 프레임
    const frame = new PIXI.Graphics();
    frame.roundRect(this.originX - 9, this.originY - 9, gridW + 18, gridH + 18, 14);
    frame.fill({ color: 0x1a0e13, alpha: 0.94 });
    frame.stroke({ color: 0xd4af37, width: 2.2, alpha: 0.8 });

    // 내측 장식선
    frame.roundRect(this.originX - 5, this.originY - 5, gridW + 10, gridH + 10, 10);
    frame.stroke({ color: 0x8f1d2c, width: 1.2, alpha: 0.65 });
    this.layers.frameLayer.addChild(frame);

    // 레이어 2: 체크무늬 궁중 옥판 격자
    const bg = new PIXI.Graphics();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = this.originX + c * (this.cellSize + this.pad);
        const y = this.originY + r * (this.cellSize + this.pad);
        const isAlt = (r + c) % 2 === 0;
        bg.roundRect(x, y, this.cellSize, this.cellSize, 8);
        bg.fill({ color: isAlt ? 0x26161d : 0x1e1117, alpha: 0.92 });
        bg.stroke({ color: 0x5c3c36, width: 1, alpha: 0.45 });
      }
    }
    this.layers.bgLayer.addChild(bg);
  }

  getCellCenter(key) {
    const [r, c] = String(key).split(',').map(Number);
    return {
      x: this.originX + c * (this.cellSize + this.pad) + this.cellSize / 2,
      y: this.originY + r * (this.cellSize + this.pad) + this.cellSize / 2,
    };
  }

  pointToCellKey(x, y) {
    if (!this.latestState) return null;
    const { cols, rows } = this.latestState.board;
    const step = this.cellSize + this.pad;
    const c = Math.floor((x - this.originX) / step);
    const r = Math.floor((y - this.originY) / step);
    if (r < 0 || r >= rows || c < 0 || c >= cols) return null;
    return `${r},${c}`;
  }

  setSelectedKey(key) {
    this.selectedKey = key;
    this._redrawHighlights();
  }

  syncState(state, forceLayout = false) {
    if (!this.ready || !state) return;
    this.latestState = state;
    const { cols, rows, cells } = state.board;

    if (cols !== this.lastCols || rows !== this.lastRows || this.lastW === 0) {
      this.resize(cols, rows);
    }

    const PIXI = window.PIXI;
    const activeKeys = new Set(Object.keys(cells));

    // 사라진 셀 뷰 제거
    for (const [k, view] of this.cellViews.entries()) {
      if (!activeKeys.has(k)) {
        this.layers.itemLayer.removeChild(view.container);
        view.container.destroy({ children: true });
        this.cellViews.delete(k);
      }
    }
    for (const [k, aura] of this.auraViews.entries()) {
      if (!activeKeys.has(k)) {
        this.layers.auraLayer.removeChild(aura);
        aura.destroy();
        this.auraViews.delete(k);
      }
    }

    const now = Date.now();
    const iconSize = Math.floor(this.cellSize * 0.82);

    for (const [key, cell] of Object.entries(cells)) {
      const meta = getItemMeta(cell.id);
      if (!meta) continue;
      const pos = this.getCellCenter(key);
      let view = this.cellViews.get(key);

      if (!view) {
        const container = new PIXI.Container();
        const sprite = new PIXI.Sprite(this.getTextureForItem(cell.id));
        sprite.anchor.set(0.5);
        sprite.width = iconSize;
        sprite.height = iconSize;
        container.addChild(sprite);

        // 등급/단계 배지 (우측 하단)
        const badgeBg = new PIXI.Graphics();
        const badgeText = new PIXI.Text({
          text: '',
          style: {
            fontFamily: 'Noto Serif KR, serif',
            fontSize: Math.max(9, Math.floor(this.cellSize * 0.19)),
            fontWeight: '700',
            fill: 0xfff7df,
          },
        });
        badgeText.anchor.set(0.5);
        container.addChild(badgeBg);
        container.addChild(badgeText);

        // 생성기 충전량/쿨타임 표시
        const subText = new PIXI.Text({
          text: '',
          style: {
            fontFamily: 'Noto Sans KR, sans-serif',
            fontSize: Math.max(9, Math.floor(this.cellSize * 0.18)),
            fontWeight: '700',
            fill: 0xffe49c,
            stroke: { color: 0x16090d, width: 2.5 },
          },
        });
        subText.anchor.set(0.5);
        container.addChild(subText);

        this.layers.itemLayer.addChild(container);
        view = {
          container,
          sprite,
          badgeBg,
          badgeText,
          subText,
          id: cell.id,
          baseScaleX: sprite.scale.x,
          baseScaleY: sprite.scale.y,
          bounceT: 0,
          bounceDur: 0.32,
          bounceAmp: 0.22,
        };
        this.cellViews.set(key, view);
      } else if (view.id !== cell.id) {
        view.id = cell.id;
        view.sprite.texture = this.getTextureForItem(cell.id);
        view.sprite.width = iconSize;
        view.sprite.height = iconSize;
        view.baseScaleX = view.sprite.scale.x;
        view.baseScaleY = view.sprite.scale.y;
      } else if (forceLayout) {
        view.sprite.width = iconSize;
        view.sprite.height = iconSize;
        view.baseScaleX = view.sprite.scale.x;
        view.baseScaleY = view.sprite.scale.y;
      }

      view.container.x = pos.x;
      view.container.y = pos.y;
      view.container.visible = !(this.pointer.dragging && this.pointer.fromKey === key);

      // 배지 갱신
      const bx = this.cellSize * 0.31;
      const by = this.cellSize * 0.31;
      const br = Math.max(8, Math.floor(this.cellSize * 0.16));
      view.badgeBg.clear();
      if (meta.kind === 'generator') {
        const gLv = cell.genLevel || 1;
        view.badgeBg.circle(bx, by, br);
        view.badgeBg.fill({ color: 0x8f1d2c });
        view.badgeBg.stroke({ color: 0xf5d27a, width: 1.5 });
        view.badgeText.text = `G${gLv}`;
      } else if (meta.kind === 'special') {
        view.badgeBg.circle(bx, by, br);
        view.badgeBg.fill({ color: 0xd4af37 });
        view.badgeBg.stroke({ color: 0xfff5cc, width: 1.5 });
        view.badgeText.text = '★';
      } else if (meta.kind === 'energy') {
        view.badgeBg.circle(bx, by, br);
        view.badgeBg.fill({ color: 0xb86614 });
        view.badgeBg.stroke({ color: 0xffe494, width: 1.4 });
        view.badgeText.text = `⚡${meta.lv}`;
      } else {
        view.badgeBg.circle(bx, by, br);
        view.badgeBg.fill({ color: meta.lv >= 4 ? 0xb8860b : 0x2c1a22 });
        view.badgeBg.stroke({ color: meta.lv >= 4 ? 0xfff0b3 : 0xd4af37, width: 1.3 });
        view.badgeText.text = `${meta.lv}`;
      }
      view.badgeText.x = bx;
      view.badgeText.y = by;

      // 생성기 잔여 충전 / 쿨타임 텍스트
      if (meta.kind === 'generator') {
        const isCd = cell.cooldownEnd && cell.cooldownEnd > now;
        view.subText.visible = true;
        view.subText.x = 0;
        view.subText.y = -this.cellSize * 0.34;
        if (isCd) {
          const sec = Math.max(1, Math.ceil((cell.cooldownEnd - now) / 1000));
          view.subText.text = `${sec}s`;
          view.sprite.alpha = 0.56;
        } else {
          const maxC = GENERATOR_LEVELS[cell.genLevel || 1].maxCharges;
          view.subText.text = `${cell.charges ?? maxC}/${maxC}`;
          view.sprite.alpha = 1;
        }
      } else {
        view.subText.visible = false;
        view.sprite.alpha = 1;
      }

      // 레이어 4: Lv.4 / 크로스 결실 / 준비된 생성기 오라
      const needsAura =
        meta.kind === 'special' ||
        (meta.kind === 'item' && meta.lv >= meta.maxLevel) ||
        (meta.kind === 'generator' && !(cell.cooldownEnd && cell.cooldownEnd > now));

      if (needsAura) {
        let aura = this.auraViews.get(key);
        if (!aura) {
          aura = new PIXI.Graphics();
          this.layers.auraLayer.addChild(aura);
          this.auraViews.set(key, aura);
        }
        aura.clear();
        const auraColor = meta.kind === 'special' ? 0xffe27a : getTreeColorHex(meta.hue, 60);
        aura.circle(0, 0, this.cellSize * 0.43);
        aura.fill({ color: auraColor, alpha: meta.kind === 'special' ? 0.25 : 0.16 });
        aura.stroke({ color: auraColor, width: meta.kind === 'special' ? 2.2 : 1.4, alpha: 0.7 });
        aura.x = pos.x;
        aura.y = pos.y;
      } else if (this.auraViews.has(key)) {
        const old = this.auraViews.get(key);
        this.layers.auraLayer.removeChild(old);
        old.destroy();
        this.auraViews.delete(key);
      }
    }

    this._redrawHighlights();
  }

  // ================== FX 트리거 (Delta-Time 기반) ==================

  triggerBounce(key, amp = 0.24, dur = 0.34) {
    const view = this.cellViews.get(key);
    if (!view) return;
    view.bounceT = dur;
    view.bounceDur = dur;
    view.bounceAmp = amp;
  }

  playSpawnFlight(fromKey, toKey, itemId) {
    if (!this.ready) return;
    const PIXI = window.PIXI;
    const start = this.getCellCenter(fromKey);
    const end = this.getCellCenter(toKey);

    const sprite = new PIXI.Sprite(this.getTextureForItem(itemId));
    sprite.anchor.set(0.5);
    const s = Math.floor(this.cellSize * 0.72);
    sprite.width = s;
    sprite.height = s;
    sprite.x = start.x;
    sprite.y = start.y;
    this.layers.fxLayer.addChild(sprite);

    // 도착 전 대상 셀 일시 숨김
    const targetView = this.cellViews.get(toKey);
    if (targetView) targetView.container.alpha = 0;

    this.flyers.push({
      sprite,
      startX: start.x,
      startY: start.y,
      endX: end.x,
      endY: end.y,
      toKey,
      t: 0,
      dur: 0.24,
    });
  }

  playMergeSparks(key, itemId, isBig = false) {
    if (!this.ready) return;
    const PIXI = window.PIXI;
    const pos = this.getCellCenter(key);
    const meta = getItemMeta(itemId);
    const color = meta ? getTreeColorHex(meta.hue, 62) : 0xf5d27a;
    const count = isBig ? 20 : 11;

    for (let i = 0; i < count; i++) {
      const g = new PIXI.Graphics();
      const rad = isBig ? 3.5 + Math.random() * 3.5 : 2.5 + Math.random() * 2.5;
      g.circle(0, 0, rad);
      g.fill({ color: i % 3 === 0 ? 0xfff2be : color });
      g.x = pos.x;
      g.y = pos.y;
      this.layers.fxLayer.addChild(g);

      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = (isBig ? 140 : 95) + Math.random() * 110;
      this.particles.push({
        gfx: g,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.22,
        maxLife: 0.65,
      });
    }
    this.triggerBounce(key, isBig ? 0.34 : 0.24, isBig ? 0.42 : 0.3);
  }

  /**
   * 2차 베지어 보상 흡수 궤적: B(t) = (1-t)^2 P0 + 2(1-t)t P1 + t^2 P2
   */
  playRewardBezier(fromKey, targetCorner = 'topLeft', color = 0xf5d27a) {
    if (!this.ready) return;
    const PIXI = window.PIXI;
    const p0 = this.getCellCenter(fromKey);
    const p2 =
      targetCorner === 'topRight'
        ? { x: this.lastW - 36, y: 18 }
        : { x: 48, y: 18 };
    const p1 = {
      x: (p0.x + p2.x) * 0.5 + (Math.random() - 0.5) * 110,
      y: Math.min(p0.y, p2.y) - 65,
    };

    const orb = new PIXI.Graphics();
    orb.circle(0, 0, 5.5);
    orb.fill({ color });
    orb.stroke({ color: 0xffffff, width: 1.5 });
    orb.x = p0.x;
    orb.y = p0.y;
    this.layers.fxLayer.addChild(orb);

    this.beziers.push({ gfx: orb, p0, p1, p2, t: 0, dur: 0.48 });
  }

  playFloatingText(key, text, color = 0xffe8a3) {
    if (!this.ready) return;
    const PIXI = window.PIXI;
    const pos = this.getCellCenter(key);
    const label = new PIXI.Text({
      text,
      style: {
        fontFamily: 'Noto Sans KR, sans-serif',
        fontSize: 13,
        fontWeight: '700',
        fill: color,
        stroke: { color: 0x1a0a10, width: 3 },
      },
    });
    label.anchor.set(0.5);
    label.x = pos.x;
    label.y = pos.y - 10;
    this.layers.fxLayer.addChild(label);
    this.floaters.push({ label, t: 0, dur: 0.85, startY: label.y });
  }

  // ================== 통합 포인터 상태 머신 (PC 마우스 & 모바일 터치) ==================

  _bindPointerEvents(canvas) {
    const getLocalPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (this.pointer.active) return;
      const pos = getLocalPos(e);
      const key = this.pointToCellKey(pos.x, pos.y);
      if (!key) return;

      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (_) {}

      this.pointer.active = true;
      this.pointer.pointerId = e.pointerId;
      this.pointer.pointerType = e.pointerType || 'mouse';
      this.pointer.startX = pos.x;
      this.pointer.startY = pos.y;
      this.pointer.curX = pos.x;
      this.pointer.curY = pos.y;
      this.pointer.fromKey = key;
      this.pointer.dragging = false;
      this.pointer.hoverKey = key;
      this.pointer.mergeTargets.clear();
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!this.pointer.active || e.pointerId !== this.pointer.pointerId) return;
      const pos = getLocalPos(e);
      this.pointer.curX = pos.x;
      this.pointer.curY = pos.y;

      if (!this.pointer.dragging) {
        const dx = pos.x - this.pointer.startX;
        const dy = pos.y - this.pointer.startY;
        const dist = Math.hypot(dx, dy);
        // 터치 > 12px, 마우스 > 8px 임계값
        const threshold = this.pointer.pointerType === 'touch' ? 12 : 8;
        if (dist > threshold) {
          this._startDrag();
        }
      }

      if (this.pointer.dragging && this.pointer.dragSprite) {
        this.pointer.dragSprite.x = pos.x;
        this.pointer.dragSprite.y = pos.y - (this.pointer.pointerType === 'touch' ? 24 : 6);
        const hKey = this.pointToCellKey(pos.x, pos.y);
        if (hKey !== this.pointer.hoverKey) {
          this.pointer.hoverKey = hKey;
          this._redrawHighlights();
        }
      }
    });

    const finishPointer = (e, cancelled = false) => {
      if (!this.pointer.active || e.pointerId !== this.pointer.pointerId) return;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch (_) {}

      const wasDragging = this.pointer.dragging;
      const fromKey = this.pointer.fromKey;
      const pos = getLocalPos(e);
      const dropKey = cancelled ? null : this.pointToCellKey(pos.x, pos.y);

      this._endDragVisuals();
      this.pointer.active = false;
      this.pointer.pointerId = null;
      this.pointer.fromKey = null;
      this.pointer.dragging = false;
      this.pointer.hoverKey = null;
      this.pointer.mergeTargets.clear();
      this._redrawHighlights();

      if (cancelled) return;

      if (wasDragging) {
        if (fromKey && dropKey && fromKey !== dropKey) {
          this.callbacks.onDrop?.(fromKey, dropKey);
        }
      } else if (fromKey) {
        this.callbacks.onTap?.(fromKey);
      }
    };

    canvas.addEventListener('pointerup', (e) => finishPointer(e, false));
    canvas.addEventListener('pointercancel', (e) => finishPointer(e, true));
  }

  _startDrag() {
    if (!this.latestState || !this.pointer.fromKey) return;
    const srcCell = this.latestState.board.cells[this.pointer.fromKey];
    if (!srcCell) return;

    this.pointer.dragging = true;
    const view = this.cellViews.get(this.pointer.fromKey);
    if (view) view.container.visible = false;

    const PIXI = window.PIXI;
    const dragSprite = new PIXI.Sprite(this.getTextureForItem(srcCell.id));
    dragSprite.anchor.set(0.5);
    const sz = Math.floor(this.cellSize * 0.96);
    dragSprite.width = sz;
    dragSprite.height = sz;
    dragSprite.x = this.pointer.curX;
    dragSprite.y = this.pointer.curY;
    dragSprite.alpha = 0.94;
    this.layers.dragLayer.removeChildren();
    this.layers.dragLayer.addChild(dragSprite);
    this.pointer.dragSprite = dragSprite;

    // 드래그 시작 즉시 보드 전체에서 유효 머지 대상 하이라이트 탐색
    this.pointer.mergeTargets.clear();
    for (const [k, cell] of Object.entries(this.latestState.board.cells)) {
      if (k === this.pointer.fromKey || !cell) continue;
      const res = getMergeResult(srcCell.id, cell.id, this.latestState.level);
      if (res && !res.locked) {
        this.pointer.mergeTargets.add(k);
      }
    }
    this._redrawHighlights();
  }

  _endDragVisuals() {
    this.layers.dragLayer.removeChildren();
    this.pointer.dragSprite = null;
    if (this.pointer.fromKey) {
      const view = this.cellViews.get(this.pointer.fromKey);
      if (view) view.container.visible = true;
    }
  }

  _redrawHighlights() {
    if (!this.ready) return;
    const PIXI = window.PIXI;
    this.layers.highlightLayer.removeChildren();
    const g = new PIXI.Graphics();

    const drawCellBox = (key, fillColor, fillAlpha, strokeColor, strokeWidth) => {
      const [r, c] = key.split(',').map(Number);
      const x = this.originX + c * (this.cellSize + this.pad);
      const y = this.originY + r * (this.cellSize + this.pad);
      g.roundRect(x, y, this.cellSize, this.cellSize, 8);
      if (fillAlpha > 0) g.fill({ color: fillColor, alpha: fillAlpha });
      g.stroke({ color: strokeColor, width: strokeWidth, alpha: 0.95 });
    };

    if (this.selectedKey && this.latestState?.board.cells[this.selectedKey]) {
      drawCellBox(this.selectedKey, 0xd4af37, 0.14, 0xf5d27a, 2.2);
    }

    if (this.pointer.dragging) {
      for (const mk of this.pointer.mergeTargets) {
        drawCellBox(mk, 0x3ad195, 0.24, 0x6ff5bd, 2.5);
      }
      if (this.pointer.hoverKey && this.pointer.hoverKey !== this.pointer.fromKey) {
        const isMergeable = this.pointer.mergeTargets.has(this.pointer.hoverKey);
        drawCellBox(
          this.pointer.hoverKey,
          isMergeable ? 0xffe27a : 0xffffff,
          isMergeable ? 0.25 : 0.1,
          isMergeable ? 0xffe27a : 0xd4af37,
          2.6
        );
      }
    }

    this.layers.highlightLayer.addChild(g);
  }

  // ================== Delta-Time 메인 틱 루프 ==================

  _tick(ticker) {
    const dt = Math.min(0.05, (ticker.deltaMS || 16.67) / 1000);
    this.auraClock += dt;

    // 1) 오라 호흡 펄스
    for (const aura of this.auraViews.values()) {
      const s = 0.95 + Math.sin(this.auraClock * 3.4) * 0.07;
      aura.scale.set(s);
    }

    // 2) 탄성 바운스: d = tRem / Tdur, p = 1 - d, scale = max(0.75, 1 + A * d * sin(2πp))
    for (const view of this.cellViews.values()) {
      if (view.bounceT > 0) {
        view.bounceT = Math.max(0, view.bounceT - dt);
        const d = view.bounceT / (view.bounceDur || 0.3);
        const p = 1 - d;
        const mult = Math.max(0.75, 1 + view.bounceAmp * d * Math.sin(2 * Math.PI * p));
        view.sprite.scale.set(view.baseScaleX * mult, view.baseScaleY * mult);
      } else {
        view.sprite.scale.set(view.baseScaleX, view.baseScaleY);
      }
    }

    // 3) 포물선 스폰 비행: e(p) = 1 - (1 - p)^3, y(p) = ys + (ye - ys)e(p) - 26 sin(πp)
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i];
      f.t += dt;
      const p = Math.min(1, f.t / f.dur);
      const ease = 1 - Math.pow(1 - p, 3);
      f.sprite.x = f.startX + (f.endX - f.startX) * ease;
      f.sprite.y = f.startY + (f.endY - f.startY) * ease - 26 * Math.sin(Math.PI * p);

      if (p >= 1) {
        this.layers.fxLayer.removeChild(f.sprite);
        f.sprite.destroy();
        this.flyers.splice(i, 1);
        const targetView = this.cellViews.get(f.toKey);
        if (targetView) {
          targetView.container.alpha = 1;
          this.triggerBounce(f.toKey, 0.2, 0.26);
        }
      }
    }

    // 4) 스파크 파티클 지수 감쇠 (v <- 0.93 v @ 60fps)
    const damp = Math.pow(0.93, dt * 60);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.gfx.x += pt.vx * dt;
      pt.gfx.y += pt.vy * dt;
      pt.vx *= damp;
      pt.vy *= damp;
      pt.gfx.alpha = Math.max(0, pt.life / pt.maxLife);
      if (pt.life <= 0) {
        this.layers.fxLayer.removeChild(pt.gfx);
        pt.gfx.destroy();
        this.particles.splice(i, 1);
      }
    }

    // 5) 2차 베지어 보상 흡수 궤적: B(t) = (1-t)^2 P0 + 2(1-t)t P1 + t^2 P2
    for (let i = this.beziers.length - 1; i >= 0; i--) {
      const b = this.beziers[i];
      b.t += dt;
      const u = Math.min(1, b.t / b.dur);
      const inv = 1 - u;
      b.gfx.x = inv * inv * b.p0.x + 2 * inv * u * b.p1.x + u * u * b.p2.x;
      b.gfx.y = inv * inv * b.p0.y + 2 * inv * u * b.p1.y + u * u * b.p2.y;
      b.gfx.alpha = 1 - u * 0.35;
      if (u >= 1) {
        this.layers.fxLayer.removeChild(b.gfx);
        b.gfx.destroy();
        this.beziers.splice(i, 1);
      }
    }

    // 6) 플로팅 텍스트
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const fl = this.floaters[i];
      fl.t += dt;
      const p = Math.min(1, fl.t / fl.dur);
      fl.label.y = fl.startY - p * 32;
      fl.label.alpha = 1 - p;
      if (p >= 1) {
        this.layers.fxLayer.removeChild(fl.label);
        fl.label.destroy();
        this.floaters.splice(i, 1);
      }
    }
  }
}
