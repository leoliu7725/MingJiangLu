export const ROWS = 5;
export const COLS = 7;
export const MIRROR_COLS = 14;
export const CELL_W = 64;
export const CELL_H = 64;
export const GRID_W = COLS * CELL_W;
export const GRID_H = ROWS * CELL_H;
export const LOGIC_DT_MS = 50;

/** 每关开局第一波最早触发时间（发展期） */
export const FIRST_WAVE_GRACE_MS = 60000;

/** 局内战费自然增长（地狱+：极慢） */
export const NATURAL_FUNDS_INTERVAL_MS = 24000;
export const NATURAL_FUNDS_AMOUNT = 8;

export const MAX_HERO_LEVEL = 10;
export const MAX_SQUAD_SIZE = 5;

export const POISON_DURATION_MS = 5000;
export const FREEZE_DURATION_MS = 2500;
export const MARK_DURATION_MS = 6000;
export const CHARM_DURATION_MS = 6000;
export const SLOW_DURATION_MS = 3000;

/** 机制怪常量（地狱+） */
export const PLAGUE_HAZARD_MS = 4000;
export const PLAGUE_DPS = 20;
export const PLAGUE_HEAL_PER_SEC = 22;

export const GRAPPLER_INTERVAL_MS = 3200;
export const GRAPPLER_DRAG_MS = 2400;

export const LINKED_DEF_BONUS = 15;
export const LINKED_DAMAGE_SHARE = 0.35;
export const ENRAGE_DURATION_MS = 6000;
export const ENRAGE_SPEED_MULT = 2.1;
export const ENRAGE_DMG_BONUS = 20;

export const DEATH_DETONATOR_DAMAGE = 75;
export const DEATH_DETONATOR_BARRIER = 4;

export const STEALTH_REVEAL_COL = 5;
export const BLIND_DURATION_MS = 4200;

export const FORMATION_BLOCKER_DEF_BONUS = 40;
export const FORMATION_BLOCKER_SHIELD_MULT = 0.45;
export const FORMATION_BLOCKER_SHIELD_COLS = 3;

export const AGITATOR_CHANCE = 0.55;
export const AGITATOR_DURATION_MS = 5500;

export const SCAVENGER_STACK_HP = 150;
export const SCAVENGER_STACK_DMG = 9;
export const MAX_SCAVENGER_STACKS = 5;
export const DEATH_MARKER_MS = 15000;

export const HELL_STORM_INTERVAL_MS = 6000;
export const HELL_STORM_DAMAGE = 42;

export const SOUL_BIND_DURATION_MS = 6500;
export const SOUL_BIND_IMMUNE_DURATION_MS = 3500;

/** 新机制怪 */
export const PHASE_STALKER_INTERVAL_MS = 4400;
export const PHASE_STALKER_JUMP_COLS = 1.65;

/** 赵云龙胆突刺：与主目标同列的敌人受到主伤害的比例 */
export const ZHAO_STRIKE_COLUMN_SPLASH_RATIO = 0.45;

export const BLOOD_DUKE_LIFESTEAL = 0.55;

export const IRON_HALO_RANGE_COLS = 3;
export const IRON_HALO_DAMAGE_MULT = 0.48;

export const FUND_SIPHON_AMOUNT = 22;
export const FUND_SIPHON_TRIGGER_COL = 4;

export const GRAVE_CALLER_INTERVAL_MS = 7500;

export const RAGE_COLOSSUS_THRESHOLD = 0.42;
export const RAGE_COLOSSUS_DMG_BONUS = 28;
export const RAGE_COLOSSUS_SPEED_MULT = 1.65;

export const THORN_MIRROR_RATIO = 0.42;
export const SEAL_DEVOUR_AMOUNT = 38;
export const SEAL_DEVOUR_TRIGGER_COL = 5;
export const DREAD_WARDEN_INTERVAL_MS = 4800;
export const DREAD_WARDEN_SILENCE_MS = 4200;
export const VOID_MIMIC_HP_RATIO = 0.48;

export const PHOENIX_REVIVE_HP = 0.52;
export const PHOENIX_SPEED_MULT = 1.75;
export const PHOENIX_DMG_BONUS = 22;

