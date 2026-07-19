import type {
  BattleState, EnemyMechanic, EnemyUnit, GameData, HeroDef, HeroUnit, SkillDef, WaveConfig,
} from '../core/types.ts';
import {
  AGITATOR_CHANCE,
  AGITATOR_DURATION_MS,
  BLIND_DURATION_MS,
  CHARM_DURATION_MS,
  COLS,
  ROWS,
  CELL_H,
  CELL_W,
  GRID_W,
  MIRROR_COLS,
  GRID_H,
  DEATH_DETONATOR_DAMAGE,
  DEATH_MARKER_MS,
  ENRAGE_DMG_BONUS,
  ENRAGE_DURATION_MS,
  FORMATION_BLOCKER_DEF_BONUS,
  FORMATION_BLOCKER_SHIELD_COLS,
  FORMATION_BLOCKER_SHIELD_MULT,
  GRAPPLER_DRAG_MS,
  GRAPPLER_INTERVAL_MS,
  LINKED_DEF_BONUS,
  LINKED_DAMAGE_SHARE,
  LOGIC_DT_MS,
  MAX_SCAVENGER_STACKS,
  NATURAL_FUNDS_AMOUNT,
  NATURAL_FUNDS_INTERVAL_MS,
  PLAGUE_DPS,
  PLAGUE_HAZARD_MS,
  PLAGUE_HEAL_PER_SEC,
  POISON_DURATION_MS,
  SCAVENGER_STACK_DMG,
  SCAVENGER_STACK_HP,
  SLOW_DURATION_MS,
  FREEZE_DURATION_MS,
  MARK_DURATION_MS,
  HELL_STORM_DAMAGE,
  HELL_STORM_INTERVAL_MS,
  SOUL_BIND_DURATION_MS,
  SOUL_BIND_IMMUNE_DURATION_MS,
  PHASE_STALKER_INTERVAL_MS,
  PHASE_STALKER_JUMP_COLS,
  ZHAO_STRIKE_COLUMN_SPLASH_RATIO,
  BLOOD_DUKE_LIFESTEAL,
  IRON_HALO_RANGE_COLS,
  IRON_HALO_DAMAGE_MULT,
  FUND_SIPHON_AMOUNT,
  FUND_SIPHON_TRIGGER_COL,
  GRAVE_CALLER_INTERVAL_MS,
  RAGE_COLOSSUS_THRESHOLD,
  RAGE_COLOSSUS_DMG_BONUS,
  RAGE_COLOSSUS_SPEED_MULT,
  TWIN_SPLIT_COUNT,
  TWIN_SPLIT_HP_RATIO,
  FIRST_WAVE_GRACE_MS,
  STEALTH_REVEAL_COL,
  THORN_MIRROR_RATIO,
  SEAL_DEVOUR_AMOUNT,
  SEAL_DEVOUR_TRIGGER_COL,
  DREAD_WARDEN_INTERVAL_MS,
  DREAD_WARDEN_SILENCE_MS,
  VOID_MIMIC_HP_RATIO,
  PHOENIX_REVIVE_HP,
  PHOENIX_SPEED_MULT,
  PHOENIX_DMG_BONUS,
  RIFT_GRABBER_INTERVAL_MS,
  RIFT_GRABBER_RANGE_COLS,
  VOID_SUPPRESS_RANGE_COLS,
  VOID_SUPPRESS_MULT,
  COIN_CURSE_RATIO,
  COIN_CURSE_MIN,
  DIMENSION_HOP_INTERVAL_MS,
  SKILL_JAMMER_TRIGGER_COL,
  SKILL_JAM_ADD_MS,
  ZHOU_FIRE_DURATION_MS,
  ZHOU_FIRE_TICK_MS,
  DIAO_SPREAD_CHARM_MS,
  DIAO_SPREAD_RANGE_COLS,
  LUBAN_TURRET_HP,
  LUBAN_TURRET_INTERVAL_MS,
  LUBAN_MAX_TURRETS,
  PARASITE_DRAIN_RATIO,
  PARASITE_DRAIN_INTERVAL_MS,
  TUNNEL_BURROW_INTERVAL_MS,
  TUNNEL_BURROW_DURATION_MS,
  TURTLE_THORNS_AURA_RATIO,
  TURTLE_THORNS_AURA_COLS,
  BANNER_FLAG_HP,
  BANNER_SPAWN_INTERVAL_MS,
  BANNER_MAX_FLAGS,
  TIME_WORM_CD_MULT,
  TIME_WORM_SPEED_DEBUFF,
  TIME_WORM_DEATH_BONUS_CD,
  TIME_WORM_DEATH_BONUS_MS,
  FRENZY_SPEED_BONUS,
  FRENZY_ATK_SPEED_BONUS,
  FRENZY_DEATH_PENALTY,
  GOLD_DEVOUR_INTERVAL_MS,
  GOLD_DEVOUR_RATIO,
  BANKRUPT_RATIO,
  PLAGUE_GOD_BONUS_MS,
  NIGHTMARE_HP_DMG_RATIO,
  DECAY_HP_REDUCTION,
  BLOOD_CURSE_DURATION_MS,
  THUNDER_INTERVAL_MS,
  THUNDER_HP_RATIO,
  VOID_GATE_INTERVAL_MS,
  SHADOW_BLADE_REVEAL_COL,
  WEB_INTERVAL_MS,
  WEB_DURATION_MS,
  DARK_RANGE_REDUCTION,
  VOID_IMMUNE_RANGE,
  MIRROR_REFLECT_RATIO,
  MAGNET_INTERVAL_MS,
  MAGNET_PULL_COLS,
  MIRROR_PHANTOM_STAT_RATIO,
  TIME_REWIND_LEVELS,
  TIME_REWIND_DURATION_MS,
  POSSESS_DURATION_MS,
  FLOOD_INTERVAL_MS,
  STATIC_INTERVAL_MS,
  STATIC_MISS_CHANCE,
  STATIC_DURATION_MS,
  BURN_DPS_PER_STACK,
  MAX_BURN_STACKS,
  FROST_INTERVAL_MS,
  FROST_SPEED_PENALTY,
  MAX_FROST_STACKS,
  CURSE_INTERVAL_MS,
  CURSE_DURATION_MS,
  GUARDIAN_SHIELD_INTERVAL_MS,
  GUARDIAN_SHIELD_HP_RATIO,
  WALL_HP,
  WALL_BUILD_COL,
  INFLATOR_COST_MULT,
  MIRROR_COPIER_STAT_RATIO,
  GOLDEN_INVINCIBLE_DURATION_MS,
  GOLDEN_INVINCIBLE_INTERVAL_MS,
  ULTIMATE_DRAGON_REVIVE_MULT,
  ULTIMATE_DRAGON_MAX_DEATHS,
} from '../core/constants.ts';
import { deployCost, isFusionMode, getGameMode } from '../app/progress.ts';
import { generateEndlessWaves } from './SpecialModes.ts';
import { getHellScale, HELL_STARTING_FUNDS_MULT, levelOrderFromId } from '../core/hellScaling.ts';
import { createEmptyGrid, canPlaceHero, getCell } from '../core/grid.ts';
import {
  applyStatus,
  effectiveDamage,
  getEffectiveDefense,
  getEnemyEffectiveSpeed,
  getEnrageDamageBonus,
  isAgitated,
  isBlind,
  isCharmed,
  isFrozen,
  isSilenced,
} from '../core/combat.ts';
import {
  charmDurationMs,
  defenseBreakAmount,
  fundPerTick,
  fortifyHealAmount,
  hasQinVolley,
  healAmount,
  heroAttackDamage,
  heroMaxHp,
  heroThornsPerSec,
  poisonDps,
  pushCols,
  skillBonusDamage,
  slowPotency,
  trapBurstDamage,
  huoChargeDamage,
  jingDaggerDamage,
  weiShieldAmount,
  diaoDuelCharmMs,
  lubanTurretAttack,
  lubanTurretRange,
} from '../core/heroStats.ts';

let configRef: GameData;

export function initSimulation(config: GameData): void {
  configRef = config;
}

export function createBattleState(
  config: GameData,
  levelId: string,
  squadHeroIds: string[],
  heroLevels: Record<string, number>,
): BattleState {
  configRef = config;
  const level = config.levels[levelId];
  if (!level) throw new Error(`Unknown level: ${levelId}`);

  const skillCooldowns: Record<string, number> = {};
  for (const heroId of squadHeroIds) {
    const def = config.heroes[heroId];
    if (!def) continue;
    const lv = heroLevels[heroId] ?? 1;
    for (const skill of def.skills) {
      if (skill.kind === 'active_interval' && skill.unlockLevel <= lv && skill.intervalMs) {
        skillCooldowns[skill.id] = skill.intervalMs * 0.5;
      }
    }
  }

  const cols = (getGameMode() === 'mirror' || getGameMode() === 'mirror_debug') ? MIRROR_COLS : COLS;
  return {
    mode: 'pve',
    phase: 'playing',
    elapsedMs: 0,
    durationMs: level.durationMs,
    levelId: level.id,
    levelName: level.name,
    squadHeroIds,
    heroLevels,
    battleFunds: Math.floor(level.startingBattleFunds * HELL_STARTING_FUNDS_MULT),
    naturalFundsLeftMs: NATURAL_FUNDS_INTERVAL_MS,
    grid: createEmptyGrid(cols),
    heroes: [],
    enemies: [],
    hazards: [],
    deathMarkers: [],
    dishes: [],
    traps: [],
    barrier: {
      sealHp: level.barrier.sealHp,
      maxSealHp: level.barrier.sealHp,
      barriersLeft: level.barrier.barriersLeft,
    },
    waves: (getGameMode() === 'mirror' || getGameMode() === 'mirror_debug') ? [] : applyFirstWaveGrace(config.waves[level.waveSetId] ?? []),
    waveIndex: 0,
    spawnQueue: [],
    allWavesTriggered: false,
    selectedHeroDefId: null,
    fusionTarget: null,
    floatingTexts: [],
    turrets: [],
    flags: [],
    nextUid: 1,
    timeWormDeathBonusMs: 0,
    healLocked: false,
    rangeReduction: 0,
    levelDebuffMs: 0,
    fundSealerAlive: false,
    mistActive: false,
    costInflated: false,
    walls: [],
    curseReversed: false,
    skillsLocked: false,
    minions: [],
    shovelMode: false,
  };
}

function uid(state: BattleState): string {
  return `u${state.nextUid++}`;
}

function heroDef(id: string): HeroDef {
  const d = configRef.heroes[id];
  if (!d) throw new Error(`Unknown hero: ${id}`);
  return d;
}

function enemyDef(id: string) {
  const d = configRef.enemies[id];
  if (!d) throw new Error(`Unknown enemy: ${id}`);
  return d;
}

function enemyMechanicType(enemy: EnemyUnit): EnemyMechanic | undefined {
  return enemyDef(enemy.defId).mechanic;
}

function enemyHasMechanic(enemy: EnemyUnit, mechanic: EnemyMechanic): boolean {
  return enemyMechanicType(enemy) === mechanic;
}

function enemyImmuneToKnockback(enemy: EnemyUnit): boolean {
  const def = enemyDef(enemy.defId);
  if (def.immuneToKnockback) return true;
  return enemyHasMechanic(enemy, 'iron_juggernaut');
}

function enemyCcImmune(enemy: EnemyUnit): boolean {
  return enemyHasMechanic(enemy, 'iron_juggernaut');
}

function floatText(
  state: BattleState,
  x: number,
  y: number,
  text: string,
  color = 0xffffff,
  ms = 1000,
): void {
  state.floatingTexts.push({ id: uid(state), x, y, text, color, remainingMs: ms });
}

function unlockedSkills(def: HeroDef, level: number): SkillDef[] {
  return def.skills.filter((s) => s.unlockLevel <= level);
}

function dishInterval(def: HeroDef, level: number): number {
  const skill = def.skills.find((s) => s.id === 'su_gourmet_charm');
  let ms = skill?.intervalMs ?? 10000;
  if (level >= 3 && def.skills.some((s) => s.id === 'su_feast')) ms *= 0.8;
  return ms;
}

function charmDuration(def: HeroDef, level: number): number {
  return charmDurationMs(def, level, CHARM_DURATION_MS);
}

function fundProduceInterval(def: HeroDef, level: number): number {
  const skill = def.skills.find((s) => s.id === 'tun_open_funds');
  let ms = skill?.intervalMs ?? 10000;
  if (level >= 3 && def.skills.some((s) => s.id === 'tun_efficient')) ms *= 0.8;
  return ms;
}

function fundProduceAmount(def: HeroDef, level: number): number {
  return fundPerTick(def, level);
}

/** 保证开局至少有 FIRST_WAVE_GRACE_MS 的发展时间，后续波次同比顺延 */
function applyFirstWaveGrace(waves: WaveConfig[]): WaveConfig[] {
  if (waves.length === 0) return waves;
  const firstAt = waves[0]!.triggerAtMs;
  if (firstAt >= FIRST_WAVE_GRACE_MS) return waves;
  const shift = FIRST_WAVE_GRACE_MS - firstAt;
  return waves.map((w) => ({ ...w, triggerAtMs: w.triggerAtMs + shift }));
}

function processNaturalFunds(state: BattleState, dt: number): void {
  state.naturalFundsLeftMs -= dt;
  while (state.naturalFundsLeftMs <= 0) {
    state.battleFunds += NATURAL_FUNDS_AMOUNT;
    floatText(state, 40, 36, `+${NATURAL_FUNDS_AMOUNT}战费`, 0xc9a227, 800);
    state.naturalFundsLeftMs += NATURAL_FUNDS_INTERVAL_MS;
  }
}

function processWaves(state: BattleState): void {
  while (state.waveIndex < state.waves.length) {
    const wave = state.waves[state.waveIndex]!;
    if (state.elapsedMs < wave.triggerAtMs) break;
    for (const spawn of wave.spawns) {
      for (let i = 0; i < spawn.count; i++) {
        state.spawnQueue.push({
          enemyId: spawn.enemyId,
          row: spawn.row,
          atMs: state.elapsedMs + i * spawn.intervalMs,
        });
      }
    }
    state.waveIndex++;
  }
  if (state.waveIndex >= state.waves.length) {
    // 无尽模式：自动生成下一批波次
    if (getGameMode() === 'endless') {
      const newWaves = generateEndlessWaves(Math.floor(state.waveIndex / 1) + 1);
      state.waves = state.waves.concat(newWaves);
    } else {
      state.allWavesTriggered = true;
    }
  }
}

function processSpawnQueue(state: BattleState): void {
  const ready = state.spawnQueue.filter((s) => s.atMs <= state.elapsedMs);
  state.spawnQueue = state.spawnQueue.filter((s) => s.atMs > state.elapsedMs);
  for (const s of ready) {
    const enemy = createEnemyUnit(state, s.enemyId, s.row);
    state.enemies.push(enemy);
    linkCavalryPartner(state, enemy);
  }
}

function createEnemyUnit(state: BattleState, defId: string, row: number): EnemyUnit {
  const def = enemyDef(defId);
  const scale = getHellScale(levelOrderFromId(state.levelId));
  let maxHp = Math.round(def.maxHp * scale.hp);
  let defense = Math.round(def.defense * scale.defense);
  let damage = Math.round(def.damage * scale.damage);
  let speed = +(def.speed * scale.speed).toFixed(2);
  let barrierDamage = Math.max(1, Math.round(def.barrierDamage * scale.barrier));
  // 融合模式：敌军极大增强（HP×3, 伤害×2, 护甲×2, 移速×1.3）
  if (isFusionMode()) {
    maxHp = Math.round(maxHp * 3);
    defense = Math.round(defense * 2);
    damage = Math.round(damage * 2);
    speed = +(speed * 1.3).toFixed(2);
    barrierDamage = Math.round(barrierDamage * 1.5);
  }

  const skillCooldowns: Record<string, number> = {};
  if (def.mechanic === 'grappler') skillCooldowns.grappler = GRAPPLER_INTERVAL_MS * 0.5;
  if (def.mechanic === 'hell_storm') skillCooldowns.hell_storm = HELL_STORM_INTERVAL_MS * 0.6;
  if (def.mechanic === 'phase_stalker') skillCooldowns.phase_stalker = PHASE_STALKER_INTERVAL_MS * 0.4;
  if (def.mechanic === 'grave_caller') skillCooldowns.grave_caller = GRAVE_CALLER_INTERVAL_MS * 0.5;
  if (def.mechanic === 'dread_warden') skillCooldowns.dread_warden = DREAD_WARDEN_INTERVAL_MS * 0.5;
  if (def.mechanic === 'rift_grabber') skillCooldowns.rift_grabber = RIFT_GRABBER_INTERVAL_MS * 0.5;
  if (def.mechanic === 'dimension_hopper') skillCooldowns.dimension_hopper = DIMENSION_HOP_INTERVAL_MS * 0.35;

  return {
    uid: uid(state),
    defId,
    row,
    x: COLS * CELL_W,
    hp: maxHp,
    maxHp,
    defense,
    speed,
    damage,
    barrierDamage,
    statuses: [],
    mechanic: {
      stealth: def.mechanic === 'stealth_scout' || def.mechanic === 'shadow_blade' ? true : undefined,
      scavengerStacks: 0,
      linkPartnerId: null,
    },
    skillCooldowns,
    attackingHeroId: null,
    attackingEnemyId: null,
  };
}

