# 범용 머지 게임 코어 알고리즘 블루프린트 (Theme-Agnostic)

> [!IMPORTANT]
> 본 문서는 특정 테마나 캐릭터 요소를 완전히 배제한 **순수 머지(Merge-2) 게임 코어 엔진 설계서**입니다. 새 머지 게임(카페, 농장, 판타지, 퍼즐 등) 제작 시 이 문서를 그대로 첨부해 코어 로직·수식·안티-버그 규칙의 표준 명세로 활용할 수 있습니다.

---

## 1. 코어 아키텍처 & 표준 상태 스키마

모든 게임 로직은 **단방향 상태 파이프라인 (`Input → State Transition → Persistence → Render`)** 으로 분리하여 UI 프레임워크나 렌더링 엔진(PixiJS, Canvas2D, Unity, Godot 등)에 독립적으로 동작하도록 설계합니다.

```mermaid
flowchart LR
    CONFIG["GameConfig\n트리·조합식·확률·레벨표"] --> ENGINE["Core Logic\n스폰·머지·자동머지·의뢰"]
    ENGINE --> STORE["Persistence\n정규화·자동저장·백업"]
    ENGINE --> RENDER["Board Renderer\n7레이어·포인터·파티클"]
    ENGINE --> SFX["Procedural Audio\n레벨 비례 합성음"]
    RENDER -->|"onTap / onDrop"| ENGINE
```

### 표준 `GameState` JSON 스키마
```json
{
  "version": 1,
  "xp": 0,
  "level": 1,
  "coins": 50,
  "energy": 1000,
  "lastEnergyTs": 1700000000000,
  "board": {
    "cols": 5,
    "rows": 7,
    "cells": {
      "0,0": { "id": "gen_a", "genLevel": 1, "charges": 14, "cooldownEnd": 0 },
      "2,1": { "id": "a_1" },
      "2,2": { "id": "a_1" },
      "4,2": { "id": "energy_1" }
    }
  },
  "giftQueue": [],
  "orders": [],
  "discovered": ["a_1", "energy_1"],
  "settings": { "theme": "white", "sfxEnabled": true, "sfxVolume": 0.7 },
  "stats": { "totalMerges": 0, "totalCrossMerges": 0, "ordersCompleted": 0 }
}
```

---

## 2. 보드 데이터 모델 & 동적 그리드 확장 알고리즘

### 2.1 희소 해시맵(Sparse Hash Map) 셀 저장
- 2차원 배열 대신 `"r,c"` 문자열 키의 해시맵(`board.cells`)으로 점유 셀만 저장합니다.
- **장점:** 보드 크기(`cols × rows`)가 레벨업으로 확장되더라도 기존 아이템 좌표가 시프트 없이 $O(1)$로 보존되며, 빈 셀은 `delete cells[key]`로 제거해 직렬화 크기를 최소화합니다.

### 2.2 레벨 기반 확장 및 고아 셀 보호
| 레벨 구간 | 그리드 (`cols × rows`) | 총 셀 수 ($N$) | 동시 의뢰 슬롯 |
|---|---|---|---|
| Lv.1 ~ Lv.2 | `5 × 7` | 35 | 2 |
| Lv.3 ~ Lv.4 | `6 × 7` | 42 | 3 |
| Lv.5 이상 | `6 × 8` | 48 | 4 |

- **경계 보호(Clamping) 규칙:** 세이브 마이그레이션이나 규격 변경으로 `r >= rows || c >= cols`인 셀이 감지되면 아이템을 삭제하지 않고 `giftQueue` 대기열로 이관해 아이템 유실을 원천 차단합니다.
- **보상 지급 안전 규칙 (`grantBoardReward`):** 신규 생성기·특수 보상 지급 시 빈 칸이 있으면 즉시 배치하고, 풀보드(빈 칸 0개)이면 `giftQueue`에 적재해 빈 칸 확보 후 수령하도록 합니다.

---

## 3. 생성기(Generator) 스폰, BFS 빈 칸 탐색 & 확률 모델

### 3.1 생성기 탭 실행 절차 (`activateGenerator`)
1. **쿨타임 만료 확인:** `now >= cell.cooldownEnd`이면 `cooldownEnd = 0`, `charges = maxCharges`로 리셋.
2. **가드 검증 (순서 엄수):** 쿨타임 잔여 → 에너지 부족(`energy < costPerTap`) → 빈 칸 없음 순으로 검사. 실패 시 자원 차감 없이 즉시 중단.
3. **오프라인 타이머 기준점 설정:** `energy >= maxEnergy` 상태에서 최초로 소모할 때 `lastEnergyTs = now` 기록.
4. **충전량 차감:** `charges -= 1`; `charges <= 0`이면 `cooldownEnd = now + cooldownMs`.

