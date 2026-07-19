/**
 * 特殊模式：无尽、极速
 */
import type { WaveConfig } from '../core/types.ts';

const ALL_ENEMIES = [
  'bandit','raider','armored','elite_guard','berserker','shield_wall','siege_ram',
  'assassin','plague_shaman','grappler','linked_cavalry','death_detonator','stealth_scout',
  'formation_blocker','agitator','scavenger','hell_storm_cart','soul_binder','bronze_titan',
  'iron_pagoda','war_elephant','brutish_raider','wolf_runner','hornet_swarm','dart_thrower',
  'toxic_witch','void_stalker','mirror_twin','crimson_duke','halo_captain','fund_reaver',
  'necromancer','wrath_giant','iron_behemoth','mirror_wraith','seal_eater','phantom_lord',
  'dread_warden','mimic_shade','ash_phoenix','rift_grabber','void_devourer','coin_curse',
  'dimension_hopper','skill_jammer','parasite','tunnel_mole','thorn_turtle','banner_bearer',
  'time_worm','frenzy_shaman','gold_devourer','fund_sealer','bankrupt','plague_god',
  'nightmare','decay_beast','blood_curse','thunder_god','void_gate','shadow_blade',
  'web_spider','dark_suppressor','void_spirit','mirror_shield','magnet_drake','time_rewinder',
  'possessor','flood_god','mist_dragon','static_beast','burn_demon','frost_imp','curse_shaman',
  'iron_guardian','wall_builder','inflator','formation_sealer',
];

const BOSSES = ['qin_shihuang','chi_you','time_freezer','blood_moon','sun_crow','death_reaper','asura_king','jiu_ding'];

/** 生成无尽波次 */
export function generateEndlessWaves(waveNum: number): WaveConfig[] {
  const waves: WaveConfig[] = [];
  const waveCount = 4 + Math.floor(waveNum / 4); // increasing
  for (let w = 0; w < Math.min(waveCount, 15); w++) {
    const spawns: any[] = [];
    const rows = [0,1,2,3,4].filter(() => Math.random() > 0.3);
    if (rows.length === 0) rows.push(2);
    for (const r of rows) {
      const idx = Math.floor(Math.random() * Math.min(ALL_ENEMIES.length, 15 + Math.floor(waveNum / 2)));
      const eid = ALL_ENEMIES[idx];
      const count = 2 + Math.floor(waveNum / 6) + Math.floor(Math.random() * 3);
      spawns.push({ enemyId: eid, row: r, count: Math.min(count, 20), intervalMs: Math.max(100, 400 - Math.floor(waveNum / 3) * 5) });
    }
    // BOSS every 10 waves
    if (waveNum % 10 === 0 && w >= waveCount - 2 && waveCount > 5) {
      spawns.push({ enemyId: BOSSES[Math.floor(waveNum / 10) % BOSSES.length], row: 2, count: 1, intervalMs: 0 });
    }
    waves.push({ id: `endless_${waveNum}_${w+1}`, triggerAtMs: 2000 + w * 8000, spawns });
  }
  return waves;
}

/** 无尽模式的特殊设置 */
export const ENDLESS_CONFIG = {
  startingFunds: 250,
  waveInterval: 8000,
  maxWavesStored: 50,
};

/** 极速模式 */
export const SPEED_CONFIG = {
  durationMs: 180000,
  timeBonusPerKill: 3000,
  maxTime: 600000,
  startingFunds: 400,
};
