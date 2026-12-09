# 《성하체통 (How Dare You?!)》 프로젝트 종합 정리 및 인수인계서

> **최종 기준 커밋:** `4e98781` (`origin/main`, 2026-12-09 배포 완료)  
> **프로젝트 성격:** 중국 드라마 《성하체통(成何体统 / How Dare You?!)》 32부작 원작을 남주인공 **하후담(장삼 / 승뢰)** 시점으로 재구성한 **스토리 연동형 머지-2 웹 게임 (PWA 지원)**

---

## 1. 한눈에 보는 프로젝트 현황

| 항목 | 내용 |
|---|---|
| **로컬 작업 경로** | `E:\조재성\개발 테스트\HOW-DARE-YOU` |
| **로컬 테스트 서버** | `http://127.0.0.1:8787/` (Node.js 정적 HTTP 서버) |
| **GitHub 저장소** | `https://github.com/DDP-Doryeonnim/HOW-DARE-YOU` (Private, `main` 브랜치) |
| **GitHub Pages 배포 URL** | https://ddp-doryeonnim.github.io/HOW-DARE-YOU/ |
| **기술 스택** | 순수 HTML5 + CSS3 + Vanilla ES Modules (`src/*.js`) + **PixiJS v8** (CDN) · **제로 빌드(Zero-Build)** |
| **콘텐츠 규모** | **Lv.1 ~ Lv.100** · **20챕터 60씬(총 720줄 대본)** · **20종 독립 트리(160종 무중복 2.5D 아이템 + 20종 고유 생성기)** · **고화질 실사 스틸컷 60장 + 캐릭터 6장** |
| **세이브 버전** | `STATE_VERSION = 4` (`localStorage` 키: `how_dare_you_imperial_merge_v1`, UTF-8 Base64 백업 코드 `HDY1:...` 지원) |

---

## 2. 전체 시스템 아키텍처

이 프로젝트는 **별도 빌드 도구(Webpack/Vite 등) 없이** 브라우저가 `index.html`에서 네이티브 ES 모듈을 직접 로드하는 단방향 파이프라인 구조입니다.

```mermaid
flowchart LR
    subgraph Data["데이터 및 아트 계층"]
        STORY["story.js / story_part1~3.js\n(20챕터 · 60씬 · 720줄)"]
        TREES["trees.js\n(20종 마스터 트리 · 160아이템)"]
        ART["art_specs.js -> art.js\n(160아이템 + 20생성기 2.5D 캔버스)"]
    end

    subgraph Core["코어 게임 로직 계층"]
        CONFIG["config.js\n(Lv.1~100 규칙 · 5시즌 롤링 윈도우 · 기믹)"]
        ENGINE["engine.js\n(순수 머지 · BFS · 의뢰 · 은퇴 · 씬 전환)"]
        STORE["store.js\n(localStorage · 정규화 · v1~v4 마이그레이션)"]
    end

    subgraph View["프레젠테이션 및 조율 계층"]
        RENDER["render.js\n(PixiJS v8 7레이어 WebGL 보드)"]
        SFX["sfx.js\n(Web Audio 합성음 + 모바일 햅틱 진동)"]
        MAIN["main.js\n(UI · VN 대화창 · 모달 · 이벤트 조율기)"]
    end

    STORY --> CONFIG
    TREES --> CONFIG
    ART --> RENDER
    CONFIG --> ENGINE
    CONFIG --> STORE
    ENGINE --> STORE
    ENGINE --> RENDER
    STORE --> MAIN
    ENGINE --> MAIN
    RENDER --> MAIN
    SFX --> MAIN
```

---

## 3. 디렉토리 및 파일별 역할 가이드

