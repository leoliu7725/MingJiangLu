import type { HeroDef } from './types.ts';
import { scaleByLevel } from './combat.ts';

export const HP_PER_LEVEL = 0.15;
export const ATK_PER_LEVEL = 0.11;

const SKILL_DAMAGE_RATE: Record<string, number> = {
  guan_cleave: 0.11,
  hua_ambush: 0.11,
  bai_massacre: 0.13,
  zhao_strike: 0.11,
  xiang_cleave: 0.11,
  xiang_quake: 0.12,
  li_drunken_storm: 0.13,
  zhou_fire: 0.12,
};

const SKILL_DAMAGE_BASE: Record<string, number> = {
  guan_cleave: 48,
  hua_ambush: 55,
  bai_massacre: 95,
  zhao_strike: 90,
  xiang_cleave: 42,
  xiang_quake: 65,
  li_drunken_storm: 52,
  zhou_fire: 28,
};

export function hasQinVolley(def: HeroDef, level: number): boolean {
  return level >= 3 && def.skills.some((s) => s.id === 'qin_volley');
}

export function heroMaxHp(def: HeroDef, level: number): number {
  return scaleByLevel(def.maxHp, level, HP_PER_LEVEL);
}

function yueMoraleMul(def: HeroDef, level: number): number {
  if (level >= 3 && def.skills.some((s) => s.id === 'yue_morale')) return 1.28;
  return 1;
}

export function heroAttackDamage(def: HeroDef, level: number): number {
  const c = def.combat;
  let dmg: number;
  if (hasQinVolley(def, level) && c.attackDamage === 0) {
    dmg = scaleByLevel(20, level, ATK_PER_LEVEL);
  } else {
    dmg = scaleByLevel(c.attackDamage, level, ATK_PER_LEVEL);
  }
  return Math.round(dmg * yueMoraleMul(def, level));
}

export function yueChargeDamage(def: HeroDef, level: number): number {
  return Math.round(heroAttackDamage(def, level) * 1.3);
}

export function huoChargeDamage(def: HeroDef, level: number): number {
  return Math.round(heroAttackDamage(def, level) * 0.8);
}

export function jingDaggerDamage(def: HeroDef, level: number): number {
  return Math.round(heroAttackDamage(def, level) * 2.5);
}

export function weiShieldAmount(def: HeroDef, level: number): number {
  return Math.round(heroMaxHp(def, level) * 0.25);
}

export function diaoDuelCharmMs(level: number): number {
  return 5000 + (level - 1) * 350;
}

export function lubanTurretAttack(level: number): number {
  return scaleByLevel(35, level, 0.11);
}

export function lubanTurretRange(level: number): number {
  return 3 + (level >= 5 ? 2 : 0);
}

export function shenFundAmount(def: HeroDef, level: number): number {
  let amt = 18 + (level - 1) * 6;
  if (level >= 3 && def.skills.some((s) => s.id === 'shen_boost')) amt += 15;
  return amt;
}

export function panGuStatMult(level: number): number {
  // 融合模式下每级+5%全属性
  return 1 + (level - 1) * 0.05;
}

export function skillBonusDamage(skillId: string, level: number): number {
  const base = SKILL_DAMAGE_BASE[skillId];
  if (!base) return 0;
  return scaleByLevel(base, level, SKILL_DAMAGE_RATE[skillId] ?? 0.11);
}

export function poisonDps(level: number): number {
  return scaleByLevel(16, level, 0.12);
}

export function trapBurstDamage(level: number): number {
  return scaleByLevel(80, level, 0.13);
}

export function heroThornsPerSec(def: HeroDef, level: number): number {
  const base = def.combat.thornsPerSec ?? 0;
  if (base <= 0) return 0;
  let val = scaleByLevel(base, level, 0.12);
  if (level >= 3 && def.skills.some((s) => s.id === 'lian_stand')) val = Math.round(val * 1.35);
  return val;
}

export function healAmount(level: number): number {
  return scaleByLevel(95, level, 0.13);
}

/** 蒙恬「长城固守」专用，远高于华佗单体治疗 */
export function fortifyHealAmount(level: number): number {
  return scaleByLevel(120, level, 0.14);
}

export function defenseBreakAmount(level: number): number {
  return 7 + (level - 1) * 1.5;
}

export function pushCols(level: number): number {
  return 1.35 + (level - 1) * 0.06;
}

export function slowPotency(base: number, level: number): number {
  return base + (level - 1) * 2.5;
}

export function fundPerTick(def: HeroDef, level: number): number {
  let amount = 18 + (level - 1) * 3;
  if (level >= 3 && def.skills.some((s) => s.id === 'tun_efficient')) amount += 8;
  return amount;
}

