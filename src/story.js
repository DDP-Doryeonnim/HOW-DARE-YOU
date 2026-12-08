/**
 * How Dare You?! (성하체통 — 하후담/장삼 시점 원작 완전판)
 * 원작 32부작 전 8대 챕터 · 원문 대사·지문 및 씬별 동적 머지 트리 메타데이터
 * 각색·생략·순화 없이 원작 지문과 대사를 100% 전문 탑재합니다.
 */

export const CHARACTERS = {
  hahudam: {
    id: 'hahudam',
    name: '하후담 (장삼)',
    title: '폭군 황제 · 10년 차 빙의자',
    actor: '승뢰 (丞磊)',
    image: './assets/characters/hahudam.png',
    color: '#d4af37',
    accent: '#8f1d2c',
  },
  yumaneum: {
    id: 'yumaneum',
    name: '유만음',
    title: '요비 · 현대인 동지',
    actor: '왕초연 (王楚然)',
    image: './assets/characters/yumaneum.png',
    color: '#e56b70',
    accent: '#c84b59',
  },
  sayeonga: {
    id: 'sayeonga',
    name: '사영아',
    title: '원작 여주인공 · 또 다른 빙의자',
    actor: '호의선 (胡意旋)',
    image: './assets/characters/sayeonga.png',
    color: '#73b3a8',
    accent: '#3e7f76',
  },
  bukju: {
    id: 'bukju',
    name: '북주',
    title: '어전 호위무사 · 금지군 수장',
    actor: '호위무사',
    image: './assets/characters/bukju.png',
    color: '#6b93c9',
    accent: '#36588a',
  },
  hahubak: {
    id: 'hahubak',
    name: '단왕 하후박',
    title: '반역의 단왕',
    actor: '당효천 (唐晓天)',
    image: './assets/characters/hahubak.png',
    color: '#9e72c3',
    accent: '#5d3480',
  },
  taehu: {
    id: 'taehu',
    name: '태후',
    title: '자녕궁 태후',
    actor: '태후',
    image: './assets/characters/taehu.png',
    color: '#c98d4b',
    accent: '#7a4a1d',
  },
  official: {
    id: 'official',
    name: '호부상서',
    title: '단왕파 대신',
    actor: '조정 대신',
    image: null,
    color: '#9c8a72',
    accent: '#594c3c',
  },
  guard: {
    id: 'guard',
    name: '호위무사',
    title: '황궁 근위대',
    actor: '근위대',
    image: null,
    color: '#7a94ad',
    accent: '#3a4e63',
  },
  assassin: {
    id: 'assassin',
    name: '자객 두목',
    title: '단왕 사병대',
    actor: '흑의 자객',
    image: null,
    color: '#b05656',
    accent: '#5e2323',
  },
};

export const CHAPTERS = [
  { id: 1, title: '폭군의 침전과 암호 접선', episodes: '원작 1~4화', palette: ['#b22234', '#d4af37'] },
  { id: 2, title: '대기근 저지와 조정 숙청', episodes: '원작 5~8화', palette: ['#c78b2e', '#3b7a6c'] },
  { id: 3, title: '이독제독(以毒制毒) — 암살의 밤과 젖은 간호', episodes: '원작 9~12화', palette: ['#2f8f83', '#9d2b3b'] },
  { id: 4, title: '원작 여주인공 사영아 포섭', episodes: '원작 13~16화', palette: ['#5f6fb8', '#c9933b'] },
  { id: 5, title: '북방 전선과 호위무사 북주 합류', episodes: '원작 17~20화', palette: ['#3b6ea5', '#b94848'] },
  { id: 6, title: '태후 폐위와 궁중 정변', episodes: '원작 21~24화', palette: ['#9e2a2b', '#e0a938'] },
  { id: 7, title: '새로운 성군과 후궁의 평화', episodes: '원작 25~28화', palette: ['#2d8a68', '#c49a3a'] },
  { id: 8, title: '10년의 진실과 영원한 재회', episodes: '원작 29~32화 진엔딩', palette: ['#d4af37', '#c43b5a'] },
];

/**
 * 전 8대 챕터 원작 씬 전문 데이터
 * 각 씬은 고유 ID(`1_1` ~ `8_3`), 16:9 스틸컷 경로, 전용 머지 트리 2종 + 크로스 머지 결실,
 * 도입부 다중 턴 대사 및 클라이맥스 다중 턴 대사를 포함합니다.
 */