export const RIFT_GRABBER_INTERVAL_MS = 5500;
export const RIFT_GRABBER_RANGE_COLS = 4;

export const VOID_SUPPRESS_RANGE_COLS = 4;
export const VOID_SUPPRESS_MULT = 0.52;

export const COIN_CURSE_RATIO = 0.2;
export const COIN_CURSE_MIN = 35;

export const DIMENSION_HOP_INTERVAL_MS = 4200;

export const SKILL_JAMMER_TRIGGER_COL = 4;
export const SKILL_JAM_ADD_MS = 3200;

export const TWIN_SPLIT_COUNT = 2;
export const TWIN_SPLIT_HP_RATIO = 0.38;

/** 霍去病「封狼居胥」：冲锋路径伤害比例 */
export const HUO_CHARGE_DAMAGE_RATIO = 0.8;
/** 霍去病「骠骑纵横」：击杀后攻速加成持续时间 ms */
export const HUO_KILL_BOOST_MS = 2000;

/** 周瑜「火烧赤壁」：火焰持续 ms / 每跳间隔 ms / 每跳伤害 */
export const ZHOU_FIRE_DURATION_MS = 4000;
export const ZHOU_FIRE_TICK_MS = 500;
export const ZHOU_FIRE_DAMAGE = 28;

/** 卫青「铁壁长城」：护盾 = 自身 HP 比例 / 持续 ms */
export const WEI_SHIELD_HP_RATIO = 0.25;
export const WEI_SHIELD_DURATION_MS = 8000;
/** 卫青「车骑协防」：相邻英雄护甲加成 */
export const WEI_AURA_ARMOR = 15;

/** 荆轲「图穷匕见」：技能伤害比例 / 自损当前 HP 比例 */
export const JING_DAGGER_DAMAGE_RATIO = 2.5;
export const JING_SELF_DMG_RATIO = 0.3;

/** 貂蝉「连环计」：互殴魅惑持续 ms */
export const DIAO_DUEL_CHARM_MS = 5000;
/** 貂蝉「倾国倾城」：死亡扩散魅惑 ms / 范围 cols */
export const DIAO_SPREAD_CHARM_MS = 3000;
export const DIAO_SPREAD_RANGE_COLS = 2;

/** 鲁班「机关连弩」：连弩 HP / 攻击 / 攻速 ms / 射程 / 最大数量 */
export const LUBAN_TURRET_HP = 50;
export const LUBAN_TURRET_ATK = 35;
export const LUBAN_TURRET_INTERVAL_MS = 1500;
export const LUBAN_TURRET_RANGE_COLS = 3;
export const LUBAN_MAX_TURRETS = 2;
/** 鲁班「木鸢侦察」：额外射程 / 额外攻击 */
export const LUBAN_BONUS_RANGE = 2;
export const LUBAN_BONUS_ATK = 10;

/** 寄生蝨：每跳吸血比例（英雄当前 HP） */
export const PARASITE_DRAIN_RATIO = 0.08;
export const PARASITE_DRAIN_INTERVAL_MS = 2000;

/** 裂地鼹：遁地间隔 ms / 持续 ms */
export const TUNNEL_BURROW_INTERVAL_MS = 5000;
export const TUNNEL_BURROW_DURATION_MS = 2000;

/** 反甲玄龟：荆棘光环反伤比例 / 范围 cols */
export const TURTLE_THORNS_AURA_RATIO = 0.3;
export const TURTLE_THORNS_AURA_COLS = 2;

/** 分阵旗手：旗帜 HP / 生成间隔 ms / 最大旗帜数 */
export const BANNER_FLAG_HP = 80;
export const BANNER_SPAWN_INTERVAL_MS = 10000;
export const BANNER_MAX_FLAGS = 2;

/** 噬时蠕虫：全局技能冷却倍率 / 攻速减速比例 / 死亡补偿冷却倍率 / 补偿持续 ms */
export const TIME_WORM_CD_MULT = 1.4;
export const TIME_WORM_SPEED_DEBUFF = 0.25;
export const TIME_WORM_DEATH_BONUS_CD = 0.5;
export const TIME_WORM_DEATH_BONUS_MS = 3000;

