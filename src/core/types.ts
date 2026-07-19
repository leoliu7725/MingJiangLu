import type { ROLE_LABELS } from './constants.ts';

export type GameMode = 'pve';
export type HeroRole = keyof typeof ROLE_LABELS;
export type GamePhase = 'playing' | 'paused' | 'victory' | 'defeat';

export type SkillKind = 'passive' | 'active_interval';

export interface SkillDef {
  id: string;
  name: string;
  description: string;
  unlockLevel: number;
  kind: SkillKind;
  intervalMs?: number;
}

/** 战场普攻参数（技能另算） */
export interface HeroCombat {
  blocks: boolean;
  attackDamage: number;
  attackIntervalMs: number;
  attackRangeCols: number;
  attackAoe: boolean;
  /** 全屏索敌：任意行、任意列（含身后），优先离封印最近 */
  attackAllRows?: boolean;
  /** 射程无限：全场任意距离（与 attackAllRows 一并用于赵云等） */
  attackInfiniteRange?: boolean;
  immuneToBite?: boolean;
  /** 被啃食时每秒反弹伤害（廉颇等） */
  thornsPerSec?: number;
}

export interface HeroDef {
  id: string;
  name: string;
  title: string;
  role: HeroRole;
  emoji: string;
  baseDeployCost: number;
  upgradeCostPerLevel: number;
  maxHp: number;
  combat: HeroCombat;
  skills: SkillDef[];
  bio: string;
}

export interface OwnedHero {
  heroId: string;
  level: number;
}

export interface LevelDef {
  id: string;
  name: string;
  order: number;
  description: string;
  rewardSilver: number;
  /** 首次通关解锁的英雄 id */
  unlockHeroId?: string;
  recommendedLevel: number;
  startingBattleFunds: number;
  maxSquadSize: number;
  waveSetId: string;
  durationMs: number;
  barrier: { sealHp: number; barriersLeft: number };
}

export type EnemyMechanic =
  | 'plague_shaman'
  | 'grappler'
  | 'linked_cavalry'
  | 'death_detonator'
  | 'stealth_scout'
  | 'formation_blocker'
  | 'agitator'
  | 'scavenger'
  | 'hell_storm'
  | 'soul_bind'
  | 'phase_stalker'
  | 'twin_split'
  | 'blood_duke'
  | 'iron_halo'
  | 'fund_siphon'
  | 'grave_caller'
  | 'rage_colossus'
  | 'thorn_mirror'
  | 'iron_juggernaut'
  | 'seal_devourer'
  | 'void_mimic'
  | 'dread_warden'
  | 'phoenix_rebirth'
  | 'rift_grabber'
  | 'void_suppress'
  | 'coin_curse'
  | 'dimension_hopper'
  | 'skill_jammer'
  | 'parasite'
  | 'tunnel_mole'
  | 'thorn_turtle'
  | 'banner_bearer'
  | 'time_worm'
  | 'frenzy_shaman'
  | 'gold_devourer'
  | 'fund_sealer'
  | 'bankrupt'
  | 'plague_god'
  | 'nightmare'
  | 'decay_beast'
  | 'blood_curse'
  | 'thunder_god'
  | 'void_gate'
  | 'shadow_blade'
  | 'web_spider'
  | 'dark_suppressor'
  | 'void_spirit'
  | 'mirror_shield'
  | 'magnet_drake'
  | 'mirror_phantom'
  | 'time_rewinder'
  | 'possessor'
  | 'qin_shihuang'
  | 'jiu_ding'
  | 'chi_you'
  | 'death_reaper'
  | 'time_freezer'
  | 'asura_king'
  | 'blood_moon'
  | 'sun_crow'
  | 'flood_god'
  | 'mist_dragon'
  | 'static_beast'
  | 'burn_demon'
  | 'frost_imp'
  | 'curse_shaman'
  | 'iron_guardian'
  | 'wall_builder'
  | 'inflator'
  | 'formation_sealer'
  | 'mirror_copier'
  | 'symbiote'
  | 'curse_monolith'
  | 'splitter'
  | 'silence_monolith'
  | 'golden_arhat'
  | 'ultimate_dragon';