| 생성기 레벨 | 최대 충전 횟수 | 재충전 쿨타임 | 업그레이드 비용 |
|---|---|---|---|
| Lv.1 | 14 | 12초 | 80 |
| Lv.2 | 20 | 8초 | 180 |
| Lv.3 (MAX) | 30 | 5초 | - |

### 3.2 8방향 BFS 최단 빈 칸 탐색 의사코드
생성기 좌표 `(sr, sc)`에서 가장 가까운 빈 칸을 직교 4방향 우선 → 대각선 4방향 순으로 탐색합니다. ($O(N),\; N \le 48$)

```javascript
function findNearestEmptyCell(board, originKey) {
  const { rows, cols, cells } = board;
  const [sr, sc] = originKey.split(',').map(Number);
  const visited = new Set([originKey]);
  const queue = [[sr, sc]];
  const dirs = [
    [-1, 0], [1, 0], [0, -1], [0, 1],     // 직교 우선
    [-1, -1], [-1, 1], [1, -1], [1, 1]    // 대각선 후순위
  ];

  while (queue.length > 0) {
    const [r, c] = queue.shift();
    for (const [dr, dc] of dirs) {
      const nr = r + dr, nc = c + dc;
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
```

### 3.3 2단계 드롭 확률 분포 및 기대 생산량
1. **1차 분기:** 확률 $p_E = 0.05$로 보너스 에너지 아이템(`energy_1`) 드롭.
2. **2차 분기 ($1 - p_E = 0.95$):** 해당 트리 아이템을 **Lv.1 50% / Lv.2 30% / Lv.3 20%** 확률로 드롭.

$$P(\text{energy\_1}) = 0.05, \quad P(\text{Lv.1}) = 0.475, \quad P(\text{Lv.2}) = 0.285, \quad P(\text{Lv.3}) = 0.190$$

Lv.1 환산 가치 $V(\text{Lv.}k) = 2^{k-1}$ 기준 1탭 기대 생산량:

$$\mathbb{E}[V_{\text{tap}}] = 0.475 \times 1 + 0.285 \times 2 + 0.190 \times 4 = 1.805 \text{ (Lv.1 단위)}$$

- **목표 단계별 기대 탭 수:** Lv.7($64$) $\approx 35.5$탭 / Lv.8($128$) $\approx 70.9$탭 / Lv.9($256$) $\approx 141.8$탭.

---

## 4. 4계층 머지 판정 엔진 & 특수 조합 그래프

### 4.1 표준 아이템 ID 네이밍 규칙
- 일반 트리 아이템: `{tree}_{lv}` (예: `a_1` ~ `f_9`)
- 생성기: `gen_{tree}` (예: `gen_a` ~ `gen_f`)
- 에너지 아이템: `energy_{1..3}`
- 크로스 머지 완성품 / 특수 조각: `cross_{key}`, `frag_{key}`

### 4.2 4계층 머지 판정 의사코드 (`getMergeResult`)
**"같은 모양·같은 색의 두 아이템은 예외 없이 합쳐진다"**는 UX 원칙을 만족시키기 위해 최고 단계 및 특수 아이템 중복에도 정제(`fuse`) 규칙을 부여합니다.