/** 狂化萨满：光环移速加成 / 攻速加成 / 死亡反噬减速 */
export const FRENZY_SPEED_BONUS = 0.5;
export const FRENZY_ATK_SPEED_BONUS = 0.3;
export const FRENZY_DEATH_PENALTY = 0.15;

/** 饕餮·噬金兽：吞钱间隔 ms / 比例 */
export const GOLD_DEVOUR_INTERVAL_MS = 8000;
export const GOLD_DEVOUR_RATIO = 0.1;

/** 自爆·破产怪：死时炸钱比例 */
export const BANKRUPT_RATIO = 0.5;

/** 瘟神·绝生使：死亡补偿回复倍率 / 持续 ms */
export const PLAGUE_GOD_HEAL_BONUS = 2.0;
export const PLAGUE_GOD_BONUS_MS = 5000;

/** 梦魇·噬魂妖：最大 HP 百分比真伤 */
export const NIGHTMARE_HP_DMG_RATIO = 0.08;

/** 腐化·衰变兽：每次啃咬永久削 maxHP 比例 */
export const DECAY_HP_REDUCTION = 0.05;

/** 血咒·反噬灵：debuff 持续 ms */
export const BLOOD_CURSE_DURATION_MS = 8000;

/** 天罚·雷公：劈雷间隔 ms / 当前 HP 比例 */
export const THUNDER_INTERVAL_MS = 10000;
export const THUNDER_HP_RATIO = 0.4;

/** 深渊·虚空门：开门间隔 ms */
export const VOID_GATE_INTERVAL_MS = 12000;

/** 暗杀·影刃：潜行到第几列现身 */
export const SHADOW_BLADE_REVEAL_COL = 1;

/** 蛛网·缚灵蛛：缠绕间隔 ms / 持续 ms */
export const WEB_INTERVAL_MS = 6000;
export const WEB_DURATION_MS = 4000;

/** 深渊·无光者：射程削减值 */
export const DARK_RANGE_REDUCTION = 3;

/** 虚无·空灵体：免疫射程阈值 */
export const VOID_IMMUNE_RANGE = 3;

/** 镜盾·反射卫：反弹比例 */
export const MIRROR_REFLECT_RATIO = 0.6;

/** 磁暴·牵引兽：拖拽间隔 ms / 格数 */
export const MAGNET_INTERVAL_MS = 5000;
export const MAGNET_PULL_COLS = 1;

/** 幻象·镜花水月：复制属性比例 */
export const MIRROR_PHANTOM_STAT_RATIO = 0.6;

/** 时空·回溯者：等级削减 / 持续 ms */
export const TIME_REWIND_LEVELS = 3;
export const TIME_REWIND_DURATION_MS = 30000;

/** 夺舍·附体魔：附身持续 ms */
export const POSSESS_DURATION_MS = 5000;

/** 洪水·河伯 */
export const FLOOD_INTERVAL_MS = 8000;

/** 静电·雷兽 */
export const STATIC_INTERVAL_MS = 5000;
export const STATIC_MISS_CHANCE = 0.5;
export const STATIC_DURATION_MS = 4000;

/** 灼烧·炎魔 */
export const BURN_DPS_PER_STACK = 3;
export const MAX_BURN_STACKS = 20;

/** 霜降·冰妖 */
export const FROST_INTERVAL_MS = 6000;
export const FROST_SPEED_PENALTY = 0.05;
export const MAX_FROST_STACKS = 10;

/** 诅咒·巫蛊师 */
export const CURSE_INTERVAL_MS = 12000;
export const CURSE_DURATION_MS = 8000;

/** 铁壁·护阵卫 */
export const GUARDIAN_SHIELD_INTERVAL_MS = 10000;
export const GUARDIAN_SHIELD_HP_RATIO = 0.3;

/** 筑城·工事兵 */
export const WALL_HP = 800;
export const WALL_BUILD_COL = 4;

/** 通胀·虚币兽 */
export const INFLATOR_COST_MULT = 1.4;