export interface EnemyDef {
  id: string;
  name: string;
  maxHp: number;
  defense: number;
  speed: number;
  damage: number;
  barrierDamage: number;
  emoji: string;
  mechanic?: EnemyMechanic;
  /** 免疫击退（李广射石、霸王震等） */
  immuneToKnockback?: boolean;
}

export interface WaveSpawn {
  enemyId: string;
  row: number;
  count: number;
  intervalMs: number;
}

export interface WaveConfig {
  id: string;
  triggerAtMs: number;
  spawns: WaveSpawn[];
}

export interface PlayerSave {
  silver: number;
  ownedHeroes: OwnedHero[];
  completedLevels: string[];
  unlockedLevels: string[];
}

export type StatusType =
  | 'slow'
  | 'charmed'
  | 'poison'
  | 'frozen'
  | 'defenseBreak'
  | 'blind'
  | 'agitated'
  | 'enraged'
  | 'silenced';

export interface StatusEffect {
  type: StatusType;
  remainingMs: number;
  value: number;
}

export interface GridCell {
  row: number;
  col: number;
  heroId: string | null;
}

export interface HeroUnit {
  uid: string;
  defId: string;
  row: number;
  col: number;
  level: number;
  hp: number;
  maxHp: number;
  attackLeftMs: number;
  skillCooldowns: Record<string, number>;
  statuses: StatusEffect[];
  /** 荆轲吸血突破上限：溢出的吸血量 */
  overflowHeal: number;
  /** 荆轲吸血突破上限：满血时吸血次数 */
  overflowHits: number;
  /** 灼烧层数 */
  burnStacks: number;
  /** 霜冻层数 */
  frostStacks: number;
  /** 吕布击杀数 */
  killCount: number;
  /** 典韦护甲叠加 */
  bonusDefense: number;
  /** 黄帝BOSS击杀数 */
  bossKills: number;
}

export interface EnemyMechanicState {
  stationed?: boolean;
  stealth?: boolean;
  linkPartnerId?: string | null;
  scavengerStacks?: number;
  siphoned?: boolean;
  rageTriggered?: boolean;
  mimicSpawned?: boolean;
  sealDevoured?: boolean;
  phoenixUsed?: boolean;
  skillJamTriggered?: boolean;
  /** 寄生蝨：附身目标英雄 uid */
  parasiteTarget?: string | null;
  /** 裂地鼹：遁地中 */
  burrowed?: boolean;
  /** 反甲玄龟：荆棘光环标记 */
  thornsAura?: boolean;
  /** 狂化萨满：狂暴光环标记 */
  frenzied?: boolean;
  /** 禁言·封口令：已封锁 */
  sealed?: boolean;
  /** 血咒·反噬灵：debuff 目标 uid */
  bloodCurseTarget?: string | null;
  /** 虚空门：已开门 */
  gateOpened?: boolean;
  /** 蛛网·缚灵蛛：缠绕目标 uid */
  webTarget?: string | null;
  /** 镜花水月：已复制 */
  mirrored?: boolean;
  /** 时空回溯：已触发 */
  rewound?: boolean;
  /** 附体魔：附身中 */
  possessing?: boolean;
  /** 灼烧层数 */
  burnStacks?: number;
  /** 工事兵：已筑墙 */
  wallBuilt?: boolean;
  /** 阵眼：已封锁 */
  formationSealed?: boolean;
  /** 镜像·复制者：已复制 */
  mirroredHero?: boolean;
  /** 诅咒碑：已激活 */
  curseActive?: boolean;
  /** 禁技碑：已激活 */
  silenceActive?: boolean;
  /** 金身罗汉：无敌中 */
  invincible?: boolean;
  /** 终极龙：死亡次数 */
  dragonDeaths?: number;
}

export interface EnemyUnit {
  uid: string;
  defId: string;
  row: number;
  x: number;
  hp: number;
  maxHp: number;
  defense: number;
  speed: number;
  damage: number;
  barrierDamage: number;
  statuses: StatusEffect[];
  mechanic: EnemyMechanicState;
  skillCooldowns: Record<string, number>;
  attackingHeroId: string | null;
  attackingEnemyId: string | null;
}

export interface HazardTile {
  uid: string;
  row: number;
  col: number;
  remainingMs: number;
  poisonDps: number;
}