```javascript
function getMergeResult(idA, idB, playerLevel) {
  if (!idA || !idB) return null;

  // 1) 동일 아이템 판정
  if (idA === idB) {
    const meta = getItemMeta(idA);
    if (!meta) return null;

    if (meta.kind === 'item') {
      if (meta.lv < meta.maxLevel) {
        return { resultId: `${meta.tree}_${meta.lv + 1}`, type: 'normal' };
      }
      // 최고 단계 중복 -> 1개 유지 + 보너스 보상 정제
      return {
        resultId: idA, type: 'fuse',
        bonusCoins: Math.max(60, Math.round(meta.price * 0.6)),
        bonusEnergy: 35, bonusXp: 25
      };
    }

    if (meta.kind === 'energy') {
      if (meta.lv < meta.maxLevel) {
        return { resultId: `energy_${meta.lv + 1}`, type: 'energy' };
      }
      return { resultId: idA, type: 'fuse', bonusCoins: 40, bonusEnergy: 100, bonusXp: 15 };
    }

    if (meta.kind === 'special') {
      // 특수 완성품/키/조각 중복 -> 퀘스트용 1개 유지 + 대량 보너스
      return { resultId: idA, type: 'fuse', bonusCoins: 250, bonusEnergy: 80, bonusXp: 55 };
    }

    if (meta.kind === 'generator') {
      return { resultId: idA, type: 'gen_fuse', bonusCoins: 100, bonusEnergy: 30, bonusXp: 20 };
    }
  }

  // 2) 이종 아이템 크로스 머지 / 다중 조각 조합 (양방향 대칭 매칭)
  for (const r of CROSS_RECIPES) {
    if ((r.a === idA && r.b === idB) || (r.a === idB && r.b === idA)) {
      return playerLevel >= r.minLevel
        ? { resultId: r.result, type: 'cross', recipe: r }
        : { locked: true, minLevel: r.minLevel, recipe: r };
    }
  }
  return null;
}
```

### 4.3 N종 조각 순서 무관 조합 패턴 (예: 3종 조각 → 최종 결정체)
3종의 서로 다른 특수 조각 `F1, F2, F3`를 어느 순서로 합쳐도 최종 아이템 `FINAL`이 완성되도록 중간 쌍 상태 `P12, P13, P23`을 대칭 정의합니다.

```mermaid
stateDiagram-v2
    [*] --> F1
    [*] --> F2
    [*] --> F3
    F1 --> P12 : + F2
    F2 --> P12 : + F1
    F1 --> P13 : + F3
    F3 --> P13 : + F1
    F2 --> P23 : + F3
    F3 --> P23 : + F2
    P12 --> FINAL : + F3
    P13 --> FINAL : + F2
    P23 --> FINAL : + F1
```

---

## 5. 3단계 우선순위 연쇄 자동 머지 알고리즘 (`autoMergeAll`)

단순 선형 탐색으로 자동 머지를 수행하면 **크로스 머지 재료가 중복 정제로 먼저 소모**되거나 **루프 중간에 레벨업·보드 확장이 실행되어 상태가 꼬이는 문제**가 발생합니다. 이를 다음 구조로 해결합니다.

```mermaid
flowchart TD
    A["시작: pendingXp = 0"] --> B["생성기 제외 셀 추출"]
    B --> C["모든 쌍 (i, j) 스캔"]
    C --> D{"1순위: normal / energy\n존재?"}
    D -->|"예 (즉시 선택)"| G["대상 셀 갱신 · 원본 삭제\n보상/XP 누적 (레벨업 지연)"]
    D -->|"아니오"| E{"2순위: cross\n후보 존재?"}
    E -->|"예"| G
    E -->|"아니오"| F{"3순위: fuse\n후보 존재?"}
    F -->|"예"| G
    F -->|"아니오 (종료)"| H["누적 XP 일괄 grantXp()\n보드 확장·신규 생성기 일괄 반영"]
    G --> I{"반복 < 200?"}
    I -->|"예"| B
    I -->|"아니오"| H
    H --> J["중복 제거 FX 연출 · 저장 · UI 갱신"]
```

- **종료성(Termination):** 매 스텝 보드 위 아이템 개수가 정확히 1개 감소($|C_{t+1}| = |C_t| - 1$)하므로 최대 $N - 1$회 이내에 무조건 종료됩니다 (`guard < 200` 이중 방어).
- **시간 복잡도:** 최악 $O(N^3)$. $N \le 48$ 기준 실측 1~2ms 내 완료.

---

## 6. 성장 곡선(XP) · 동적 의뢰 생성 & 1:1 매칭 알고리즘

### 6.1 구간 테이블 + 무한 선형 레벨 공식
초반 템포를 정교하게 제어하는 누적 XP 테이블 $T = [0, 100, 240, 420, 650, 950, 1300, 1700, 2200, 2800]$을 두고, 테이블 상한 초과 시 선형 공차 $\Delta = 350$ XP마다 레벨업합니다.

$$\text{Level}(X) = \begin{cases} \max\{i + 1 \mid T_i \le X\} & (X < T_{\max}) \\ |T| + \left\lfloor \dfrac{X - T_{\max}}{\Delta} \right\rfloor & (X \ge T_{\max}) \end{cases}$$