function enemySlowImmune(enemy: EnemyUnit): boolean {
  return enemyHasMechanic(enemy, 'hell_storm') || isStealthed(enemy) || enemyCcImmune(enemy);
}

function enemySpeedOpts(enemy: EnemyUnit) {
  return { stealthActive: isStealthed(enemy), slowImmune: enemySlowImmune(enemy) };
}

function isStealthed(enemy: EnemyUnit): boolean {
  return enemyHasMechanic(enemy, 'stealth_scout') && !!enemy.mechanic.stealth;
}

function linkCavalryPartner(state: BattleState, newcomer: EnemyUnit): void {
  if (!enemyHasMechanic(newcomer, 'linked_cavalry')) return;
  let best: EnemyUnit | null = null;
  let bestDist = CELL_W * 4;
  for (const other of state.enemies) {
    if (other.uid === newcomer.uid) continue;
    if (!enemyHasMechanic(other, 'linked_cavalry')) continue;
    if (other.mechanic.linkPartnerId) continue;
    if (Math.abs(other.row - newcomer.row) !== 1) continue;
    const dist = Math.abs(other.x - newcomer.x);
    if (dist < bestDist) {
      bestDist = dist;
      best = other;
    }
  }
  if (best) {
    newcomer.mechanic.linkPartnerId = best.uid;
    best.mechanic.linkPartnerId = newcomer.uid;
  }
}

function getLinkedDefense(enemy: EnemyUnit, state: BattleState): number {
  let def = enemy.defense;
  if (enemy.mechanic.linkPartnerId) {
    const partner = state.enemies.find((e) => e.uid === enemy.mechanic.linkPartnerId);
    if (partner) def += LINKED_DEF_BONUS;
  }
  return getEffectiveDefense(def, enemy.statuses);
}

function getShieldMultiplier(state: BattleState, target: EnemyUnit): number {
  let mult = 1;
  for (const blocker of state.enemies) {
    if (!enemyHasMechanic(blocker, 'formation_blocker') || !blocker.mechanic.stationed) continue;
    if (blocker.row !== target.row) continue;
    if (target.x > blocker.x && target.x - blocker.x <= CELL_W * FORMATION_BLOCKER_SHIELD_COLS) {
      mult *= FORMATION_BLOCKER_SHIELD_MULT;
    }
  }
  for (const halo of state.enemies) {
    if (!enemyHasMechanic(halo, 'iron_halo')) continue;
    if (halo.row !== target.row) continue;
    if (target.uid === halo.uid) continue;
    if (target.x > halo.x && target.x - halo.x <= CELL_W * IRON_HALO_RANGE_COLS) {
      mult *= IRON_HALO_DAMAGE_MULT;
    }
  }
  return mult;
}

function getEnemyBiteDamage(enemy: EnemyUnit): number {
  let dmg = enemy.damage + getEnrageDamageBonus(enemy.statuses);
  if (enemy.mechanic.frenzied) dmg = Math.round(dmg * (1 + FRENZY_ATK_SPEED_BONUS));
  return dmg;
}

// 梦魇·噬魂妖：啃咬=目标最大HP 8%真伤（覆盖普通咬伤）
function getNightmareBite(enemy: EnemyUnit, hero: HeroUnit): number {
  if (!enemyHasMechanic(enemy, 'nightmare')) return 0;
  return Math.round(hero.maxHp * NIGHTMARE_HP_DMG_RATIO);
}

// 腐化·衰变兽：每次啃咬永久削5%最大HP
function applyDecay(enemy: EnemyUnit, hero: HeroUnit): void {
  if (!enemyHasMechanic(enemy, 'decay_beast')) return;
  const reduction = Math.round(hero.maxHp * DECAY_HP_REDUCTION);
  hero.maxHp = Math.max(1, hero.maxHp - reduction);
  hero.hp = Math.min(hero.hp, hero.maxHp);
}

function explodeDeathDetonator(state: BattleState, enemy: EnemyUnit): void {
  for (const hero of [...state.heroes]) {
    if (hero.row !== enemy.row) continue;
    hero.hp -= DEATH_DETONATOR_DAMAGE;
    floatText(state, hero.col * CELL_W + 20, hero.row * CELL_H + 10, `-${DEATH_DETONATOR_DAMAGE}`, 0xff7043, 900);
    if (hero.hp <= 0) removeHero(state, hero);
  }
  floatText(state, enemy.x, enemy.row * CELL_H + 20, '背水!', 0xff5722, 1000);
}

function spawnTwinShards(state: BattleState, parent: EnemyUnit): void {
  for (let i = 0; i < TWIN_SPLIT_COUNT; i++) {
    const shard = createEnemyUnit(state, 'twin_shard', parent.row);
    const hp = Math.max(40, Math.round(parent.maxHp * TWIN_SPLIT_HP_RATIO));
    shard.hp = hp;
    shard.maxHp = hp;
    shard.x = Math.min(COLS * CELL_W - 20, parent.x + CELL_W * 0.15 * (i + 1));
    state.enemies.push(shard);
  }
  floatText(state, parent.x, parent.row * CELL_H + 16, '分裂!', 0xec407a, 1000);
}

function getHeroDamageMultiplier(state: BattleState, hero: HeroUnit): number {
  let mult = 1;
  for (const suppressor of state.enemies) {
    if (!enemyHasMechanic(suppressor, 'void_suppress')) continue;
    if (suppressor.row !== hero.row) continue;
    if (Math.abs(hero.col * CELL_W - suppressor.x) > VOID_SUPPRESS_RANGE_COLS * CELL_W) continue;
    mult *= VOID_SUPPRESS_MULT;
  }
  return mult;
}

function killEnemy(state: BattleState, enemy: EnemyUnit): void {
  if (enemyHasMechanic(enemy, 'phoenix_rebirth') && !enemy.mechanic.phoenixUsed) {
    enemy.mechanic.phoenixUsed = true;
    enemy.hp = Math.round(enemy.maxHp * PHOENIX_REVIVE_HP);
    enemy.speed = +(enemy.speed * PHOENIX_SPEED_MULT).toFixed(2);
    enemy.statuses = applyStatus(enemy.statuses, 'enraged', PHOENIX_DMG_BONUS, 9000);
    floatText(state, enemy.x, enemy.row * CELL_H + 16, '涅槃!', 0xff5722, 1100);
    return;
  }
  if (enemyHasMechanic(enemy, 'death_detonator')) {
    explodeDeathDetonator(state, enemy);
  }
  if (enemyHasMechanic(enemy, 'twin_split')) {
    spawnTwinShards(state, enemy);
  }
  const partnerId = enemy.mechanic.linkPartnerId;
  if (enemyHasMechanic(enemy, 'linked_cavalry') && partnerId) {
    const partner = state.enemies.find((e) => e.uid === partnerId);
    if (partner) {
      partner.mechanic.linkPartnerId = null;
      partner.statuses = applyStatus(partner.statuses, 'enraged', ENRAGE_DMG_BONUS, ENRAGE_DURATION_MS);
      floatText(state, partner.x, partner.row * CELL_H + 16, '狂暴!', 0xff5252, 900);
    }
  }
  if (enemyHasMechanic(enemy, 'coin_curse')) {
    const steal = Math.min(state.battleFunds, Math.max(COIN_CURSE_MIN, Math.round(state.battleFunds * COIN_CURSE_RATIO)));
    if (steal > 0) {
      state.battleFunds -= steal;
      floatText(state, enemy.x, enemy.row * CELL_H + 20, `破财-${steal}`, 0xffc107, 1100);
    }
  }
  // 貂蝉「倾国倾城」扩散
  for (const hero of state.heroes) {
    const def = heroDef(hero.defId);
    if (def.skills.some((s) => s.id === 'diao_spread' && hero.level >= 4)) {
      checkDiaoSpread(state, def, hero, enemy);
    }
  }
  // 狂化萨满死亡反噬
  if (enemyHasMechanic(enemy, 'frenzy_shaman')) {
    for (const e of state.enemies) {
      if (e.mechanic.frenzied) {
        e.speed = +(e.speed * (1 - FRENZY_DEATH_PENALTY)).toFixed(2);
        e.mechanic.frenzied = false;
      }
    }
  }
  // 噬时蠕虫死亡补偿
  if (enemyHasMechanic(enemy, 'time_worm')) {
    state.timeWormDeathBonusMs = TIME_WORM_DEATH_BONUS_MS;
    floatText(state, enemy.x, enemy.row * CELL_H + 10, '⏰时间释放', 0x9c27b0, 1000);
  }
  // 自爆·破产怪：死时炸50%当前战费
  if (enemyHasMechanic(enemy, 'bankrupt')) {
    const stolen = Math.round(state.battleFunds * BANKRUPT_RATIO);
    if (stolen > 0) {
      state.battleFunds -= stolen;
      floatText(state, enemy.x, enemy.row * CELL_H + 10, `💥破产-${stolen}`, 0xff5252, 1100);
    }
  }
  // 瘟神·绝生使死亡补偿：5秒内回复翻倍
  if (enemyHasMechanic(enemy, 'plague_god')) {
    state.healLocked = false;
    state.timeWormDeathBonusMs = Math.max(state.timeWormDeathBonusMs, PLAGUE_GOD_BONUS_MS);
    floatText(state, enemy.x, enemy.row * CELL_H + 10, '☠️绝生解除!', 0x6abf69, 1000);
  }
  // 分裂·增殖王：死时分裂3只(60%属性)
  if (enemyHasMechanic(enemy, 'splitter')) {
    for (let i = 0; i < 3; i++) {
      const child = createEnemyUnit(state, enemy.defId, enemy.row);
      child.maxHp = Math.round(enemy.maxHp * 0.6);
      child.hp = child.maxHp;
      child.damage = Math.round(enemy.damage * 0.6);
      child.x = enemy.x + (i - 1) * CELL_W * 0.5;
      state.enemies.push(child);
    }
    floatText(state, enemy.x, enemy.row * CELL_H + 10, '💥分裂!', 0xff5252, 900);
  }
  // 融合·终极龙：复活3次，每次+50%全属性
  if (enemyHasMechanic(enemy, 'ultimate_dragon')) {
    const deaths = (enemy.mechanic.dragonDeaths ?? 0) + 1;
    if (deaths < ULTIMATE_DRAGON_MAX_DEATHS) {
      enemy.mechanic.dragonDeaths = deaths;
      const mult = 1 + deaths * ULTIMATE_DRAGON_REVIVE_MULT;
      enemy.hp = Math.round(enemy.maxHp * mult);
      enemy.maxHp = Math.round(enemy.maxHp * mult);
      enemy.damage = Math.round(enemy.damage * mult);
      enemy.speed = +(enemy.speed * mult).toFixed(2);
      floatText(state, enemy.x, enemy.row * CELL_H + 16, `🐲复活${deaths}/3!`, 0xff1744, 1200);
      return; // don't remove from state.enemies
    }
  }
  // 时空·回溯者：死时全场英雄临时-3级
  if (enemyHasMechanic(enemy, 'time_rewinder') && !enemy.mechanic.rewound) {
    enemy.mechanic.rewound = true;
    state.levelDebuffMs = TIME_REWIND_DURATION_MS;
    for (const hero of state.heroes) {
      hero.level = Math.max(1, hero.level - TIME_REWIND_LEVELS);
      hero.maxHp = heroMaxHp(heroDef(hero.defId), hero.level);
      hero.hp = Math.min(hero.hp, hero.maxHp);
    }
    floatText(state, enemy.x, enemy.row * CELL_H + 10, `⏳回溯-${TIME_REWIND_LEVELS}级!`, 0xff9800, 1200);
  }
  state.enemies = state.enemies.filter((e) => e.uid !== enemy.uid);
}

function damageEnemy(
  state: BattleState,
  enemy: EnemyUnit,
  raw: number,
  opts: { skipLink?: boolean; skipShield?: boolean; trueDamage?: boolean; sourceHeroId?: string } = {},
): void {
  if (isStealthed(enemy)) return;
  if (isShadowStealthed(enemy)) return;
  if (isBurrowed(enemy)) return;
  if (enemy.mechanic.invincible) return; // 金身罗汉
  if (!state.enemies.some((e) => e.uid === enemy.uid)) return;
  // 虚无·空灵体：免疫射程>=3的攻击
  if (enemyHasMechanic(enemy, 'void_spirit')) {
    if (opts.sourceHeroId) {
      const atkHero = state.heroes.find((h) => h.uid === opts.sourceHeroId);
      if (atkHero) {
        const atkRange = heroDef(atkHero.defId).combat.attackRangeCols || 5;
        if (atkRange >= VOID_IMMUNE_RANGE) return;
      }
    }
  }
  // 镜盾·反射卫：远程攻击反弹60%
  if (enemyHasMechanic(enemy, 'mirror_shield') && opts.sourceHeroId) {
    const atkHero = state.heroes.find((h) => h.uid === opts.sourceHeroId);
    if (atkHero) {
      const atkRange = heroDef(atkHero.defId).combat.attackRangeCols || 5;
      if (atkRange >= VOID_IMMUNE_RANGE) {
        const reflect = Math.round(raw * MIRROR_REFLECT_RATIO);
        atkHero.hp -= reflect;
        floatText(state, atkHero.col * CELL_W + 20, atkHero.row * CELL_H + 10, `🛡反弹-${reflect}`, 0xff8a65, 500);
        if (atkHero.hp <= 0) removeHero(state, atkHero);
      }
    }
  }

  // 反甲玄龟荆棘光环：对攻击者反弹伤害
  if (enemy.mechanic.thornsAura && opts.sourceHeroId) {
    const hero = state.heroes.find((h) => h.uid === opts.sourceHeroId);
    if (hero) {
      const reflect = Math.round(raw * TURTLE_THORNS_AURA_RATIO);
      hero.hp -= reflect;
      floatText(state, hero.col * CELL_W + 20, hero.row * CELL_H + 10, `🛡-${reflect}`, 0xffcc80, 500);
      if (hero.hp <= 0) removeHero(state, hero);
    }
  }

  let amount = raw;
  if (!opts.skipLink && enemy.mechanic.linkPartnerId) {
    const partner = state.enemies.find((e) => e.uid === enemy.mechanic.linkPartnerId);
    if (partner) {
      const half = amount * LINKED_DAMAGE_SHARE;
      damageEnemy(state, enemy, half, { ...opts, skipLink: true });
      damageEnemy(state, partner, half, { ...opts, skipLink: true });
      return;
    }
  }

  if (!opts.skipShield) amount *= getShieldMultiplier(state, enemy);

  if (opts.sourceHeroId) {
    const hero = state.heroes.find((h) => h.uid === opts.sourceHeroId);
    if (hero) amount *= getHeroDamageMultiplier(state, hero);
  }

  const def = opts.trueDamage ? 0 : getLinkedDefense(enemy, state);
  const beforeHp = enemy.hp;
  enemy.hp -= effectiveDamage(Math.round(amount), def);
  const dealt = beforeHp - enemy.hp;

  if (dealt > 0 && opts.sourceHeroId && enemyHasMechanic(enemy, 'thorn_mirror')) {
    const hero = state.heroes.find((h) => h.uid === opts.sourceHeroId);
    if (hero && hero.row === enemy.row) {
      const reflect = Math.max(1, Math.round(dealt * THORN_MIRROR_RATIO));
      hero.hp -= reflect;
      floatText(state, hero.col * CELL_W + 20, hero.row * CELL_H + 10, `反伤-${reflect}`, 0xff5252, 900);
      if (hero.hp <= 0) removeHero(state, hero);
    }
  }

  if (enemy.hp > 0 && enemy.hp / enemy.maxHp <= 0.5
    && enemyHasMechanic(enemy, 'void_mimic') && !enemy.mechanic.mimicSpawned) {
    enemy.mechanic.mimicSpawned = true;
    const shade = createEnemyUnit(state, 'mimic_shade', enemy.row);
    shade.maxHp = Math.round(enemy.maxHp * VOID_MIMIC_HP_RATIO);
    shade.hp = shade.maxHp;
    shade.x = Math.min(COLS * CELL_W - 16, enemy.x + CELL_W * 0.35);
    shade.mechanic.mimicSpawned = true;
    state.enemies.push(shade);
    floatText(state, enemy.x, enemy.row * CELL_H + 16, '幻影分身!', 0x9575cd, 1000);
  }

  if (enemy.hp > 0 && enemy.hp / enemy.maxHp <= RAGE_COLOSSUS_THRESHOLD
    && enemyHasMechanic(enemy, 'rage_colossus') && !enemy.mechanic.rageTriggered) {
    enemy.mechanic.rageTriggered = true;
    enemy.statuses = applyStatus(enemy.statuses, 'enraged', RAGE_COLOSSUS_DMG_BONUS, 999_000);
    enemy.speed *= RAGE_COLOSSUS_SPEED_MULT;
    floatText(state, enemy.x, enemy.row * CELL_H + 16, '狂怒!', 0xff1744, 1000);
  }

  if (enemy.hp <= 0) {
    if (opts.sourceHeroId) {
      const killer2 = state.heroes.find((h) => h.uid === opts.sourceHeroId);
      if (killer2) {
        if (killer2.defId === 'lv_bu') killer2.killCount++;
        if (killer2.defId === 'huang_di') {
          const mech = enemyDef(enemy.defId).mechanic;
          if (mech && ['qin_shihuang','chi_you','ultimate_dragon','blood_moon','sun_crow','death_reaper','asura_king','time_freezer','jiu_ding'].includes(mech)) killer2.bossKills++;
        }
      }
    }
    killEnemy(state, enemy);
  }
}

