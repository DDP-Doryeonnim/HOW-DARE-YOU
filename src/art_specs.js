/**
 * How Dare You?! (성하체통) 160종 전 아이템 1:1 고유 2.5D 비주얼 스펙 테이블
 * - 20개 마스터 트리 × 8단계 = 160개 전 항목이 서로 다른 (base + palette + ornament) 조합을 가지며,
 *   같은 트리 내 8단계는 100% 서로 다른 base 실루엣을 사용합니다.
 */

export const ART_ID_SPECS = {
  // t01 문방·비밀전갈
  t01_inkstone:       { base: 'ink_bottle',        pal: 'ink',      orn: 'none' },
  t01_brush:          { base: 'calligraphy_brush', pal: 'wood',     orn: 'none' },
  t01_scroll:         { base: 'scroll_roll',       pal: 'ivory',    orn: 'ribbon' },
  t01_wax_letter:     { base: 'wax_letter',        pal: 'crimson',  orn: 'none' },
  t01_silk_pact:      { base: 'bound_book',        pal: 'vermilion',orn: 'tassel' },
  t01_royal_folio:    { base: 'lacquer_chest',     pal: 'gold',     orn: 'gem' },
  t01_secret_codex:   { base: 'stone_tablet',      pal: 'jade',     orn: 'sparkle' },
  t01_dragon_decree:  { base: 'imperial_decree',   pal: 'gold',     orn: 'halo' },

  // t02 황실 다도
  t02_tea_leaves:     { base: 'tea_leaves',        pal: 'leaf',     orn: 'none' },
  t02_tea_whisk:      { base: 'tea_whisk',         pal: 'bamboo',   orn: 'none' },
  t02_porcelain_pot:  { base: 'porcelain_pot',     pal: 'porcelain',orn: 'none' },
  t02_steaming_tea:   { base: 'steaming_tea',      pal: 'jade',     orn: 'sparkle' },
  t02_tea_caddy:      { base: 'tea_caddy',         pal: 'celadon',  orn: 'ring' },
  t02_tea_table:      { base: 'tea_table',         pal: 'lacquer',  orn: 'none' },
  t02_nectar_chalice: { base: 'gold_goblet',       pal: 'emerald',  orn: 'gem' },
  t02_jade_bi:        { base: 'jade_bi_disc',      pal: 'jade',     orn: 'halo' },

  // t03 야간 잠입·인장
  t03_red_wax:        { base: 'red_wax',           pal: 'crimson',  orn: 'none' },
  t03_inkpad_box:     { base: 'lacquer_chest',     pal: 'obsidian', orn: 'none' },
  t03_bronze_stamp:   { base: 'bronze_censer',     pal: 'bronze',   orn: 'none' },
  t03_pass_token:     { base: 'jade_pendant',      pal: 'ruby',     orn: 'tassel' },
  t03_night_plaque:   { base: 'command_plaque',    pal: 'crimson',  orn: 'gem' },
  t03_night_keyring:  { base: 'gold_key',          pal: 'silver',   orn: 'ring' },
  t03_obsidian_jade:  { base: 'jade_bi_disc',      pal: 'obsidian', orn: 'sparkle' },
  t03_imperial_seal:  { base: 'imperial_seal',     pal: 'gold',     orn: 'halo' },

  // t04 후궁 장신구
  t04_silk_cord:      { base: 'rope_coil',         pal: 'rose',     orn: 'none' },
  t04_crimson_knot:   { base: 'crimson_knot',      pal: 'crimson',  orn: 'tassel' },
  t04_folding_fan:    { base: 'folding_fan',       pal: 'magenta',  orn: 'none' },
  t04_phoenix_pin:    { base: 'phoenix_hairpin',   pal: 'gold',     orn: 'gem' },
  t04_pearl_necklace: { base: 'pearl_necklace',    pal: 'pearl',    orn: 'sparkle' },
  t04_gold_sachet:    { base: 'silk_pouch',        pal: 'magenta',  orn: 'tassel' },
  t04_pearl_crown:    { base: 'imperial_crown',    pal: 'pearl',    orn: 'gem' },
  t04_empress_seal:   { base: 'imperial_throne',   pal: 'rose',     orn: 'halo' },

  // t05 궁중 연회
  t05_grape_bunch:    { base: 'grape_bunch',       pal: 'purple',   orn: 'none' },
  t05_jade_cup:       { base: 'steaming_tea',      pal: 'ivory',    orn: 'none' },
  t05_gold_goblet:    { base: 'gold_goblet',       pal: 'gold',     orn: 'none' },
  t05_wine_gourd:     { base: 'wine_flask',        pal: 'amber',    orn: 'ribbon' },
  t05_fruit_platter:  { base: 'fruit_platter',     pal: 'gold',     orn: 'none' },
  t05_pipa_lute:      { base: 'pipa_lute',         pal: 'amber',    orn: 'tassel' },
  t05_gold_screen:    { base: 'folding_screen',    pal: 'gold',     orn: 'sparkle' },
  t05_banquet_crown:  { base: 'imperial_crown',    pal: 'amber',    orn: 'halo' },

  // t06 밀정·첩보
  t06_spy_note:       { base: 'wax_letter',        pal: 'indigo',   orn: 'none' },
  t06_roster_book:    { base: 'bound_book',        pal: 'violet',   orn: 'none' },
  t06_cipher_wheel:   { base: 'cipher_wheel',      pal: 'bronze',   orn: 'none' },
  t06_listen_tube:    { base: 'listen_tube',       pal: 'violet',   orn: 'ring' },
  t06_palace_map:     { base: 'scroll_roll',       pal: 'violet',   orn: 'gem' },
  t06_stealth_charm:  { base: 'command_plaque',    pal: 'indigo',   orn: 'sparkle' },
  t06_spy_archive:    { base: 'lacquer_chest',     pal: 'violet',   orn: 'tassel' },
  t06_bronze_mirror:  { base: 'bronze_mirror',     pal: 'violet',   orn: 'halo' },

  // t07 농업·구휼
  t07_dry_seeds:      { base: 'golden_seeds',      pal: 'wheat',    orn: 'none' },
  t07_rice_seeds:     { base: 'silk_pouch',        pal: 'olive',    orn: 'none' },
  t07_jade_sprout:    { base: 'jade_sprout',       pal: 'leaf',     orn: 'none' },
  t07_wheat_sheaf:    { base: 'wheat_sheaf',       pal: 'gold',     orn: 'ribbon' },
  t07_grain_sack:     { base: 'tea_caddy',         pal: 'wheat',    orn: 'none' },
  t07_seed_chest:     { base: 'lacquer_chest',     pal: 'olive',    orn: 'gem' },
  t07_relief_cart:    { base: 'imperial_cart',     pal: 'wood',     orn: 'sparkle' },
  t07_harvest_seal:   { base: 'imperial_seal',     pal: 'olive',    orn: 'halo' },

  // t08 치수·토목
  t08_bamboo_ruler:   { base: 'command_baton',     pal: 'bamboo',   orn: 'none' },
  t08_chalk_line:     { base: 'chalk_line',        pal: 'teal',     orn: 'none' },
  t08_water_level:    { base: 'water_level',       pal: 'sky',      orn: 'none' },
  t08_canal_plan:     { base: 'scroll_roll',       pal: 'sky',      orn: 'ring' },
  t08_water_gauge:    { base: 'hourglass_prop',    pal: 'sky',      orn: 'none' },
  t08_survey_compass: { base: 'pocket_compass',    pal: 'teal',     orn: 'gem' },
  t08_dam_model:      { base: 'fortress_model',    pal: 'sky',      orn: 'sparkle' },
  t08_river_tablet:   { base: 'stone_tablet',      pal: 'sky',      orn: 'halo' },

  // t09 재정·장부
  t09_coin_string:    { base: 'coin_string',       pal: 'bronze',   orn: 'none' },
  t09_silver_pouch:   { base: 'silk_pouch',        pal: 'silver',   orn: 'none' },
  t09_abacus:         { base: 'abacus',            pal: 'wood',     orn: 'none' },
  t09_secret_ledger:  { base: 'bound_book',        pal: 'gold',     orn: 'ribbon' },
  t09_gold_ingot:     { base: 'gold_ingot',        pal: 'gold',     orn: 'sparkle' },
  t09_vault_key:      { base: 'gold_key',          pal: 'gold',     orn: 'gem' },
  t09_impeach_scroll: { base: 'imperial_decree',   pal: 'amber',    orn: 'tassel' },
  t09_justice_edict:  { base: 'imperial_throne',   pal: 'gold',     orn: 'halo' },

  // t10 의술·해독
  t10_herb_root:      { base: 'herb_root',         pal: 'leaf',     orn: 'none' },
  t10_jade_mortar:    { base: 'jade_mortar',       pal: 'emerald',  orn: 'none' },
  t10_medicine_pot:   { base: 'medicine_pot',      pal: 'bronze',   orn: 'none' },
  t10_silver_needles: { base: 'silver_needles',    pal: 'silver',   orn: 'none' },
  t10_snow_lotus:     { base: 'lotus_flower',      pal: 'pearl',    orn: 'sparkle' },
  t10_elixir_flask:   { base: 'elixir_bottle',     pal: 'emerald',  orn: 'gem' },
  t10_medical_tome:   { base: 'bound_book',        pal: 'emerald',  orn: 'tassel' },
  t10_immortal_box:   { base: 'lacquer_chest',     pal: 'emerald',  orn: 'halo' },

  // t11 암살·독극
  t11_dark_mask:      { base: 'dark_mask',         pal: 'obsidian', orn: 'none' },
  t11_shuriken:       { base: 'shuriken',          pal: 'steel',    orn: 'none' },
  t11_dart_tube:      { base: 'dart_tube',         pal: 'purple',   orn: 'none' },
  t11_assassin_dagger:{ base: 'imperial_sword',    pal: 'obsidian', orn: 'none' },
  t11_poison_vial:    { base: 'elixir_bottle',     pal: 'purple',   orn: 'ring' },
  t11_hit_contract:   { base: 'wax_letter',        pal: 'obsidian', orn: 'gem' },
  t11_evidence_box:   { base: 'padlock_bronze',    pal: 'purple',   orn: 'sparkle' },
  t11_dark_blade:     { base: 'halberd',           pal: 'obsidian', orn: 'halo' },

  // t12 온천·치유
  t12_spa_towel:      { base: 'silk_cloth',        pal: 'celadon',  orn: 'none' },
  t12_bath_herb:      { base: 'tea_leaves',        pal: 'teal',     orn: 'ribbon' },
  t12_bronze_censer:  { base: 'medicine_pot',      pal: 'teal',     orn: 'sparkle' },
  t12_jade_pillow:    { base: 'jade_pillow',       pal: 'celadon',  orn: 'none' },
  t12_warm_pitcher:   { base: 'porcelain_pot',     pal: 'teal',     orn: 'ring' },
  t12_silk_robe:      { base: 'royal_armor',       pal: 'celadon',  orn: 'tassel' },
  t12_guard_jade:     { base: 'jade_pendant',      pal: 'teal',     orn: 'gem' },
  t12_life_vase:      { base: 'wine_flask',        pal: 'celadon',  orn: 'halo' },

  // t13 병기·무구
  t13_arrowhead:      { base: 'arrowhead',         pal: 'steel',    orn: 'none' },
  t13_signal_arrow:   { base: 'signal_torch',      pal: 'crimson',  orn: 'none' },
  t13_crossbow:       { base: 'crossbow_arrow',    pal: 'cobalt',   orn: 'ring' },
  t13_gauntlet:       { base: 'gauntlet',          pal: 'steel',    orn: 'none' },
  t13_war_shield:     { base: 'war_shield',        pal: 'cobalt',   orn: 'gem' },
  t13_gold_helmet:    { base: 'royal_helmet',      pal: 'gold',     orn: 'sparkle' },
  t13_halberd:        { base: 'halberd',           pal: 'cobalt',   orn: 'tassel' },
  t13_dragon_sword:   { base: 'imperial_sword',    pal: 'gold',     orn: 'halo' },

  // t14 군령·병권
  t14_tally_half:     { base: 'command_plaque',    pal: 'bronze',   orn: 'none' },
  t14_war_whistle:    { base: 'war_whistle',       pal: 'gold',     orn: 'none' },
  t14_war_drum:       { base: 'war_drum',          pal: 'crimson',  orn: 'none' },
  t14_war_banner:     { base: 'war_banner',        pal: 'vermilion',orn: 'tassel' },
  t14_gold_trumpet:   { base: 'gold_trumpet',      pal: 'gold',     orn: 'sparkle' },
  t14_tiger_tally:    { base: 'tiger_tally',       pal: 'gold',     orn: 'gem' },
  t14_command_tally:  { base: 'jade_pendant',      pal: 'vermilion',orn: 'ring' },
  t14_marshal_seal:   { base: 'imperial_seal',     pal: 'crimson',  orn: 'halo' },

  // t15 성문·방어
  t15_gate_key:       { base: 'gold_key',          pal: 'bronze',   orn: 'none' },
  t15_iron_shackle:   { base: 'iron_shackle',      pal: 'steel',    orn: 'none' },
  t15_signal_torch:   { base: 'signal_torch',      pal: 'amber',    orn: 'sparkle' },
  t15_guard_lantern:  { base: 'palace_lantern',    pal: 'vermilion',orn: 'none' },
  t15_gate_bolt:      { base: 'command_baton',     pal: 'steel',    orn: 'ring' },
  t15_royal_armor:    { base: 'royal_armor',       pal: 'vermilion',orn: 'gem' },
  t15_fortress_model: { base: 'fortress_model',    pal: 'bronze',   orn: 'none' },
  t15_citadel_order:  { base: 'imperial_decree',   pal: 'vermilion',orn: 'halo' },

  // t16 고대 유적
  t16_oil_lamp:       { base: 'oil_lamp',          pal: 'bronze',   orn: 'none' },
  t16_stone_rubbing:  { base: 'scroll_roll',       pal: 'bronze',   orn: 'none' },
  t16_bronze_padlock: { base: 'padlock_bronze',    pal: 'gold',     orn: 'none' },
  t16_crypt_key:      { base: 'gold_key',          pal: 'jade',     orn: 'tassel' },
  t16_stone_stele:    { base: 'stone_tablet',      pal: 'bronze',   orn: 'none' },
  t16_tunnel_map:     { base: 'folding_screen',    pal: 'bronze',   orn: 'gem' },
  t16_legacy_box:     { base: 'lacquer_chest',     pal: 'amber',    orn: 'sparkle' },
  t16_relic_trunk:    { base: 'imperial_throne',   pal: 'bronze',   orn: 'halo' },

  // t17 서재·소설 원고
  t17_bookmark:       { base: 'calligraphy_brush', pal: 'crimson',  orn: 'tassel' },
  t17_memo_pad:       { base: 'wax_letter',        pal: 'amber',    orn: 'none' },
  t17_book_cover:     { base: 'folding_screen',    pal: 'amber',    orn: 'none' },
  t17_novel_book:     { base: 'bound_book',        pal: 'crimson',  orn: 'gem' },
  t17_manuscript_box: { base: 'lacquer_chest',     pal: 'wood',     orn: 'ribbon' },
  t17_desk_lamp:      { base: 'desk_lamp',         pal: 'gold',     orn: 'sparkle' },
  t17_diary_book:     { base: 'scroll_roll',       pal: 'indigo',   orn: 'ring' },
  t17_gold_anthology: { base: 'imperial_decree',   pal: 'amber',    orn: 'halo' },

  // t18 시공·현대의 기억
  t18_hourglass:      { base: 'hourglass_prop',    pal: 'indigo',   orn: 'none' },
  t18_fountain_pen:   { base: 'fountain_pen',      pal: 'cobalt',   orn: 'none' },
  t18_wrist_watch:    { base: 'wrist_watch',       pal: 'cobalt',   orn: 'none' },
  t18_copyright_doc:  { base: 'wax_letter',        pal: 'cobalt',   orn: 'ring' },
  t18_pocket_watch:   { base: 'pocket_compass',    pal: 'gold',     orn: 'sparkle' },
  t18_chrono_compass: { base: 'cipher_wheel',      pal: 'cobalt',   orn: 'gem' },
  t18_portal_mirror:  { base: 'bronze_mirror',     pal: 'cobalt',   orn: 'ring' },
  t18_chrono_orb:     { base: 'chrono_orb',        pal: 'indigo',   orn: 'halo' },

  // t19 혼례·영원한 서약
  t19_red_petals:     { base: 'red_petals',        pal: 'crimson',  orn: 'none' },
  t19_wedding_cup:    { base: 'gold_goblet',       pal: 'crimson',  orn: 'ribbon' },
  t19_twin_rings:     { base: 'twin_rings',        pal: 'gold',     orn: 'none' },
  t19_marriage_edict: { base: 'imperial_decree',   pal: 'rose',     orn: 'tassel' },
  t19_wedding_robe:   { base: 'silk_cloth',        pal: 'crimson',  orn: 'gem' },
  t19_dragon_phoenix: { base: 'jade_bi_disc',      pal: 'crimson',  orn: 'sparkle' },
  t19_palanquin_crest:{ base: 'palanquin',         pal: 'crimson',  orn: 'gem' },
  t19_eternal_ring:   { base: 'imperial_crown',    pal: 'rose',     orn: 'halo' },

  // t20 새로운 아침·조화
  t20_coffee_cup:     { base: 'coffee_cup',        pal: 'amber',    orn: 'none' },
  t20_coffee_mill:    { base: 'coffee_mill',       pal: 'wood',     orn: 'none' },
  t20_laptop:         { base: 'laptop_pair',       pal: 'sky',      orn: 'none' },
  t20_tablet_pen:     { base: 'tablet_pen',        pal: 'teal',     orn: 'sparkle' },
  t20_coauthor_book:  { base: 'bound_book',        pal: 'teal',     orn: 'gem' },
  t20_morning_pouch:  { base: 'silk_pouch',        pal: 'rose',     orn: 'sparkle' },
  t20_family_frame:   { base: 'family_frame',      pal: 'gold',     orn: 'gem' },
  t20_ending_medal:   { base: 'ending_medal',      pal: 'gold',     orn: 'halo' },
};

// 팔레트 이름 -> 고유 색조(HSL hue) 매핑
export const PALETTE_HUES = {
  ink: 220, wood: 28, ivory: 42, crimson: 352, vermilion: 10, gold: 45,
  jade: 158, leaf: 126, bamboo: 88, porcelain: 202, celadon: 168, lacquer: 14,
  emerald: 144, obsidian: 258, bronze: 34, ruby: 342, silver: 210, rose: 336,
  magenta: 316, pearl: 46, purple: 282, amber: 36, indigo: 236, violet: 268,
  wheat: 48, olive: 82, teal: 178, sky: 198, steel: 214, cobalt: 222,
};
