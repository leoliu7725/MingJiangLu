/**
 * 名将录 · 后端精算系统（不接入前端 UI）
 * 根据当前数据与战斗公式估算单位战力评分。
 */
import type { EnemyDef, HeroCombat, HeroDef } from '../core/types.ts';
import {
  POISON_DURATION_MS,
  SLOW_DURATION_MS,
  CHARM_DURATION_MS,
  FREEZE_DURATION_MS,
  MARK_DURATION_MS,
  ROWS,
  SEAL_DEVOUR_AMOUNT,
} from '../core/constants.ts';
import { gameData } from '../data/loadData.ts';
import {
  defenseBreakAmount,
  fortifyHealAmount,
  fundPerTick,
  getHeroBattleStats,
  healAmount,
  heroMaxHp,
  heroThornsPerSec,
  poisonDps,
  skillBonusDamage,
  trapBurstDamage,
  yueChargeDamage,
  huoChargeDamage,
  jingDaggerDamage,
} from '../core/heroStats.ts';

const REF_LEVEL = 1;
const AVG_ENEMY_DEF = 4;

const SKILL_DPS_IDS = [
  'guan_cleave',
  'hua_ambush',
  'bai_massacre',
  'zhao_strike',
  'xiang_quake',
  'li_drunken_storm',
];

export interface UnitRating {
  id: string;
  name: string;
  level: number;
  /** 原始战力分（未归一化） */
  rawPower: number;
  /** 0–100 相对评分 */
  rating: number;
  /** 每战费效率分（仅英雄） */
  efficiency?: number;
  breakdown: Record<string, number>;
}

export interface FactionSummary {
  count: number;
  avgRating: number;
  avgRawPower: number;
  totalRawPower: number;
  medianRating: number;
}

export interface ActuaryReport {
  generatedAt: string;
  referenceLevel: number;
  /** 满配单赵云战力（含龙胆+全屏），敌军 zhaoEquiv 的基准 */
  referenceZhaoPower: number;
  /** 单排赵云（无全屏覆盖倍率），敌军 zhaoEquiv 用此作「几只赵云」 */
  referenceZhaoSoloPower: number;
  /** 15 赵云集火当量（late game 参考） */
  referenceZhaoSquad15: number;
  heroes: UnitRating[];
  heroSummary: FactionSummary;
  enemies: UnitRating[];
  enemySummary: FactionSummary;
}

function effectiveDps(damagePerHit: number, intervalMs: number, defense = AVG_ENEMY_DEF): number {
  if (damagePerHit <= 0 || intervalMs <= 0) return 0;
  const hit = Math.max(1, damagePerHit - defense);
  return (hit * 1000) / intervalMs;
}

function skillDps(skillId: string, level: number, intervalMs: number): number {
  const dmg = skillBonusDamage(skillId, level);
  if (dmg <= 0 || intervalMs <= 0) return 0;
  return effectiveDps(dmg, intervalMs);
}

function heroHasInfiniteRange(c: HeroCombat): boolean {
  return !!(c.attackInfiniteRange || c.attackAllRows);
}

/** 射程因子：短手英雄会因射程不足而丢失输出窗口，长手则相反 */
function rangeFactor(rangeCols: number, infinite: boolean): number {
  if (infinite) return 1.15;
  if (rangeCols >= 4) return 1.1;
  if (rangeCols >= 2) return 1.0;
  // 射程1格放前排，面前常年有怪，丢失窗口有限，轻罚即可
  return 0.85;
}

function fundUtility(def: HeroDef, level: number): number {
  const skill = def.skills.find((s) => s.id === 'tun_open_funds');
  if (!skill?.intervalMs) return 0;
  let interval = skill.intervalMs;
  if (level >= 3 && def.skills.some((s) => s.id === 'tun_efficient')) interval *= 0.8;
  const perTick = fundPerTick(def, level);
  // 战费 = 额外英雄部署权，权重从 0.55 提升至 8.0
  return (perTick / interval) * 1000 * 8.0;
}

function poisonUtility(level: number, intervalMs: number): number {
  const dps = poisonDps(level);
  const totalPerCast = dps * (POISON_DURATION_MS / 1000);
  // 毒伤为真伤且无视护甲，权重从 0.85 提升至 2.0
  return (totalPerCast / intervalMs) * 1000 * 2.0;
}