export function charmDurationMs(def: HeroDef, level: number, baseMs: number): number {
  let ms = baseMs + (level - 1) * 350;
  if (level >= 3 && def.skills.some((s) => s.id === 'su_feast')) ms += 2500;
  return ms;
}

export interface HeroBattleStats {
  maxHp: number;
  attack: number;
  fundPerTick: number | null;
  skillDamage: Record<string, number>;
  poisonDps: number | null;
  thornsPerSec: number | null;
  healAmount: number | null;
  fortifyHeal: number | null;
  trapDamage: number | null;
  defenseBreak: number | null;
}

export function getHeroBattleStats(def: HeroDef, level: number): HeroBattleStats {
  const skillDamage: Record<string, number> = {};
  for (const skill of def.skills) {
    if (skill.id === 'yue_charge') {
      skillDamage[skill.id] = yueChargeDamage(def, level);
    } else if (skill.id === 'huo_charge') {
      skillDamage[skill.id] = huoChargeDamage(def, level);
    } else if (skill.id === 'jing_dagger') {
      skillDamage[skill.id] = jingDaggerDamage(def, level);
    } else if (skill.kind === 'active_interval' && SKILL_DAMAGE_BASE[skill.id]) {
      skillDamage[skill.id] = skillBonusDamage(skill.id, level);
    }
  }

  return {
    maxHp: heroMaxHp(def, level),
    attack: heroAttackDamage(def, level),
    fundPerTick: def.skills.some((s) => s.id === 'tun_open_funds') ? fundPerTick(def, level) : null,
    skillDamage,
    poisonDps: def.skills.some((s) => s.id === 'bian_poison') ? poisonDps(level) : null,
    thornsPerSec: heroThornsPerSec(def, level) || null,
    healAmount: def.skills.some((s) => s.id === 'hua_heal') ? healAmount(level) : null,
    fortifyHeal: def.skills.some((s) => s.id === 'meng_fortify') ? fortifyHealAmount(level) : null,
    trapDamage: def.skills.some((s) => s.id === 'zhang_trap') ? trapBurstDamage(level) : null,
    defenseBreak: def.skills.some((s) => s.id === 'sun_mark') ? defenseBreakAmount(level) : null,
  };
}

export function formatStatDelta(before: number, after: number, label: string): string | null {
  const delta = after - before;
  if (delta <= 0) return null;
  return `${label}+${delta}`;
}

export function formatUpgradePreview(def: HeroDef, level: number): string {
  if (level >= 10) return '';
  const cur = getHeroBattleStats(def, level);
  const next = getHeroBattleStats(def, level + 1);
  const parts: string[] = [];
  const hp = formatStatDelta(cur.maxHp, next.maxHp, '生命');
  if (hp) parts.push(hp);
  const atk = formatStatDelta(cur.attack, next.attack, '攻击');
  if (atk) parts.push(atk);
  if (cur.fundPerTick !== null && next.fundPerTick !== null) {
    const fund = formatStatDelta(cur.fundPerTick, next.fundPerTick, '产费');
    if (fund) parts.push(fund);
  }
  for (const skillId of Object.keys(cur.skillDamage)) {
    const bonus = formatStatDelta(cur.skillDamage[skillId]!, next.skillDamage[skillId]!, '技能伤');
    if (bonus) parts.push(bonus);
  }
  if (cur.poisonDps !== null && next.poisonDps !== null) {
    const p = formatStatDelta(cur.poisonDps, next.poisonDps, '毒伤');
    if (p) parts.push(p);
  }
  if (cur.thornsPerSec !== null && next.thornsPerSec !== null) {
    const t = formatStatDelta(cur.thornsPerSec, next.thornsPerSec, '反伤');
    if (t) parts.push(t);
  }
  if (cur.healAmount !== null && next.healAmount !== null) {
    const h = formatStatDelta(cur.healAmount, next.healAmount, '治疗');
    if (h) parts.push(h);
  }
  if (cur.fortifyHeal !== null && next.fortifyHeal !== null) {
    const f = formatStatDelta(cur.fortifyHeal, next.fortifyHeal, '自愈');
    if (f) parts.push(f);
  }
  if (cur.trapDamage !== null && next.trapDamage !== null) {
    const tr = formatStatDelta(cur.trapDamage, next.trapDamage, '陷阱');
    if (tr) parts.push(tr);
  }
  if (cur.defenseBreak !== null && next.defenseBreak !== null) {
    const m = formatStatDelta(cur.defenseBreak, next.defenseBreak, '破甲');
    if (m) parts.push(m);
  }
  return parts.length > 0 ? `升级后：${parts.join(' · ')}` : '';
}
