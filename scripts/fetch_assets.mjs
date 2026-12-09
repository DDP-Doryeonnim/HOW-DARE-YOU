/**
 * How Dare You?! (성하체통) UTF-8 네이티브 실사 스틸컷·인물 화보 자동 수집기 (Node.js)
 * - scripts/fetch_assets.py 와 동일한 규격(16:9 1280x720 / 3:4 600x800 PNG)으로 저장
 * - UTF-8 검색어 무손실 인코딩 + Bing Images Async API + Windows System.Drawing 스마트 크롭
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const SCENES_DIR = path.join(ROOT_DIR, 'assets', 'scenes');
const CHARS_DIR = path.join(ROOT_DIR, 'assets', 'characters');
const CROP_HELPER = path.join(__dirname, 'crop_helper.ps1');

const FORCE = process.argv.includes('--force');

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
};

const CHARACTER_TARGETS = [
  {
    file: 'hahudam.png',
    label: '하후담/장삼 (승뢰 丞磊)',
    queries: ['成何体统 丞磊 夏侯澹 剧照', '成何体统 丞磊 海报', 'Cheng Lei How Dare You drama'],
  },
  {
    file: 'yumaneum.png',
    label: '유만음 (왕초연 王楚然)',
    queries: ['成何体统 王楚然 庾晚音 剧照', '成何体统 王楚然 海报', 'Wang Churan How Dare You drama'],
  },
  {
    file: 'sayeonga.png',
    label: '사영아 (호의선 胡意旋)',
    queries: ['成何体统 胡意旋 谢永儿 剧照', '成何体统 胡意旋 海报', 'Hu Yixuan costume drama'],
  },
  {
    file: 'bukju.png',
    label: '북주 (호위무사)',
    queries: ['成何体统 剧照 侍卫 男', '中国古装剧 侍卫 将军 铠甲 剧照', 'Chinese costume drama imperial guard'],
  },
  {
    file: 'hahubak.png',
    label: '단왕 하후박 (당효천 唐晓天)',
    queries: ['成何体统 唐晓天 夏侯泊 剧照', '成何体统 唐晓天 海报', 'Tang Xiaotian costume drama'],
  },
  {
    file: 'taehu.png',
    label: '태후',
    queries: ['成何体统 太后 剧照', '中国古装剧 太后 凤冠 宫廷 剧照', 'Chinese palace drama empress dowager'],
  },
];

const SCENE_TARGETS = [
  // Ch.1 폭군의 침전과 영어 암호
  { file: 'scene_1_1.png', queries: ['成何体统 丞磊 夏侯澹 剧照 高清', '成何体统 丞磊 王楚然 剧照'] },
  { file: 'scene_1_2.png', queries: ['成何体统 丞磊 王楚然 剧照 高清', '成何体统 剧照 夜晚 对视'] },
  { file: 'scene_1_3.png', queries: ['成何体统 王楚然 庾晚音 剧照 宫廷', '成何体统 丞磊 王楚然 合作 剧照'] },
  // Ch.2 폭군 연기와 후궁의 기싸움
  { file: 'scene_2_1.png', queries: ['成何体统 丞磊 帝王 朝堂 剧照', '丞磊 古装 帝王 书房 剧照'] },
  { file: 'scene_2_2.png', queries: ['成何体统 王楚然 宫宴 剧照', '王楚然 古装 宫廷 宴会 剧照'] },
  { file: 'scene_2_3.png', queries: ['成何体统 丞磊 王楚然 夜晚 烛火 剧照', '成何体统 双人 剧照 夜景'] },
  // Ch.3 한재(旱災)의 징조와 빈 국고
  { file: 'scene_3_1.png', queries: ['成何体统 丞磊 剧照 皱眉 沉思', '古装 皇帝 奏折 书房 剧照'] },
  { file: 'scene_3_2.png', queries: ['成何体统 丞磊 书房 剧照', '古装 账本 书房 烛光 剧照'] },
  { file: 'scene_3_3.png', queries: ['成何体统 王楚然 聪明 微笑 剧照', '成何体统 王楚然 书房 剧照'] },
  // Ch.4 대기근 저지와 조정 숙청
  { file: 'scene_4_1.png', queries: ['成何体统 朝堂 大殿 剧照', '古装 皇帝 朝堂 群臣 剧照'] },
  { file: 'scene_4_2.png', queries: ['中国古装剧 查案 官兵 粮仓 剧照', '古装剧 审讯 大臣 朝堂 剧照'] },
  { file: 'scene_4_3.png', queries: ['成何体统 丞磊 王楚然 笑容 剧照', '成何体统 丞磊 王楚然 官宣 剧照'] },
  // Ch.5 단왕 하후박의 검은 그림자
  { file: 'scene_5_1.png', queries: ['成何体统 唐晓天 夏侯泊 剧照', '唐晓天 古装 王爷 剧照 高清'] },
  { file: 'scene_5_2.png', queries: ['成何体统 唐晓天 剧照 暗夜', '古装 皇宫 暗探 密谋 剧照'] },
  { file: 'scene_5_3.png', queries: ['成何体统 丞磊 暗夜 霸气 剧照', '中国古装剧 皇宫 夜景 乌云 剧照'] },
  // Ch.6 암살의 밤과 독화살
  { file: 'scene_6_1.png', queries: ['成何体统 刺客 暗杀 夜晚 剧照', '古装 刺客 拔剑 夜晚 剧照'] },
  { file: 'scene_6_2.png', queries: ['丞磊 古装 打戏 剑 剧照', '成何体统 丞磊 受伤 剧照'] },
  { file: 'scene_6_3.png', queries: ['王楚然 古装 雨夜 哭戏 剧照', '成何体统 王楚然 担忧 剧照'] },
  // Ch.7 이독제독(以毒制毒)과 젖은 간호
  { file: 'scene_7_1.png', queries: ['中国古装剧 太医 药碗 煎药 剧照', '古装 宫廷 解药 医馆 剧照'] },
  { file: 'scene_7_2.png', queries: ['成何体统 丞磊 王楚然 温柔 互动 剧照', '成何体统 丞磊 王楚然 病床 照顾 剧照'] },
  { file: 'scene_7_3.png', queries: ['成何体统 丞磊 王楚然 浪漫 牵手 剧照', '成何体统 丞磊 王楚然 清晨 剧照'] },
  // Ch.8 원작 여주인공 사영아의 등장
  { file: 'scene_8_1.png', queries: ['成何体统 胡意旋 谢永儿 剧照 高清', '胡意旋 古装 宫廷 剧照'] },
  { file: 'scene_8_2.png', queries: ['成何体统 王楚然 胡意旋 剧照', '成何体统 剧照 女主 对峙'] },
  { file: 'scene_8_3.png', queries: ['成何体统 胡意旋 沉思 剧照', '胡意旋 古装 月夜 剧照'] },
  // Ch.9 사영아 포섭과 역전의 서막
  { file: 'scene_9_1.png', queries: ['中国古装剧 喝茶 宫廷 亭子 剧照', '王楚然 古装 喝茶 剧照'] },
  { file: 'scene_9_2.png', queries: ['唐晓天 胡意旋 古装 剧照', '成何体统 唐晓天 皱眉 剧照'] },
  { file: 'scene_9_3.png', queries: ['成何体统 剧照 群像 演员', '成何体统 主演 合照 剧照'] },
  // Ch.10 치수(治水) 사업과 민심 회복
  { file: 'scene_10_1.png', queries: ['中国古装剧 暴雨 洪水 河堤 剧照', '古装剧 治水 百姓 剧照'] },
  { file: 'scene_10_2.png', queries: ['中国古装剧 江南 水车 河道 风景', '古装剧 工匠 图纸 剧照'] },
  { file: 'scene_10_3.png', queries: ['成何体统 丞磊 微服私访 剧照', '中国古装剧 繁华 街道 百姓 剧照'] },
  // Ch.11 북방 전선의 위기와 친정(親征)
  { file: 'scene_11_1.png', queries: ['中国古装剧 边关 烽火 军报 剧照', '古装 战场 烽火台 剧照'] },
  { file: 'scene_11_2.png', queries: ['成何体统 丞磊 王楚然 离别 拥抱 剧照', '丞磊 王楚然 古装 拥抱 剧照'] },
  { file: 'scene_11_3.png', queries: ['中国古装剧 军营 帅帐 将军 剧照', '古装 铠甲 骑马 军队 剧照'] },
  // Ch.12 호위무사 북주 합류와 설원 결전
  { file: 'scene_12_1.png', queries: ['中国古装剧 侍卫 剑客 雪景 剧照', '古装 侠客 持剑 剧照 高清'] },
  { file: 'scene_12_2.png', queries: ['中国古装剧 雪地 战场 打戏 剧照', '古装 武将 雪中 拔剑 剧照'] },
  { file: 'scene_12_3.png', queries: ['中国古装剧 凯旋 军队 城门 剧照', '古装 皇帝 凯旋 归来 剧照'] },
  // Ch.13 태후의 반격과 후궁 감금
  { file: 'scene_13_1.png', queries: ['中国古装剧 太后 凤冠 威严 剧照', '古装 太后 慈宁宫 剧照'] },
  { file: 'scene_13_2.png', queries: ['王楚然 古装 冷宫 囚禁 剧照', '成何体统 王楚然 悲伤 剧照'] },
  { file: 'scene_13_3.png', queries: ['中国古装剧 密道 暗室 火把 剧照', '古装 皇宫 潜入 夜行 剧照'] },
  // Ch.14 태후 폐위와 태화전 정변
  { file: 'scene_14_1.png', queries: ['中国古装剧 太和殿 宫变 对峙 剧照', '古装 皇宫 大殿 剑拔弩张 剧照'] },
  { file: 'scene_14_2.png', queries: ['中国古装剧 禁军 宫门 对峙 剧照', '古装 侍卫 护驾 拔剑 剧照'] },
  { file: 'scene_14_3.png', queries: ['丞磊 古装 龙袍 皇位 帝王 剧照', '中国古装剧 皇帝 登基 龙椅 剧照'] },
  // Ch.15 단왕의 최후 발악과 도성 내전
  { file: 'scene_15_1.png', queries: ['中国古装剧 攻城 兵变 火光 剧照', '古装 叛军 城墙 夜晚 剧照'] },
  { file: 'scene_15_2.png', queries: ['中国古装剧 城楼 皇帝 持剑 剧照', '丞磊 古装 战损 铠甲 剧照'] },
  { file: 'scene_15_3.png', queries: ['唐晓天 古装 落魄 战败 剧照', '古装 反派 王爷 结局 剧照'] },
  // Ch.16 새로운 성군과 태평성대
  { file: 'scene_16_1.png', queries: ['中国古装剧 皇宫 盛世 朝贺 剧照', '成何体统 电视剧 海报 横版 高清'] },
  { file: 'scene_16_2.png', queries: ['中国古装剧 温泉 宫殿 浪漫 剧照', '王楚然 古装 沐浴 温泉 剧照'] },
  { file: 'scene_16_3.png', queries: ['中国古装剧 宫廷 烟花 夜景 浪漫 剧照', '古装 皇城 夜景 灯笼 剧照'] },
  // Ch.17 10년의 진실 — 어서방 비밀 서재
  { file: 'scene_17_1.png', queries: ['王楚然 古装 书房 书信 剧照', '古装 书桌 日记 宣纸 剧照'] },
  { file: 'scene_17_2.png', queries: ['丞磊 古装 孤独 落泪 背影 剧照', '成何体统 丞磊 眼神 虐心 剧照'] },
  { file: 'scene_17_3.png', queries: ['成何体统 丞磊 王楚然 含泪 拥抱 剧照', '成何体统 丞磊 王楚然 唯美 剧照'] },
  // Ch.18 차원의 경계와 운명의 선택
  { file: 'scene_18_1.png', queries: ['中国古装剧 星空 幻境 奇幻 剧照', '古装 梦境 光芒 宫殿 剧照'] },
  { file: 'scene_18_2.png', queries: ['成何体统 丞磊 王楚然 深情 对视 剧照', '丞磊 王楚然 剧照 月光'] },
  { file: 'scene_18_3.png', queries: ['成何体统 丞磊 王楚然 牵手 背影 剧照', '成何体统 剧照 结局 唯美'] },
  // Ch.19 황궁 대혼과 영원한 서약
  { file: 'scene_19_1.png', queries: ['王楚然 古装 红衣 婚服 凤冠 剧照', '成何体统 王楚然 红衣 造型 剧照'] },
  { file: 'scene_19_2.png', queries: ['中国古装剧 皇宫 大婚 红衣 拜堂 剧照', '古装 婚礼 红绸 宫殿 剧照'] },
  { file: 'scene_19_3.png', queries: ['成何体统 丞磊 王楚然 红衣 同框 剧照', '中国古装剧 新婚 洞房 烛火 剧照'] },
  // Ch.20 성하체통 — 현대의 아침과 재회
  { file: 'scene_20_1.png', queries: ['现代 都市 清晨 阳光 卧室 剧照', '王楚然 现代装 清晨 剧照 高清'] },
  { file: 'scene_20_2.png', queries: ['丞磊 王楚然 现代 同框 杂志 写真', '丞磊 王楚然 现代 咖啡厅 剧照'] },
  { file: 'scene_20_3.png', queries: ['成何体统 丞磊 王楚然 海报 高清 横版', 'How Dare You Cheng Lei Wang Churan poster'] },
];

function decodeHtml(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\\\//g, '/');
}

async function searchBing(query, maxCount = 24) {
  const url = `https://www.bing.com/images/async?q=${encodeURIComponent(query)}&first=1&count=${maxCount}&mmasync=1`;
  const results = [];
  try {
    const resp = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(12000) });
    if (!resp.ok) return [];
    const html = await resp.text();
    const murlMatches = [...html.matchAll(/murl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/g)];
    for (const m of murlMatches) {
      const u = decodeHtml(m[1]);
      if (!results.includes(u)) results.push(u);
    }
    // 후순위 고화질 썸네일(turl) 폴백
    const turlMatches = [...html.matchAll(/turl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/g)];
    for (const m of turlMatches) {
      const u = decodeHtml(m[1]);
      if (!results.includes(u)) results.push(u);
    }
  } catch (err) {
    console.warn(`  [경고] 검색 실패 (${query}): ${err.message}`);
  }
  return results;
}

function isJpegOrPng(buf) {
  if (!buf || buf.length < 8000) return false;
  // JPEG magic: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG magic: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  return false;
}

async function downloadValidBytes(url) {
  const lower = url.toLowerCase();
  if (/\.(svg|gif|ico|webp)(\?|$)/.test(lower) || /logo|favicon|avatar_default/.test(lower)) {
    return null;
  }
  try {
    const resp = await fetch(url, {
      headers: { ...HEADERS, Referer: 'https://www.bing.com/' },
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) return null;
    const ab = await resp.arrayBuffer();
    const buf = Buffer.from(ab);
    if (buf.length < 8000 || buf.length > 15_000_000) return null;
    if (!isJpegOrPng(buf)) return null;
    return buf;
  } catch {
    return null;
  }
}

function cropWithPowershell(buf, outPath, targetW, targetH, biasY, minW, minH) {
  const tmpFile = path.join(os.tmpdir(), `hdy_crop_${Date.now()}_${Math.random().toString(36).slice(2)}.img`);
  fs.writeFileSync(tmpFile, buf);
  try {
    const out = execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        CROP_HELPER,
        '-InPath',
        tmpFile,
        '-OutPath',
        outPath,
        '-TargetW',
        String(targetW),
        '-TargetH',
        String(targetH),
        '-BiasY',
        String(biasY),
        '-MinW',
        String(minW),
        '-MinH',
        String(minH),
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    ).trim();
    if (out.startsWith('OK:')) {
      return out.slice(3);
    }
    return null;
  } catch {
    return null;
  } finally {
    try {
      fs.unlinkSync(tmpFile);
    } catch {}
  }
}

async function main() {
  fs.mkdirSync(SCENES_DIR, { recursive: true });
  fs.mkdirSync(CHARS_DIR, { recursive: true });

  const usedHashes = new Set();
  const usedUrls = new Set();
  const report = { characters: {}, scenes: {} };
  let dramaPool = [];

  console.log('=== [1/2] 캐릭터 스탠딩(3:4) UTF-8 실사 수집 시작 ===');
  for (const t of CHARACTER_TARGETS) {
    const outPath = path.join(CHARS_DIR, t.file);
    if (!FORCE && fs.existsSync(outPath) && fs.statSync(outPath).size > 15000) {
      console.log(`  [유지] ${t.file}`);
      report.characters[t.file] = { status: 'existing' };
      continue;
    }
    console.log(`  [수집] ${t.label} -> ${t.file}`);
    const pool = [];
    for (const q of t.queries) {
      for (const u of await searchBing(q, 18)) {
        if (!pool.includes(u)) pool.push(u);
      }
      if (pool.length >= 28) break;
    }
    let saved = false;
    for (const u of pool) {
      if (usedUrls.has(u)) continue;
      const buf = await downloadValidBytes(u);
      if (!buf) continue;
      const h = crypto.createHash('md5').update(buf).digest('hex');
      if (usedHashes.has(h)) continue;
      const dim = cropWithPowershell(buf, outPath, 600, 800, 0.16, 220, 220);
      if (dim) {
        usedHashes.add(h);
        usedUrls.add(u);
        report.characters[t.file] = { status: 'fetched', orig: dim, source: u };
        console.log(`    -> 저장 완료 (${dim} -> 600x800)`);
        saved = true;
        break;
      }
    }
    if (!saved) {
      report.characters[t.file] = { status: 'fallback' };
      console.log(`    -> [폴백] 수집 실패`);
    }
  }

  console.log('\n=== [2/2] 원작 씬 스틸컷(16:9) UTF-8 실사 수집 시작 ===');
  for (const s of SCENE_TARGETS) {
    const outPath = path.join(SCENES_DIR, s.file);
    if (!FORCE && fs.existsSync(outPath) && fs.statSync(outPath).size > 15000) {
      console.log(`  [유지] ${s.file}`);
      report.scenes[s.file] = { status: 'existing' };
      continue;
    }
    console.log(`  [수집] ${s.file}`);
    const pool = [];
    for (const q of s.queries) {
      for (const u of await searchBing(q, 18)) {
        if (!pool.includes(u)) pool.push(u);
      }
      if (pool.length >= 26) break;
    }

    let saved = false;
    for (const u of pool) {
      if (usedUrls.has(u)) continue;
      const buf = await downloadValidBytes(u);
      if (!buf) continue;
      const h = crypto.createHash('md5').update(buf).digest('hex');
      if (usedHashes.has(h)) continue;
      const dim = cropWithPowershell(buf, outPath, 1280, 720, 0.28, 450, 260);
      if (dim) {
        usedHashes.add(h);
        usedUrls.add(u);
        report.scenes[s.file] = { status: 'fetched', orig: dim, source: u };
        console.log(`    -> 저장 완료 (${dim} -> 1280x720)`);
        saved = true;
        break;
      }
    }

    if (!saved) {
      if (dramaPool.length === 0) {
        for (const bq of ['成何体统 剧照 丞磊 王楚然', '成何体统 电视剧 剧照', 'How Dare You Chinese drama stills']) {
          for (const u of await searchBing(bq, 30)) {
            if (!dramaPool.includes(u)) dramaPool.push(u);
          }
        }
      }
      for (const u of dramaPool) {
        if (usedUrls.has(u)) continue;
        const buf = await downloadValidBytes(u);
        if (!buf) continue;
        const h = crypto.createHash('md5').update(buf).digest('hex');
        if (usedHashes.has(h)) continue;
        const dim = cropWithPowershell(buf, outPath, 1280, 720, 0.28, 260, 160);
        if (dim) {
          usedHashes.add(h);
          usedUrls.add(u);
          report.scenes[s.file] = { status: 'fetched_pool', orig: dim, source: u };
          console.log(`    -> 백업 풀 저장 완료 (${dim} -> 1280x720)`);
          saved = true;
          break;
        }
      }
    }

    if (!saved) {
      report.scenes[s.file] = { status: 'fallback' };
      console.log(`    -> [폴백] 수집 실패`);
    }
  }

  const charOk = Object.values(report.characters).filter((v) => v.status !== 'fallback').length;
  const sceneOk = Object.values(report.scenes).filter((v) => v.status !== 'fallback').length;
  console.log(`\n=== 수집 완료: 캐릭터 ${charOk}/${CHARACTER_TARGETS.length}, 씬 ${sceneOk}/${SCENE_TARGETS.length} ===`);
  fs.writeFileSync(path.join(ROOT_DIR, 'assets', '_fetch_report.json'), JSON.stringify(report, null, 2), 'utf8');
}

main();