### 루트 및 UI / 스타일 / PWA
- [`index.html`](./index.html) — 단일 페이지 앱 셸, 슬림 상단 HUD(자원 + 테스트 레벨 콤보박스), 좌측 스토리/조합식 패널, 우측 PixiJS 머지 보드, 그림 전용 의뢰 바, 하단 4탭 네비게이션(`홈·스토리·서고·설정`), 4종 모달(`서고·대사 로그·설정·황실 창고`), PWA 메타 태그
- [`css/style.css`](./css/style.css) — 화이트(기본)/다크 테마 CSS 변수, 대사 폰트 3단(`normal`/`large`/`xlarge`), 모바일(`<960px`) 풀스크린 머지 레이아웃, 3~4종 복합 의뢰 카드 스타일
- [`manifest.json`](./manifest.json) — 모바일 홈 화면 설치용 PWA 매니페스트 (`assets/icon-192.png`, `assets/icon-512.png` 연동)

### 소스 코드 (`src/`, 총 13개 ES 모듈)
| 파일 | 핵심 역할 |
|---|---|
| [`src/main.js`](./src/main.js) | 앱 진입점(`bootstrap`), 비주얼 노벨 타자기 엔진, 의뢰 렌더링(준비 완료 의뢰 자동 정렬), 제작 경로 팝오버(`#recipePopover`), 서고·창고·설정 모달 제어 |
| [`src/config.js`](./src/config.js) | 전체 상수·밸런싱 레지스트리 (`Lv.1~100` XP 곡선, `Lv.6+ 6×8` 보드 규격, 생성기 `Lv.1~5`, 5시즌 롤링 은퇴 윈도우, 60씬 해금 레벨 매핑, 5종 보드 패턴) |
| [`src/engine.js`](./src/engine.js) | 순수 상태 전이 엔진 (8방향 BFS 빈 칸 탐색, 4계층 머지, 3단계 우선순위 자동 머지 + 의뢰 아이템 보호, `grantXp()` 레벨업 자동 스토리 개막, 롤링 은퇴 환급, 봉인/황금버블/창고/의뢰) |
| [`src/store.js`](./src/store.js) | `localStorage` 영속성, `normalizeState()` 경계 보호(Clamping)·구버전 세이브 자동 복구(멈춘 스토리 동기화 포함), UTF-8 Base64 백업 코드 내보내기/복원 |
| [`src/render.js`](./src/render.js) | PixiJS v8 7레이어 보드 렌더러, 통합 마우스/터치 포인터 상태 머신, 드래그 머지/크로스머지 하이라이트, 포물선 스폰·바운스·파티클·베지어 흡수 연출 |
| [`src/trees.js`](./src/trees.js) | 20종 완전 독립 마스터 트리(`t01~t20` × 8단계 = 160종 고유 아이템) 및 60씬별 테마 트리 풀 정의 |
| [`src/art_specs.js`](./src/art_specs.js) / [`src/art.js`](./src/art.js) | 160종 무중복 2.5D 아이템 일러스트 + 20종 고유 실루엣 2.5D 생성기 캔버스 렌더러 (외부 아이템 이미지 불필요) |
| [`src/story.js`](./src/story.js) / `story_part1~3.js` | 캐릭터 9종 정보, 20챕터 메타(고유 테마 `palette` 포함), 60씬 장편 드라마 대본 통합 (`part1`: Ch.1~7, `part2`: Ch.8~14, `part3`: Ch.15~20) |
| [`src/sfx.js`](./src/sfx.js) | 절차적 Web Audio API 합성음(머지 단계 비례 음정 상승) 및 모바일 `navigator.vibrate` 햅틱 진동 엔진 |