function leavePlagueHazard(state: BattleState, enemy: EnemyUnit): void {
  const col = Math.floor(enemy.x / CELL_W);
  if (col < 0 || col >= COLS) return;
  const existing = state.hazards.find((h) => h.row === enemy.row && h.col === col);
  if (existing) {
    existing.remainingMs = PLAGUE_HAZARD_MS;
  } else {
    state.hazards.push({
      uid: uid(state),
      row: enemy.row,
      col,
      remainingMs: PLAGUE_HAZARD_MS,
      poisonDps: PLAGUE_DPS,
    });
  }
}

function healAlliesBehindShaman(state: BattleState, shaman: EnemyUnit, dtSec: number): void {
  for (const ally of state.enemies) {
    if (ally.uid === shaman.uid) continue;
    if (ally.row !== shaman.row) continue;
    if (ally.x <= shaman.x) continue;
    if (ally.x - shaman.x > CELL_W) continue;
    ally.hp = Math.min(ally.maxHp, ally.hp + PLAGUE_HEAL_PER_SEC * dtSec);
  }
}

function tryGrappleHero(state: BattleState, grappler: EnemyUnit): void {
  let best: HeroUnit | null = null;
  let closest = Infinity;
  for (const hero of state.heroes) {
    if (hero.row !== grappler.row) continue;
    const def = heroDef(hero.defId);
    if (!def.combat.blocks && def.combat.immuneToBite) continue;
    const dist = Math.abs(hero.col * CELL_W - grappler.x);
    if (dist < closest) {
      closest = dist;
      best = hero;
    }
  }
  if (!best || closest > CELL_W * 4) return;

  const newCol = best.col + 1;
  if (newCol >= COLS) return;
  if (!canPlaceHero(state.grid, best.row, newCol)) return;

  getCell(state.grid, best.row, best.col)!.heroId = null;
  getCell(state.grid, best.row, newCol)!.heroId = best.uid;
  best.col = newCol;
  best.statuses = applyStatus(best.statuses, 'blind', 1, GRAPPLER_DRAG_MS);
  floatText(state, best.col * CELL_W + 20, best.row * CELL_H + 10, '飞索!', 0x90a4ae, 900);
}

function trySoulBindHero(state: BattleState, binder: EnemyUnit, col: number): void {
  for (const hero of state.heroes) {
    if (hero.row !== binder.row) continue;
    if (hero.col !== col) continue;
    const def = heroDef(hero.defId);
    const ms = def.combat.immuneToBite ? SOUL_BIND_IMMUNE_DURATION_MS : SOUL_BIND_DURATION_MS;
    hero.statuses = applyStatus(hero.statuses, 'silenced', 1, ms);
    floatText(state, hero.col * CELL_W + 20, hero.row * CELL_H + 10, '摄魂!', 0x7e57c2, 900);
  }
}

function tickHellStorm(state: BattleState, cart: EnemyUnit, dt: number): void {
  cart.skillCooldowns.hell_storm = (cart.skillCooldowns.hell_storm ?? HELL_STORM_INTERVAL_MS) - dt;
  if (cart.skillCooldowns.hell_storm > 0) return;
  cart.skillCooldowns.hell_storm = HELL_STORM_INTERVAL_MS;
  for (const hero of [...state.heroes]) {
    if (hero.row !== cart.row) continue;
    hero.hp -= HELL_STORM_DAMAGE;
    floatText(state, hero.col * CELL_W + 20, hero.row * CELL_H + 10, `-${HELL_STORM_DAMAGE}`, 0xff6f00, 800);
    if (hero.hp <= 0) removeHero(state, hero);
  }
  floatText(state, cart.x, cart.row * CELL_H + 16, '落雷!', 0xffab00, 900);
}

function tryAgitateHero(state: BattleState, agitator: EnemyUnit, col: number): void {
  for (const hero of state.heroes) {
    if (hero.row !== agitator.row) continue;
    if (hero.col !== col) continue;
    const def = heroDef(hero.defId);
    if (def.combat.immuneToBite) continue;
    if (Math.random() >= AGITATOR_CHANCE) continue;
    hero.statuses = applyStatus(hero.statuses, 'agitated', 1, AGITATOR_DURATION_MS);
    floatText(state, hero.col * CELL_W + 20, hero.row * CELL_H + 10, '离间!', 0xab47bc, 900);
  }
}

function tryScavengeMarker(state: BattleState, scavenger: EnemyUnit): void {
  const col = Math.floor(scavenger.x / CELL_W);
  const stacks = scavenger.mechanic.scavengerStacks ?? 0;
  if (stacks >= MAX_SCAVENGER_STACKS) return;
  const idx = state.deathMarkers.findIndex((m) => m.row === scavenger.row && m.col === col);
  if (idx < 0) return;
  state.deathMarkers.splice(idx, 1);
  scavenger.mechanic.scavengerStacks = stacks + 1;
  scavenger.maxHp += SCAVENGER_STACK_HP;
  scavenger.hp += SCAVENGER_STACK_HP;
  scavenger.damage += SCAVENGER_STACK_DMG;
  floatText(state, scavenger.x, scavenger.row * CELL_H + 16, `拾戈×${stacks + 1}`, 0xffcc80, 900);
}

function revealStealthScout(state: BattleState, scout: EnemyUnit): void {
  scout.mechanic.stealth = false;
  const heroes = state.heroes.filter((h) => h.row === scout.row);
  if (heroes.length === 0) return;
  const pick = heroes[Math.floor(Math.random() * heroes.length)]!;
  pick.statuses = applyStatus(pick.statuses, 'blind', 1, BLIND_DURATION_MS);
  floatText(state, pick.col * CELL_W + 20, pick.row * CELL_H + 10, '致盲!', 0x546e7a, 900);
}

function getStationedBlocker(state: BattleState, row: number, fromX: number): EnemyUnit | null {
  let best: EnemyUnit | null = null;
  for (const e of state.enemies) {
    if (!enemyHasMechanic(e, 'formation_blocker') || !e.mechanic.stationed) continue;
    if (e.row !== row) continue;
    if (e.x >= fromX) continue;
    if (!best || e.x > best.x) best = e;
  }
  return best;
}

function stationFormationBlocker(state: BattleState, blocker: EnemyUnit, hero: HeroUnit): void {
  blocker.mechanic.stationed = true;
  blocker.defense += FORMATION_BLOCKER_DEF_BONUS;
  blocker.x = (hero.col + 1) * CELL_W - 14;
  blocker.attackingHeroId = hero.uid;
  floatText(state, blocker.x, blocker.row * CELL_H + 16, '架杠!', 0x8d6e63, 900);
}

function findHeroTarget(state: BattleState, enemy: (typeof state.enemies)[0]): HeroUnit | null {
  // 暗杀·影刃：潜行时穿过英雄不停留
  if (isShadowStealthed(enemy)) return null;
  let best: HeroUnit | null = null;
  let closest = -1;
  for (const hero of state.heroes) {
    if (hero.row !== enemy.row) continue;
    const def = heroDef(hero.defId);
    if (def.combat.immuneToBite && !def.combat.blocks) continue;
    if (!def.combat.blocks) continue;
    const left = hero.col * CELL_W;
    const right = (hero.col + 1) * CELL_W;
    if (enemy.x <= right + CELL_W * 0.15 && enemy.x > left - CELL_W * 0.1 && hero.col > closest) {
      closest = hero.col;
      best = hero;
    }
  }
  return best;
}

function findEnemyTarget(state: BattleState, charmed: (typeof state.enemies)[0]): (typeof state.enemies)[0] | null {
  let best: (typeof state.enemies)[0] | null = null;
  let closestX = Infinity;
  for (const other of state.enemies) {
    if (other.uid === charmed.uid) continue;
    if (other.row !== charmed.row) continue;
    if (isCharmed(other.statuses)) continue;
    if (other.x <= charmed.x) continue;
    if (other.x < closestX) {
      closestX = other.x;
      best = other;
    }
  }
  return best;
}

function tryFundSiphon(state: BattleState, enemy: EnemyUnit, col: number): void {
  if (!enemyHasMechanic(enemy, 'fund_siphon') || enemy.mechanic.siphoned) return;
  if (col > FUND_SIPHON_TRIGGER_COL) return;
  enemy.mechanic.siphoned = true;
  const drain = Math.min(state.battleFunds, FUND_SIPHON_AMOUNT);
  state.battleFunds -= drain;
  floatText(state, enemy.x, enemy.row * CELL_H + 20, `-${drain}战费`, 0xff6f00, 1100);
}

function trySealDevour(state: BattleState, enemy: EnemyUnit, col: number): void {
  if (!enemyHasMechanic(enemy, 'seal_devourer') || enemy.mechanic.sealDevoured) return;
  if (col > SEAL_DEVOUR_TRIGGER_COL) return;
  enemy.mechanic.sealDevoured = true;
  state.barrier.sealHp = Math.max(0, state.barrier.sealHp - SEAL_DEVOUR_AMOUNT);
  floatText(state, enemy.x, enemy.row * CELL_H + 20, `噬印-${SEAL_DEVOUR_AMOUNT}`, 0x7e57c2, 1100);
}

function tickDreadWarden(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.dread_warden = (enemy.skillCooldowns.dread_warden ?? DREAD_WARDEN_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.dread_warden > 0) return;
  enemy.skillCooldowns.dread_warden = DREAD_WARDEN_INTERVAL_MS;
  const wardenCol = Math.floor(enemy.x / CELL_W);
  let hit = 0;
  for (const hero of state.heroes) {
    if (hero.row !== enemy.row) continue;
    if (hero.col >= wardenCol && hero.col - wardenCol <= 3) {
      hero.statuses = applyStatus(hero.statuses, 'silenced', 1, DREAD_WARDEN_SILENCE_MS);
      hit++;
    }
  }
  if (hit > 0) {
    floatText(state, enemy.x, enemy.row * CELL_H + 16, `惧咒×${hit}`, 0x6a1b9a, 1000);
  }
}

function tryRiftGrab(state: BattleState, enemy: EnemyUnit): void {
  const enemyCol = Math.floor(enemy.x / CELL_W);
  let best: HeroUnit | null = null;
  let bestCol = -1;
  for (const hero of state.heroes) {
    if (hero.row !== enemy.row) continue;
    const def = heroDef(hero.defId);
    if (!def.combat.blocks) continue;
    if (hero.col <= bestCol) continue;
    if (hero.col >= enemyCol) continue;
    if (enemyCol - hero.col > RIFT_GRABBER_RANGE_COLS) continue;
    bestCol = hero.col;
    best = hero;
  }
  if (!best || best.col >= COLS - 2) return;
  const newCol = best.col + 1;
  const targetCell = getCell(state.grid, best.row, newCol);
  if (!targetCell || targetCell.heroId) return;
  const oldCell = getCell(state.grid, best.row, best.col);
  if (oldCell) oldCell.heroId = null;
  best.col = newCol;
  targetCell.heroId = best.uid;
  floatText(state, best.col * CELL_W + 20, best.row * CELL_H + 10, '摄念拖拽!', 0xe91e63, 1000);
}

function tickRiftGrabber(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.rift_grabber = (enemy.skillCooldowns.rift_grabber ?? RIFT_GRABBER_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.rift_grabber > 0) return;
  enemy.skillCooldowns.rift_grabber = RIFT_GRABBER_INTERVAL_MS;
  tryRiftGrab(state, enemy);
}

function tickDimensionHopper(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.dimension_hopper = (enemy.skillCooldowns.dimension_hopper ?? DIMENSION_HOP_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.dimension_hopper > 0) return;
  enemy.skillCooldowns.dimension_hopper = DIMENSION_HOP_INTERVAL_MS;
  const options = [0, 1, 2, 3, 4].filter((r) => r !== enemy.row);
  if (options.length === 0) return;
  const newRow = options[Math.floor(Math.random() * options.length)]!;
  const oldRow = enemy.row;
  enemy.row = newRow;
  floatText(state, enemy.x, newRow * CELL_H + 16, `跳行 ${oldRow + 1}→${newRow + 1}!`, 0x00e676, 1000);
}

function trySkillJammer(state: BattleState, enemy: EnemyUnit, col: number): void {
  if (!enemyHasMechanic(enemy, 'skill_jammer') || enemy.mechanic.skillJamTriggered) return;
  if (col > SKILL_JAMMER_TRIGGER_COL) return;
  enemy.mechanic.skillJamTriggered = true;
  let hit = 0;
  for (const hero of state.heroes) {
    if (hero.row !== enemy.row) continue;
    for (const key of Object.keys(hero.skillCooldowns)) {
      hero.skillCooldowns[key] = (hero.skillCooldowns[key] ?? 0) + SKILL_JAM_ADD_MS;
    }
    hit++;
  }
  if (hit > 0) {
    floatText(state, enemy.x, enemy.row * CELL_H + 16, `断法×${hit}`, 0xff6d00, 1000);
  }
}

function tickPhaseStalker(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.phase_stalker = (enemy.skillCooldowns.phase_stalker ?? PHASE_STALKER_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.phase_stalker > 0) return;
  enemy.skillCooldowns.phase_stalker = PHASE_STALKER_INTERVAL_MS;
  enemy.x = Math.max(CELL_W * 0.35, enemy.x - PHASE_STALKER_JUMP_COLS * CELL_W);
  floatText(state, enemy.x, enemy.row * CELL_H + 16, '虚空步!', 0x00bcd4, 900);
}

function tickGraveCaller(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.grave_caller = (enemy.skillCooldowns.grave_caller ?? GRAVE_CALLER_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.grave_caller > 0) return;
  enemy.skillCooldowns.grave_caller = GRAVE_CALLER_INTERVAL_MS;
  const markerIdx = state.deathMarkers.findIndex((m) => m.row === enemy.row);
  if (markerIdx < 0) return;
  state.deathMarkers.splice(markerIdx, 1);
  const spawn = createEnemyUnit(state, 'grave_fodder', enemy.row);
  spawn.x = COLS * CELL_W - 12;
  state.enemies.push(spawn);
  floatText(state, enemy.x, enemy.row * CELL_H + 16, '唤尸!', 0x7e57c2, 1000);
}

function applyBloodDukeHeal(enemy: EnemyUnit, dealt: number): void {
  if (!enemyHasMechanic(enemy, 'blood_duke') || dealt <= 0) return;
  const heal = Math.round(dealt * BLOOD_DUKE_LIFESTEAL);
  enemy.hp = Math.min(enemy.maxHp, enemy.hp + heal);
}

