/**
 * How Dare You?! (성하체통 — 하후담/장삼 시점 원작 완전판)
 * 20챕터 · 60씬 · Lv.100 완결판 통합 스토리 레지스트리
 * - 드라마 《성하체통(成何体统)》 원작 32화 전 회차를 20챕터 60씬으로 촘촘히 편성
 * - 씬당 12~14줄(총 720줄+) 장편 비주얼 노벨 대사 + 60장 고화질 스틸컷 1:1 매칭
 */

import { SCENES_PART1 } from './story_part1.js?v=20261209v13';
import { SCENES_PART2 } from './story_part2.js?v=20261209v13';
import { SCENES_PART3 } from './story_part3.js?v=20261209v13';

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
    title: '조정 대신',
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
    color: '#8f4a53',
    accent: '#4a1b22',
  },
};

export const CHAPTERS = [
  { id: 1, title: '폭군의 침전과 영어 암호', episodes: '원작 1~2화', levelRange: 'Lv.1~5', palette: ['#5c1828', '#d4af37'] },
  { id: 2, title: '폭군 연기와 후궁의 기싸움', episodes: '원작 3~4화', levelRange: 'Lv.6~10', palette: ['#6b1f32', '#e2b857'] },
  { id: 3, title: '한재(旱災)의 징조와 빈 국고', episodes: '원작 5~6화', levelRange: 'Lv.11~15', palette: ['#5b3d1e', '#d6a44b'] },
  { id: 4, title: '대기근 저지와 조정 숙청', episodes: '원작 7~8화', levelRange: 'Lv.16~20', palette: ['#3b4a26', '#cfa84a'] },
  { id: 5, title: '단왕 하후박의 검은 그림자', episodes: '원작 9~10화', levelRange: 'Lv.21~25', palette: ['#3a204a', '#b88ae0'] },
  { id: 6, title: '암살의 밤과 독화살', episodes: '원작 11~12화', levelRange: 'Lv.26~30', palette: ['#471522', '#d95b6a'] },
  { id: 7, title: '이독제독(以毒制毒)과 젖은 간호', episodes: '원작 13~14화', levelRange: 'Lv.31~35', palette: ['#1d4245', '#78c9c4'] },
  { id: 8, title: '원작 여주인공 사영아의 등장', episodes: '원작 15~16화', levelRange: 'Lv.36~40', palette: ['#254b47', '#86d1c2'] },
  { id: 9, title: '사영아 포섭과 역전의 서막', episodes: '원작 17~18화', levelRange: 'Lv.41~45', palette: ['#2d3f59', '#9abbe8'] },
  { id: 10, title: '치수(治水) 사업과 민심 회복', episodes: '원작 19~20화', levelRange: 'Lv.46~50', palette: ['#1b4965', '#62b6cb'] },
  { id: 11, title: '북방 전선의 위기와 친정(親征)', episodes: '원작 21~22화', levelRange: 'Lv.51~55', palette: ['#2b3a4a', '#9eb8d9'] },
  { id: 12, title: '호위무사 북주 합류와 설원 결전', episodes: '원작 23~24화', levelRange: 'Lv.56~60', palette: ['#26384d', '#b7d4f0'] },
  { id: 13, title: '태후의 반격과 후궁 감금', episodes: '원작 25~26화', levelRange: 'Lv.61~65', palette: ['#59261f', '#d99a52'] },
  { id: 14, title: '태후 폐위와 태화전 정변', episodes: '원작 27~28화', levelRange: 'Lv.66~70', palette: ['#6e1b26', '#f0c451'] },
  { id: 15, title: '단왕의 최후 발악과 도성 내전', episodes: '원작 29화', levelRange: 'Lv.71~75', palette: ['#4d161b', '#e06c55'] },
  { id: 16, title: '새로운 성군과 태평성대', episodes: '원작 30화 전반', levelRange: 'Lv.76~80', palette: ['#5e3c1b', '#f2cf66'] },
  { id: 17, title: '10년의 진실 — 어서방 비밀 서재', episodes: '원작 30화 후반', levelRange: 'Lv.81~85', palette: ['#3b2a3e', '#d6b08c'] },
  { id: 18, title: '차원의 경계와 운명의 선택', episodes: '원작 31화', levelRange: 'Lv.86~90', palette: ['#1f2a52', '#9fb8ff'] },
  { id: 19, title: '황궁 대혼과 영원한 서약', episodes: '원작 32화 전반', levelRange: 'Lv.91~95', palette: ['#8a1428', '#ffd966'] },
  { id: 20, title: '성하체통 — 현대의 아침과 재회', episodes: '원작 32화 진엔딩', levelRange: 'Lv.96~100', palette: ['#2b5466', '#f5d27a'] },
];

export const STORY_SCENES = [...SCENES_PART1, ...SCENES_PART2, ...SCENES_PART3];

export function getChapterById(chapterId) {
  return CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
}
