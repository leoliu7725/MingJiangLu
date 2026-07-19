import type { StatusEffect } from './types.ts';
import { ENRAGE_SPEED_MULT } from './constants.ts';

/** 每升 1 级至少 +1（当 base>0），避免低数值英雄升级无变化 */
export function scaleByLevel(base: number, level: number, perLevel = 0.1): number {
  if (level <= 1 || base <= 0) return base;
  const step = Math.max(1, Math.round(base * perLevel));
  return base + (level - 1) * step;
}

export function effectiveDamage(raw: number, defense: number): number {
  return Math.max(1, raw - defense);
}

export function getEffectiveDefense(defense: number, statuses: StatusEffect[]): number {
  let d = defense;
  for (const s of statuses) {
    if (s.type === 'defenseBreak') d -= s.value;
  }
  return Math.max(0, d);
}

export function isFrozen(statuses: StatusEffect[]): boolean {
  return statuses.some((s) => s.type === 'frozen' && s.remainingMs > 0);
}

export function getEffectiveSpeed(baseSpeed: number, statuses: StatusEffect[]): number {
  if (isFrozen(statuses)) return 0;
  let speed = baseSpeed;
  for (const s of statuses) {
    if (s.type === 'slow') speed *= 1 - s.value / 100;
    if (s.type === 'charmed') speed *= 1;
  }
  return speed;
}

export function isCharmed(statuses: StatusEffect[]): boolean {
  return statuses.some((s) => s.type === 'charmed' && s.remainingMs > 0);
}

export function isBlind(statuses: StatusEffect[]): boolean {
  return statuses.some((s) => s.type === 'blind' && s.remainingMs > 0);
}

export function isAgitated(statuses: StatusEffect[]): boolean {
  return statuses.some((s) => s.type === 'agitated' && s.remainingMs > 0);
}

export function isEnraged(statuses: StatusEffect[]): boolean {
  return statuses.some((s) => s.type === 'enraged' && s.remainingMs > 0);
}

export function isSilenced(statuses: StatusEffect[]): boolean {
  return statuses.some((s) => s.type === 'silenced' && s.remainingMs > 0);
}

export function getEnrageDamageBonus(statuses: StatusEffect[]): number {
  for (const s of statuses) {
    if (s.type === 'enraged' && s.remainingMs > 0) return s.value;
  }
  return 0;
}

export function getEnemyEffectiveSpeed(
  baseSpeed: number,
  statuses: StatusEffect[],
  opts: { stealthActive?: boolean; slowImmune?: boolean } = {},
): number {
  const { stealthActive = false, slowImmune = false } = opts;
  if (isFrozen(statuses) && !stealthActive) return 0;
  let speed = baseSpeed;
  if (isEnraged(statuses)) speed *= ENRAGE_SPEED_MULT;
  if (!slowImmune && !stealthActive) {
    for (const s of statuses) {
      if (s.type === 'slow') speed *= 1 - s.value / 100;
    }
  }
  return speed;
}

export function applyStatus(
  statuses: StatusEffect[],
  type: StatusEffect['type'],
  value: number,
  durationMs: number,
): StatusEffect[] {
  const next = statuses.filter((s) => s.type !== type);
  next.push({ type, remainingMs: durationMs, value });
  return next;
}