function processEnemyMovement(state: BattleState, dt: number): void {
  const dtSec = dt / 1000;
  for (const enemy of [...state.enemies]) {
    const charmed = isCharmed(enemy.statuses);
    const stealth = isStealthed(enemy);

    if (enemyHasMechanic(enemy, 'grappler')) {
      enemy.skillCooldowns.grappler = (enemy.skillCooldowns.grappler ?? GRAPPLER_INTERVAL_MS) - dt;
      if (enemy.skillCooldowns.grappler <= 0) {
        tryGrappleHero(state, enemy);
        enemy.skillCooldowns.grappler = GRAPPLER_INTERVAL_MS;
      }
    }

    if (enemyHasMechanic(enemy, 'phase_stalker') && !charmed && !isFrozen(enemy.statuses)) {
      tickPhaseStalker(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'grave_caller') && !charmed) {
      tickGraveCaller(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'dread_warden') && !charmed) {
      tickDreadWarden(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'rift_grabber') && !charmed) {
      tickRiftGrabber(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'dimension_hopper') && !charmed) {
      tickDimensionHopper(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'tunnel_mole') && !charmed) {
      tickTunnelMole(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'banner_bearer') && !charmed) {
      tickBannerBearer(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'parasite') && !charmed) {
      tickParasite(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'gold_devourer') && !charmed) {
      tickGoldDevourer(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'thunder_god') && !charmed) {
      tickThunderGod(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'void_gate') && !charmed) {
      tickVoidGate(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'web_spider') && !charmed) {
      tickWebSpider(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'magnet_drake') && !charmed) {
      tickMagnetDrake(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'shadow_blade')) {
      tickShadowBlade(state, enemy);
    }
    if (enemyHasMechanic(enemy, 'mirror_phantom') && !enemy.mechanic.mirrored) {
      spawnMirrorPhantom(state, enemy);
    }
    if (enemyHasMechanic(enemy, 'possessor') && !charmed) {
      tickPossessor(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'blood_curse') && !charmed) {
      tickBloodCurse(state, enemy);
    }
    if (enemyHasMechanic(enemy, 'qin_shihuang') && !charmed) {
      tickQinShihuang(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'chi_you') && !charmed) {
      tickChiYou(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'blood_moon') && !charmed) {
      tickBloodMoon(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'sun_crow') && !charmed) {
      tickSunCrow(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'flood_god') && !charmed) {
      tickFloodGod(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'static_beast') && !charmed) {
      tickStaticBeast(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'frost_imp') && !charmed) {
      tickFrostImp(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'curse_shaman') && !charmed) {
      tickCurseShaman(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'iron_guardian') && !charmed) {
      tickIronGuardian(state, enemy, dt);
    }
    if (enemyHasMechanic(enemy, 'wall_builder') && !enemy.mechanic.wallBuilt) {
      tickWallBuilder(state, enemy);
    }
    if (enemyHasMechanic(enemy, 'mirror_copier') && !enemy.mechanic.mirroredHero) {
      tickMirrorCopier(state, enemy);
    }
    if (enemyHasMechanic(enemy, 'golden_arhat') && !charmed) {
      tickGoldenArhat(state, enemy, dt);
    }

    if (isFrozen(enemy.statuses) && !stealth && !enemyCcImmune(enemy)) {
      enemy.attackingHeroId = null;
      enemy.attackingEnemyId = null;
      continue;
    }

    if (enemyHasMechanic(enemy, 'plague_shaman') && !charmed) {
      leavePlagueHazard(state, enemy);
      healAlliesBehindShaman(state, enemy, dtSec);
    }

    if (charmed) {
      const prey = findEnemyTarget(state, enemy);
      if (prey) {
        enemy.attackingEnemyId = prey.uid;
        enemy.attackingHeroId = null;
        enemy.x = Math.min(prey.x + CELL_W * 0.2, prey.x + CELL_W * 0.75);
        prey.hp -= getEnemyBiteDamage(enemy) * dtSec;
        if (prey.hp <= 0) killEnemy(state, prey);
        else enemy.attackingEnemyId = null;
        continue;
      }
      enemy.attackingEnemyId = null;
      enemy.attackingHeroId = null;
      let baseSpd = enemy.speed;
      if (enemy.mechanic.frenzied) baseSpd *= (1 + FRENZY_SPEED_BONUS);
      const speed = getEnemyEffectiveSpeed(baseSpd, enemy.statuses, enemySpeedOpts(enemy));
      enemy.x += speed * CELL_W * dtSec;
      if (enemy.x >= COLS * CELL_W) {
        state.enemies = state.enemies.filter((e) => e.uid !== enemy.uid);
      }
      continue;
    }

    if (enemy.mechanic.stationed) {
      const hero = state.heroes.find((h) => h.uid === enemy.attackingHeroId);
      if (hero && hero.hp > 0) {
        const nightmareBite2 = getNightmareBite(enemy, hero);
        const bite = nightmareBite2 > 0 ? nightmareBite2 * dtSec : getEnemyBiteDamage(enemy) * dtSec;
        hero.hp -= bite;
        if (enemyHasMechanic(enemy, 'qin_shihuang')) {
          for (const otherHero of state.heroes) {
            if (otherHero.row === hero.row && otherHero.uid !== hero.uid) {
              const splash = Math.round(bite * 0.5);
              otherHero.hp -= splash;
              if (otherHero.hp <= 0) removeHero(state, otherHero);
            }
          }
        }
        if (nightmareBite2 > 0) applyDecay(enemy, hero);
        applyBloodDukeHeal(enemy, bite);
        const thorns = heroThornsPerSec(heroDef(hero.defId), hero.level);
      if (thorns > 0) {
        damageEnemy(state, enemy, thorns * dtSec);
        if (!state.enemies.some((e) => e.uid === enemy.uid)) {
          if (hero.hp <= 0) removeHero(state, hero);
          continue;
        }
      }
      if (hero.hp <= 0) removeHero(state, hero);
      } else {
        enemy.attackingHeroId = null;
      }
      continue;
    }

    const hero = findHeroTarget(state, enemy);
    if (hero) {
      if (enemyHasMechanic(enemy, 'formation_blocker')) {
        stationFormationBlocker(state, enemy, hero);
        continue;
      }
      enemy.attackingHeroId = hero.uid;
      enemy.attackingEnemyId = null;
      enemy.x = (hero.col + 1) * CELL_W - 14;
      const nightmareBite = getNightmareBite(enemy, hero);
      const bite = nightmareBite > 0 ? nightmareBite * dtSec : getEnemyBiteDamage(enemy) * dtSec;
      hero.hp -= bite;
      // 始皇·祖龙：啃咬同时溅射同行所有英雄（50%伤害）
      if (enemyHasMechanic(enemy, 'qin_shihuang')) {
        for (const otherHero of state.heroes) {
          if (otherHero.row === hero.row && otherHero.uid !== hero.uid) {
            const splash = Math.round(bite * 0.5);
            otherHero.hp -= splash;
            floatText(state, otherHero.col * CELL_W + 20, otherHero.row * CELL_H + 10, `👑溅-${splash}`, 0xffd700, 500);
            if (otherHero.hp <= 0) removeHero(state, otherHero);
          }
        }
      }
      if (nightmareBite > 0) applyDecay(enemy, hero);
      // 灼烧·炎魔：叠层
      if (enemyHasMechanic(enemy, 'burn_demon')) {
        hero.burnStacks = Math.min(MAX_BURN_STACKS, hero.burnStacks + 1);
      }
      applyBloodDukeHeal(enemy, bite);
      const thorns = heroThornsPerSec(heroDef(hero.defId), hero.level);
      if (thorns > 0) {
        damageEnemy(state, enemy, thorns * dtSec);
        if (!state.enemies.some((e) => e.uid === enemy.uid)) {
          if (hero.hp <= 0) removeHero(state, hero);
          continue;
        }
      }
      if (hero.hp <= 0) removeHero(state, hero);
      continue;
    }

    if (enemyHasMechanic(enemy, 'hell_storm') && !charmed) {
      tickHellStorm(state, enemy, dt);
    }

    enemy.attackingHeroId = null;
    const prevCol = Math.floor(enemy.x / CELL_W);
    let baseSpd = enemy.speed;
    if (enemy.mechanic.frenzied) baseSpd *= (1 + FRENZY_SPEED_BONUS);
    const speed = getEnemyEffectiveSpeed(baseSpd, enemy.statuses, enemySpeedOpts(enemy));
    let nextX = enemy.x - speed * CELL_W * dtSec;

    // 墙壁阻挡
    for (const wall of state.walls) {
      if (wall.row !== enemy.row) continue;
      const wallX = wall.col * CELL_W;
      if (enemy.x > wallX && nextX < wallX) nextX = wallX;
    }
    // 兵马俑阻挡敌军
    const minionBlocker = state.minions.find((m) => m.row === enemy.row && enemy.x > m.x && enemy.x - m.x < CELL_W * 1.2);
    if (minionBlocker && enemy.x > minionBlocker.x + CELL_W * 0.1) {
      nextX = Math.max(nextX, minionBlocker.x + CELL_W * 0.85);
    }
    const blocker = getStationedBlocker(state, enemy.row, enemy.x);
    if (blocker && enemy.x > blocker.x + CELL_W * 0.2) {
      const minX = blocker.x + CELL_W * 0.85;
      nextX = Math.max(nextX, minX);
    }

    enemy.x = nextX;
    // 路过不挡路且无免疫的英雄（如荆轲）时顺口咬一下，但不停留
    for (const hero of state.heroes) {
      if (hero.row !== enemy.row) continue;
      const hdef = heroDef(hero.defId);
      if (hdef.combat.blocks) continue;
      if (hdef.combat.immuneToBite) continue;
      const heroRight = (hero.col + 1) * CELL_W;
      if (enemy.x <= heroRight && enemy.x > hero.col * CELL_W) {
        const nightmareBite3 = getNightmareBite(enemy, hero);
        const bite = nightmareBite3 > 0 ? nightmareBite3 * (dt / 1000) : getEnemyBiteDamage(enemy) * (dt / 1000);
        hero.hp -= bite;
        if (enemyHasMechanic(enemy, 'qin_shihuang')) {
          for (const otherHero of state.heroes) {
            if (otherHero.row === hero.row && otherHero.uid !== hero.uid) {
              otherHero.hp -= Math.round(bite * 0.5);
              if (otherHero.hp <= 0) removeHero(state, otherHero);
            }
          }
        }
        if (nightmareBite3 > 0) applyDecay(enemy, hero);
        if (hero.hp <= 0) removeHero(state, hero);
      }
    }
    const newCol = Math.floor(enemy.x / CELL_W);

    if (enemyHasMechanic(enemy, 'stealth_scout') && stealth && newCol <= STEALTH_REVEAL_COL) {
      revealStealthScout(state, enemy);
    }

    if (enemyHasMechanic(enemy, 'agitator') && newCol !== prevCol) {
      tryAgitateHero(state, enemy, newCol);
    }

    if (enemyHasMechanic(enemy, 'soul_bind') && newCol !== prevCol) {
      trySoulBindHero(state, enemy, newCol);
    }

    if (enemyHasMechanic(enemy, 'scavenger')) {
      tryScavengeMarker(state, enemy);
    }

    if (enemyHasMechanic(enemy, 'fund_siphon')) {
      tryFundSiphon(state, enemy, newCol);
    }
    if (enemyHasMechanic(enemy, 'seal_devourer')) {
      trySealDevour(state, enemy, newCol);
    }
    if (enemyHasMechanic(enemy, 'skill_jammer')) {
      trySkillJammer(state, enemy, newCol);
    }

    const trap = state.traps.find(
      (t) => t.row === enemy.row && Math.floor(enemy.x / CELL_W) === t.col,
    );
    if (trap) {
      damageEnemy(state, enemy, trap.burstDamage);
      if (state.enemies.some((e) => e.uid === enemy.uid) && !stealth && !enemyCcImmune(enemy)) {
        enemy.statuses = applyStatus(enemy.statuses, 'frozen', 1, trap.freezeMs);
      }
      state.traps = state.traps.filter((t) => t.uid !== trap.uid);
      floatText(state, enemy.x, enemy.row * CELL_H + 20, '陷阱!', 0xffab91, 900);
      continue;
    }

    const dish = state.dishes.find(
      (d) => d.row === enemy.row && Math.floor(enemy.x / CELL_W) === d.col,
    );
    if (dish) {
      enemy.statuses = applyStatus(enemy.statuses, 'charmed', 1, dish.charmDurationMs);
      state.dishes = state.dishes.filter((d) => d.uid !== dish.uid);
      floatText(state, enemy.x, enemy.row * CELL_H + 20, '魅惑!', 0xce93d8, 900);
      continue;
    }

    if (enemy.x <= 0) {
      state.barrier.sealHp -= enemy.barrierDamage;
      state.enemies = state.enemies.filter((e) => e.uid !== enemy.uid);
      if (state.barrier.sealHp <= 0) {
        if (state.barrier.barriersLeft > 0) {
          state.barrier.barriersLeft--;
          state.barrier.sealHp = state.barrier.maxSealHp;
          floatText(state, 30, 200, '屏障!', 0x81d4fa);
        } else {
          state.phase = 'defeat';
        }
      }
    }
  }
}

function removeHero(state: BattleState, hero: HeroUnit): void {
  onHeroKilledInMirror(state, hero);
  state.deathMarkers.push({
    row: hero.row,
    col: hero.col,
    remainingMs: DEATH_MARKER_MS,
  });
  const cell = getCell(state.grid, hero.row, hero.col);
  if (cell) cell.heroId = null;
  state.heroes = state.heroes.filter((h) => h.uid !== hero.uid);
}

function heroInfiniteRange(combat: HeroDef['combat']): boolean {
  return !!(combat.attackInfiniteRange || combat.attackAllRows);
}

function findAttackTargets(
  state: BattleState,
  hero: HeroUnit,
  range: number,
  aoe: boolean,
  combat: HeroDef['combat'],
) {
  const col = hero.col;
  const infinite = heroInfiniteRange(combat);
  const allRows = infinite || !!combat.attackAllRows;
  const targets = state.enemies.filter((e) => {
    if (!allRows && e.row !== hero.row) return false;
    if (isCharmed(e.statuses)) return false;
    if (isStealthed(e)) return false;
    // 镜像模式：全屏索敌（包括AI英雄）
    const isMir = getGameMode() === 'mirror' || getGameMode() === 'mirror_debug';
    if (isMir) return true;
    if (infinite) return true;
    // 迷雾·蜃龙：第3-5列敌军不可见、不可攻击
    if (state.mistActive) {
      const ec2 = Math.floor(e.x / CELL_W);
      if (ec2 >= 3 && ec2 <= 5) return false;
    }
    // 正在啃自己的敌人，即使同列也能攻击
    if (e.attackingHeroId === hero.uid) return true;
    const ec = Math.floor(e.x / CELL_W);
    const ahead = ec - col;
    return ahead >= 1 && ahead <= range;
  });
  targets.sort((a, b) => a.x - b.x);
  return aoe ? targets.slice(0, 3) : targets.slice(0, 1);
}

function processHeroAttacks(state: BattleState, dt: number): void {
  for (const hero of state.heroes) {
    const def = heroDef(hero.defId);
    const lv = hero.level;
    const combat = def.combat;

    const dmg = heroAttackDamage(def, lv);
    const volley = hasQinVolley(def, lv);

    if (dmg <= 0 && !volley) continue;

    const atkSpeedMul = getHeroAtkSpeedMultiplier(state);
    const interval = (volley && combat.attackDamage === 0 ? 2000 : combat.attackIntervalMs) / atkSpeedMul;
    hero.attackLeftMs -= dt;
    if (hero.attackLeftMs > 0) continue;

    if (isBlind(hero.statuses)) {
      hero.attackLeftMs = interval;
      continue;
    }

    if (isAgitated(hero.statuses)) {
      const allies = state.heroes.filter((h) => h.row === hero.row && h.uid !== hero.uid);
      const target = allies[0];
      if (target && dmg > 0) {
        target.hp -= dmg;
        floatText(state, target.col * CELL_W + 20, target.row * CELL_H + 10, `-${dmg}`, 0xab47bc, 700);
        if (target.hp <= 0) removeHero(state, target);
      }
      hero.attackLeftMs = interval;
      continue;
    }

    const baseRange = combat.attackRangeCols || 5;
    const range = Math.max(1, baseRange - (state.rangeReduction ?? 0));
    const targets = findAttackTargets(state, hero, range, combat.attackAoe, combat);
    // 镜像模式：也攻击对方英雄
    const isMir2 = getGameMode() === 'mirror' || getGameMode() === 'mirror_debug';
    if (isMir2) {
      const isPlayer = hero.col < 7;
      const enemyHeroes = state.heroes.filter((h) => isPlayer ? h.col >= 7 : h.col < 7);
      if (enemyHeroes.length > 0) {
        const t = enemyHeroes[0]!;
        t.hp -= dmg;
        if (t.hp <= 0) removeHero(state, t);
        hero.attackLeftMs = interval;
        continue;
      }
    }
    if (targets.length === 0) {
      hero.attackLeftMs = interval;
      continue;
    }

    for (const t of targets) {
      damageEnemy(state, t, dmg, { sourceHeroId: hero.uid });
    }
    hero.attackLeftMs = interval;
  }
}