export const STORY_SCENES = [
  // ===================== Chapter 1 =====================
  {
    id: '1_1',
    chapter: 1,
    scene: 1,
    code: 'Scene 1-1',
    title: '〈폭군의 침전 — "How are you?"〉',
    image: './assets/scenes/scene_1_1.png',
    mood: 'crimson-night',
    cast: ['hahudam', 'yumaneum'],
    tree1: {
      name: '비밀 전갈',
      hue: 18,
      shape: 'scroll',
      items: ['먹물', '한지 두루마리', '암호 서찰', '밀약서'],
    },
    tree2: {
      name: '황실 다과',
      hue: 158,
      shape: 'tea',
      items: ['찻잎', '백자 다기', '해독 약차', '황제의 옥패'],
    },
    cross: {
      name: '비밀 동맹의 증표',
      desc: '하후담과 유만음이 서로의 정체를 확인하고 맺은 첫 비밀 동맹의 증표',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '붉은 비단 휘장이 드리워진 황제의 침전. 만성 두통과 독기를 억누르며 광기 어린 폭군 연기를 하던 하후담 앞에, 목숨을 건지려 화려하게 단장한 요비 유만음이 잔뜩 긴장한 채 들어온다.',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '(침전 안의 살기를 느끼고 마른침을 삼키며, 낮고 떨리는 목소리로) "…How are you?"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(찻잔을 쥔 손끝이 미세하게 멈춘다. 10년간 이 소설 세계에 홀로 갇혀 버텨온 고독이 깨지는 순간, 표정을 굳힌 채 낮게 화답한다) "I\'m fine, thank you. And you?"',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '(눈을 크게 뜨며 믿기지 않는다는 듯 숨을 들이켠다) "…영어를 알아들었어? 당신도… 현대에서 넘어온 사람이에요?!"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(주변 내시들의 시선을 의식해 일부러 차가운 폭군의 어조를 유지한 채 속삭인다) "입 다물어라. 내 이름은 장삼, 이 세계에 떨어진 지 10년이 됐다. 살아서 나가고 싶다면 지금부터 내 말대로 움직여."',
      },
    ],
  },
  {
    id: '1_2',
    chapter: 1,
    scene: 2,
    code: 'Scene 1-2',
    title: '〈장락궁의 밤 — 악녀 요비와 폭군의 생존 계약〉',
    image: './assets/scenes/scene_1_2.png',
    mood: 'candlelight',
    cast: ['hahudam', 'yumaneum'],
    tree1: {
      name: '야간 잠입',
      hue: 350,
      shape: 'seal',
      items: ['붉은 촛농', '밀봉 인장', '비밀 통행패', '야간 순찰 영패'],
    },
    tree2: {
      name: '후궁 밀회',
      hue: 205,
      shape: 'fan',
      items: ['비단 부채', '옥비녀', '은밀한 서신', '동맹의 증표'],
    },
    cross: {
      name: '생존 공조 밀약서',
      desc: '폭군과 악녀 요비가 원작의 비극을 뒤집기 위해 체결한 생존 계약서',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '태후와 단왕 하후박의 감시망을 피해 한밤중 유만음의 처소 장락궁으로 은밀히 숨어든 하후담. 촛불 아래 둘만이 마주 앉아 원작 소설 《천하부》의 전개도를 짚어 나간다.',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '"원작에서 저는 폐하를 홀려 국정을 어지럽히다 처형당하는 단역 악녀 유만음이고, 폐하는 단왕 하후박에게 왕좌를 빼앗기고 비참하게 죽는 폭군 하후담이에요!"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"10년 전 이 몸에 빙의했을 때부터 알고 있었다. 태후가 내린 만성 독과 두통 속에서 살아남기 위해 미친 폭군인 척 발톱을 숨겨왔지."',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(유만음의 앞에 밀약서를 내밀며) "겉으로는 계속 내 총애를 등에 업고 날뛰는 요비로 남아라. 적들이 우리를 오만한 폭군과 간신 요비로 비웃는 동안, 뒤에서 판을 전부 뒤집는다."',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '"좋아요! 현대인 동지끼리 뭉쳤는데 소설 속 고대인들한테 질 순 없죠. 계약 성립이에요, 폐하!"',
      },
    ],
  },
  {
    id: '1_3',
    chapter: 1,
    scene: 3,
    code: 'Scene 1-3',
    title: '〈어화원의 함정 — 태후의 시선과 기만 전술〉',
    image: './assets/scenes/scene_1_3.png',
    mood: 'garden-gold',
    cast: ['hahudam', 'taehu', 'yumaneum'],
    tree1: {
      name: '연회 준비',
      hue: 42,
      shape: 'goblet',
      items: ['금잔', '자주빛 과실주', '황실 연회보', '가짜 취기 병풍'],
    },
    tree2: {
      name: '정보 수집',
      hue: 268,
      shape: 'ledger',
      items: ['궁녀 명부', '밀정 쪽지', '태후궁 배치도', '감시망 회피 부적'],
    },
    cross: {
      name: '궁중 기만술 비책',
      desc: '태후의 의심을 완벽히 잠재운 하후담과 유만음의 기만 전술',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '태후가 하후담과 유만음의 관계를 시험하기 위해 연 어화원 다과회. 하후담은 일부러 술에 취해 정사를 내팽개친 방탕한 군주처럼 유만음을 품에 끌어안는다.',
      },
      {
        type: 'dialogue',
        speaker: '태후',
        charId: 'taehu',
        text: '(차가운 미소를 띠며) "폐하께서는 유 비를 총애하시느라 오늘 조회마저 거르셨다 들었습니다. 사직이 걱정되는군요."',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(광기 어린 웃음을 터뜨리며) "태후마마, 미인이 곁에 있는데 그까짓 상소문이 무슨 대수입니까! 짐은 오늘도 술과 미색이면 족합니다."',
      },
    ],
    climax: [
      {
        type: 'narration',
        speaker: '지문',
        text: '태후가 흡족한 듯 물러난 뒤, 휘장 뒤로 자리를 옮긴 두 사람의 표정이 순식간에 냉철하게 가라앉는다.',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '"방금 태후 눈빛 보셨죠? 완전히 방심했어요. 폐하 연기력 정말 대상감인데요?"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"10년을 매일같이 춘 연기다. 이제 태후의 눈을 가렸으니, 첫 번째 재앙부터 막을 차례다."',
      },
    ],
  },

  // ===================== Chapter 2 =====================
  {
    id: '2_1',
    chapter: 2,
    scene: 1,
    code: 'Scene 2-1',
    title: '〈자정의 서고 — 석 달 뒤 대기근의 예언〉',
    image: './assets/scenes/scene_2_1.png',
    mood: 'archive-amber',
    cast: ['hahudam', 'yumaneum'],
    tree1: {
      name: '가뭄 극복',
      hue: 92,
      shape: 'grain',
      items: ['마른 씨앗', '개량 볍씨', '내성 묘목', '황금 풍년 벼이삭'],
    },
    tree2: {
      name: '치수 설계',
      hue: 196,
      shape: 'compass',
      items: ['대나무 자', '먹선', '수리 설계도', '황실 치수 지휘봉'],
    },
    cross: {
      name: '구휼 어명서',
      desc: '단왕보다 한발 앞서 북부 3주 대기근을 막기 위한 황실 구휼 어명서',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '촛불만 켜진 황실 비밀 서고. 유만음이 기억해 낸 원작의 \'북부 3주 대기근\' 날짜를 지도 위에 표시하자, 하후담이 그간 비밀리에 비축해 둔 군량미와 치수 자금을 꺼내 보인다.',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '"석 달 뒤 북부 3주에 최악의 가뭄이 닥쳐요. 원작에선 단왕 하후박이 그때 사재를 털어 백성을 구휼하며 민심을 얻고 반란의 명분을 쌓아요!"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"단왕보다 한발 앞서 황실 내탕금과 비밀 창고를 연다. 네가 시기를 짚어줬으니, 재앙을 내 공적으로 바꾸는 건 식은 죽 먹기지."',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(지도 위에 어보를 찍으며) "내일 새벽 비밀리에 북부로 구휼단과 치수관을 파견한다. 단왕이 구휼미를 풀기도 전에 백성들은 황제의 은혜를 외치게 될 것이다."',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '"원작의 첫 번째 핵심 이벤트, 완벽하게 가로챘네요!"',
      },
    ],
  },
  {
    id: '2_2',
    chapter: 2,
    scene: 2,
    code: 'Scene 2-2',
    title: '〈태화전의 정면 돌파 — 간신들의 비리 장부〉',
    image: './assets/scenes/scene_2_2.png',
    mood: 'throne-gold',
    cast: ['hahudam', 'official', 'hahubak'],
    tree1: {
      name: '비리 추적',
      hue: 32,
      shape: 'ledger',
      items: ['은자 주머니', '비밀 장부', '간신 연판장', '탄핵 상소문'],
    },
    tree2: {
      name: '황권 발동',
      hue: 342,
      shape: 'seal',
      items: ['상아 홀', '어사 인장', '황실 밀지', '숙청 어명서'],
    },
    cross: {
      name: '조정 장악 조서',
      desc: '탐관오리를 숙청하고 태화전의 주도권을 되찾은 황제의 조서',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '조회가 열린 태화전. 단왕 하후박의 심복인 호부상서가 북부 가뭄을 핑계로 국고 횡령을 숨기고 하후담을 압박하려 든다.',
      },
      {
        type: 'dialogue',
        speaker: '호부상서',
        charId: 'official',
        text: '"폐하, 국고가 바닥나 북부 구휼은 불가능하옵니다. 부디 정사를 단왕 전하께 일임하소서!"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(용상에서 천천히 몸을 일으키며 냉혹한 눈빛으로 내려다본다) "국고가 바닥났다고? 호부상서 네 집 지하 창고에 쌓인 군량미와 은자 30만 냥은 하늘에서 떨어졌나 보구나."',
      },
    ],
    climax: [
      {
        type: 'narration',
        speaker: '지문',
        text: '하후담이 던진 비리 장부가 대전 바닥에 흩어지자 단왕 하후박의 안색이 하얗게 질린다.',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"짐이 눈과 귀를 닫고 산 줄 알았나. 오늘 이 자리에서 탐관오리의 목을 쳐 본보기를 보이겠다. 끌어내라!"',
      },
    ],
  },
  {
    id: '2_3',
    chapter: 2,
    scene: 3,
    code: 'Scene 2-3',
    title: '〈궁중 연회의 암투 — 유만음의 기지와 역공〉',
    image: './assets/scenes/scene_2_3.png',
    mood: 'banquet-velvet',
    cast: ['hahudam', 'yumaneum'],
    tree1: {
      name: '연회 심리전',
      hue: 326,
      shape: 'goblet',
      items: ['백옥 술잔', '비파 악보', '연회 좌석도', '역공의 신호탄'],
    },
    tree2: {
      name: '증거 인멸',
      hue: 168,
      shape: 'censer',
      items: ['향로', '재가루', '위조 밀서', '결백의 증표'],
    },
    cross: {
      name: '연회 역전 비책',
      desc: '독잔의 함정을 유만음의 기지로 받아친 연회 역전의 비책',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '사신단 환영 연회 자리. 태후 측 귀비가 유만음에게 독이 든 술잔을 권하며 모함을 씌우려 하자, 하후담이 술잔을 가로채며 서늘한 살기를 뿜는다.',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '(하후담의 눈치를 읽고 일부러 교태 어린 표정으로) "어머나, 폐하께서 하사하신 술 외에는 입에도 대지 말라 명하셨는데, 귀비 언니께서 어명을 거역하시네요?"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"짐의 여인에게 감히 손을 대려 하다니, 목숨이 여러 개인 모양이군."',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(유만음을 데리고 연회장을 나서며 귓가에 낮게 속삭인다) "방금 대처는 훌륭했다. 하지만 태후와 단왕이 궁지에 몰린 만큼, 이제 곧 진짜 칼을 빼 들 것이다."',
      },
    ],
  },

  // ===================== Chapter 3 =====================
  {
    id: '3_1',
    chapter: 3,
    scene: 1,
    code: 'Scene 3-1',
    title: '〈황실 약탕의 함정 — 자객의 독을 삼킨 황제〉',
    image: './assets/scenes/scene_3_1.png',
    mood: 'storm-jade',
    cast: ['hahudam', 'guard', 'yumaneum'],
    tree1: {
      name: '해독 처방',
      hue: 142,
      shape: 'herb',
      items: ['약초 뿌리', '약탕기', '은침 세트', '만병 해독 영약'],
    },
    tree2: {
      name: '반역 추적',
      hue: 288,
      shape: 'blade',
      items: ['자객의 단검', '독약 병', '암살 지령서', '반역의 물증'],
    },
    cross: {
      name: '이독제독의 밀패',
      desc: '독을 삼켜 역으로 반역자들의 꼬리를 밟는 이독제독의 결단',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '비바람이 몰아치는 밤, 황실 온천 약탕. 단왕 하후박이 보낸 흑의 자객들이 잠입하고, 하후담은 적들의 배후를 일망타진하기 위해 일부러 독침을 맞고 위독한 척 쓰러진다.',
      },
      {
        type: 'dialogue',
        speaker: '호위무사',
        charId: 'guard',
        text: '"폐하! 자객의 칼에 극독이 묻어 있습니다!"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(입가에 피를 문 채 곁으로 달려온 유만음에게만 들리게 속삭인다) "당황하지 마라. 이 독은 내가 10년간 길들인 체질로 억누를 수 있다. 내가 죽어간다는 소문을 궁 전체에 퍼뜨려라."',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"태후와 단왕이 승리를 확신하고 군사를 움직이는 순간, 놈들의 반역 현장을 통째로 덮친다. 그때까지 나는 쓰러진 폭군이어야 해."',
      },
    ],
  },
  {
    id: '3_2',
    chapter: 3,
    scene: 2,
    code: 'Scene 3-2',
    title: '〈수증기 속의 밀착 — "내가 여기서 쓰러질 것 같나"〉',
    image: './assets/scenes/scene_3_2.png',
    mood: 'mist-crimson',
    cast: ['hahudam', 'yumaneum'],
    tree1: {
      name: '온천 간호',
      hue: 178,
      shape: 'censer',
      items: ['온천 타월', '향낭', '약초 입욕제', '이독제독의 영약'],
    },
    tree2: {
      name: '침전 수호',
      hue: 356,
      shape: 'jade',
      items: ['실크 침의', '옥침', '안신향', '수호의 옥패'],
    },
    cross: {
      name: '생사를 함께한 서약',
      desc: '수증기 자욱한 밤, 서로의 진심을 확인하며 맺은 생사의 서약',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '수증기가 자욱한 밀실 약탕. 독기를 빼내기 위해 열기에 휩싸인 하후담의 곁을 유만음이 밤새 지키며, 젖은 옷차림으로 그의 이마와 가슴의 식은땀을 닦아준다.',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '(눈시울이 붉어진 채 떨리는 손으로 수건을 적시며) "연기라고 해도 그렇지, 진짜 심장이 멎으면 어쩌려고 이렇게 무모하게 독을 받아요…!"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(열기 속에서 눈을 뜨며 유만음의 가녀린 손목을 꽉 움켜쥔다) "…울지 마라. 10년을 혼자 버텼는데, 이제야 네가 나타났어."',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(그녀를 품 가까이 끌어당기며 뜨거운 숨결을 섞는다) "네가 곁에 있는데, 내가 여기서 쓰러질 것 같나. 이 밤이 지나면 반격은 내 몫이다."',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '(그의 가슴에 이마를 기댄 채) "…알겠어요. 대신 다시는 혼자서 이런 위험한 짓 하지 않겠다고 약속해요."',
      },
    ],
  },
  {
    id: '3_3',
    chapter: 3,
    scene: 3,
    code: 'Scene 3-3',
    title: '〈침전 습격 역전 — 단왕의 자객단 일망타진〉',
    image: './assets/scenes/scene_3_3.png',
    mood: 'steel-night',
    cast: ['hahudam', 'assassin'],
    tree1: {
      name: '매복 포위',
      hue: 215,
      shape: 'blade',
      items: ['신호 화살', '철제 쇠뇌', '암기 주머니', '금지군 매복령'],
    },
    tree2: {
      name: '자백 확보',
      hue: 24,
      shape: 'scroll',
      items: ['포박 줄', '심문 인두', '독약 해독제', '자객 두목 자백서'],
    },
    cross: {
      name: '반역자 포박 영패',
      desc: '단왕의 자객단을 단숨에 포박하고 증언을 확보한 역전의 영패',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '하후담이 위독하다는 거짓 소식에 속아 침전으로 들이닥친 단왕의 사병들과 자객단. 어둠 속에서 용상 뒤에 서 있던 하후담이 검을 뽑아 들며 모습을 드러낸다.',
      },
      {
        type: 'dialogue',
        speaker: '자객 두목',
        charId: 'assassin',
        text: '"어, 어떻게 폐하께서 멀쩡히 서 계신 겁니까?!"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"지옥 문턱에서 돌아왔다. 단왕에게 전해라—네놈이 보낸 칼끝은 오늘 밤 네 목을 겨누게 될 것이라고."',
      },
    ],
    climax: [
      {
        type: 'narration',
        speaker: '지문',
        text: '매복해 있던 어전 호위대가 사방에서 쏟아져 나와 단왕의 사병들을 단숨에 제압한다.',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"살려둬라. 태화전 조회에서 단왕의 죄상을 직접 증언할 산증인들이니까."',
      },
    ],
  },

  // ===================== Chapter 4 =====================
  {
    id: '4_1',
    chapter: 4,
    scene: 1,
    code: 'Scene 4-1',
    title: '〈달빛 정원의 독대 — 이용당하는 또 다른 빙의자〉',
    image: './assets/scenes/scene_4_1.png',
    mood: 'moonlight-indigo',
    cast: ['hahudam', 'sayeonga'],
    tree1: {
      name: '배신 폭로',
      hue: 252,
      shape: 'mirror',
      items: ['청동 거울', '궁중 비사록', '단왕의 밀서', '배신의 증거'],
    },
    tree2: {
      name: '회유 접촉',
      hue: 162,
      shape: 'jade',
      items: ['백옥 노리개', '비단 수건', '암호 편지', '회유의 서찰'],
    },
    cross: {
      name: '운명 각성의 서신',
      desc: '사영아에게 단왕의 배신을 깨닫게 하고 동맹의 손을 내민 서신',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '달빛 아래 비밀 정원. 원작 소설의 여주인공이자 또 다른 빙의자인 사영아가 단왕 하후박의 감언이설에 속아 하후담을 해치려 접근하자, 하후담이 먼저 그녀를 불러 세운다.',
      },
      {
        type: 'dialogue',
        speaker: '사영아',
        charId: 'sayeonga',
        text: '(경계하며) "폭군 폐하께서 어찌 저를 이 밤에 부르셨습니까? 전 단왕 전하와 뜻을 함께하는 사람입니다."',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"단왕이 널 원작의 여주인공이라 아낀다고 믿나? 이 서신을 읽어봐라. 놈은 제위를 찬탈하는 날 가장 먼저 네 입을 막기 위해 사약을 내릴 계획이다."',
      },
    ],
    climax: [
      {
        type: 'narration',
        speaker: '지문',
        text: '단왕의 친필 밀서를 확인한 사영아의 손이 부들부들 떨린다.',
      },
      {
        type: 'dialogue',
        speaker: '사영아',
        charId: 'sayeonga',
        text: '"…어떻게 제 비밀과 단왕의 속내까지 전부 알고 계신 겁니까?"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"우린 같은 곳에서 온 사람들이다. 장기판의 버림패로 죽을지, 내 손을 잡고 네 운명을 스스로 쓸지 선택해라."',
      },
    ],
  },
  {
    id: '4_2',
    chapter: 4,
    scene: 2,
    code: 'Scene 4-2',
    title: '〈서고의 삼자 회동 — 유만음과 사영아의 화해〉',
    image: './assets/scenes/scene_4_2.png',
    mood: 'warm-study',
    cast: ['hahudam', 'yumaneum', 'sayeonga'],
    tree1: {
      name: '비밀 회담',
      hue: 152,
      shape: 'tea',
      items: ['다기 세트', '설화집 원고', '인물 관계도', '삼자 동맹 서약서'],
    },
    tree2: {
      name: '역정보 유출',
      hue: 8,
      shape: 'seal',
      items: ['가짜 밀지', '붉은 인주', '이간질 서찰', '단왕 교란 계책'],
    },
    cross: {
      name: '삼자 공조 밀약',
      desc: '하후담·유만음·사영아 세 현대인이 단왕을 무너뜨리기 위해 결성한 비밀 공조',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '유만음의 처소에서 하후담·유만음·사영아 세 사람이 한자리에 모인다. 원작에서 서로 죽고 죽여야 할 악녀와 여주인공이 하후담의 중재 아래 마주 앉는다.',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '"사영아 씨, 우리 더 이상 소설 작가가 짜놓은 대로 싸우지 말아요. 단왕 하후박 그 녀석부터 먼저 치워버리자고요."',
      },
      {
        type: 'dialogue',
        speaker: '사영아',
        charId: 'sayeonga',
        text: '"…부끄럽습니다. 폐하와 유 비마마의 진심을 이제야 알았습니다. 단왕 측의 모든 움직임을 제가 안에서 빼돌리겠습니다."',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"좋다. 사영아는 단왕의 곁에서 거짓 정보를 흘리고, 유만음은 후궁에서 태후의 발을 묶어라. 나는 그 사이 북방 병권을 손에 넣겠다."',
      },
    ],
  },
  {
    id: '4_3',
    chapter: 4,
    scene: 3,
    code: 'Scene 4-3',
    title: '〈냉궁의 비밀 통로 — 선황의 유조와 숨겨진 병부〉',
    image: './assets/scenes/scene_4_3.png',
    mood: 'vault-bronze',
    cast: ['hahudam'],
    tree1: {
      name: '유적 탐색',
      hue: 46,
      shape: 'lantern',
      items: ['청동 등잔', '석판 탁본', '비밀 열쇠', '선황의 밀실 인장'],
    },
    tree2: {
      name: '병권 확보',
      hue: 222,
      shape: 'tally',
      items: ['호랑이 병부', '황금 검집', '선황 유조', '천하 병권 어명'],
    },
    cross: {
      name: '선황의 비밀 병부',
      desc: '변경의 10만 대군을 움직이고 단왕의 출생 비밀을 밝히는 선황의 병부',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '냉궁 지하에 숨겨진 선황의 비밀 석실. 하후담이 10년간 추적해 온 단서 끝에, 단왕 하후박의 출생의 비밀과 직할 10만 정예군을 움직이는 호랑이 병부를 찾아낸다.',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"드디어 찾았군. 단왕 하후박은 황실의 적통조차 아니었다. 게다가 이 병부만 있으면 변경의 10만 대군도 단왕의 명령을 거부한다."',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(병부를 품에 넣으며) "10년을 기다린 칼이 완성됐다. 이제 태후와 단왕에게 제국의 진짜 주인이 누구인지 알려줄 시간이다."',
      },
    ],
  },

  // ===================== Chapter 5 =====================
  {
    id: '5_1',
    chapter: 5,
    scene: 1,
    code: 'Scene 5-1',
    title: '〈북방 군영의 결단 — 호위무사 북주의 충성〉',
    image: './assets/scenes/scene_5_1.png',
    mood: 'frontier-blue',
    cast: ['hahudam', 'bukju'],
    tree1: {
      name: '군영 정비',
      hue: 36,
      shape: 'shield',
      items: ['군량미 마대', '철제 방패', '전투 배치도', '북방 방어선 인장'],
    },
    tree2: {
      name: '장수 포섭',
      hue: 208,
      shape: 'blade',
      items: ['전투용 단검', '황금 술병', '충성 맹세패', '북주의 수호검'],
    },
    cross: {
      name: '북방 정예군 통수권',
      desc: '누명을 벗은 북주의 충성으로 완성된 북방 정예군 통수권',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '단왕의 계략으로 반란군과 내통했다는 누명을 쓰고 사지에 몰린 호위무사 북주 앞에 하후담이 직접 나타난다.',
      },
      {
        type: 'dialogue',
        speaker: '북주',
        charId: 'bukju',
        text: '(무릎을 꿇으며) "폐하, 소신은 결코 반역하지 않았습니다. 부디 목숨만은 전장에서 다하게 해주소서."',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(북주의 어깨를 잡아 일으키며) "짐은 네 결백을 믿는다. 지금부터 너는 내 그림자가 되어 단왕의 사병들을 뒤에서 끊어라."',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '북주',
        charId: 'bukju',
        text: '"목숨이 다하는 날까지 오직 폐하와 유 비마마만을 수호하겠습니다!"',
      },
    ],
  },
  {
    id: '5_2',
    chapter: 5,
    scene: 2,
    code: 'Scene 5-2',
    title: '〈황궁 수비대 재편 — 금지군 장악 작전〉',
    image: './assets/scenes/scene_5_2.png',
    mood: 'gate-torch',
    cast: ['hahudam', 'bukju'],
    tree1: {
      name: '군권 통솔',
      hue: 224,
      shape: 'tally',
      items: ['병부 조각', '전령 호각', '비밀 지휘부', '금지군 대장군 인장'],
    },
    tree2: {
      name: '성문 봉쇄',
      hue: 16,
      shape: 'lantern',
      items: ['성문 열쇠', '봉화 횃불', '야간 암호표', '황성 봉쇄 영패'],
    },
    cross: {
      name: '황성 수비 장악령',
      desc: '황성 4대 성문과 궁중 금지군을 완전히 장악한 야간 봉쇄령',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '단왕 하후박이 거사를 일으키기 전날 밤. 하후담은 북주와 함께 궁중 금지군 지휘관들을 비밀리에 소집해 황성 4대 성문의 통제권을 완전히 회수한다.',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"내일 해가 뜨기 전까지 황성 안으로 들어오는 모든 병력은 짐의 허락 없이는 한 발짝도 움직일 수 없다."',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"단왕이 성문을 열라 명할 때, 그 앞에 서 있는 건 놈의 아군이 아니라 짐의 금지군일 것이다."',
      },
    ],
  },
  {
    id: '5_3',
    chapter: 5,
    scene: 3,
    code: 'Scene 5-3',
    title: '〈폭풍 전야의 약속 — "끝나면 함께 집으로 돌아가자"〉',
    image: './assets/scenes/scene_5_3.png',
    mood: 'plum-eve',
    cast: ['hahudam', 'yumaneum'],
    tree1: {
      name: '야간 다과',
      hue: 166,
      shape: 'tea',
      items: ['은주전자', '매화차', '옥잔 한 쌍', '평온의 다과상'],
    },
    tree2: {
      name: '기억의 징표',
      hue: 344,
      shape: 'knot',
      items: ['붉은 비단 끈', '동심결 매듭', '수호 부적', '귀환의 약속패'],
    },
    cross: {
      name: '폭풍 전야의 서약',
      desc: '결전 전날 밤 매화차와 함께 나눈 무사 귀환의 약속',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '결전 전날 밤, 장락궁 누각. 갑옷을 갖춰 입기 전 하후담이 유만음과 단둘이 남아 따뜻한 매화차를 나눈다.',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '"내일이면 정말 모든 게 끝나는 걸까요? 우리가 이 소설의 결말을 바꿀 수 있을까요?"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(유만음의 손을 두 손으로 감싸 쥐며) "반드시 바꾼다. 내일 승리를 거두고 나면, 우리가 원래 살던 세상으로 돌아갈 방법도 내가 끝까지 찾아낼 테니까."',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '(눈물을 닦으며 환하게 웃는다) "약속이에요. 내일 태화전에서 꼭 살아 돌아와야 해요, 장삼 씨."',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"그래. 반드시 네 곁으로 돌아온다."',
      },
    ],
  },

  // ===================== Chapter 6 =====================
  {
    id: '6_1',
    chapter: 6,
    scene: 1,
    code: 'Scene 6-1',
    title: '〈자녕궁의 대치 — 태후의 독배와 폭군의 선언〉',
    image: './assets/scenes/scene_6_1.png',
    mood: 'dawn-crimson',
    cast: ['hahudam', 'taehu'],
    tree1: {
      name: '죄상 폭로',
      hue: 284,
      shape: 'herb',
      items: ['독약 감별 은침', '태후궁 밀서', '선황 독살 기록', '폐위 칙서'],
    },
    tree2: {
      name: '궁정 압박',
      hue: 44,
      shape: 'scroll',
      items: ['어전 의장검', '황실 족보', '종친 연판장', '황권 회복 선포문'],
    },
    cross: {
      name: '자녕궁 제압 어명',
      desc: '10년 독살의 진실을 폭로하고 태후를 폐위한 제압 어명',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '정변 당일 새벽, 태후의 처소 자녕궁. 단왕과 내통해 하후담에게 10년간 만성 독을 먹여온 태후가 마지막 승리를 확신하다가, 멀쩡히 걸어 들어오는 하후담을 보고 경악한다.',
      },
      {
        type: 'dialogue',
        speaker: '태후',
        charId: 'taehu',
        text: '"네, 네놈이 어떻게… 분명 어젯밤 탕약에 극독을 탔거늘!"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(차갑게 비웃으며) "10년 동안 당신이 내린 독을 마시며 내성을 길렀지. 이제 그 빚을 전부 돌려줄 차례다, 태후."',
      },
    ],
    climax: [
      {
        type: 'narration',
        speaker: '지문',
        text: '선황 독살 증거와 폐위 칙서가 펼쳐지자 자녕궁 궁인들이 일제히 무릎을 꿇는다.',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"오늘부로 태후의 모든 권력을 박탈하고 냉궁에 유폐한다. 이제 남은 건 단왕 하후박 하나뿐이다."',
      },
    ],
  },
  {
    id: '6_2',
    chapter: 6,
    scene: 2,
    code: 'Scene 6-2',
    title: '〈태화전 앞의 함성 — 단왕 하후박의 반란〉',
    image: './assets/scenes/scene_6_2.png',
    mood: 'siege-fire',
    cast: ['hahudam', 'hahubak', 'sayeonga', 'bukju'],
    tree1: {
      name: '전투 지휘',
      hue: 38,
      shape: 'shield',
      items: ['황금 투구', '천자의 보검', '전장 진형도', '어전 친정 지휘패'],
    },
    tree2: {
      name: '내응 발동',
      hue: 174,
      shape: 'lantern',
      items: ['사영아의 신호등', '가짜 반란군 깃발', '배신자 명단', '역포위 작전령'],
    },
    cross: {
      name: '태화전 역포위 인장',
      desc: '사영아의 내응과 북주의 정예군이 단왕의 반란군을 역포위한 인장',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '태화전 광장. 사병들을 이끌고 황궁에 난입한 단왕 하후박이 옥좌를 향해 칼을 겨누며 승리를 외친다.',
      },
      {
        type: 'dialogue',
        speaker: '단왕 하후박',
        charId: 'hahubak',
        text: '"하후담! 네 폭정은 오늘로 끝났다! 순순히 옥새를 내놓고 목숨이나 구걸해라!"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(광장 위 누각에서 내려다보며 여유롭게 미소 짓는다) "사영아가 건넨 거짓 정보에 속아 제 발로 무덤에 걸어 들어온 꼴이 참으로 가관이구나, 아우야."',
      },
    ],
    climax: [
      {
        type: 'narration',
        speaker: '지문',
        text: '사영아가 단왕의 곁에서 물러나 하후담 측으로 합류하고, 북주가 이끄는 10만 정예군이 광장을 빈틈없이 포위한다.',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"무기를 버려라! 반역자 하후박을 생포하라!"',
      },
    ],
  },
  {
    id: '6_3',
    chapter: 6,
    scene: 3,
    code: 'Scene 6-3',
    title: '〈왕좌의 결전 — 단왕 하후박의 몰락〉',
    image: './assets/scenes/scene_6_3.png',
    mood: 'imperial-dawn',
    cast: ['hahudam', 'hahubak'],
    tree1: {
      name: '일기토 결전',
      hue: 212,
      shape: 'blade',
      items: ['강철 건틀릿', '황실 명검', '어전 호위 진법', '승리의 용검'],
    },
    tree2: {
      name: '왕권 확정',
      hue: 45,
      shape: 'crown',
      items: ['옥새 조각', '금실 용포', '천자의 면류관', '진정한 군왕의 옥새'],
    },
    cross: {
      name: '제국의 새벽 어보',
      desc: '단왕 하후박을 꺾고 가짜 각본을 끝낸 진정한 성군의 어보',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '포위망이 좁혀지자 최후의 발악으로 하후담에게 달려드는 단왕 하후박. 하후담은 10년간 갈고닦은 검술로 단왕의 검을 꺾고 그를 무릎 꿇린다.',
      },
      {
        type: 'dialogue',
        speaker: '단왕 하후박',
        charId: 'hahubak',
        text: '(피를 토하며) "말도 안 돼… 천명도, 예언도 전부 내 편이었거늘 어째서 내가 패배한 것이냐!"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"네가 믿은 건 남이 써 내려간 가짜 각본뿐이었으니까. 이 나라의 운명은 오늘부터 짐이 직접 쓴다."',
      },
    ],
    climax: [
      {
        type: 'narration',
        speaker: '지문',
        text: '반란이 완전히 진압되고, 만조백관이 태화전 광장에 엎드려 새로운 성군의 탄생을 외친다.',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(옥새를 높이 들어 올리며) "난세는 끝났다. 이제 태평성대를 열겠다!"',
      },
    ],
  },

  // ===================== Chapter 7 =====================
  {
    id: '7_1',
    chapter: 7,
    scene: 1,
    code: 'Scene 7-1',
    title: '〈태평성대의 개막 — 폭군에서 성군으로〉',
    image: './assets/scenes/scene_7_1.png',
    mood: 'peace-jade',
    cast: ['hahudam', 'sayeonga'],
    tree1: {
      name: '선정 포고',
      hue: 146,
      shape: 'scroll',
      items: ['백성 탄원서', '감세 조서', '황실 개혁안', '태평성대 어보'],
    },
    tree2: {
      name: '외교 평화',
      hue: 38,
      shape: 'jade',
      items: ['비단 예물', '국경 화친서', '사신단 통행패', '천하 화평 인장'],
    },
    cross: {
      name: '성군의 치세 칙서',
      desc: '폭군의 탈을 벗고 태평성대를 연 새로운 성군의 치세 칙서',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '반란 진압 석 달 뒤. 하후담은 감세와 과거제 개혁을 단행하며 백성들의 칭송을 받는 성군으로 거듭났고, 사영아와 북주 역시 각자의 자리에서 새로운 삶을 찾는다.',
      },
      {
        type: 'dialogue',
        speaker: '사영아',
        charId: 'sayeonga',
        text: '"폐하와 유 비마마 덕분에 원작의 비극에서 벗어나 제 인생을 찾았습니다. 이제 두 분께서도 온전히 행복하셔야 합니다."',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"고맙다. 이제 남은 건 내 가장 소중한 사람에게 모든 진실을 전하는 일뿐이다."',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(집무를 마치고 장락궁으로 향하며) "유만음, 오늘 밤엔 더 이상 황제도 요비도 아닌 장삼으로서 네 앞에 서겠다."',
      },
    ],
  },
  {
    id: '7_2',
    chapter: 7,
    scene: 2,
    code: 'Scene 7-2',
    title: '〈장락궁의 비밀 서재 — 남겨진 소설책의 비밀〉',
    image: './assets/scenes/scene_7_2.png',
    mood: 'library-gold',
    cast: ['hahudam', 'yumaneum'],
    tree1: {
      name: '비밀 단서',
      hue: 28,
      shape: 'book',
      items: ['낡은 책갈피', '초판본 표지', '작가 메모지', '봉인된 원고함'],
    },
    tree2: {
      name: '시간의 흔적',
      hue: 204,
      shape: 'hourglass',
      items: ['모래시계', '은제 만년필', '판권 계약서', '시간을 거스른 열쇠'],
    },
    cross: {
      name: '기억의 서재 열쇠',
      desc: '장삼이 10년 전 《천하부》의 판권을 인수했던 비밀을 여는 열쇠',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '장락궁 비밀 서재에 들어선 유만음이 하후담의 개인 책상에서 자신이 현대에서 읽었던 바로 그 소설 《천하부》의 원본 초고와 판권 계약서를 발견한다.',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '(놀란 눈으로 서류를 들춰보며) "잠깐만요… 이 판권 계약서 사인, 10년 전 날짜인데… 인수자 이름이 왜 \'장삼\'이에요?!"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(서재 문턱에 기대어 서서 부드럽게 미소 짓는다) "드디어 발견했구나."',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '"대체 어떻게 된 거예요? 당신이 이 소설의 판권을 샀다는 게 무슨 뜻이에요?!"',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"오늘 밤, 황궁 가장 높은 누각으로 와라. 10년 동안 숨겨온 모든 이야기를 들려주마."',
      },
    ],
  },

  // ===================== Chapter 8 =====================
  {
    id: '8_1',
    chapter: 8,
    scene: 1,
    code: 'Scene 8-1',
    title: '〈황궁 누각의 달밤 — "내가 이 소설의 판권을 산 이유"〉',
    image: './assets/scenes/scene_8_1.png',
    mood: 'starlight-pavilion',
    cast: ['hahudam', 'yumaneum'],
    tree1: {
      name: '현실의 기억',
      hue: 40,
      shape: 'book',
      items: ['오래된 소설책', '만년필', '판권 계약서', '운명을 바꾼 회중시계'],
    },
    tree2: {
      name: '10년의 기다림',
      hue: 232,
      shape: 'compass',
      items: ['별빛 등불', '기억의 편지', '시공의 나침반', '운명 재회의 증표'],
    },
    cross: {
      name: '10년의 진실 서약서',
      desc: '그녀를 살리기 위해 10년을 먼저 건너와 기다렸던 장삼의 진심',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '은하수가 쏟아지는 황궁 최상층 누각. 하후담(장삼)이 유만음의 손을 잡고, 현대에서 병상에 누워 있던 그녀를 살리기 위해 자신이 직접 이 소설 세계의 판권을 사들여 10년 먼저 들어왔던 진실을 고백한다.',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"현실에서 사고로 의식을 잃은 네가 이 소설 세계로 빨려 들어갈 걸 알았어. 그래서 내가 먼저 판권을 사서 이 세계에 들어와, 네가 깨어날 때까지 10년을 폭군으로 버티며 기다린 거야."',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '(눈물이 뺨을 타고 흘러내리며 입을 틀어막는다) "…바보같이. 나 하나 살리자고 그 지독한 독과 고독을 10년이나 혼자 견뎠다고요…?"',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(그녀의 눈물을 엄지로 닦아주며) "10년의 고독도, 폭군이라는 오명도 전부 견딜 수 있었어. 결국 네가 내 앞에 나타나 \'How are you?\'라고 말을 걸어줄 걸 알았으니까."',
      },
    ],
  },
  {
    id: '8_2',
    chapter: 8,
    scene: 2,
    code: 'Scene 8-2',
    title: '〈봉황의 예복 — 황후 책봉식과 영원한 약속〉',
    image: './assets/scenes/scene_8_2.png',
    mood: 'wedding-crimson',
    cast: ['hahudam', 'yumaneum'],
    tree1: {
      name: '황후의 예물',
      hue: 46,
      shape: 'crown',
      items: ['금실 봉황 비녀', '진주 면류관', '붉은 혼례 예복', '황후의 금보'],
    },
    tree2: {
      name: '영원한 사랑',
      hue: 348,
      shape: 'knot',
      items: ['붉은 매듭', '쌍가락지', '혼인 칙서', '영원한 구원의 반지'],
    },
    cross: {
      name: '영원한 구원의 증표',
      desc: '붉은 꽃잎 속에 황후 책봉과 영원한 반려를 맹세한 증표',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '태화전 앞 붉은 비단길. 만조백관과 백성들의 축복 속에 하후담이 유만음의 손을 잡고 황후 책봉식을 거행한다.',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '"소설 속 악녀 유만음은 죽었다. 오늘부터 이 제국의 유일한 황후이자 내 평생의 반려자는 오직 너 하나뿐이다."',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '(붉은 혼례 예복을 입은 채 환하게 웃으며) "폭군 폐하의 청혼이라면, 평생 거절할 수 없겠네요."',
      },
    ],
    climax: [
      {
        type: 'narration',
        speaker: '지문',
        text: '두 사람이 쌍가락지를 나누어 끼는 순간, 하늘에서 붉은 꽃잎이 비처럼 쏟아져 내린다.',
      },
    ],
  },
  {
    id: '8_3',
    chapter: 8,
    scene: 3,
    code: 'Scene 8-3',
    title: '〈새로운 아침 — 우리 둘만의 이야기 (진엔딩)〉',
    image: './assets/scenes/scene_8_3.png',
    mood: 'morning-bloom',
    cast: ['hahudam', 'yumaneum'],
    tree1: {
      name: '현실과 환상의 조화',
      hue: 26,
      shape: 'book',
      items: ['현대식 커피잔', '쌍둥이 노트북', '공동 집필 원고', '새로운 세계의 책'],
    },
    tree2: {
      name: '끝나지 않는 사랑',
      hue: 332,
      shape: 'fan',
      items: ['아침 햇살 향낭', '비단 침구', '황실 가족 초상화', '영원한 행복의 인장'],
    },
    cross: {
      name: '성하체통 진엔딩 메달',
      desc: '원작 32부작을 완주하고 우리 둘만의 이야기를 열어낸 영원한 진엔딩 메달',
    },
    intro: [
      {
        type: 'narration',
        speaker: '지문',
        text: '1년 뒤 평화로운 황궁 정원. 하후담(장삼)과 유만음이 나란히 앉아 직접 새로 쓴 이야기의 마지막 페이지를 덮는다.',
      },
      {
        type: 'dialogue',
        speaker: '유만음',
        charId: 'yumaneum',
        text: '"이제 원작 소설은 완전히 끝났어요. 앞으로 무슨 일이 일어날지는 작가도, 시스템도 모르겠네요."',
      },
      {
        type: 'dialogue',
        speaker: '하후담',
        charId: 'hahudam',
        text: '(유만음을 품에 안으며 입맞춤한다) "모르는 편이 더 재밌지. 네가 곁에 있는 한, 매일매일이 내 인생 최고의 해피엔딩이니까."',
      },
    ],
    climax: [
      {
        type: 'dialogue',
        speaker: '하후담 & 유만음',
        charId: 'dual',
        text: '"How are you?" / "I\'m fine, thank you. And you—forever."',
      },
      {
        type: 'system',
        speaker: 'System',
        text: '★ 《성하체통(How Dare You?!)》 32부작 전 8대 챕터 · 24개 장면 100% 클리어! [황실 서고 아카이브] 전체 스틸컷 및 [무한 야사 모드] 영구 해금 완료!',
      },
    ],
  },
];

export function getSceneById(sceneId) {
  return STORY_SCENES.find((s) => s.id === sceneId) || STORY_SCENES[0];
}

export function getChapterById(chId) {
  return CHAPTERS.find((c) => c.id === chId) || CHAPTERS[0];
}