### 에셋 및 자동화 스크립트 (`assets/`, `scripts/`)
- `assets/scenes/scene_1_1.png` ~ `scene_20_3.png`: **60장** 고화질 `1280×720` (16:9) 드라마 스틸컷
- `assets/characters/*.png`: **6장** 주요 인물 `600×800` (3:4) 초상화 (`hahudam`, `yumaneum`, `sayeonga`, `bukju`, `hahubak`, `taehu`)
- `assets/icon-192.png`, `assets/icon-512.png`: 황실 주홍·금박 `勅` PWA 앱 아이콘
- [`scripts/fetch_assets.mjs`](./scripts/fetch_assets.mjs) & [`scripts/crop_helper.ps1`](./scripts/crop_helper.ps1): UTF-8 네이티브 Node.js 드라마 실사 자동 수집 및 Windows `System.Drawing` 16:9 / 3:4 스마트 크롭 도구

---

## 4. 핵심 게임 규칙 및 설계 사양

### 4-1. 레벨(Lv.1 ~ Lv.100) · 보드 규격 · 성장 곡선
| 레벨 구간 | 보드 규격 | 동시 활성 트리 | 트리 완성 최대 단계 | 일반 의뢰 슬롯 / 복합도 |
|---|---|---|---|---|
| **Lv.1 ~ 2** | `5×7` | 2종 | 4단계 | 2칸 / 1~2종 |
| **Lv.3 ~ 5** | `6×7` | 3종 | 4단계 | 3칸 / 1~2종 |
| **Lv.6 ~ 10** | **`6×8` (이후 영구 고정)** | 4종 | 6단계 | 4칸 / 2~3종 |
| **Lv.11 ~ 15** | `6×8` | 5종 | 7단계 | 4칸 / 2~3종 |
| **Lv.16 ~ 20** | `6×8` | 6종 | 7단계 | 4칸 / 2~3종 |
| **Lv.21 ~ 70** | `6×8` | 6종 | 8단계 | 4칸 / 2~3종 |
| **Lv.71 ~ 100** | `6×8` | 6종 | 8단계 | 4칸 / **3~4종 황실 특명** |

- **생성기 사양:** `Lv.1 ~ Lv.5` 강화 가능, **전 레벨 공통 20회 연속 생성 / 10초 쿨타임** 통일(고레벨일수록 Lv.2~4 드롭 확률 상승).
- **황실 보관 창고:** 기본 `4칸` → 은자로 최대 **`16칸`** 확장 + 수령 대기함(`giftQueue`) + **은퇴한 생성기 (시즌 1~5 명예 보관함)** 통합 표시.

### 4-2. Travel Town식 5시즌 롤링 은퇴 (FIFO 슬라이딩 윈도우)
- 20레벨 단위로 **5개 시즌(`S1: Lv.1~20` ~ `S5: Lv.81~100`)**을 구성하며, 매 시즌 20종 마스터 트리 순열을 새롭게 셔플합니다.
- 매 레벨업 시 신규 트리 1종이 투입되고, 활성 상한을 넘는 **가장 오래된 생성기가 자동 은퇴**합니다.
- 은퇴 트리의 잔여 보드 아이템·버블은 **은자 50%로 자동 환급**되어 보드 막힘을 원천 방지하고, 은퇴 트리를 요구하던 구형 의뢰도 즉시 신규 활성 트리 의뢰로 교체됩니다.

### 4-3. 스토리 진행 이중 경로
- **경로 A — 레벨업 자동 스토리 개막:** 60개 씬이 20챕터 × 5레벨(`Ch.1: Lv.1/2/4`, `Ch.2: Lv.6/7/9`, …, `Ch.20: Lv.96/97/99`, `Lv.100 진엔딩`)에 1:1 매핑되어 있습니다. **`★ 결실`을 만들지 않고 일반 의뢰로만 레벨업해도** 다음 씬 해금 레벨에 도달하면 자동으로 현재 씬 클라이맥스 → 다음 씬 도입부 스토리가 즉시 재생됩니다.
- **경로 B — `★ 핵심 결실` 패스트트랙:** 필수 일반 의뢰 완료 후, 서로 다른 활성 트리 2종의 최고 단계 아이템을 크로스 머지해 `★ 결실`을 납품하면 레벨 도달 전이라도 즉시 다음 씬으로 진급 + 대박 보상을 받습니다.
- **씬 전환 무손실 보존:** 씬이 넘어갈 때 에너지 아이템, 생존 활성 트리 아이템, 이미 완성한 결실 아이템(새 씬 결실로 승계)은 보드에 그대로 보존됩니다.