function executeSkill(state: BattleState, hero: HeroUnit, skill: SkillDef): void {
  const def = heroDef(hero.defId);
  const lv = hero.level;
  const col = hero.col;
  const row = hero.row;

  switch (skill.id) {
    case 'su_gourmet_charm': {
      const targetCol = col + 1;
      if (targetCol >= COLS) break;
      const cell = getCell(state.grid, row, targetCol);
      if (!cell || cell.heroId) break;
      if (state.dishes.some((d) => d.row === row && d.col === targetCol)) break;
      state.dishes.push({
        uid: uid(state),
        row,
        col: targetCol,
        charmDurationMs: charmDuration(def, lv),
      });
      floatText(state, targetCol * CELL_W + 20, row * CELL_H + 20, '🍜', 0xffcc80, 800);
      break;
    }
    case 'yue_charge': {
      const targets = findAttackTargets(state, hero, 3, false, def.combat);
      const t = targets[0];
      if (t) {
        const bonus = Math.round(heroAttackDamage(def, lv) * 1.3);
        damageEnemy(state, t, bonus, { sourceHeroId: hero.uid });
        floatText(state, t.x, t.row * CELL_H + 16, `-${bonus}`, 0xff8a65, 700);
      }
      break;
    }
    case 'guan_cleave': {
      const targets = findAttackTargets(state, hero, 2, true, def.combat);
      for (const t of targets) {
        const bonus = skillBonusDamage('guan_cleave', lv);
        damageEnemy(state, t, bonus, { sourceHeroId: hero.uid });
      }
      break;
    }
    case 'zhuge_wind': {
      for (const e of state.enemies) {
        if (e.row !== row) continue;
        if (isStealthed(e)) continue;
        const ec = Math.floor(e.x / CELL_W);
        if (ec - col >= 1 && ec - col <= 4) {
          e.statuses = applyStatus(e.statuses, 'slow', slowPotency(45, lv), SLOW_DURATION_MS);
        }
      }
      floatText(state, col * CELL_W + 40, row * CELL_H + 10, '东风', 0x90caf9, 700);
      break;
    }
    case 'tun_open_funds': {
      if (state.fundSealerAlive) break; // 被封口令封锁
      const amount = fundProduceAmount(def, lv);
      state.battleFunds += amount;
      floatText(state, col * CELL_W + 20, row * CELL_H + 20, `+${amount}战费`, 0xc9a227, 900);
      break;
    }
    case 'hua_ambush': {
      const targets = findAttackTargets(state, hero, 2, false, def.combat);
      const t = targets[0];
      if (t) {
        const bonus = skillBonusDamage('hua_ambush', lv);
        damageEnemy(state, t, bonus, { sourceHeroId: hero.uid });
        floatText(state, t.x, t.row * CELL_H + 16, `-${bonus}`, 0xff8a65, 700);
      }
      break;
    }
    case 'zhang_terror': {
      for (const e of state.enemies) {
        if (e.row !== row) continue;
        if (isStealthed(e)) continue;
        const ec = Math.floor(e.x / CELL_W);
        if (ec - col >= 1 && ec - col <= 5) {
          e.statuses = applyStatus(e.statuses, 'slow', slowPotency(50, lv), SLOW_DURATION_MS);
        }
      }
      floatText(state, col * CELL_W + 40, row * CELL_H + 10, '威震', 0xffb74d, 700);
      break;
    }
    case 'bai_massacre': {
      const targets = findAttackTargets(state, hero, 3, false, def.combat);
      const t = targets[0];
      if (t) {
        const bonus = skillBonusDamage('bai_massacre', lv);
        damageEnemy(state, t, bonus, { sourceHeroId: hero.uid });
        floatText(state, t.x, t.row * CELL_H + 16, `-${bonus}`, 0xef5350, 700);
      }
      break;
    }
    case 'bian_poison': {
      const dps = poisonDps(lv);
      for (const e of state.enemies) {
        if (e.row !== row) continue;
        const ec = Math.floor(e.x / CELL_W);
        if (ec - col >= 1 && ec - col <= 3) {
          e.statuses = applyStatus(e.statuses, 'poison', dps, POISON_DURATION_MS);
        }
      }
      floatText(state, col * CELL_W + 30, row * CELL_H + 10, '剧毒', 0x66bb6a, 800);
      break;
    }
    case 'zhang_trap': {
      const targetCol = col + 1;
      if (targetCol >= COLS) break;
      const cell = getCell(state.grid, row, targetCol);
      if (!cell || cell.heroId) break;
      if (state.traps.some((t) => t.row === row && t.col === targetCol)) break;
      state.traps.push({
        uid: uid(state),
        row,
        col: targetCol,
        burstDamage: trapBurstDamage(lv),
        freezeMs: FREEZE_DURATION_MS,
      });
      floatText(state, targetCol * CELL_W + 20, row * CELL_H + 20, '🪤', 0xffab91, 800);
      break;
    }
    case 'hua_heal': {
      let target: HeroUnit | null = null;
      let lowest = 1;
      for (const h of state.heroes) {
        if (h.row !== row) continue;
        const ratio = h.hp / h.maxHp;
        if (ratio < lowest) {
          lowest = ratio;
          target = h;
        }
      }
      if (target && target.hp < target.maxHp) {
        const amt = healAmount(lv);
        target.hp = Math.min(target.maxHp, target.hp + amt);
        floatText(state, target.col * CELL_W + 20, target.row * CELL_H + 10, `+${amt}`, 0x81c784, 900);
      }
      break;
    }
    case 'li_push': {
      const dist = pushCols(lv) * CELL_W;
      let pushed = 0;
      for (const e of state.enemies) {
        if (e.row !== row) continue;
        const ec = Math.floor(e.x / CELL_W);
        if (ec - col >= 1 && ec - col <= 3) {
          if (enemyImmuneToKnockback(e)) {
            floatText(state, e.x, e.row * CELL_H + 16, '免疫', 0x90caf9, 800);
            continue;
          }
          e.x = Math.min(COLS * CELL_W - 16, e.x + dist);
          pushed++;
        }
      }
      if (pushed > 0) {
        floatText(state, col * CELL_W + 40, row * CELL_H + 10, '射石', 0x90caf9, 700);
      }
      break;
    }
    case 'sun_mark': {
      const targets = findAttackTargets(state, hero, 5, false, def.combat);
      const t = targets[0];
      if (t) {
        const breakAmt = defenseBreakAmount(lv);
        t.statuses = applyStatus(t.statuses, 'defenseBreak', breakAmt, MARK_DURATION_MS);
        floatText(state, t.x, t.row * CELL_H + 16, `破甲-${breakAmt}`, 0xffd54f, 800);
      }
      break;
    }
    case 'han_desperate': {
      for (const e of state.enemies) {
        if (isStealthed(e)) continue;
        e.statuses = applyStatus(e.statuses, 'slow', slowPotency(35, lv), SLOW_DURATION_MS);
      }
      floatText(state, col * CELL_W + 20, row * CELL_H + 10, '背水', 0x90caf9, 800);
      break;
    }
    case 'zhao_strike': {
      const targets = findAttackTargets(state, hero, def.combat.attackRangeCols || 7, false, def.combat);
      const t = targets[0];
      if (t) {
        const bonus = skillBonusDamage('zhao_strike', lv);
        damageEnemy(state, t, bonus, { sourceHeroId: hero.uid });
        floatText(state, t.x, t.row * CELL_H + 16, `-${bonus}`, 0x64b5f6, 700);
        const strikeCol = Math.floor(t.x / CELL_W);
        const splash = Math.round(bonus * ZHAO_STRIKE_COLUMN_SPLASH_RATIO);
        if (splash > 0) {
          for (const e of state.enemies) {
            if (e.uid === t.uid) continue;
            if (isCharmed(e.statuses)) continue;
            if (isStealthed(e)) continue;
            if (Math.floor(e.x / CELL_W) !== strikeCol) continue;
            damageEnemy(state, e, splash, { sourceHeroId: hero.uid });
            floatText(state, e.x, e.row * CELL_H + 16, `-${splash}`, 0x90caf9, 600);
          }
        }
      }
      break;
    }
    case 'xiang_cleave':
    case 'xiang_quake': {
      const bonus = skillBonusDamage('xiang_quake', lv) || skillBonusDamage('xiang_cleave', lv);
      const push = pushCols(lv) * CELL_W * 1.6;
      for (const e of state.enemies) {
        if (e.row !== row) continue;
        if (isStealthed(e)) continue;
        const ec = Math.floor(e.x / CELL_W);
        if (ec - col < 1 || ec - col > 4) continue;
        damageEnemy(state, e, bonus, { sourceHeroId: hero.uid });
        if (!enemyImmuneToKnockback(e)) {
          e.x = Math.min(COLS * CELL_W - 16, e.x + push);
        }
      }
      floatText(state, col * CELL_W + 40, row * CELL_H + 10, '霸王震', 0xff7043, 800);
      break;
    }
    case 'li_frost':
    case 'li_drunken_storm': {
      if (skill.id === 'li_frost') {
        for (const e of state.enemies) {
          if (e.row !== row) continue;
          if (isStealthed(e)) continue;
          const ec = Math.floor(e.x / CELL_W);
          if (ec - col >= 1 && ec - col <= 3) {
            e.statuses = applyStatus(e.statuses, 'frozen', 1, FREEZE_DURATION_MS);
          }
        }
        floatText(state, col * CELL_W + 30, row * CELL_H + 10, '霜华', 0x81d4fa, 800);
        break;
      }
      const dmg = skillBonusDamage('li_drunken_storm', lv);
      for (let r = 0; r < ROWS; r++) {
        let front: EnemyUnit | null = null;
        let minX = Infinity;
        for (const e of state.enemies) {
          if (e.row !== r) continue;
          if (isStealthed(e)) continue;
          const ec = Math.floor(e.x / CELL_W);
          if (ec - col < 1 || ec - col > 5) continue;
          if (e.x < minX) { minX = e.x; front = e; }
        }
        if (front) {
          damageEnemy(state, front, dmg, { trueDamage: true, sourceHeroId: hero.uid });
          if (state.enemies.some((x) => x.uid === front!.uid)) {
            front.statuses = applyStatus(front.statuses, 'blind', 1, BLIND_DURATION_MS);
          }
        }
      }
      floatText(state, col * CELL_W + 20, row * CELL_H + 10, '醉剑!', 0x81d4fa, 900);
      break;
    }
    case 'meng_fortify': {
      const amt = fortifyHealAmount(lv);
      hero.hp = Math.min(hero.maxHp, hero.hp + amt);
      floatText(state, col * CELL_W + 20, row * CELL_H + 10, `+${amt}`, 0x90a4ae, 900);
      break;
    }
    case 'daji_nine_tails': {
      let hit = 0;
      const charmMs = charmDuration(def, lv) + 2500;
      for (const e of state.enemies) {
        if (e.row !== row) continue;
        if (isStealthed(e)) continue;
        const ec = Math.floor(e.x / CELL_W);
        if (ec - col < 1 || ec - col > 4) continue;
        const pctDmg = Math.round(e.maxHp * (0.22 + lv * 0.012));
        damageEnemy(state, e, pctDmg, { trueDamage: true, sourceHeroId: hero.uid });
        if (state.enemies.some((x) => x.uid === e.uid)) {
          e.statuses = applyStatus(e.statuses, 'charmed', 1, charmMs);
          e.statuses = applyStatus(e.statuses, 'poison', poisonDps(lv) + 4, POISON_DURATION_MS);
          hit++;
        }
      }
      if (hit > 0) {
        floatText(state, col * CELL_W + 30, row * CELL_H + 10, `九尾×${hit}`, 0xec407a, 1000);
      }
      break;
    }
    case 'huo_charge': {
      const allEnemies = state.enemies.filter((e) => {
        if (isCharmed(e.statuses)) return false;
        if (isStealthed(e)) return false;
        return true;
      });
      allEnemies.sort((a, b) => b.x - a.x); // farthest first
      const target = allEnemies[0];
      if (target) {
        const targetCol = Math.floor(target.x / CELL_W);
        const bonus = huoChargeDamage(def, lv);
        for (const e of state.enemies) {
          if (isCharmed(e.statuses)) continue;
          if (isStealthed(e)) continue;
          const ec = Math.floor(e.x / CELL_W);
          if (ec >= col + 1 && ec <= targetCol) {
            damageEnemy(state, e, bonus, { sourceHeroId: hero.uid });
            floatText(state, e.x, e.row * CELL_H + 14, `-${bonus}`, 0xff8a65, 600);
          }
        }
        floatText(state, target.x, target.row * CELL_H + 14, '🐎冲锋', 0xff8a65, 800);
      }
      break;
    }
    case 'zhou_fire_wall': {
      const fireDmg = skillBonusDamage('zhou_fire', lv);
      const endCol = Math.min(COLS - 1, col + 4);
      for (let c = col + 1; c <= endCol; c++) {
        const existing = state.hazards.find((h) => h.row === row && h.col === c);
        if (!existing || existing.remainingMs <= 0) {
          state.hazards.push({
            uid: uid(state), row, col: c, remainingMs: ZHOU_FIRE_DURATION_MS,
            poisonDps: fireDmg * (1000 / ZHOU_FIRE_TICK_MS),
          });
        }
      }
      floatText(state, col * CELL_W + 64, row * CELL_H + 14, '🔥赤壁', 0xff9800, 900);
      break;
    }
    case 'wei_shield': {
      const shieldAmt = weiShieldAmount(def, lv);
      let shielded = 0;
      for (const ally of state.heroes) {
        if (ally.row !== row) continue;
        ally.hp += shieldAmt;
        if (ally.hp > ally.maxHp) ally.hp = ally.maxHp;
        shielded++;
      }
      if (shielded > 0) {
        floatText(state, col * CELL_W + 20, row * CELL_H + 10, `🛡+${shieldAmt}×${shielded}`, 0x90caf9, 900);
      }
      break;
    }
    case 'jing_dagger': {
      const bonus = jingDaggerDamage(def, lv);
      const targets = state.enemies.filter((e) => {
        if (isCharmed(e.statuses)) return false;
        if (isStealthed(e)) return false;
        const ec = Math.floor(e.x / CELL_W);
        // 啃自己的敌人同列也能打到
        if (e.attackingHeroId === hero.uid) return e.row === row;
        return ec === col + 1 && e.row === row;
      });
      const t = targets[0];
      if (t) {
        damageEnemy(state, t, bonus, { sourceHeroId: hero.uid });
        floatText(state, t.x, t.row * CELL_H + 16, `🗡-${bonus}`, 0xe53935, 700);
      }
      // 荆轲回复：回血不破上限，吸血可破上限（每3刀满血吸血突破一次）
      const regenPer2Sec: number[] = [0, 0, 0, 0, 0, 100, 125, 200, 290, 370, 400];
      const lifestealPct: number[] = [0, 0.5, 1.0, 1.7, 2.0, 0, 0, 0, 0, 0, 4.0];
      const regenAmount = Math.round((regenPer2Sec[lv] ?? 0) * 1.5 / 2);
      const lsAmount = t ? Math.round(bonus * (lifestealPct[lv] ?? 0)) : 0;
      if (state.healLocked && lv < 10) break; // 绝生使禁疗
      if (state.curseReversed) {
        hero.hp -= regenAmount + (t ? lsAmount : 0);
        if (hero.hp <= 0) removeHero(state, hero);
        floatText(state, col * CELL_W + 20, row * CELL_H + 4, `💀反转!`, 0x7c4dff, 700);
        break;
      }
      // 回血部分：不可突破上限
      if (regenAmount > 0 && hero.hp < hero.maxHp) {
        hero.hp = Math.min(hero.maxHp, hero.hp + regenAmount);
      }
      // 吸血部分：满血时累积突破上限
      if (lsAmount > 0) {
        if (hero.hp >= hero.maxHp) {
          hero.overflowHeal += lsAmount;
          hero.overflowHits++;
          if (hero.overflowHits >= 3) {
            hero.maxHp += hero.overflowHeal;
            floatText(state, col * CELL_W + 20, row * CELL_H + 8, `⬆上限+${hero.overflowHeal}`, 0xffd700, 900);
            hero.overflowHeal = 0;
            hero.overflowHits = 0;
          } else {
            floatText(state, col * CELL_W + 20, row * CELL_H + 4, `蓄${hero.overflowHits}/3`, 0xffab00, 500);
          }
        } else {
          hero.hp = Math.min(hero.maxHp, hero.hp + lsAmount);
        }
      }
      // 共生体：窃取治疗
      const symbiote = state.enemies.find((e) => enemyHasMechanic(e, 'symbiote') && e.attackingHeroId === hero.uid);
      if (symbiote && (regenAmount > 0 || lsAmount > 0)) {
        const stolen = regenAmount + (t ? lsAmount : 0);
        symbiote.hp = Math.min(symbiote.maxHp, symbiote.hp + stolen);
        floatText(state, symbiote.x, symbiote.row * CELL_H + 10, `🔗+${stolen}`, 0x26c6da, 500);
      }
      if (regenAmount > 0 && hero.hp < hero.maxHp) {
        floatText(state, col * CELL_W + 20, row * CELL_H + 4, `+${regenAmount}`, 0x6abf69, 400);
      }
      break;
    }
    case 'diao_duel': {
      const candidates = state.enemies.filter((e) => {
        if (isCharmed(e.statuses)) return false;
        if (isStealthed(e)) return false;
        return true;
      });
      candidates.sort((a, b) => (b.damage + b.maxHp) - (a.damage + a.maxHp));
      const picked = candidates.slice(0, 2);
      if (picked.length >= 2) {
        const [a, b] = picked as [EnemyUnit, EnemyUnit];
        const ms = diaoDuelCharmMs(lv);
        a.statuses = applyStatus(a.statuses, 'charmed', 1, ms);
        a.attackingEnemyId = b.uid;
        b.statuses = applyStatus(b.statuses, 'charmed', 1, ms);
        b.attackingEnemyId = a.uid;
        floatText(state, a.x, a.row * CELL_H + 10, '💃互殴', 0xec407a, 900);
        floatText(state, b.x, b.row * CELL_H + 10, '💃互殴', 0xec407a, 900);
      }
      break;
    }
    case 'luban_turret': {
      const turrets = state.turrets.filter((t) => t.row === row);
      if (turrets.length >= LUBAN_MAX_TURRETS) break;
      const range = lubanTurretRange(lv);
      const atk = lubanTurretAttack(lv);
      for (let c = col + 1; c < COLS; c++) {
        const cell = getCell(state.grid, row, c);
        if (!cell || cell.heroId !== null) continue;
        const occupied = state.turrets.some((t) => t.row === row && t.col === c);
        if (occupied) continue;
        state.turrets.push({
          uid: uid(state), row, col: c,
          hp: LUBAN_TURRET_HP, maxHp: LUBAN_TURRET_HP,
          attack: atk, attackIntervalMs: LUBAN_TURRET_INTERVAL_MS,
          rangeCols: range, attackLeftMs: LUBAN_TURRET_INTERVAL_MS * 0.5,
        });
        floatText(state, c * CELL_W + 20, row * CELL_H + 10, '🏹连弩', 0xffd54f, 800);
        break;
      }
      break;
    }
    case 'huang_snipe': {
      const t2 = findAttackTargets(state, hero, 7, false, def.combat)[0];
      if (t2) { const d = 80 + (lv-1)*8; damageEnemy(state, t2, d, {sourceHeroId:hero.uid}); floatText(state, t2.x, t2.row*CELL_H+16, `🏹-${d}`, 0xff9800, 600); }
      break;
    }
    case 'zhang_thunder': {
      const tgs = [...state.enemies].filter(e=>!isCharmed(e.statuses)&&!isStealthed(e)).sort(()=>Math.random()-0.5).slice(0,3);
      for (const e of tgs) { damageEnemy(state, e, 100, {trueDamage:true,sourceHeroId:hero.uid}); floatText(state, e.x, e.row*CELL_H+10, '⚡-100', 0xffeb3b, 600); }
      break;
    }
    case 'cao_shield': {
      for (const ally of state.heroes) { if (ally.row!==row) continue; ally.maxHp+=15; ally.hp+=15; }
      floatText(state, col*CELL_W+20, row*CELL_H+10, '🐢+15甲', 0x8d6e63, 600);
      break;
    }
    case 'shen_funds': {
      const amt = 18 + (lv-1)*6 + (lv>=3?15:0);
      state.battleFunds += amt;
      floatText(state, col*CELL_W+20, row*CELL_H+20, `💰+${amt}`, 0xffd700, 800);
      break;
    }
    case 'wang_speed': {
      for (const h of state.heroes) { h.attackLeftMs = Math.max(0, h.attackLeftMs*0.7); }
      floatText(state, GRID_W/2, GRID_H/2, '⏩加速!', 0x4fc3f7, 800);
      break;
    }
    case 'ying_terracotta': {
      const spawnX = (col + 1) * CELL_W;
      for (let i=0; i<3; i++) {
        state.minions.push({
          uid: uid(state), row, x: spawnX + i*20,
          hp: 3000+lv*150, maxHp: 3000+lv*150, damage: 100+lv*8, attackIntervalMs: 1000, attackLeftMs: 300+i*200,
          speed: 0.30,
        });
      }
      floatText(state, spawnX, row*CELL_H+10, `🧲兵马俑×3!`, 0xbcaaa4, 1000);
      break;
    }
    case 'sima_copy': {
      const tgts = state.enemies.filter(e=>!isCharmed(e.statuses)&&!isStealthed(e));
      if (tgts.length>0) {
        const src = tgts[Math.floor(Math.random()*tgts.length)]!;
        state.minions.push({
          uid: uid(state), row, x: COLS*CELL_W-10,
          hp: Math.round(src.maxHp*0.5), maxHp: Math.round(src.maxHp*0.5),
          damage: Math.round(src.damage*0.5), attackIntervalMs: 1500, attackLeftMs: 500,
          speed: src.speed,
        });
        floatText(state, COLS*CELL_W-10, row*CELL_H+10, `🔄复刻${enemyDef(src.defId).name}`, 0xce93d8, 800);
      }
      break;
    }
    case 'zhong_exorcise': {
      const low = state.enemies.filter(e=>!isCharmed(e.statuses)&&e.hp/e.maxHp<0.15&&!enemyHasMechanic(e,'qin_shihuang')&&!enemyHasMechanic(e,'chi_you')&&!enemyHasMechanic(e,'ultimate_dragon'));
      if (low.length>0) { killEnemy(state, low[0]!); floatText(state, low[0]!.x, low[0]!.row*CELL_H+10, '💀捉鬼!', 0x7c4dff, 900); }
      break;
    }
    case 'nv_bless': {
      const mult = isFusionMode()?1.4:1.2;
      for (const h of state.heroes) { h.maxHp=Math.round(h.maxHp*mult); h.hp=Math.round(h.hp*mult); }
      floatText(state, GRID_W/2, GRID_H/2, '🌟补天!', 0xffd700, 1000);
      break;
    }
    case 'zhu_burn': {
      for (const e of state.enemies) { e.statuses=applyStatus(e.statuses,'poison',15+lv*2,4000); }
      floatText(state, GRID_W/2, GRID_H/2, '🔥燎原!', 0xff6d00, 800);
      break;
    }
    case 'gong_push': {
      for (const e of state.enemies) { e.x=Math.max(0, e.x-CELL_W); }
      floatText(state, GRID_W/2, GRID_H/2, '🌊排壑!', 0x29b6f6, 900);
      break;
    }
    default:
      break;
  }
}