function trapUtility(level: number, intervalMs: number): number {
  const burst = trapBurstDamage(level);
  // 冻结=完全封锁敌军输出+位移，价值从 12/秒提升至 30/秒
  const freezeVal = (FREEZE_DURATION_MS / 1000) * 30;
  return ((burst + freezeVal) / intervalMs) * 1000;
}

function healUtility(level: number, intervalMs: number): number {
  // 治疗延长英雄在场时间 = 变相输出，权重从 0.9 提升至 2.5
  return (healAmount(level) / intervalMs) * 1000 * 2.5;
}

function fortifyHealUtility(level: number, intervalMs: number): number {
  return (fortifyHealAmount(level) / intervalMs) * 1000 * 2.5;
}

function thornsUtility(def: HeroDef, level: number): number {
  const t = heroThornsPerSec(def, level);
  return t * 4 * 1.2;
}

function slowUtility(potency: number, cols: number, intervalMs: number, rowOnly = true): number {
  const scope = rowOnly ? 1 : 5;
  // 减速=延长敌军在火力下的时间，权重从 8 提升至 18
  const val = (potency / 100) * (SLOW_DURATION_MS / 1000) * cols * scope * 18;
  return (val / intervalMs) * 1000;
}

function charmUtility(def: HeroDef, level: number, intervalMs: number): number {
  let duration = CHARM_DURATION_MS + (level - 1) * 300;
  if (level >= 3 && def.skills.some((s) => s.id === 'su_feast')) duration += 2000;
  // 魅惑=敌军反向走路+受友军伤害，等效值从 70 提升至 160
  return ((160 * (duration / 6000)) / intervalMs) * 1000;
}

function pushUtility(level: number, intervalMs: number): number {
  const cols = 1.2 + (level - 1) * 0.05;
  // 击退=争取布阵时间+增加敌军路程，每格权重从 18 提升至 35
  return ((cols * 35) / intervalMs) * 1000;
}

function markUtility(level: number, intervalMs: number): number {
  const breakAmt = defenseBreakAmount(level);
  // 破甲=放大全队对所有目标的输出，倍率从 3.5 提升至 8
  return ((breakAmt * 8 * (MARK_DURATION_MS / 1000)) / intervalMs) * 1000;
}

function survivability(def: HeroDef, maxHp: number): number {
  const c = def.combat;
  if (c.blocks) return maxHp * 1.75;
  // 免疫啃食=可安心在后排输出，生存窗口更大
  if (c.immuneToBite) return maxHp * 0.55;
  // 无防护英雄放在后排通常不会立刻承伤
  return maxHp * 0.28;
}

