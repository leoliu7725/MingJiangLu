import type { HeroDef } from '../core/types.ts';
import { ROLE_LABELS } from '../core/constants.ts';
import { getHeroBattleStats } from '../core/heroStats.ts';

export const CATEGORY_LABELS = ROLE_LABELS;

export function getCategoryLabel(role: keyof typeof ROLE_LABELS): string {
  return ROLE_LABELS[role];
}

export function formatAllyCost(def: HeroDef): string {
  return `${def.baseDeployCost} 战费起`;
}

const UNIQUE_SKILL_LABELS: Record<string, string> = {
  tun_open_funds: '持续产战费',
  su_gourmet_charm: '放置美食魅惑',
  bian_poison: '剧毒持续伤害',
  zhang_trap: '埋设陷阱冻结',
  hua_heal: '治疗同行友军',
  li_push: '击退敌军',
  sun_mark: '破甲标记',
  zhao_strike: '突进刺杀',
  xiang_quake: '整行击退',
  li_drunken_storm: '五路醉剑',
  meng_fortify: '大幅自愈',
  daji_nine_tails: '群体魅惑毒伤',
};

export function getAllyDescription(def: HeroDef, level = 1): string {
  const c = def.combat;
  const stats = getHeroBattleStats(def, level);
  const parts: string[] = [];
  parts.push(`生命 ${stats.maxHp}`);
  if (c.blocks) parts.push('挡路');
  if (c.thornsPerSec) parts.push(`反伤 ${stats.thornsPerSec}/秒`);
  if (c.immuneToBite) parts.push('免疫啃食');
  if (stats.attack > 0) {
    parts.push(`攻击 ${stats.attack}/${c.attackIntervalMs / 1000}秒`);
  }
  if (stats.fundPerTick !== null) {
    parts.push(`产费 ${stats.fundPerTick}/次`);
  }
  if (stats.poisonDps !== null) {
    parts.push(`毒伤 ${stats.poisonDps}/秒`);
  }
  if (stats.healAmount !== null) {
    parts.push(`治疗 ${stats.healAmount}`);
  }
  if (stats.fortifyHeal !== null) {
    parts.push(`自愈 ${stats.fortifyHeal}`);
  }
  if (stats.trapDamage !== null) {
    parts.push(`陷阱 ${stats.trapDamage}伤`);
  }
  if (stats.defenseBreak !== null) {
    parts.push(`破甲 -${stats.defenseBreak}`);
  }
  const active = def.skills.find((s) => s.kind === 'active_interval' && s.unlockLevel === 1);
  if (active && UNIQUE_SKILL_LABELS[active.id]) {
    parts.push(UNIQUE_SKILL_LABELS[active.id]!);
  } else if (active) {
    parts.push(active.name);
  }
  return parts.join(' · ') || def.bio.slice(0, 40);
}