- **XP 획득원:** 일반 머지 `+2 XP` + 최초 도감 발견 보너스(`+8 XP` / 크로스 `+45 XP`) + 중복 정제 보너스 + 의뢰 완료 보상.

### 6.2 동적 의뢰 생성 (`generateDynamicOrder`)
- 현재 레벨에서 해금된 트리 집합 $U(L)$에서만 출제해 **달성 불가능한 의뢰 생성을 원천 차단**.
- 아이템 개수: Lv.1은 1개, Lv.2+는 55% 확률로 2개.
- 요구 레벨 구간: $\text{maxReq} = \min(\text{maxLevel}_t - 2,\; \max(2, L + 2))$, $\text{minReq} = \min(\text{maxReq},\; \max(2, L))$.
- 보상 스케일링 (요구 레벨 합 $S$): $\text{XP} = 40 + 12S$, $\text{Coins} = 25 + 14S$, $\text{Energy} = 12 + 2S$.

### 6.3 다중 요구 아이템 1:1 배타 매칭 (`findMatchingBoardCells`)
동일 아이템 2개를 요구하는 의뢰(`['a_3', 'a_3']`)에서 한 셀을 중복 판정하는 버그를 막기 위해 `used = new Set()`으로 각 요구 항목을 고유 셀에 1:1 매핑합니다.

```javascript
function findMatchingBoardCells(cells, requires) {
  const used = new Set();
  const matched = [];
  const keys = Object.keys(cells);

  for (const reqId of requires) {
    const found = keys.find((k) => !used.has(k) && cells[k] && cells[k].id === reqId);
    if (!found) return null;
    used.add(found);
    matched.push(found);
  }
  return matched; // 납품 시 이 좌표들의 아이템만 정확히 삭제
}
```

---

## 7. 에너지 경제 & 오프라인 복원 알고리즘

### 7.1 잔여 시간 보존 오프라인 회복
경과 시간 $\Delta t = \max(0, \text{now} - t_{\text{last}})$, 회복 주기 $\tau = 120{,}000\text{ ms}$ (2분):

$$g = \left\lfloor \frac{\Delta t}{\tau} \right\rfloor, \quad E' = \min(E_{\max}, E + g)$$

- $E' < E_{\max}$이면 $t_{\text{last}} \leftarrow t_{\text{last}} + g \cdot \tau$로 갱신하여 **남은 초 단위 진행도를 손실 없이 보존**합니다.

### 7.2 초과 에너지 감산 방지 (`addEnergySafely`)
보상이나 아이템 사용으로 $E > E_{\max}$인 상태에서 추가 에너지 획득 또는 리필 버튼을 눌렀을 때 $E_{\max}$로 깎이지 않도록 단조 비감소 공식을 강제합니다.

$$E_{\text{next}} = \max\!\big(E,\; \min(E_{\max} + E_{\text{overcap}},\; E + \Delta E)\big)$$

---

## 8. 렌더링, 입력 판별, 모션 수식 & 레이아웃 고정 규칙

### 8.1 7레이어 씬 그래프 & 2단계 무깜빡임 텍스처 로딩
- **Z-Order:** `bgLayer` → `highlightLayer` → `auraLayer` → `itemLayer` → `fxLayer` → `dragLayer`.
- **무깜빡임 텍스처 파이프라인:**
  1. 앱 부팅 시 내장 2.5D/3D SVG(또는 기본 스프라이트)를 메모리 텍스처로 **즉시 프리로드** → 첫 프레임부터 100% 완성 그래픽 표시.
  2. 외부 고해상도 에셋(`.png` / `.webp`)은 백그라운드에서 1회 비동기 프로브하고, **실제 200 OK가 왔을 때만** 진행 중인 `bounceT` 상태를 보존하며 인플레이스 교체.

### 8.2 통합 포인터 상태 머신 (PC 마우스 & 모바일 터치)
- 캔버스에 `touch-action: none` + `setPointerCapture(pointerId)` 적용.
- 이동 거리 임계값: **터치 `> 12px`, 마우스 `> 8px`** 초과 시 드래그 진입 → 드래그 시작 즉시 보드 전체에서 `getMergeResult(src, other)`가 유효한 셀들을 탐색해 `highlightLayer`에 실시간 강조.
- 드롭 분기: 빈 칸 → 이동 / 머지 가능 → 4계층 머지 / 불가 → 위치 스왑.