function rateHero(def: HeroDef, level = REF_LEVEL): UnitRating {
  const stats = getHeroBattleStats(def, level);
  const c = def.combat;
  const breakdown: Record<string, number> = {};

  breakdown.survivability = survivability(def, stats.maxHp);

  const atkInterval =
    stats.attack > 0 && level >= 3 && def.id === 'qin_soldier' && c.attackDamage === 0
      ? 2000
      : c.attackIntervalMs;
  const rf = rangeFactor(c.attackRangeCols, heroHasInfiniteRange(c));
  breakdown.sustainedDps = effectiveDps(stats.attack, atkInterval) * 100 * rf;

  breakdown.skillDps = 0;
  for (const skill of def.skills) {
    if (skill.kind !== 'active_interval' || !skill.intervalMs) continue;
    // 技能射程因子：按技能实际射程覆盖，而非英雄普攻射程
    const skillRangeMap: Record<string, number> = {
      jing_dagger: 0.85,   // 前方1格，前排常年有怪
      huo_charge: 1.15,    // 全场最远敌人 → 无限射程等效
      zhao_strike: 1.15,   // 全屏
      yue_charge: 1.0,     // 前方3格 ≈ 标准
      guan_cleave: 0.85,   // 前方2格，AOE
      hua_ambush: 1.0,
      bai_massacre: 1.0,
      xiang_quake: 1.1,    // 整行
      xiang_cleave: 0.9,
      li_drunken_storm: 1.15, // 五路全屏
      zhou_fire: 1.0,      // 前方4格，火海AOE
    };
    const skillRf = skillRangeMap[skill.id] ?? rf;
    if (skill.id === 'yue_charge') {
      const dmg = yueChargeDamage(def, level);
      breakdown.skillDps += effectiveDps(dmg, skill.intervalMs) * 100 * skillRf;
    } else if (skill.id === 'huo_charge') {
      const dmg = huoChargeDamage(def, level);
      breakdown.skillDps += effectiveDps(dmg, skill.intervalMs) * 100 * skillRf;
    } else if (skill.id === 'jing_dagger') {
      const dmg = jingDaggerDamage(def, level);
      breakdown.skillDps += effectiveDps(dmg, skill.intervalMs) * 100 * skillRf;
    } else if (skill.id === 'zhou_fire') {
      // 火海特殊处理：每跳伤害 × 8 次 ÷ 技能间隔，约 50% 命中率
      const fireDmg = skillBonusDamage('zhou_fire', level);
      const ticksPerCast = 8; // 4000ms / 500ms
      const totalPerCast = fireDmg * ticksPerCast * 0.5;
      breakdown.skillDps += (totalPerCast / skill.intervalMs) * 1000 * 100;
    } else if (SKILL_DPS_IDS.includes(skill.id)) {
      breakdown.skillDps += skillDps(skill.id, level, skill.intervalMs) * 100 * skillRf;
    }
    switch (skill.id) {
      case 'tun_open_funds':
        breakdown.fundUtility = fundUtility(def, level);
        break;
      case 'bian_poison':
        breakdown.poisonUtility = poisonUtility(level, skill.intervalMs);
        break;
      case 'zhang_trap':
        breakdown.trapUtility = trapUtility(level, skill.intervalMs);
        break;
      case 'hua_heal':
        breakdown.healUtility = healUtility(level, skill.intervalMs);
        break;
      case 'meng_fortify':
        breakdown.fortifyHeal = fortifyHealUtility(level, skill.intervalMs);
        break;
      case 'zhuge_wind':
        breakdown.slowUtility = slowUtility(45 + (level - 1) * 2, 4, skill.intervalMs, true);
        break;
      case 'zhang_terror':
        breakdown.slowUtility = slowUtility(50 + (level - 1) * 2, 5, skill.intervalMs, true);
        break;
      case 'han_desperate':
        breakdown.slowUtility = slowUtility(35 + (level - 1) * 2, 4, skill.intervalMs, false);
        break;
      case 'su_gourmet_charm':
        breakdown.charmUtility = charmUtility(def, level, skill.intervalMs);
        break;
      case 'li_push':
        breakdown.pushUtility = pushUtility(level, skill.intervalMs);
        break;
      case 'sun_mark':
        breakdown.markUtility = markUtility(level, skill.intervalMs);
        break;
      case 'wei_shield':
        breakdown.shieldUtility = (heroMaxHp(def, level) * 0.25 / skill.intervalMs) * 1000 * 3.0;
        break;
      case 'diao_duel':
        // 连环计让两个敌人互殴 ≈ 双倍敌方输出反噬，价值从 85*1.1 提升至 160*1.5
        breakdown.charmUtility = ((160 * (5000 / 6000)) / skill.intervalMs) * 1000 * 1.5;
        break;
      case 'luban_turret':
        breakdown.turretUtility = ((35 * (1000 / 1500)) / skill.intervalMs) * 1000 * 1.2;
        break;
      default:
        break;
    }
  }

  if (stats.thornsPerSec) {
    breakdown.thornsUtility = thornsUtility(def, level);
  }

  if (heroHasInfiniteRange(c)) {
    const offensive = breakdown.sustainedDps + breakdown.skillDps;
    // 全屏索敌≠同时打5行；它增加索敌覆盖率但受限于单体攻速，×1.0 折合
    breakdown.globalCoverage = offensive * (ROWS - 1) * 0.25;
  }

  // 攻速加成：取普攻和技能中最短的攻击间隔
  let fastestInterval = c.attackDamage > 0 ? c.attackIntervalMs : Infinity;
  for (const skill of def.skills) {
    if (skill.kind === 'active_interval' && skill.intervalMs && skill.intervalMs < fastestInterval) {
      fastestInterval = skill.intervalMs;
    }
  }
  if (fastestInterval < Infinity && fastestInterval > 0) {
    breakdown.atkSpeedBonus = Math.round((1000 / fastestInterval) * 80);
  }

  const basePower = Object.values(breakdown).reduce((a, b) => a + b, 0);
  // 性价比加成：便宜的高战力英雄额外加权
  const eff = basePower / def.baseDeployCost;
  breakdown.costEfficiency = Math.round(eff * 3);
  const rawPower = basePower + breakdown.costEfficiency;
  const efficiency = rawPower / def.baseDeployCost;

  return {
    id: def.id,
    name: def.name,
    level,
    rawPower: round(rawPower),
    rating: 0,
    efficiency: round(efficiency * 10, 1),
    breakdown: mapRound(breakdown),
  };
}