function processHeroSkills(state: BattleState, dt: number): void {
  for (const hero of state.heroes) {
    if (isSilenced(hero.statuses)) continue;
    if (state.skillsLocked) continue; // 禁技碑
    const def = heroDef(hero.defId);
    for (const skill of unlockedSkills(def, hero.level)) {
      if (skill.kind !== 'active_interval' || !skill.intervalMs) continue;
      let interval = skill.intervalMs;
      if (skill.id === 'su_gourmet_charm') interval = dishInterval(def, hero.level);
      if (skill.id === 'tun_open_funds') interval = fundProduceInterval(def, hero.level);
      const cdMul = getHeroSkillCdMultiplier(state);
      interval = Math.round(interval * cdMul);

      hero.skillCooldowns[skill.id] = (hero.skillCooldowns[skill.id] ?? interval) - dt;
      if (hero.skillCooldowns[skill.id] > 0) continue;

      executeSkill(state, hero, skill);
      hero.skillCooldowns[skill.id] = interval;
    }
  }
}

// --- 貂蝉被动扩散 ---
function checkDiaoSpread(state: BattleState, def: HeroDef, hero: HeroUnit, killedEnemy: EnemyUnit): void {
  if (!def.skills.some((s) => s.id === 'diao_spread')) return;
  if (hero.level < 4) return;
  const ec = Math.floor(killedEnemy.x / CELL_W);
  for (const e of state.enemies) {
    if (e.uid === killedEnemy.uid) continue;
    if (isCharmed(e.statuses)) continue;
    if (isStealthed(e)) continue;
    const tc = Math.floor(e.x / CELL_W);
    if (Math.abs(tc - ec) > DIAO_SPREAD_RANGE_COLS) continue;
    e.statuses = applyStatus(e.statuses, 'charmed', 1, DIAO_SPREAD_CHARM_MS);
    floatText(state, e.x, e.row * CELL_H + 10, '💃魅惑', 0xec407a, 700);
  }
}

// --- 友军陶俑兵 ---
function processMinions(state: BattleState, dt: number): void {
  const dtSec = dt / 1000;
  for (const m of [...state.minions]) {
    m.attackLeftMs -= dt;
    m.x += m.speed * CELL_W * dtSec; // 往右走，迎击敌军
    // 兵马俑索敌——遇到敌人停下来互啃
    const blocker2 = state.enemies.find((e) => {
      if (isCharmed(e.statuses)) return false;
      if (isStealthed(e)) return false;
      return e.row === m.row && e.x > m.x && e.x - m.x < CELL_W * 1.1;
    });
    if (blocker2) {
      // 停下来互啃，不继续前进
      if (m.attackLeftMs <= 0) {
        m.attackLeftMs = m.attackIntervalMs;
        blocker2.hp -= m.damage;
        floatText(state, blocker2.x, blocker2.row * CELL_H + 10, `🗿${m.damage}`, 0xbcaaa4, 400);
        if (blocker2.hp <= 0) killEnemy(state, blocker2);
      }
      m.hp -= getEnemyBiteDamage(blocker2) * dtSec;
    } else {
      // 没敌人阻挡才往前走
      m.x += m.speed * CELL_W * dtSec;
    }
    if (m.hp <= 0 || m.x > COLS * CELL_W + 20) {
      state.minions = state.minions.filter((x) => x.uid !== m.uid);
    }
  }
}

// --- 鲁班连弩攻击 ---
function processTurretAttacks(state: BattleState, dt: number): void {
  for (const turret of [...state.turrets]) {
    turret.attackLeftMs -= dt;
    if (turret.attackLeftMs > 0) continue;
    turret.attackLeftMs = turret.attackIntervalMs;
    const targets = state.enemies.filter((e) => {
      if (isCharmed(e.statuses)) return false;
      if (isStealthed(e)) return false;
      const ec = Math.floor(e.x / CELL_W);
      return ec >= turret.col + 1 && ec <= turret.col + turret.rangeCols && e.row === turret.row;
    });
    targets.sort((a, b) => a.x - b.x);
    const t = targets[0];
    if (t) {
      damageEnemy(state, t, turret.attack, { sourceHeroId: 'turret' });
      floatText(state, t.x, t.row * CELL_H + 14, `${turret.attack}`, 0xffd54f, 500);
      turret.hp -= 2; // 连弩磨损
      if (turret.hp <= 0) {
        state.turrets = state.turrets.filter((tr) => tr.uid !== turret.uid);
        floatText(state, turret.col * CELL_W + 20, turret.row * CELL_H + 10, '💥损毁', 0xff5252, 600);
      }
    }
  }
}

// --- 寄生蝨 ---
function tickParasite(state: BattleState, enemy: EnemyUnit, dt: number): void {
  if (enemy.mechanic.parasiteTarget) {
    const host = state.heroes.find((h) => h.uid === enemy.mechanic.parasiteTarget);
    if (!host || host.hp <= 0) {
      enemy.mechanic.parasiteTarget = null;
      enemy.attackingHeroId = null;
      return;
    }
    enemy.skillCooldowns.parasite = (enemy.skillCooldowns.parasite ?? 0) - dt;
    if (enemy.skillCooldowns.parasite <= 0) {
      const drain = Math.round(host.hp * PARASITE_DRAIN_RATIO);
      host.hp -= drain;
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + drain);
      floatText(state, host.col * CELL_W + 20, host.row * CELL_H + 10, `🩸-${drain}`, 0xe57373, 600);
      if (host.hp <= 0) {
        removeHero(state, host);
        enemy.mechanic.parasiteTarget = null;
        enemy.attackingHeroId = null;
      }
      enemy.skillCooldowns.parasite = PARASITE_DRAIN_INTERVAL_MS;
    }
    enemy.x = (host.col + 1) * CELL_W - 14;
    return;
  }
  const hero = findHeroTarget(state, enemy);
  if (hero) {
    enemy.mechanic.parasiteTarget = hero.uid;
    enemy.attackingHeroId = hero.uid;
    enemy.x = (hero.col + 1) * CELL_W - 14;
    floatText(state, hero.col * CELL_W + 20, hero.row * CELL_H + 10, '🔴附身', 0xe57373, 700);
  }
}

// --- 裂地鼹遁地 ---
function tickTunnelMole(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.burrow = (enemy.skillCooldowns.burrow ?? 0) - dt;
  if (enemy.mechanic.burrowed) {
    const remaining = enemy.skillCooldowns.burrow;
    if (remaining <= 0) {
      enemy.mechanic.burrowed = false;
      enemy.skillCooldowns.burrow = TUNNEL_BURROW_INTERVAL_MS;
    }
    return;
  }
  if (enemy.skillCooldowns.burrow <= 0) {
    enemy.mechanic.burrowed = true;
    enemy.skillCooldowns.burrow = TUNNEL_BURROW_DURATION_MS;
    floatText(state, enemy.x, enemy.row * CELL_H + 10, '🕳️遁地', 0x8d6e63, 600);
  }
}

function isBurrowed(enemy: EnemyUnit): boolean {
  return !!enemy.mechanic.burrowed;
}

// --- 分阵旗手 ---
function tickBannerBearer(state: BattleState, enemy: EnemyUnit, dt: number): void {
  const existingFlags = state.flags.filter((f) => f.ownerEnemyId === enemy.uid);
  if (existingFlags.length >= BANNER_MAX_FLAGS) return;
  enemy.skillCooldowns.banner = (enemy.skillCooldowns.banner ?? 0) - dt;
  if (enemy.skillCooldowns.banner <= 0) {
    const ec = Math.floor(enemy.x / CELL_W);
    for (let r = 0; r < ROWS; r++) {
      if (r === enemy.row) continue;
      if (existingFlags.some((f) => f.row === r)) continue;
      const flagCol = Math.max(0, ec - 1);
      state.flags.push({
        uid: uid(state), row: r, col: flagCol,
        hp: BANNER_FLAG_HP, maxHp: BANNER_FLAG_HP,
        ownerEnemyId: enemy.uid,
      });
      floatText(state, flagCol * CELL_W + 20, r * CELL_H + 10, '🚩分阵', 0x42a5f5, 700);
      break;
    }
    enemy.skillCooldowns.banner = BANNER_SPAWN_INTERVAL_MS;
  }
}

function processFlagSpawning(state: BattleState, dt: number): void {
  for (const flag of [...state.flags]) {
    for (const hero of state.heroes) {
      if (hero.row === flag.row && hero.col <= flag.col) {
        flag.hp -= (heroAttackDamage(heroDef(hero.defId), hero.level) * dt) / 3000;
      }
    }
    if (flag.hp <= 0) {
      state.flags = state.flags.filter((f) => f.uid !== flag.uid);
      floatText(state, flag.col * CELL_W + 20, flag.row * CELL_H + 10, '💥旗毁', 0xff5252, 500);
    }
  }
}