/** 镜像·复制者 */
export const MIRROR_COPIER_STAT_RATIO = 1.0;
/** 诅咒碑 */
export const CURSE_MONOLITH_RANGE_COLS = 7;
/** 金身罗汉 */
export const GOLDEN_INVINCIBLE_DURATION_MS = 5000;
export const GOLDEN_INVINCIBLE_INTERVAL_MS = 15000;
/** 终极龙 */
export const ULTIMATE_DRAGON_REVIVE_MULT = 1.5;
export const ULTIMATE_DRAGON_MAX_DEATHS = 3;

export const UI_THEME = {
  canvasBg: 0x1a1410,
  parchment: 0xf4e4c8,
  ink: 0x2c1810,
  inkMuted: 0x6b4c3b,
  gold: 0xc9a227,
  cinnabar: 0xb83a2a,
  jade: 0x3d8b6e,
  border: 0x8b6914,
  cardBg: 0x2a1f18,
  cardStroke: 0xc9a227,
  debug: 0x7e57c2,
  hudBg: 0x1a1410,
  hudBorder: 0x8b6914,
  gridLine: 0x5a4a38,
  sealColumn: 0x5eb8cc,
  fundsGold: 0xc9a227,
  hpHero: 0x6abf69,
  hpEnemy: 0xe05555,
  charmed: 0xce93d8,
} as const;

// ========== 武器系统 ==========

export const WEAPON_QUALITY_COLORS: Record<string, number> = {
  white: 0xcccccc, green: 0x66bb6a, blue: 0x42a5f5, pink: 0xf06292, purple: 0xab47bc, red: 0xff5252, gold: 0xffd700,
  darkgold: 0xff6600, epic: 0xddddff, legendary: 0xff0044,
};

export const WEAPON_QUALITY_LABELS: Record<string, string> = {
  white: '白', green: '绿', blue: '蓝', pink: '粉', purple: '紫', red: '红', gold: '金',
  darkgold: '暗金', epic: '史诗', legendary: '传奇',
};

/** 物资箱掉落概率 */
export const SUPPLY_DROP_TABLE: { quality: string; chance: number }[] = [
  { quality: 'white', chance: 0.30 },
  { quality: 'green', chance: 0.25 },
  { quality: 'blue', chance: 0.18 },
  { quality: 'pink', chance: 0.12 },
  { quality: 'purple', chance: 0.08 },
  { quality: 'red', chance: 0.05 },
  { quality: 'gold', chance: 0.02 },
];

/** 空投掉落概率（保底红/金） */
export const AIRDROP_DROP_TABLE: { quality: string; chance: number }[] = [
  { quality: 'red', chance: 0.70 },
  { quality: 'gold', chance: 0.30 },
];

// ========== 迷宫模式 ==========

export const MAZE_COLS = 21;
export const MAZE_ROWS = 15;
export const MAZE_CELL = 36;
export const MAZE_W = MAZE_COLS * MAZE_CELL;
export const MAZE_H = MAZE_ROWS * MAZE_CELL;
export const MAZE_HUD_H = 56;
export const MAZE_HERO_VISION = 3;
export const MAZE_HERO_MAX_LIVES = 5;
export const MAZE_ENEMY_TOTAL_LIVES = 5;
export const MAZE_HERO_SPEED = 2.8; // cells per second
export const MAZE_ENEMY_SPEED = 2.2;
export const MAZE_MAX_ENEMIES = 15;
export const MAZE_AIRDROP_INTERVAL_MS = 30000;
export const MAZE_RESPAWN_INVINCIBLE_MS = 5000; // 3s→5s
export const MAZE_ATTACK_RANGE = 2; // default attack range in cells
export const MAZE_MINIMAP_CELL = 4;

export const ROLE_LABELS = {
  general: '将军',
  scholar: '文士',
  soldier: '士卒',
  strategist: '谋士',
  supplier: '后勤',
} as const;

export const ROLE_COLORS = {
  general: 0xc97a5a,
  scholar: 0x90caf9,
  soldier: 0xbcaaa4,
  strategist: 0xce93d8,
  supplier: 0xffd54f,
} as const;

