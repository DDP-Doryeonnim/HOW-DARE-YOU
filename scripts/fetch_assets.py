#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
How Dare You?! (성하체통) 1차 실사 스틸컷·인물 화보 자동 수집 및 스마트 크롭 스크립트
- 중국 드라마 《성하체통(成何体统)》 공식 스틸컷·화보 및 주연 배우(승뢰/丞磊, 왕초연/王楚然 등) 이미지를 수집
- 씬 컷신(16:9, 1280x720 PNG) 및 캐릭터 스탠딩(3:4, 600x800 PNG)으로 스마트 크롭 저장
- 추후 고화질 이미지를 동일 경로에 덮어쓰면 코드 수정 없이 즉시 게임에 반영됨
"""

import argparse
import hashlib
import html
import io
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse
from pathlib import Path

# 필수 패키지 자동 설치 유틸리티
REQUIRED_PACKAGES = [
    ("PIL", "Pillow"),
    ("requests", "requests"),
]
OPTIONAL_SEARCH_PACKAGES = [
    ("ddgs", "ddgs"),
    ("duckduckgo_search", "duckduckgo-search"),
]


def ensure_packages():
    """필수 패키지가 누락된 경우 pip로 자동 설치합니다."""
    for mod_name, pkg_name in REQUIRED_PACKAGES:
        try:
            __import__(mod_name)
        except ImportError:
            print(f"[설치] 필수 패키지 설치 중: {pkg_name}")
            subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", pkg_name])

    has_ddg = False
    for mod_name, _ in OPTIONAL_SEARCH_PACKAGES:
        try:
            __import__(mod_name)
            has_ddg = True
            break
        except ImportError:
            continue
    if not has_ddg:
        try:
            print("[설치] 검색 보조 패키지 설치 시도: ddgs")
            subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "ddgs"])
        except Exception as exc:
            print(f"[안내] ddgs 설치 건너뜀 (Bing 직접 수집 엔진 사용): {exc}")


ensure_packages()

import requests
from PIL import Image, ImageOps

# 프로젝트 루트 및 저장 디렉터리
ROOT_DIR = Path(__file__).resolve().parent.parent
SCENES_DIR = ROOT_DIR / "assets" / "scenes"
CHARS_DIR = ROOT_DIR / "assets" / "characters"
ITEMS_DIR = ROOT_DIR / "assets" / "items"
AUDIO_DIR = ROOT_DIR / "assets" / "audio"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
    "Accept-Language": "zh-CN,zh;q=0.9,ko;q=0.8,en;q=0.7",
}

# 캐릭터별 검색 키워드 (3:4 스탠딩 포트레이트)
CHARACTER_TARGETS = [
    {
        "filename": "hahudam.png",
        "label": "하후담 / 장삼 (승뢰 丞磊)",
        "queries": [
            "Cheng Lei How Dare You drama",
            "成何体统 丞磊",
            "Cheng Lei Chinese drama costume",
        ],
    },
    {
        "filename": "yumaneum.png",
        "label": "유만음 (왕초연 王楚然)",
        "queries": [
            "Wang Churan How Dare You drama",
            "成何体统 王楚然",
            "Wang Churan costume drama",
        ],
    },
    {
        "filename": "sayeonga.png",
        "label": "사영아 (호의선 胡意旋)",
        "queries": [
            "Hu Yixuan How Dare You drama",
            "成何体统 胡意旋",
            "Hu Yixuan costume drama",
        ],
    },
    {
        "filename": "bukju.png",
        "label": "북주 (호위무사)",
        "queries": [
            "How Dare You Chinese drama cast",
            "Chinese costume drama royal guard armor",
            "古装 侍卫 剧照",
        ],
    },
    {
        "filename": "hahubak.png",
        "label": "단왕 하후박 (당효천 唐晓天)",
        "queries": [
            "Tang Xiaotian How Dare You drama",
            "成何体统 唐晓天",
            "Tang Xiaotian costume drama",
        ],
    },
    {
        "filename": "taehu.png",
        "label": "태후",
        "queries": [
            "Chinese costume drama Empress Dowager",
            "古装 太后 剧照",
            "Chinese palace drama empress",
        ],
    },
]

# 23개 원작 씬(+ 선택 7_3 제외, 스토리 ID와 1:1 매핑) 스틸컷 검색 정의 (16:9)
SCENE_TARGETS = [
    ("scene_1_1.png", ["成何体统 丞磊 王楚然 剧照", "成何体统 剧照 宫殿"]),
    ("scene_1_2.png", ["成何体统 丞磊 王楚然 夜晚 烛光 剧照", "成何体统 剧照"]),
    ("scene_1_3.png", ["成何体统 御花园 宫廷 宴会 剧照", "成何体统 王楚然 剧照"]),
    ("scene_2_1.png", ["成何体统 书房 密谋 丞磊 剧照", "成何体统 丞磊 剧照"]),
    ("scene_2_2.png", ["成何体统 朝堂 大殿 皇帝 剧照", "古装 朝堂 皇帝 剧照"]),
    ("scene_2_3.png", ["成何体统 宫宴 饮酒 剧照", "王楚然 古装 宴会 剧照"]),
    ("scene_3_1.png", ["成何体统 刺客 暗杀 剧照", "丞磊 古装 受伤 剧照"]),
    ("scene_3_2.png", ["成何体统 温泉 浴池 丞磊 王楚然", "成何体统 亲密 剧照"]),
    ("scene_3_3.png", ["成何体统 拔剑 战斗 丞磊 剧照", "古装 宫殿 暗夜 剑 剧照"]),
    ("scene_4_1.png", ["成何体统 胡意旋 剧照", "成何体统 谢永儿 剧照"]),
    ("scene_4_2.png", ["成何体统 王楚然 胡意旋 剧照", "成何体统 三人 剧照"]),
    ("scene_4_3.png", ["古装 宫廷 密室 虎符 令牌", "古装 皇宫 秘道 剧照"]),
    ("scene_5_1.png", ["古装 军营 将军 士兵 剧照", "成何体统 武将 剧照"]),
    ("scene_5_2.png", ["古装 皇宫 城门 禁军 夜景 剧照", "古装 宫门 守卫 剧照"]),
    ("scene_5_3.png", ["成何体统 丞磊 王楚然 温柔 剧照", "成何体统 梅花 茶 剧照"]),
    ("scene_6_1.png", ["古装 太后 宫廷 对峙 剧照", "古装 慈宁宫 剧照"]),
    ("scene_6_2.png", ["成何体统 唐晓天 剧照", "古装 宫变 兵变 大殿 剧照"]),
    ("scene_6_3.png", ["成何体统 丞磊 皇位 帝王 剧照", "古装 帝王 登基 龙袍 剧照"]),
    ("scene_7_1.png", ["古装 皇宫 太平盛世 朝堂 剧照", "成何体统 海报 横版"]),
    ("scene_7_2.png", ["古装 书斋 古籍 书信 剧照", "成何体统 书房 剧照"]),
    ("scene_8_1.png", ["成何体统 夜景 阁楼 月色 剧照", "古装 阁楼 星空 情侣 剧照"]),
    ("scene_8_2.png", ["成何体统 大婚 婚服 红衣 剧照", "王楚然 古装 凤冠霞帔 婚服"]),
    ("scene_8_3.png", ["成何体统 丞磊 王楚然 甜 结局 剧照", "成何体统 官宣 剧照"]),
]


def search_bing_images(query: str, max_results: int = 20) -> list[str]:
    """Bing 이미지 검색 결과 페이지에서 원본 이미지 URL(murl) 목록을 추출합니다."""
    encoded = urllib.parse.quote(query)
    url = f"https://www.bing.com/images/search?q={encoded}&form=HDRSC2&first=1"
    urls = []
    try:
        resp = requests.get(url, headers=HEADERS, timeout=12)
        if resp.status_code != 200:
            return []
        text = resp.text
        # Bing 이미지 카드 메타데이터의 murl 추출
        raw_matches = re.findall(r'murl&quot;:&quot;(https?://[^&]+?)&quot;', text)
        if not raw_matches:
            raw_matches = re.findall(r'"murl":"(https?://[^"]+)"', text)
        for m in raw_matches:
            clean = html.unescape(m).replace("\\/", "/")
            if clean not in urls:
                urls.append(clean)
            if len(urls) >= max_results:
                break
    except Exception as exc:
        print(f"  [경고] Bing 검색 실패 ({query}): {exc}")
    return urls


def search_ddg_images(query: str, max_results: int = 15) -> list[str]:
    """ddgs 또는 duckduckgo_search 패키지로 보조 검색을 수행합니다."""
    urls = []
    try:
        try:
            from ddgs import DDGS
        except ImportError:
            from duckduckgo_search import DDGS
        with DDGS() as ddgs:
            results = ddgs.images(query, max_results=max_results)
            for item in results or []:
                img_url = item.get("image")
                if img_url and img_url.startswith("http") and img_url not in urls:
                    urls.append(img_url)
    except Exception:
        pass
    return urls


def gather_candidate_urls(queries: list[str], limit: int = 28) -> list[str]:
    """여러 검색어와 검색 엔진에서 후보 이미지 URL을 수집합니다."""
    pool = []
    for q in queries:
        for u in search_bing_images(q, max_results=18):
            if u not in pool:
                pool.append(u)
        if len(pool) < 8:
            for u in search_ddg_images(q, max_results=12):
                if u not in pool:
                    pool.append(u)
        if len(pool) >= limit:
            break
    return pool


def download_and_validate_image(url: str, min_w: int = 320, min_h: int = 220) -> tuple[Image.Image, str] | None:
    """이미지를 다운로드하고 해상도 및 포맷 유효성을 검증합니다."""
    lower = url.lower()
    if any(bad in lower for bad in [".svg", ".gif", "logo", "favicon", "avatar_default"]):
        return None
    try:
        resp = requests.get(
            url,
            headers={**HEADERS, "Referer": "https://www.bing.com/"},
            timeout=10,
            stream=True,
        )
        if resp.status_code != 200:
            return None
        content_type = resp.headers.get("Content-Type", "").lower()
        if "image" not in content_type and not any(
            lower.endswith(ext) for ext in (".jpg", ".jpeg", ".png", ".webp")
        ):
            return None
        data = resp.content
        if len(data) < 8_000 or len(data) > 15_000_000:
            return None
        img_hash = hashlib.md5(data).hexdigest()
        img = Image.open(io.BytesIO(data))
        img = ImageOps.exif_transpose(img)
        if img.width < min_w or img.height < min_h:
            return None
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGB")
        return img, img_hash
    except Exception:
        return None


def smart_crop_and_save(img: Image.Image, target_w: int, target_h: int, bias_y: float, out_path: Path):
    """비율에 맞춰 인물 상반신/얼굴 중심(bias_y)으로 스마트 크롭 후 PNG 저장합니다."""
    src_w, src_h = img.size
    target_ratio = target_w / target_h
    src_ratio = src_w / src_h

    if src_ratio > target_ratio:
        # 가로가 더 넓은 경우: 높이를 기준으로 맞추고 좌우 중앙 크롭
        new_h = src_h
        new_w = int(round(new_h * target_ratio))
        left = max(0, (src_w - new_w) // 2)
        top = 0
    else:
        # 세로가 더 긴 경우: 너비를 기준으로 맞추고 상단 가중치(bias_y) 적용
        new_w = src_w
        new_h = int(round(new_w / target_ratio))
        left = 0
        max_top = max(0, src_h - new_h)
        top = int(round(max_top * bias_y))

    cropped = img.crop((left, top, left + new_w, top + new_h))
    resized = cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)
    if resized.mode == "RGBA":
        bg = Image.new("RGB", (target_w, target_h), (18, 12, 16))
        bg.paste(resized, mask=resized.split()[3])
        resized = bg
    out_path.parent.mkdir(parents=True, exist_ok=True)
    resized.save(out_path, format="PNG", optimize=True)


def main():
    parser = argparse.ArgumentParser(description="성하체통 드라마 스틸컷·인물 화보 자동 수집기")
    parser.add_argument("--force", action="store_true", help="기존 PNG 파일이 있어도 다시 수집하여 덮어씁니다.")
    args = parser.parse_args()

    for d in (SCENES_DIR, CHARS_DIR, ITEMS_DIR, AUDIO_DIR):
        d.mkdir(parents=True, exist_ok=True)

    used_hashes: set[str] = set()
    used_urls: set[str] = set()
    report = {"characters": {}, "scenes": {}}

    # 광역 드라마 스틸컷 백업 풀 (특정 씬 키워드 실패 시 중복 없는 공식 스틸컷 활용)
    drama_backup_pool: list[str] = []

    print("=== [1/2] 캐릭터 스탠딩(3:4) 자동 수집 시작 ===")
    for target in CHARACTER_TARGETS:
        out_path = CHARS_DIR / target["filename"]
        if out_path.exists() and out_path.stat().st_size > 10_000 and not args.force:
            print(f"  [유지] {target['filename']} (기존 파일 존재)")
            report["characters"][target["filename"]] = {"status": "existing"}
            continue

        print(f"  [수집] {target['label']} -> {target['filename']}")
        candidates = gather_candidate_urls(target["queries"], limit=24)
        saved = False
        for url in candidates:
            if url in used_urls:
                continue
            res = download_and_validate_image(url, min_w=300, min_h=300)
            if not res:
                continue
            img, h = res
            if h in used_hashes:
                continue
            smart_crop_and_save(img, 600, 800, bias_y=0.16, out_path=out_path)
            used_hashes.add(h)
            used_urls.add(url)
            report["characters"][target["filename"]] = {"status": "fetched", "source": url}
            print(f"    -> 저장 완료 ({img.width}x{img.height} -> 600x800)")
            saved = True
            break

        if not saved:
            report["characters"][target["filename"]] = {"status": "fallback"}
            print(f"    -> [폴백] 수집 실패 (게임 내장 궁중 초상화 폴백 사용)")
        time.sleep(0.25)

    print("\n=== [2/2] 원작 씬 스틸컷(16:9) 자동 수집 시작 ===")
    for filename, queries in SCENE_TARGETS:
        out_path = SCENES_DIR / filename
        if out_path.exists() and out_path.stat().st_size > 10_000 and not args.force:
            print(f"  [유지] {filename} (기존 파일 존재)")
            report["scenes"][filename] = {"status": "existing"}
            continue

        print(f"  [수집] {filename}")
        candidates = gather_candidate_urls(queries, limit=22)

        # 백업 풀에도 후보가 모자라면 메인 드라마 스틸컷 풀을 1회 확보
        if not candidates:
            if not drama_backup_pool:
                drama_backup_pool = gather_candidate_urls(
                    ["成何体统 剧照 高清", "成何体统 丞磊 王楚然 剧照", "成何体统 电视剧 剧照"],
                    limit=60,
                )
            candidates = drama_backup_pool

        saved = False
        for url in candidates:
            if url in used_urls:
                continue
            res = download_and_validate_image(url, min_w=420, min_h=240)
            if not res:
                continue
            img, h = res
            if h in used_hashes:
                continue
            smart_crop_and_save(img, 1280, 720, bias_y=0.28, out_path=out_path)
            used_hashes.add(h)
            used_urls.add(url)
            report["scenes"][filename] = {"status": "fetched", "source": url}
            print(f"    -> 저장 완료 ({img.width}x{img.height} -> 1280x720)")
            saved = True
            break

        # 1차 후보 소진 시 백업 풀에서 재시도
        if not saved:
            if not drama_backup_pool:
                drama_backup_pool = gather_candidate_urls(
                    ["成何体统 剧照 高清", "成何体统 丞磊 王楚然 剧照", "成何体统 电视剧 剧照"],
                    limit=60,
                )
            for url in drama_backup_pool:
                if url in used_urls:
                    continue
                res = download_and_validate_image(url, min_w=400, min_h=220)
                if not res:
                    continue
                img, h = res
                if h in used_hashes:
                    continue
                smart_crop_and_save(img, 1280, 720, bias_y=0.28, out_path=out_path)
                used_hashes.add(h)
                used_urls.add(url)
                report["scenes"][filename] = {"status": "fetched_pool", "source": url}
                print(f"    -> 백업 풀 저장 완료 ({img.width}x{img.height} -> 1280x720)")
                saved = True
                break

        if not saved:
            report["scenes"][filename] = {"status": "fallback"}
            print(f"    -> [폴백] 수집 실패 (게임 내장 궁중 컷신 폴백 사용)")
        time.sleep(0.2)

    char_ok = sum(1 for v in report["characters"].values() if v["status"] != "fallback")
    scene_ok = sum(1 for v in report["scenes"].values() if v["status"] != "fallback")
    print(f"\n=== 수집 완료: 캐릭터 {char_ok}/{len(CHARACTER_TARGETS)}, 씬 {scene_ok}/{len(SCENE_TARGETS)} ===")

    report_path = ROOT_DIR / "assets" / "_fetch_report.json"
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