// --- 全局敌军机制（光环类） ---
function processEnemyMechanics(state: BattleState, _dt: number): void {
  // 反甲玄龟 — 荆棘光环
  for (const turtle of state.enemies) {
    if (!enemyHasMechanic(turtle, 'thorn_turtle')) continue;
    if (isCharmed(turtle.statuses)) continue;
    const tc = Math.floor(turtle.x / CELL_W);
    for (const ally of state.enemies) {
      if (ally.uid === turtle.uid) continue;
      if (ally.row !== turtle.row) continue;
      const ac = Math.floor(ally.x / CELL_W);
      if (ac < tc || ac > tc + TURTLE_THORNS_AURA_COLS) continue;
      ally.mechanic.thornsAura = true;
    }
  }
  // 狂化萨满 — 狂暴光环
  for (const shaman of state.enemies) {
    if (!enemyHasMechanic(shaman, 'frenzy_shaman')) continue;
    if (isCharmed(shaman.statuses)) continue;
    for (const ally of state.enemies) {
      if (ally.uid === shaman.uid) continue;
      if (ally.row !== shaman.row) continue;
      ally.mechanic.frenzied = true;
    }
  }
  // 禁言·封口令 — 锁定最高产费英雄
  let fundSealerAlive = false;
  for (const sealer of state.enemies) {
    if (!enemyHasMechanic(sealer, 'fund_sealer')) continue;
    if (isCharmed(sealer.statuses)) continue;
    fundSealerAlive = true;
    if (!sealer.mechanic.sealed) {
      sealer.mechanic.sealed = true;
      for (const hero of state.heroes) {
        if (heroDef(hero.defId).skills.some((s) => s.id === 'tun_open_funds')) {
          floatText(state, hero.col * CELL_W + 20, hero.row * CELL_H + 10, '🔇封口!', 0xff5252, 1000);
        }
      }
    }
  }
  if (!fundSealerAlive) {
    for (const sealer of state.enemies) {
      if (enemyHasMechanic(sealer, 'fund_sealer')) sealer.mechanic.sealed = false;
    }
  }
  state.fundSealerAlive = fundSealerAlive;
  // 瘟神·绝生使 — 全场禁疗
  state.healLocked = state.enemies.some((e) => enemyHasMechanic(e, 'plague_god') && !isCharmed(e.statuses));
  // 深渊·无光者 — 全场射程-3
  state.rangeReduction = state.enemies.some((e) => enemyHasMechanic(e, 'dark_suppressor') && !isCharmed(e.statuses)) ? DARK_RANGE_REDUCTION : 0;
  // 迷雾·蜃龙 — 第3-5列迷雾
  state.mistActive = state.enemies.some((e) => enemyHasMechanic(e, 'mist_dragon') && !isCharmed(e.statuses));
  // 通胀·虚币兽 — 费用+40%
  state.costInflated = state.enemies.some((e) => enemyHasMechanic(e, 'inflator') && !isCharmed(e.statuses));
  // 诅咒碑：全场吸血反转
  state.curseReversed = state.enemies.some((e) => enemyHasMechanic(e, 'curse_monolith') && !isCharmed(e.statuses));
  // 禁技碑：全场禁技能
  state.skillsLocked = state.enemies.some((e) => enemyHasMechanic(e, 'silence_monolith') && !isCharmed(e.statuses));
  // 共生体：链接英雄→窃取治疗
  for (const sym of state.enemies) {
    if (!enemyHasMechanic(sym, 'symbiote')) continue;
    if (isCharmed(sym.statuses)) continue;
    if (!sym.attackingHeroId) {
      const target = state.heroes.reduce((a, b) => (a.maxHp > b.maxHp) ? a : b);
      if (target) sym.attackingHeroId = target.uid;
    }
  }
  // 封禁·阵眼 — 跑到第3列封锁同行后方
  for (const sealer of state.enemies) {
    if (!enemyHasMechanic(sealer, 'formation_sealer')) continue;
    if (isCharmed(sealer.statuses)) continue;
    const sc = Math.floor(sealer.x / CELL_W);
    if (sc <= 3 && !sealer.mechanic.formationSealed) {
      sealer.mechanic.formationSealed = true;
    }
  }
}

// ===== 融合专属机制 =====

// --- 镜像·复制者：复制场上最高等级英雄 ---
function tickMirrorCopier(state: BattleState, enemy: EnemyUnit): void {
  enemy.mechanic.mirroredHero = true;
  if (state.heroes.length === 0) return;
  const best = state.heroes.reduce((a, b) => (a.level > b.level) ? a : b);
  const hdef = heroDef(best.defId);
  const hp = Math.round(heroMaxHp(hdef, best.level) * MIRROR_COPIER_STAT_RATIO);
  const dmg = Math.round(heroAttackDamage(hdef, best.level) * MIRROR_COPIER_STAT_RATIO);
  enemy.maxHp = hp; enemy.hp = hp;
  enemy.damage = dmg; enemy.defense = 30;
  floatText(state, enemy.x, enemy.row * CELL_H + 10, `🪞复刻Lv${best.level}!`, 0xec407a, 1200);
}

// --- 金身罗汉：每15秒无敌5秒+冲刺1列 ---
function tickGoldenArhat(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.golden = (enemy.skillCooldowns.golden ?? GOLDEN_INVINCIBLE_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.golden <= 0) {
    enemy.mechanic.invincible = true;
    enemy.x = Math.max(0, enemy.x - CELL_W); // 冲刺1列
    floatText(state, enemy.x, enemy.row * CELL_H + 10, '✨无敌冲刺!', 0xffd700, 800);
    setTimeout(() => { enemy.mechanic.invincible = false; }, GOLDEN_INVINCIBLE_DURATION_MS);
    enemy.skillCooldowns.golden = GOLDEN_INVINCIBLE_INTERVAL_MS;
  }
}

// ===== BOSS 机制 =====

// --- 始皇·祖龙：每12秒全屏龙息，所有英雄+兵马俑扣当前HP 30% ---
function tickQinShihuang(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.dragon = (enemy.skillCooldowns.dragon ?? 12000) - dt;
  if (enemy.skillCooldowns.dragon <= 0) {
    for (const hero of state.heroes) {
      const dmg = Math.round(hero.hp * 0.3);
      hero.hp -= dmg;
      if (hero.hp <= 0) removeHero(state, hero);
    }
    for (const m of state.minions) {
      m.hp -= Math.round(m.hp * 0.3);
    }
    state.minions = state.minions.filter((m) => m.hp > 0);
    floatText(state, GRID_W / 2, GRID_H / 2, '🐉祖龙之息!', 0xffd700, 1200);
    enemy.skillCooldowns.dragon = 12000;
  }
}

// ===== 10 个新机制怪 (v3) =====

// --- 蚩尤·兵主：每15秒召唤亡灵，全场英雄-15%当前HP ---
function tickChiYou(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.chi = (enemy.skillCooldowns.chi ?? 15000) - dt;
  if (enemy.skillCooldowns.chi <= 0) {
    for (const hero of state.heroes) {
      const dmg = Math.round(hero.hp * 0.15);
      hero.hp -= dmg;
      if (hero.hp <= 0) removeHero(state, hero);
    }
    floatText(state, GRID_W / 2, GRID_H / 2, '⚰️兵主降世!', 0x8b0000, 1200);
    enemy.skillCooldowns.chi = 15000;
  }
}

// --- 血月·屠戮者：每8秒对全场HP最高英雄造成50%当前HP伤害 ---
function tickBloodMoon(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.blood = (enemy.skillCooldowns.blood ?? 8000) - dt;
  if (enemy.skillCooldowns.blood <= 0 && state.heroes.length > 0) {
    const best = state.heroes.reduce((a, b) => (a.maxHp > b.maxHp) ? a : b);
    const dmg = Math.round(best.hp * 0.5);
    best.hp -= dmg;
    floatText(state, best.col * CELL_W + 20, best.row * CELL_H + 10, `💢血月-${dmg}`, 0xd32f2f, 900);
    if (best.hp <= 0) removeHero(state, best);
    enemy.skillCooldowns.blood = 8000;
  }
}

// --- 烈日·金乌：每5秒焚全场英雄+兵马俑10%最大HP ---
function tickSunCrow(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.sun = (enemy.skillCooldowns.sun ?? 5000) - dt;
  if (enemy.skillCooldowns.sun <= 0) {
    for (const hero of state.heroes) {
      const dmg = Math.round(hero.maxHp * 0.1);
      hero.hp -= dmg;
      if (hero.hp <= 0) removeHero(state, hero);
    }
    for (const m of state.minions) { m.hp -= Math.round(m.maxHp * 0.1); }
    state.minions = state.minions.filter((m) => m.hp > 0);
    floatText(state, GRID_W / 2, GRID_H / 2, '☀️金乌焚天!', 0xffab00, 900);
    enemy.skillCooldowns.sun = 5000;
  }
}

// --- 洪水·河伯：每8秒随机一行推英雄后退1格 ---
function tickFloodGod(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.flood = (enemy.skillCooldowns.flood ?? FLOOD_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.flood <= 0) {
    const row = Math.floor(Math.random() * ROWS);
    for (const hero of state.heroes) {
      if (hero.row !== row) continue;
      if (hero.col > 0) {
        const oldCol = hero.col;
        hero.col--;
        const oldCell = getCell(state.grid, hero.row, oldCol);
        if (oldCell) oldCell.heroId = null;
        const newCell = getCell(state.grid, hero.row, hero.col);
        if (newCell && !newCell.heroId) newCell.heroId = hero.uid;
        else hero.col = oldCol;
      } else {
        hero.hp -= Math.round(hero.hp * 0.15);
        if (hero.hp <= 0) removeHero(state, hero);
      }
    }
    floatText(state, CELL_W * 3, row * CELL_H + 10, '🌊洪水!', 0x29b6f6, 900);
    enemy.skillCooldowns.flood = FLOOD_INTERVAL_MS;
  }
}

// --- 静电·雷兽：每5秒同行英雄麻痹(50%miss,4s) ---
function tickStaticBeast(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.static = (enemy.skillCooldowns.static ?? STATIC_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.static <= 0) {
    for (const hero of state.heroes) {
      if (hero.row !== enemy.row) continue;
      hero.statuses = applyStatus(hero.statuses, 'blind', STATIC_MISS_CHANCE, STATIC_DURATION_MS);
      floatText(state, hero.col * CELL_W + 20, hero.row * CELL_H + 10, '⚡麻痹', 0xffd54f, 600);
    }
    enemy.skillCooldowns.static = STATIC_INTERVAL_MS;
  }
}

// --- 霜降·冰妖：每6秒全场-5%攻速(叠10层) ---
function tickFrostImp(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.frost = (enemy.skillCooldowns.frost ?? FROST_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.frost <= 0) {
    for (const hero of state.heroes) {
      const current = hero.statuses.filter((s) => s.type === 'slow' && s.remainingMs > 0).length;
      if (current < MAX_FROST_STACKS) {
        hero.statuses.push({ type: 'slow', remainingMs: 999999, value: FROST_SPEED_PENALTY * 100 });
      }
    }
    floatText(state, GRID_W / 2, GRID_H / 2, '🧊霜降!', 0x81d4fa, 800);
    enemy.skillCooldowns.frost = FROST_INTERVAL_MS;
  }
}

// --- 诅咒·巫蛊师：每12秒随机英雄反转正面效果8秒 ---
function tickCurseShaman(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.curse = (enemy.skillCooldowns.curse ?? CURSE_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.curse <= 0 && state.heroes.length > 0) {
    const target = state.heroes[Math.floor(Math.random() * state.heroes.length)];
    if (target) {
      // 反转：沉默+煽动一起上（攻友军+不能放技能=反转效果）
      target.statuses = applyStatus(target.statuses, 'silenced', 1, CURSE_DURATION_MS);
      target.statuses = applyStatus(target.statuses, 'agitated', 1, CURSE_DURATION_MS);
      floatText(state, target.col * CELL_W + 20, target.row * CELL_H + 10, '🕸️诅咒!', 0x6a1b9a, 900);
    }
    enemy.skillCooldowns.curse = CURSE_INTERVAL_MS;
  }
}

// --- 铁壁·护阵卫：每10秒同行后方友军套盾(30%自身HP) ---
function tickIronGuardian(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.guard = (enemy.skillCooldowns.guard ?? GUARDIAN_SHIELD_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.guard <= 0) {
    const ec = Math.floor(enemy.x / CELL_W);
    for (const ally of state.enemies) {
      if (ally.uid === enemy.uid) continue;
      if (ally.row !== enemy.row) continue;
      const ac = Math.floor(ally.x / CELL_W);
      if (ac >= ec) continue; // 只保护后方的
      const shield = Math.round(enemy.maxHp * GUARDIAN_SHIELD_HP_RATIO);
      ally.hp = Math.min(ally.maxHp + shield, ally.hp + shield);
      floatText(state, ally.x, ally.row * CELL_H + 10, '🛡', 0x90a4ae, 400);
    }
    floatText(state, enemy.x, enemy.row * CELL_H + 10, '🏰护阵!', 0x78909c, 800);
    enemy.skillCooldowns.guard = GUARDIAN_SHIELD_INTERVAL_MS;
  }
}

// --- 筑城·工事兵：到第4列停下筑墙(800HP挡路) ---
function tickWallBuilder(state: BattleState, enemy: EnemyUnit): void {
  const ec = Math.floor(enemy.x / CELL_W);
  if (ec <= WALL_BUILD_COL) {
    enemy.mechanic.wallBuilt = true;
    state.walls.push({
      row: enemy.row, col: WALL_BUILD_COL,
      hp: WALL_HP, maxHp: WALL_HP,
    });
    floatText(state, WALL_BUILD_COL * CELL_W + 20, enemy.row * CELL_H + 10, '🚧筑墙!', 0x8d6e63, 900);
    // 工事兵死亡
    enemy.hp = 0;
    state.enemies = state.enemies.filter((e) => e.uid !== enemy.uid);
  }
}

// ===== 18 新机制怪 =====

// --- 饕餮·噬金兽：每8秒吞10%战费 ---
function tickGoldDevourer(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.devour = (enemy.skillCooldowns.devour ?? GOLD_DEVOUR_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.devour <= 0) {
    const stolen = Math.round(state.battleFunds * GOLD_DEVOUR_RATIO);
    if (stolen > 0) {
      state.battleFunds -= stolen;
      floatText(state, enemy.x, enemy.row * CELL_H + 10, `💸-${stolen}`, 0xffc107, 900);
    }
    enemy.skillCooldowns.devour = GOLD_DEVOUR_INTERVAL_MS;
  }
}

// --- 天罚·雷公：每10秒劈战力最高英雄40%当前HP ---
function tickThunderGod(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.thunder = (enemy.skillCooldowns.thunder ?? THUNDER_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.thunder <= 0 && state.heroes.length > 0) {
    const target = state.heroes.reduce((a, b) =>
      (a.maxHp + (heroAttackDamage(heroDef(a.defId), a.level) || 0)) >
      (b.maxHp + (heroAttackDamage(heroDef(b.defId), b.level) || 0)) ? a : b
    );
    const dmg = Math.round(target.hp * THUNDER_HP_RATIO);
    target.hp -= dmg;
    floatText(state, target.col * CELL_W + 20, target.row * CELL_H + 10, `⚡-${dmg}`, 0xffeb3b, 1000);
    if (target.hp <= 0) removeHero(state, target);
    enemy.skillCooldowns.thunder = THUNDER_INTERVAL_MS;
  }
}

// --- 深渊·虚空门：每12秒在第1列刷怪 ---
function tickVoidGate(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.gate = (enemy.skillCooldowns.gate ?? VOID_GATE_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.gate <= 0) {
    const row = enemy.row;
    for (let i = 0; i < 3; i++) {
      const e = createEnemyUnit(state, 'bandit', row);
      e.x = CELL_W * 0.5;
      state.enemies.push(e);
    }
    floatText(state, CELL_W * 0.5, row * CELL_H + 10, '🕳️虚空门', 0x7b1fa2, 900);
    enemy.skillCooldowns.gate = VOID_GATE_INTERVAL_MS;
  }
}

// --- 蛛网·缚灵蛛：每6秒缠绕一个英雄4秒 ---
function tickWebSpider(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.web = (enemy.skillCooldowns.web ?? WEB_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.web <= 0 && state.heroes.length > 0) {
    const target = state.heroes[Math.floor(Math.random() * state.heroes.length)];
    if (target) {
      target.statuses = applyStatus(target.statuses, 'frozen', 1, WEB_DURATION_MS);
      floatText(state, target.col * CELL_W + 20, target.row * CELL_H + 10, '🕸️缠绕', 0xb0bec5, 800);
    }
    enemy.skillCooldowns.web = WEB_INTERVAL_MS;
  }
}

// --- 磁暴·牵引兽：每5秒吸全场英雄前进1格 ---
function tickMagnetDrake(state: BattleState, enemy: EnemyUnit, dt: number): void {
  enemy.skillCooldowns.magnet = (enemy.skillCooldowns.magnet ?? MAGNET_INTERVAL_MS) - dt;
  if (enemy.skillCooldowns.magnet <= 0) {
    for (const hero of state.heroes) {
      if (hero.col < COLS - 1) {
        const oldCol = hero.col;
        hero.col += MAGNET_PULL_COLS;
        // 更新 grid
        const oldCell = getCell(state.grid, hero.row, oldCol);
        if (oldCell) oldCell.heroId = null;
        const newCell = getCell(state.grid, hero.row, hero.col);
        if (newCell && !newCell.heroId) newCell.heroId = hero.uid;
        else hero.col = oldCol; // 新位置被占，回退
      }
    }
    floatText(state, enemy.x, enemy.row * CELL_H + 10, '🧲牵引!', 0x00bcd4, 800);
    enemy.skillCooldowns.magnet = MAGNET_INTERVAL_MS;
  }
}

// --- 暗杀·影刃：潜行到第1列才现身，潜行时不啃英雄直接穿过 ---
function tickShadowBlade(state: BattleState, enemy: EnemyUnit): void {
  const ec = Math.floor(enemy.x / CELL_W);
  if (ec <= SHADOW_BLADE_REVEAL_COL && enemy.mechanic.stealth) {
    enemy.mechanic.stealth = false;
    floatText(state, enemy.x, enemy.row * CELL_H + 10, '🗡️现身!', 0xe53935, 800);
  }
}

function isShadowStealthed(enemy: EnemyUnit): boolean {
  return enemyHasMechanic(enemy, 'shadow_blade') && enemy.mechanic.stealth !== false;
}