export interface DeathMarker {
  row: number;
  col: number;
  remainingMs: number;
}

export interface TrapObject {
  uid: string;
  row: number;
  col: number;
  burstDamage: number;
  freezeMs: number;
}

export interface DishObject {
  uid: string;
  row: number;
  col: number;
  charmDurationMs: number;
}

export interface TurretObject {
  uid: string;
  row: number;
  col: number;
  hp: number;
  maxHp: number;
  attack: number;
  attackIntervalMs: number;
  rangeCols: number;
  attackLeftMs: number;
}

export interface FlagObject {
  uid: string;
  row: number;
  col: number;
  hp: number;
  maxHp: number;
  ownerEnemyId: string;
}

export interface AlliedMinion {
  uid: string;
  row: number;
  x: number;
  hp: number;
  maxHp: number;
  damage: number;
  attackIntervalMs: number;
  attackLeftMs: number;
  speed: number;
}

export interface BarrierState {
  sealHp: number;
  maxSealHp: number;
  barriersLeft: number;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: number;
  remainingMs: number;
}

export interface BattleState {
  mode: GameMode;
  phase: GamePhase;
  elapsedMs: number;
  durationMs: number;
  levelId: string;
  levelName: string;
  squadHeroIds: string[];
  heroLevels: Record<string, number>;
  /** 局内战费（阳光），与铜钱无关 */
  battleFunds: number;
  naturalFundsLeftMs: number;
  grid: GridCell[][];
  heroes: HeroUnit[];
  enemies: EnemyUnit[];
  hazards: HazardTile[];
  deathMarkers: DeathMarker[];
  dishes: DishObject[];
  traps: TrapObject[];
  turrets: TurretObject[];
  flags: FlagObject[];
  barrier: BarrierState;
  waves: WaveConfig[];
  waveIndex: number;
  spawnQueue: { enemyId: string; row: number; atMs: number }[];
  allWavesTriggered: boolean;
  selectedHeroDefId: string | null;
  /** 融合模式：选中的英雄 uid */
  fusionTarget: string | null;
  /** 铲子模式 */
  shovelMode: boolean;
  floatingTexts: FloatingText[];
  nextUid: number;
  /** 噬时蠕虫死亡补偿计时 */
  timeWormDeathBonusMs: number;
  /** 瘟神·绝生使：全场禁疗 */
  healLocked: boolean;
  /** 深渊·无光者：射程削减 */
  rangeReduction: number;
  /** 时空·回溯者：等级削减剩余 ms */
  levelDebuffMs: number;
  /** 禁言·封口令：是否生效中（产费归零） */
  fundSealerAlive: boolean;
  /** 迷雾·蜃龙：迷雾是否生效 */
  mistActive: boolean;
  /** 通胀·虚币兽：费用倍率 */
  costInflated: boolean;
  /** 工事兵墙壁 */
  walls: { row: number; col: number; hp: number; maxHp: number }[];
  /** 诅咒碑：吸血反转 */
  curseReversed: boolean;
  /** 禁技碑：全场禁技能 */
  skillsLocked: boolean;
  /** 友军召唤物 */
  minions: AlliedMinion[];
}

export interface GameData {
  heroes: Record<string, HeroDef>;
  enemies: Record<string, EnemyDef>;
  levels: Record<string, LevelDef>;
  waves: Record<string, WaveConfig[]>;
  weapons: Record<string, WeaponDef>;
}

// ========== 武器系统 ==========

export type WeaponQuality = 'white' | 'green' | 'blue' | 'purple' | 'orange' | 'gold';
export type WeaponType = 'melee' | 'ranged' | 'magic' | 'throwable' | 'armor' | 'special';