### 4-4. 5종 보드 기믹 & UX 편의 기능
- **5종 보드 패턴:** `황궁 정전형`(표준) / `십자 봉인형` / `성벽 방어형`(하단 2행 고티어 매립) / `미궁 체스판형`(중앙 에너지 수정) / `어전 결전형`(8칸 봉인 · 황금 버블 확률 38% · 결실 보상 1.5배).
- **준비 완료 의뢰 자동 정렬:** `renderOrders()`가 `★ 결실`(0번) 바로 뒤(1번)로 납품 가능(`.ready`) 일반 의뢰를 즉시 올려줍니다.
- **그림 전용 의뢰 바 & 제작 경로 팝오버:** 의뢰 카드에는 2.5D 그림 + 생성기 컬러 도트만 표시되며, 그림 클릭 시 생성기부터 목표 단계까지 전체 머지 체인을 팝오버로 안내합니다.
- **맞춤 설정:** 화이트(기본)/다크 테마, **스토리 대사 글자 크기(`기본` 14.5px / `크게` 17.5px / `아주 크게` 20.5px)**, 효과음/음량/모바일 진동/자동 머지 의뢰 보호/타자기 속도, 백업 코드 복사·복원, 세이브 초기화.

---

## 5. 실행 · 배포 · 유지보수 매뉴얼 (필독!)

### 5-1. 로컬 테스트 서버 실행
프로젝트 루트(`E:\조재성\개발 테스트\HOW-DARE-YOU`)에서 아래 명령으로 즉시 실행 가능합니다.
```powershell
node -e "const http=require('http'),fs=require('fs'),path=require('path');const m={'.html':'text/html;charset=utf-8','.js':'application/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=path.join(process.cwd(),u==='/'?'index.html':u);fs.readFile(p,(e,d)=>{if(e){res.writeHead(404);res.end('Not Found');return;}res.writeHead(200,{'Content-Type':m[path.extname(p).toLowerCase()]||'application/octet-stream'});res.end(d);});}).listen(8787,'127.0.0.1',()=>console.log('http://127.0.0.1:8787'));"
```

### 5-2. 배포 시 반드시 지켜야 할 4가지 핵심 주의사항

> [!CAUTION]
> **1. GitHub Pages ES 모듈 캐시 버스터(`?v=...`) 전 파일 동기화 필수!**  
> 이 프로젝트는 번들러 없이 네이티브 ES 모듈을 사용합니다. `index.html`의 `main.js?v=...`만 올리고 `src/*.js` 내부 import(`from './config.js?v=...'`)를 빼먹으면, 사용자 브라우저가 새 `main.js`와 구버전 캐시 `config.js`를 연결하다 **ES 모듈 링크 에러로 화면이 하얗게 멈춥니다.**  
> 코드를 수정해 배포할 때는 **반드시 `index.html`과 `src/*.js`의 모든 상대 import 버전을 동일한 문자열(현재 `?v=20261209v13`)로 일괄 갱신**하세요!

> [!WARNING]
> **2. 세이브 스키마 변경 시 `STATE_VERSION` 상향 및 `normalizeState()` 보정 유지**  
> 기존 유저의 `localStorage` 데이터가 깨지지 않도록 새 필드 추가 시 [`src/config.js`](./src/config.js)의 `STATE_VERSION`을 올리고 [`src/store.js`](./src/store.js)의 `normalizeState()`에서 기본값·마이그레이션을 처리해야 합니다.