/** 砸门实战威胁：破门 × 移速 × 体质量 */
function barrierBreachUtility(def: EnemyDef): number {
  const massFactor = Math.sqrt(def.maxHp / 350);
  return def.barrierDamage * def.speed * 88 * massFactor;
}

/** 穿线/绕路威胁：可跳过挡路直扑城门 */
function gateBypassUtility(def: EnemyDef): number {
  switch (def.mechanic) {
    case 'phase_stalker': {
      let v = 2600;
      if (def.immuneToKnockback) v += 380;
      if (def.maxHp >= 1500) v += 420;
      return v;
    }
    case 'dimension_hopper':
      return 1650;
    case 'seal_devourer':
      return SEAL_DEVOUR_AMOUNT * 42;
    case 'stealth_scout':
      return 720;
    case 'iron_juggernaut':
      return 580;
    case 'tunnel_mole':
      return 620;
    case 'parasite':
      return 550;
    case 'qin_shihuang':
      return 4000;
    case 'death_reaper':
      return 5000;
    case 'time_freezer':
      return 2000;
    case 'sun_crow':
      return 1500;
    default:
      return 0;
  }
}

function rateEnemy(def: EnemyDef, refZhaoPower: number): UnitRating {
  const breakdown: Record<string, number> = {};

  breakdown.durability = def.maxHp + def.defense * 22;
  breakdown.biteDps = def.damage * 100;
  breakdown.mobility = def.speed * 140;
  breakdown.barrierThreat = def.barrierDamage * 35;
  breakdown.barrierBreach = barrierBreachUtility(def);
  breakdown.gateBypass = gateBypassUtility(def);

  const mechanicThreat: Record<string, number> = {
    plague_shaman: 580,
    grappler: 480,
    linked_cavalry: 520,
    death_detonator: 500,
    stealth_scout: 540,
    formation_blocker: 600,
    agitator: 620,
    scavenger: 470,
    hell_storm: 560,
    soul_bind: 520,
    phase_stalker: 1100,
    twin_split: 600,
    blood_duke: 620,
    iron_halo: 680,
    fund_siphon: 700,
    grave_caller: 650,
    rage_colossus: 720,
    thorn_mirror: 740,
    iron_juggernaut: 780,
    seal_devourer: 710,
    void_mimic: 750,
    dread_warden: 690,
    phoenix_rebirth: 820,
    rift_grabber: 760,
    void_suppress: 800,
    coin_curse: 730,
    dimension_hopper: 770,
    skill_jammer: 750,
    parasite: 660,
    tunnel_mole: 580,
    thorn_turtle: 710,
    banner_bearer: 640,
    time_worm: 850,
    frenzy_shaman: 620,
    gold_devourer: 720,
    fund_sealer: 680,
    bankrupt: 560,
    plague_god: 900,
    nightmare: 780,
    decay_beast: 750,
    blood_curse: 700,
    thunder_god: 760,
    void_gate: 740,
    shadow_blade: 650,
    web_spider: 660,
    dark_suppressor: 820,
    void_spirit: 640,
    mirror_shield: 730,
    magnet_drake: 680,
    mirror_phantom: 880,
    time_rewinder: 910,
    possessor: 770,
    qin_shihuang: 5000,
    jiu_ding: 15000,
    chi_you: 8000,
    death_reaper: 12000,
    time_freezer: 13000,
    asura_king: 10000,
    blood_moon: 9000,
    sun_crow: 11000,
    flood_god: 720,
    mist_dragon: 780,
    static_beast: 640,
    burn_demon: 700,
    frost_imp: 740,
    curse_shaman: 760,
    iron_guardian: 700,
    wall_builder: 620,
    inflator: 750,
    formation_sealer: 680,
    mirror_copier: 5000,
    symbiote: 3000,
    curse_monolith: 6000,
    splitter: 4000,
    silence_monolith: 5000,
    golden_arhat: 4500,
    ultimate_dragon: 9000,
  };
  if (def.mechanic) {
    breakdown.mechanicSkill = mechanicThreat[def.mechanic] ?? 0;
  }

  const rawPower = Object.values(breakdown).reduce((a, b) => a + b, 0);
  breakdown.zhaoEquiv = refZhaoPower > 0 ? round(rawPower / refZhaoPower, 2) : 0;

  return {
    id: def.id,
    name: def.name,
    level: 1,
    rawPower: round(rawPower),
    rating: 0,
    breakdown: mapRound(breakdown),
  };
}