export interface WeaponDef {
  id: string;
  name: string;
  emoji: string;
  quality: WeaponQuality;
  type: WeaponType;
  description: string;
  /** 普攻加成 */
  attackBonus?: number;
  /** 攻速倍率 (1.0 = 不变) */
  attackSpeedMult?: number;
  /** 射程加成（格数） */
  rangeBonus?: number;
  /** HP 加成 */
  hpBonus?: number;
  /** 防御加成 */
  defenseBonus?: number;
  /** 移速倍率 */
  speedMult?: number;
  /** 暴击率加成 */
  critChance?: number;
  /** 暴击倍率 */
  critMult?: number;
  /** 技能冷却倍率 */
  cooldownMult?: number;
  /** 技能效果倍率 */
  skillEffectMult?: number;
  /** 吸血比例 */
  lifesteal?: number;
  /** AOE溅射范围（格数，0=无） */
  aoeRange?: number;
  /** 反弹伤害比例 */
  reflectRatio?: number;
  /** 特殊效果类型 */
  specialEffect?: 'poison' | 'freeze' | 'burn' | 'chain_lightning' | 'knockback' | 'revive' | 'true_damage' | 'lifesteal_bonus' | 'stacking_speed' | 'execute' | 'split_shot' | 'self_damage' | 'bounce' | 'wall_break';
  /** 特殊效果数值 */
  specialValue?: number;
  /** 主动技能（手榴弹、火箭筒等） */
  activeSkill?: 'grenade' | 'rocket' | 'smoke' | 'flash' | 'mine' | 'lightning_strike' | 'freeze_all' | 'heal';
  /** 主动技能使用次数 */
  activeUses?: number;
  /** 主动技能伤害 */
  activeDamage?: number;
  /** 主动技能范围 */
  activeRange?: number;
  /** 主动技能冷却 ms */
  activeCooldownMs?: number;
  /** 是否为迷宫专属 */
  mazeOnly?: boolean;
}

// ========== 迷宫模式 ==========

export type MazeCellType = 'wall' | 'path';

export interface MazeCell {
  type: MazeCellType;
  col: number;
  row: number;
  revealed: boolean;
  visited: boolean;
}

export type MazeItemType = 'supply_crate' | 'airdrop' | 'weapon_crate' | 'health_pack' | 'forge';

export interface MazeItem {
  uid: string;
  col: number;
  row: number;
  type: MazeItemType;
  quality?: WeaponQuality;
  weaponId?: string | null;
  armorId?: string | null;
  pickedUp: boolean;
}

export type EnemyBehavior = 'hunt' | 'camp' | 'loot' | 'ambush';

export interface MazeHeroUnit {
  uid: string;
  defId: string;
  col: number;
  row: number;
  hp: number;
  maxHp: number;
  attackDamage: number;
  attackRange: number;
  attackIntervalMs: number;
  attackLeftMs: number;
  speed: number;
  lives: number;
  maxLives: number;
  weaponId: string | null;
  armorId: string | null;
  movePath: { col: number; row: number }[];
  moveTimer: number;
  invincibleUntilMs: number;
  invisibleUntilMs: number;
}

export interface MazeEnemyUnit {
  uid: string;
  defId: string;
  col: number;
  row: number;
  hp: number;
  maxHp: number;
  attackDamage: number;
  attackRange: number;
  attackIntervalMs: number;
  attackLeftMs: number;
  speed: number;
  behavior: EnemyBehavior;
  movePath: { col: number; row: number }[];
  moveTimer: number;
  targetHeroUid: string | null;
  campTarget: { col: number; row: number } | null;
}

export type MazeEventType = 'collapse' | 'fog' | 'lightning' | 'boss' | 'lava' | 'undead';

export interface MazeEvent {
  type: MazeEventType;
  remainingMs: number;
  col?: number;
  row?: number;
  radius?: number;
}

export interface MazeState {
  phase: 'playing' | 'victory' | 'defeat';
  maze: MazeCell[][];
  cols: number;
  rows: number;
  heroes: MazeHeroUnit[];
  enemies: MazeEnemyUnit[];
  items: MazeItem[];
  elapsedMs: number;
  eventTimer: number;
  activeEvents: MazeEvent[];
  playerSpawns: { col: number; row: number }[];
  enemySpawns: { col: number; row: number }[];
  forgePos: { col: number; row: number } | null;
  floatingTexts: FloatingText[];
  nextUid: number;
  /** 英雄选择阶段 */
  pickingHeroes: boolean;
  availableHeroIds: string[];
  selectedMazeHeroes: string[];
  /** 战利品（通关后带回） */
  lootWeapons: string[];
  lootArmors: string[];
}