### 8.3 프레임 독립(Delta-Time) 모션 수식 (`dt = min(0.05, deltaMS / 1000)`)
- **스폰 포물선 비행:** $e(p) = 1 - (1 - p)^3$, $y(p) = y_s + (y_e - y_s)e(p) - 26\sin(\pi p)$
- **탄성 바운스:** $d = t_{\text{rem}} / T_{\text{dur}}$, $p = 1 - d$, $\text{scale} = \max(0.75,\; 1 + A \cdot d \cdot \sin(2\pi p))$
- **파티클 감쇠:** 프레임마다 속도 $v \leftarrow 0.93v$ 지수 감쇠
- **보상 흡수 궤적 (2차 베지어):** $B(t) = (1-t)^2 P_0 + 2(1-t)t P_1 + t^2 P_2$

### 8.4 0px 흔들림(Zero Layout Shift) UI 고정 규칙
- 상단 헤더, 의뢰 바(납품 버튼 높이 사전 포함), 하단 네비게이션의 **세로 높이를 `height` 고정 + `flex-shrink: 0`**으로 잠가 버튼 생성·소멸 시 보드가 1px도 밀리지 않게 설계합니다.
- 보드 리사이즈 함수는 `Math.abs(w - lastW) <= 1 && Math.abs(h - lastH) <= 1 && cols === lastCols && rows === lastRows`이면 즉시 리턴해 불필요한 재계산을 차단합니다.
- 알림(토스트)은 **단일 비누적(Non-Stacking)** 방식으로 보드 외곽 하단 여백에 1개만 표시·교체하여 플레이 영역을 가리지 않습니다.

---

## 9. 영속성(Persistence) & 절차적 오디오

- **저장 무결성:** 모든 상태 변경 직후 `localStorage` 자동 저장, 로드 시 `normalizeState()`로 구버전 필드 보정·경계 밖 셀 `giftQueue` 이관·오프라인 에너지 계산을 일괄 수행.
- **이식형 백업 코드:** `TextEncoder → Base64` (`PREFIX:` 헤더 포함)로 멀티바이트 문자 안전 직렬화.
- **Web Audio 합성:** 외부 음원 없이 오실레이터(15ms 어택 + 지수 감쇠)로 효과음 합성. 머지 레벨 $L$에 따라 기저 주파수 $f_0(L) = 360 + 52L\text{ Hz}$로 상승시켜 청각적 성장감을 부여.

---

## 10. 새 머지 게임 제작 시 필수 안티-버그 체크리스트

> [!TIP]
> 실전 플레이테스트와 3회차 QA에서 검증된 아래 8가지 규칙을 구현 초기부터 적용하면 잔버그의 90% 이상을 원천 차단할 수 있습니다.

1. **동일 그림 100% 합성 보장:** 최고 단계·특수 아이템 중복 시에도 `fuse` 규칙을 두어 "같은 그림인데 안 합쳐지는" 상황을 없앤다.
2. **자동 머지 3단계 우선순위 + 지연 XP 정산:** `승급 → 크로스 → 정제` 순서를 지키고, 레벨업/보드 확장은 루프 종료 후 한 번만 실행한다.
3. **3D/기본 텍스처 즉시 프리로드:** 404 외부 에셋 탐지를 기다리다 임시 이모지/플레이스홀더가 깜빡이며 색이 바뀌는 현상을 막는다.
4. **테마별 색상환 60° 분리 + 파티클 색상 동기화:** 생성기는 각 트리 고유의 3D 형태(가방 통일 금지)로 차별화하고, 머지 스파크 색상도 트리 팔레트와 일치시킨다.
5. **보드·의뢰·알림 0px 흔들림 고정:** `보내기` 버튼 출현으로 상단 바 높이가 변해 캔버스가 리사이즈되지 않도록 높이를 사전 고정한다.
6. **초과 에너지 단조 보호:** `energy >= max` 보유 상태에서 레벨업/의뢰/리필로 에너지가 깎이지 않도록 `max(energy, min(cap, energy + delta))`를 사용한다.
7. **인라인 SVG ID 고유화:** DOM 내 여러 영역에 SVG를 삽입할 때 그라데이션 `id`에 고유 시퀀스를 붙여 충돌로 인한 색상 깨짐을 방지한다.
8. **중복 셀 배타 매칭 (`used Set`):** 동일 아이템 다중 요구 의뢰에서 1개 셀이 2회 카운트되지 않도록 검증한다.