function normalizeRatings(units: UnitRating[]): void {
  const max = Math.max(...units.map((u) => u.rawPower), 1);
  for (const u of units) {
    u.rating = round((u.rawPower / max) * 100, 1);
  }
}

function summarize(units: UnitRating[]): FactionSummary {
  const ratings = units.map((u) => u.rating).sort((a, b) => a - b);
  const raws = units.map((u) => u.rawPower);
  const mid = Math.floor(ratings.length / 2);
  return {
    count: units.length,
    avgRating: round(ratings.reduce((a, b) => a + b, 0) / ratings.length, 1),
    avgRawPower: round(raws.reduce((a, b) => a + b, 0) / raws.length, 1),
    totalRawPower: round(raws.reduce((a, b) => a + b, 0), 1),
    medianRating: ratings.length % 2 ? ratings[mid]! : round((ratings[mid - 1]! + ratings[mid]!) / 2, 1),
  };
}

function round(n: number, d = 1): number {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

function mapRound(obj: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, round(v)]));
}

export function runActuary(level = REF_LEVEL): ActuaryReport {
  const heroes = Object.values(gameData.heroes)
    .map((h) => rateHero(h, level))
    .sort((a, b) => b.rawPower - a.rawPower);

  const zhaoRated = heroes.find((h) => h.id === 'zhao_yun') ?? rateHero(gameData.heroes.zhao_yun, level);
  const referenceZhaoPower = zhaoRated.rawPower;
  const referenceZhaoSoloPower = round(
    (zhaoRated.breakdown.survivability ?? 0)
    + (zhaoRated.breakdown.sustainedDps ?? 0)
    + (zhaoRated.breakdown.skillDps ?? 0),
    1,
  );
  const referenceZhaoSquad15 = round(referenceZhaoSoloPower * 15, 1);

  const enemies = Object.values(gameData.enemies)
    .map((e) => rateEnemy(e, referenceZhaoSoloPower))
    .sort((a, b) => b.rawPower - a.rawPower);

  normalizeRatings(heroes);
  normalizeRatings(enemies);

  return {
    generatedAt: new Date().toISOString(),
    referenceLevel: level,
    referenceZhaoPower,
    referenceZhaoSoloPower,
    referenceZhaoSquad15,
    heroes,
    heroSummary: summarize(heroes),
    enemies,
    enemySummary: summarize(enemies),
  };
}

export function formatActuaryReport(report: ActuaryReport): string {
  const lines: string[] = [];
  lines.push(`=== 名将录精算报告 Lv.${report.referenceLevel} ===`);
  lines.push(`生成时间: ${report.generatedAt}`);
  lines.push(`基准：满配赵云 ${report.referenceZhaoPower} | 单排赵云 ${report.referenceZhaoSoloPower} | 15赵云 ${report.referenceZhaoSquad15}`);
  lines.push('');
  lines.push('【英雄方】战力排名（含效率分 = 每战费产出）');
  lines.push(`总战力 ${report.heroSummary.totalRawPower} | 平均 ${report.heroSummary.avgRating} | 中位 ${report.heroSummary.medianRating}`);
  let rank = 1;
  for (const h of report.heroes) {
    const eff = h.efficiency !== undefined ? ` 效率${h.efficiency}` : '';
    lines.push(
      `  ${String(rank++).padStart(2)}. ${h.name.padEnd(5)} 战力${String(h.rawPower).padStart(7)}${eff}  [${formatBreakdown(h.breakdown)}]`,
    );
  }
  lines.push('');
  lines.push('【敌军方】威胁排名（含≈赵云当量 zhaoEquiv）');
  lines.push(`总威胁 ${report.enemySummary.totalRawPower}`);
  rank = 1;
  for (const e of report.enemies) {
    const equiv = e.breakdown.zhaoEquiv ?? 0;
    lines.push(
      `  ${String(rank++).padStart(2)}. ${e.name.padEnd(7)} 威胁 ${String(e.rawPower).padStart(7)}  ≈${equiv}赵云  [${formatBreakdown(e.breakdown, ['zhaoEquiv'])}]`,
    );
  }
  return lines.join('\n');
}

function formatBreakdown(b: Record<string, number>, omit: string[] = []): string {
  return Object.entries(b)
    .filter(([k, v]) => v > 0 && !omit.includes(k))
    .map(([k, v]) => `${k}:${v}`)
    .join(', ');
}