// --- 幻象·镜花水月：复制战力最高英雄 ---
function spawnMirrorPhantom(state: BattleState, enemy: EnemyUnit): void {
  enemy.mechanic.mirrored = true;
  if (state.heroes.length === 0) return;
  const best = state.heroes.reduce((a, b) =>
    (a.maxHp + a.level * 100) > (b.maxHp + b.level * 100) ? a : b
  );
  const hp = Math.round(best.maxHp * MIRROR_PHANTOM_STAT_RATIO);
  const dmg = Math.round(heroAttackDamage(heroDef(best.defId), best.level) * MIRROR_PHANTOM_STAT_RATIO);
  enemy.maxHp = hp;
  enemy.hp = hp;
  enemy.damage = dmg;
  enemy.speed = 0.28;
  floatText(state, enemy.x, enemy.row * CELL_H + 10, `🪞复制${heroDef(best.defId).name}`, 0xec407a, 1100);
}

// --- 夺舍·附体魔：附身英雄使其攻击友军 ---
function tickPossessor(state: BattleState, enemy: EnemyUnit, _dt: number): void {
  if (enemy.mechanic.possessing) return;
  const hero = findHeroTarget(state, enemy);
  if (hero) {
    enemy.mechanic.possessing = true;
    enemy.attackingHeroId = hero.uid;
    hero.statuses = applyStatus(hero.statuses, 'agitated', 1, POSSESS_DURATION_MS);
    floatText(state, hero.col * CELL_W + 20, hero.row * CELL_H + 10, '🧠夺舍!', 0xab47bc, 1000);
  }
}

// --- 血咒·反噬灵：debuff英雄，吸血变反伤 ---
function tickBloodCurse(state: BattleState, enemy: EnemyUnit): void {
  const hero = findHeroTarget(state, enemy);
  if (hero && !enemy.mechanic.bloodCurseTarget) {
    enemy.mechanic.bloodCurseTarget = hero.uid;
    hero.statuses = applyStatus(hero.statuses, 'silenced', 1, BLOOD_CURSE_DURATION_MS);
    floatText(state, hero.col * CELL_W + 20, hero.row * CELL_H + 10, '🔮血咒!', 0xe91e63, 900);
  }
}

// --- 时空回溯等级恢复 ---
function tickLevelDebuff(state: BattleState): void {
  if (state.levelDebuffMs <= 0) return;
  state.levelDebuffMs = Math.max(0, state.levelDebuffMs - LOGIC_DT_MS);
  if (state.levelDebuffMs <= 0) {
    for (const hero of state.heroes) {
      const origLevel = state.heroLevels[hero.defId] ?? hero.level;
      hero.level = origLevel;
      hero.maxHp = heroMaxHp(heroDef(hero.defId), origLevel);
      hero.hp = Math.min(hero.hp, hero.maxHp);
    }
    floatText(state, GRID_W / 2, GRID_H / 2, '⏳等级恢复!', 0xff9800, 1500);
  }
}

// --- 灼烧扣血 ---
function tickBurnDamage(state: BattleState, dt: number): void {
  const dtSec = dt / 1000;
  for (const hero of state.heroes) {
    if (hero.burnStacks > 0) {
      hero.hp -= BURN_DPS_PER_STACK * hero.burnStacks * dtSec;
      if (hero.hp <= 0) removeHero(state, hero);
    }
  }
  // 霜冻清理：冰妖死后清除
  const frostAlive = state.enemies.some((e) => enemyHasMechanic(e, 'frost_imp') && !isCharmed(e.statuses));
  if (!frostAlive) {
    for (const hero of state.heroes) {
      hero.frostStacks = 0;
      hero.statuses = hero.statuses.filter((s) => s.type !== 'slow' || s.remainingMs >= 999999);
    }
  }
}

// --- 噬时蠕虫全局效果 ---
function tickTimeWorm(state: BattleState): void {
  state.timeWormDeathBonusMs = Math.max(0, state.timeWormDeathBonusMs - LOGIC_DT_MS);
}

function timeWormAlive(state: BattleState): boolean {
  return state.enemies.some((e) => enemyHasMechanic(e, 'time_worm') && e.hp > 0);
}

export function getHeroSkillCdMultiplier(state: BattleState): number {
  if (state.timeWormDeathBonusMs > 0) return 1 - TIME_WORM_DEATH_BONUS_CD;
  if (timeWormAlive(state)) return TIME_WORM_CD_MULT;
  return 1;
}

export function getHeroAtkSpeedMultiplier(state: BattleState): number {
  if (state.timeWormDeathBonusMs > 0) return 1;
  if (timeWormAlive(state)) return 1 - TIME_WORM_SPEED_DEBUFF;
  return 1;
}

// --- 敌军互殴（貂蝉魅惑） ---
function tickEnemyDuel(state: BattleState, dt: number): void {
  const dtSec = dt / 1000;
  for (const enemy of state.enemies) {
    if (!isCharmed(enemy.statuses)) continue;
    if (!enemy.attackingEnemyId) continue;
    const target = state.enemies.find((e) => e.uid === enemy.attackingEnemyId);
    if (!target) {
      enemy.attackingEnemyId = null;
      continue;
    }
    if (!isCharmed(target.statuses)) {
      enemy.attackingEnemyId = null;
      continue;
    }
    const bite = getEnemyBiteDamage(enemy) * dtSec;
    target.hp -= bite;
    if (target.hp <= 0) {
      killEnemy(state, target);
      enemy.attackingEnemyId = null;
    }
  }
}

function tickPoison(state: BattleState, dt: number): void {
  const dtSec = dt / 1000;
  for (const enemy of [...state.enemies]) {
    let dps = 0;
    for (const s of enemy.statuses) {
      if (s.type === 'poison' && s.remainingMs > 0) dps += s.value;
    }
    if (dps > 0) {
      enemy.hp -= dps * dtSec;
      if (enemy.hp <= 0) killEnemy(state, enemy);
    }
  }
  for (const hero of [...state.heroes]) {
    let dps = 0;
    for (const s of hero.statuses) {
      if (s.type === 'poison' && s.remainingMs > 0) dps += s.value;
    }
    if (dps > 0) {
      hero.hp -= dps * dtSec;
      if (hero.hp <= 0) removeHero(state, hero);
    }
  }
}

function tickHeroHazards(state: BattleState): void {
  for (const hero of state.heroes) {
    const hazard = state.hazards.find((h) => h.row === hero.row && h.col === hero.col && h.remainingMs > 0);
    if (hazard) {
      hero.statuses = applyStatus(hero.statuses, 'poison', hazard.poisonDps, 2000);
    }
  }
}

function tickHazards(state: BattleState, dt: number): void {
  state.hazards = state.hazards
    .map((h) => ({ ...h, remainingMs: h.remainingMs - dt }))
    .filter((h) => h.remainingMs > 0);
  tickHeroHazards(state);
}

function tickDeathMarkers(state: BattleState, dt: number): void {
  state.deathMarkers = state.deathMarkers
    .map((m) => ({ ...m, remainingMs: m.remainingMs - dt }))
    .filter((m) => m.remainingMs > 0);
}

function tickStatuses(state: BattleState, dt: number): void {
  for (const e of state.enemies) {
    e.statuses = e.statuses
      .map((s) => ({ ...s, remainingMs: s.remainingMs - dt }))
      .filter((s) => s.remainingMs > 0);
  }
  for (const h of state.heroes) {
    h.statuses = h.statuses
      .map((s) => ({ ...s, remainingMs: s.remainingMs - dt }))
      .filter((s) => s.remainingMs > 0);
  }
}

function tickFloats(state: BattleState, dt: number): void {
  state.floatingTexts = state.floatingTexts
    .map((t) => ({ ...t, remainingMs: t.remainingMs - dt, y: t.y - dt * 0.02 }))
    .filter((t) => t.remainingMs > 0);
}

function checkVictory(state: BattleState): void {
  if (getGameMode() === 'mirror' || getGameMode() === 'mirror_debug') return; // 镜像模式由命数决定胜负
  if (!state.allWavesTriggered || state.spawnQueue.length > 0 || state.enemies.length > 0) return;
  state.phase = 'victory';
}

export function tickBattle(state: BattleState, dt = LOGIC_DT_MS): void {
  if (state.phase !== 'playing') return;
  state.elapsedMs += dt;
  processNaturalFunds(state, dt);
  processWaves(state);
  processSpawnQueue(state);
  processHeroSkills(state, dt);
  processHeroAttacks(state, dt);
  processTurretAttacks(state, dt);
  processMinions(state, dt);
  processEnemyMovement(state, dt);
  processEnemyMechanics(state, dt);
  processFlagSpawning(state, dt);
  tickEnemyDuel(state, dt);
  tickBurnDamage(state, dt);
  tickStatuses(state, dt);
  tickHazards(state, dt);
  tickDeathMarkers(state, dt);
  tickTimeWorm(state);
  tickLevelDebuff(state);
  tickPoison(state, dt);
  tickFloats(state, dt);
  checkVictory(state);
  // 无尽模式不死不休，极速模式超时=失败
  if (getGameMode() === 'speed' && state.elapsedMs >= state.durationMs) {
    state.phase = 'victory'; // 活到时间结束=胜利
    return;
  }
  const m2 = getGameMode();
  if (m2 !== 'endless' && m2 !== 'mirror' && m2 !== 'mirror_debug' &&
    state.enemies.length === 0 &&
    state.spawnQueue.length === 0 &&
    state.allWavesTriggered
  ) {
    state.phase = 'victory';
  }
}

export function selectHero(state: BattleState, defId: string | null): void {
  state.selectedHeroDefId = defId;
}

/** 融合：点击场上英雄选中，再点同类型英雄合成（等级相加） */
export function tryFuseHeroes(state: BattleState, clickedUid: string): 'selected' | 'fused' | 'cancelled' | 'different' {
  const clicked = state.heroes.find((h) => h.uid === clickedUid);
  if (!clicked) return 'cancelled';
  // 没有选中目标 → 选中当前英雄
  if (!state.fusionTarget) {
    state.fusionTarget = clickedUid;
    return 'selected';
  }
  // 点同一只 → 取消选中
  if (state.fusionTarget === clickedUid) {
    state.fusionTarget = null;
    return 'cancelled';
  }
  // 不同英雄类型 → 切换选中
  const target = state.heroes.find((h) => h.uid === state.fusionTarget);
  if (!target || target.defId !== clicked.defId) {
    state.fusionTarget = clickedUid;
    return 'different';
  }
  // 同类型融合！
  const newLevel = target.level + clicked.level;
  const def = heroDef(target.defId);
  const newMaxHp = heroMaxHp(def, newLevel);
  // 删除两只，创建新英雄
  const row = target.row;
  const col = target.col;
  removeHero(state, target);
  removeHero(state, clicked);
  const id = uid(state);
  getCell(state.grid, row, col)!.heroId = id;
  const skillCooldowns: Record<string, number> = {};
  for (const skill of unlockedSkills(def, newLevel)) {
    if (skill.kind === 'active_interval' && skill.intervalMs) {
      skillCooldowns[skill.id] = skill.intervalMs * 0.5;
    }
  }
  state.heroes.push({
    uid: id, defId: def.id, row, col, level: newLevel,
    hp: newMaxHp, maxHp: newMaxHp,
    attackLeftMs: def.combat.attackIntervalMs * 0.3,
    skillCooldowns, statuses: [],
    overflowHeal: 0, overflowHits: 0, burnStacks: 0, frostStacks: 0,
    killCount: 0, bonusDefense: 0, bossKills: 0,
  });
  state.fusionTarget = null;
  return 'fused';
}

export function canAffordDeploy(state: BattleState, defId: string): boolean {
  const def = configRef.heroes[defId];
  if (!def) return false;
  const cost = state.costInflated ? Math.round(deployCost(def) * INFLATOR_COST_MULT) : deployCost(def);
  return state.battleFunds >= cost;
}

export function tryPlaceHero(
  state: BattleState,
  defId: string,
  row: number,
  col: number,
): 'ok' | 'no_funds' | 'invalid' | 'not_in_squad' {
  if (!state.squadHeroIds.includes(defId)) return 'not_in_squad';
  const def = configRef.heroes[defId];
  if (!def) return 'invalid';
  const lv = state.heroLevels[defId] ?? 1;
  const cost = state.costInflated ? Math.round(deployCost(def) * INFLATOR_COST_MULT) : deployCost(def);
  if (state.battleFunds < cost) return 'no_funds';
  // 融合模式：同格同英雄 → 等级叠加
  if (isFusionMode()) {
    const existingCell = getCell(state.grid, row, col);
    if (existingCell?.heroId) {
      const existingHero = state.heroes.find((h) => h.uid === existingCell.heroId);
      if (existingHero && existingHero.defId === defId) {
        const newLevel = existingHero.level + lv;
        existingHero.level = newLevel;
        existingHero.maxHp = heroMaxHp(def, newLevel);
        existingHero.hp = existingHero.maxHp;
        state.battleFunds -= cost;
        floatText(state, col * CELL_W + 24, row * CELL_H + 20, `⬆Lv${newLevel}!`, 0xffd700, 1000);
        return 'ok';
      }
      return 'invalid';
    }
  }
  if (!canPlaceHero(state.grid, row, col)) return 'invalid';
  // 封禁·阵眼：同行第0-2列禁止放置
  if (col <= 2 && state.enemies.some((e) => enemyHasMechanic(e, 'formation_sealer') && e.row === row && e.mechanic.formationSealed)) return 'invalid';

  state.battleFunds -= cost;
  const id = uid(state);
  getCell(state.grid, row, col)!.heroId = id;
  const maxHp = heroMaxHp(def, lv);

  const skillCooldowns: Record<string, number> = {};
  for (const skill of unlockedSkills(def, lv)) {
    if (skill.kind === 'active_interval' && skill.intervalMs) {
      if (skill.id === 'tun_open_funds') {
        skillCooldowns[skill.id] = fundProduceInterval(def, lv) * 0.45;
      } else if (skill.id === 'su_gourmet_charm') {
        skillCooldowns[skill.id] = dishInterval(def, lv) * 0.3;
      } else {
        skillCooldowns[skill.id] = skill.intervalMs * 0.5;
      }
    }
  }

  state.heroes.push({
    uid: id,
    defId,
    row,
    col,
    level: lv,
    hp: maxHp,
    maxHp,
    attackLeftMs: def.combat.attackIntervalMs * 0.3,
    skillCooldowns,
    statuses: [],
    overflowHeal: 0,
    overflowHits: 0,
    burnStacks: 0,
    frostStacks: 0,
    killCount: 0,
    bonusDefense: 0,
    bossKills: 0,
  });

  floatText(state, col * CELL_W + 24, row * CELL_H + 20, `-${cost}`, 0xc9a227, 700);
  state.selectedHeroDefId = null;
  return 'ok';
}

export function toggleShovel(state: BattleState): void {
  state.shovelMode = !state.shovelMode;
  state.selectedHeroDefId = null;
}

/** 镜像对战：分清左右阵营 */
let mirrorPlayerDeaths = 0;
let mirrorAiDeaths = 0;

export function onHeroKilledInMirror(state: BattleState, hero: HeroUnit): void {
  const mode = getGameMode();
  if (mode !== 'mirror' && mode !== 'mirror_debug') return;
  if (hero.col < 7) {
    // 玩家方英雄死亡
    mirrorPlayerDeaths++;
    if (mirrorPlayerDeaths >= 5) {
      mirrorPlayerDeaths = 0;
      state.barrier.sealHp = Math.max(0, state.barrier.sealHp - 1);
      if (state.barrier.sealHp <= 0) state.phase = 'defeat';
    }
  } else {
    // AI方英雄死亡
    mirrorAiDeaths++;
    if (mirrorAiDeaths >= 5) {
      mirrorAiDeaths = 0;
      state.barrier.barriersLeft = Math.max(0, (state.barrier.barriersLeft || 5) - 1);
      if (state.barrier.barriersLeft <= 0) state.phase = 'victory';
    }
  }
}

export function getMirrorScores(): string {
  return `己${5 - mirrorPlayerDeaths}/5 敌${5 - mirrorAiDeaths}/5`;
}

export function tryShovelHero(state: BattleState, row: number, col: number): boolean {
  const cell = getCell(state.grid, row, col);
  if (!cell?.heroId) return false;
  const hero = state.heroes.find((h) => h.uid === cell.heroId);
  if (!hero) return false;
  removeHero(state, hero);
  state.shovelMode = false;
  return true;
}

export function togglePause(state: BattleState): void {
  if (state.phase === 'playing') state.phase = 'paused';
  else if (state.phase === 'paused') state.phase = 'playing';
}

export function getWavePreviewMs(state: BattleState): number | null {
  if (state.waveIndex >= state.waves.length) return null;
  const wave = state.waves[state.waveIndex]!;
  const left = wave.triggerAtMs - state.elapsedMs;
  return left > 0 ? left : null;
}