> [!IMPORTANT]
> **3. 챕터 추가/수정 시 `palette` 속성 누락 금지**  
> [`src/story.js`](./src/story.js)의 `CHAPTERS` 각 항목은 `palette: ['#배경색', '#금색테두리']`를 포함해야 합니다([`src/render.js`](./src/render.js)에 방어 폴백도 추가되어 있으나 테마 일관성을 위해 유지 권장).

> [!NOTE]
> **4. Windows PowerShell 5.1 환경 유의**  
> PowerShell 5.1은 `&&` 체이닝을 지원하지 않으므로 `;`를 사용해야 하며, 중국어·한글 검색어를 다루는 에셋 수집은 UTF-8 네이티브 [`scripts/fetch_assets.mjs`](./scripts/fetch_assets.mjs)를 사용하세요.

---

## 6. 주요 개발 · 배포 커밋 이력 (`origin/main`)

| 커밋 | 요약 |
|---|---|
| `6536ed2` | 초기 원작 동적 머지 엔진 및 1차 실사 에셋 자동 수집 완료 |
| `9865403` | 모바일 풀스크린 머지, 화이트 기본 테마, 개별 2.5D 일러스트, 그림 전용 의뢰 바, 햅틱 진동 |
| `7ddc6ea` | 생성기 20회/10초 통일, 제작 경로 팝오버, 최하단 4탭 고정 네비게이션, QA 8건 패치 |
| `b743bdb` | 캐시 불일치 null 방어, PWA `勅` 아이콘(`192`/`512`) 및 `manifest.json` 추가 |
| `360d5a5` | **Lv.100 · 20챕터 60씬(720줄) · 60장 고화질 스틸컷 · 20종 독립 트리(160아이템/20생성기) · 5시즌 롤링 은퇴 · 5종 보드 기믹 · 준비 완료 의뢰 자동 정렬** |
| `b3490e2` | 설정 모달 **스토리 대사 글자 크기(`기본`/`크게`/`아주 크게`)** 옵션 추가 |
| `4be6c50` | **레벨업 시 결실 없이도 스토리 자동 개막**, 활성 보드 아이템 무손실 보존, 멈춘 세이브 자동 복구, 서고 상태(`해금`/`진행 중`/`Lv.XX`) 동기화 |
| `4e98781` | **전 ES 모듈 동일 캐시 버스터(`?v=20261209v13`) 통일**로 GitHub Pages 구캐시 링크 에러 원천 해결 |

---

## 7. 향후 운영 / 추가 개선 백로그 (선택 사항)
1. **정식 오픈 전 테스트 콤보박스 숨김/제거:** 현재 상단 헤더 중앙의 `#testLevelSelect`(`Lv.1 · S1` ~ `Lv.100 · S5`)는 QA 및 플레이테스트 편의용입니다. 일반 유저 대상 정식 공개 시 HTML에서 제거하거나 디버그 플래그(`?debug=1`)로만 노출하도록 전환할 수 있습니다.
2. **배경음악(BGM) 실제 음원 추가:** 현재 불필요한 404 로그를 막기 위해 [`src/sfx.js`](./src/sfx.js)의 `probeBgm()`을 비활성화해 두었습니다. 저작권 안전한 동양풍 루프 음원(`assets/audio/bgm.mp3`)을 추가하고 `probeBgm()`을 재활성화하면 설정의 BGM 토글이 바로 동작합니다.
3. **일부 스틸컷 미세 교체:** [`scripts/fetch_assets.mjs`](./scripts/fetch_assets.mjs)로 60장 전체를 확보했으며, 추후 특정 씬(예: `scene_1_1.png` 하단 여백 등)의 이미지를 더 원하는 방송 공식 스틸컷으로 1:1 교체할 수 있습니다.
4. **배포 자동 버전 범퍼 스크립트:** 수정 후 배포할 때 `index.html`과 `src/*.js`의 `?v=...` 문자열을 한 번에 갱신하는 작은 Node 스크립트를 `scripts/`에 상시 비치해 두면 실수를 0으로 줄일 수 있습니다.