export const ENEMY_COLORS: Record<string, number> = {
  bandit: 0xe57373,
  raider: 0xffb74d,
  armored: 0x8d6e63,
  swarm: 0xf06292,
  elite_guard: 0x9575cd,
  berserker: 0xff7043,
  shield_wall: 0x78909c,
  siege_ram: 0x6d4c41,
  assassin: 0x26a69a,
  plague_shaman: 0x558b2f,
  grappler: 0x455a64,
  linked_cavalry: 0x5c6bc0,
  death_detonator: 0xd84315,
  stealth_scout: 0x37474f,
  formation_blocker: 0x795548,
  agitator: 0x8e24aa,
  scavenger: 0xa1887f,
  hell_storm_cart: 0xff6f00,
  soul_binder: 0x6a1b9a,
  bronze_titan: 0x8d6e63,
  iron_pagoda: 0x546e7a,
  war_elephant: 0x4e342e,
  brutish_raider: 0xa1887f,
  wolf_runner: 0xff8a65,
  hornet_swarm: 0xffab91,
  dart_thrower: 0x4db6ac,
  toxic_witch: 0x689f38,
  rope_master: 0x607d8b,
  phantom_lancer: 0x263238,
  iron_chain_knight: 0x3949ab,
  ash_fanatic: 0xe64a19,
  siege_turtle: 0x6d4c41,
  rabble_monk: 0x9c27b0,
  bone_collector: 0x8d6e63,
  flame_chariot: 0xff9800,
  hex_sorcerer: 0x512da8,
  void_stalker: 0x00acc1,
  mirror_twin: 0xec407a,
  crimson_duke: 0xc62828,
  halo_captain: 0xffd54f,
  fund_reaver: 0xff6f00,
  necromancer: 0x4a148c,
  wrath_giant: 0xb71c1c,
  twin_shard: 0xf48fb1,
  iron_behemoth: 0x455a64,
  mirror_wraith: 0x7b1fa2,
  seal_eater: 0x6a1b9a,
  phantom_lord: 0x311b92,
  dread_warden: 0x4a148c,
  mimic_shade: 0x9575cd,
  ash_phoenix: 0xff5722,
  rift_grabber: 0xe91e63,
  void_devourer: 0x212121,
  coin_curse: 0xffc107,
  dimension_hopper: 0x00e676,
  skill_jammer: 0xff6d00,
  parasite: 0xe57373,
  tunnel_mole: 0x8d6e63,
  thorn_turtle: 0xffcc80,
  banner_bearer: 0x42a5f5,
  time_worm: 0x9c27b0,
  frenzy_shaman: 0xff7043,
  gold_devourer: 0xffc107,
  fund_sealer: 0x9e9e9e,
  bankrupt: 0xff5252,
  plague_god: 0x4caf50,
  nightmare: 0x7c4dff,
  decay_beast: 0x8bc34a,
  blood_curse: 0xe91e63,
  thunder_god: 0xffeb3b,
  void_gate: 0x7b1fa2,
  shadow_blade: 0x212121,
  web_spider: 0xb0bec5,
  dark_suppressor: 0x546e7a,
  void_spirit: 0x00bcd4,
  mirror_shield: 0x90a4ae,
  magnet_drake: 0x00acc1,
  mirror_phantom: 0xec407a,
  time_rewinder: 0xff9800,
  possessor: 0xab47bc,
  qin_shihuang: 0xffd700,
  jiu_ding: 0xb8860b,
  chi_you: 0x8b0000,
  death_reaper: 0x424242,
  time_freezer: 0x00bcd4,
  asura_king: 0xff6f00,
  blood_moon: 0xd32f2f,
  sun_crow: 0xffab00,
  flood_god: 0x29b6f6,
  mist_dragon: 0xb0bec5,
  static_beast: 0xffd54f,
  burn_demon: 0xff6d00,
  frost_imp: 0x81d4fa,
  curse_shaman: 0x6a1b9a,
  iron_guardian: 0x78909c,
  wall_builder: 0x8d6e63,
  inflator: 0xaed581,
  formation_sealer: 0xef5350,
  mirror_copier: 0xec407a,
  symbiote: 0x26c6da,
  curse_monolith: 0x7c4dff,
  splitter: 0xff5252,
  silence_monolith: 0x78909c,
  golden_arhat: 0xffd700,
  ultimate_dragon: 0xff1744,
};
