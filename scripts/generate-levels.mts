#!/usr/bin/env node
/**
 * 关卡生成器：自动生成 52-300 关
 * 难度随关卡递增：更多波次、更厚敌人、更多BOSS
 */
import { writeFileSync } from 'fs';

const ALL_ENEMIES = [
  'bandit','raider','armored','swarm','elite_guard','berserker','shield_wall','siege_ram','assassin',
  'plague_shaman','grappler','linked_cavalry','death_detonator','stealth_scout','formation_blocker',
  'agitator','scavenger','hell_storm_cart','soul_binder','bronze_titan','iron_pagoda','war_elephant',
  'brutish_raider','wolf_runner','hornet_swarm','dart_thrower','toxic_witch','rope_master',
  'phantom_lancer','iron_chain_knight','ash_fanatic','siege_turtle','rabble_monk','bone_collector',
  'flame_chariot','hex_sorcerer','void_stalker','mirror_twin','crimson_duke','halo_captain',
  'fund_reaver','necromancer','grave_fodder','wrath_giant','twin_shard','iron_behemoth',
  'mirror_wraith','seal_eater','phantom_lord','dread_warden','mimic_shade','ash_phoenix',
  'rift_grabber','void_devourer','coin_curse','dimension_hopper','skill_jammer',
  'parasite','tunnel_mole','thorn_turtle','banner_bearer','time_worm','frenzy_shaman',
  'gold_devourer','fund_sealer','bankrupt','plague_god','nightmare','decay_beast','blood_curse',
  'thunder_god','void_gate','shadow_blade','web_spider','dark_suppressor','void_spirit',
  'mirror_shield','magnet_drake','mirror_phantom','time_rewinder','possessor',
  'flood_god','mist_dragon','static_beast','burn_demon','frost_imp','curse_shaman',
  'iron_guardian','wall_builder','inflator','formation_sealer',
];

const BOSSES = ['qin_shihuang','chi_you','time_freezer','blood_moon','sun_crow','death_reaper','asura_king','jiu_ding'];
const FUSION_BOSSES = ['mirror_copier','curse_monolith','splitter','silence_monolith','golden_arhat','ultimate_dragon'];

function pick<T>(arr: T[], n: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

function generateWave(id: string, levelNum: number): any[] {
  const waves: any[] = [];
  const waveCount = 6 + Math.floor(levelNum / 5); // 6-46 waves
  const duration = 60000 + levelNum * 3000; // increasing duration

  for (let w = 0; w < Math.min(waveCount, 20); w++) {
    const triggerMs = 2000 + w * (Math.floor(duration / waveCount));
    const spawns: any[] = [];

    // Bosses every 10 levels
    if (levelNum % 10 === 0 && w >= waveCount - 3) {
      const boss = BOSSES[(levelNum / 10) % BOSSES.length]!;
      spawns.push({ enemyId: boss, row: 2, count: 1, intervalMs: 0 });
      if (levelNum >= 50) {
        const fb = FUSION_BOSSES[(levelNum / 20) % FUSION_BOSSES.length]!;
        spawns.push({ enemyId: fb, row: 1, count: 1, intervalMs: 4000 });
        spawns.push({ enemyId: fb, row: 3, count: 1, intervalMs: 4000 });
      }
    }

    // Regular enemies
    const enemyCount = 3 + Math.floor(levelNum / 8);
    const enemies = pick(ALL_ENEMIES, enemyCount);
    const rows = pick([0,1,2,3,4], Math.min(3, 1 + Math.floor(levelNum / 20)));

    for (const row of rows) {
      for (const eid of enemies.slice(0, 2)) {
        const count = 2 + Math.floor(levelNum / 15) + Math.floor(Math.random() * 3);
        spawns.push({ enemyId: eid, row, count: Math.min(count, 12), intervalMs: 300 + Math.floor(Math.random() * 400) });
      }
    }

    waves.push({ id: `w${w+1}`, triggerAtMs: triggerMs, spawns });
  }

  return waves;
}

// Generate level entries
const levelEntries: string[] = [];
const levelNames = [
  '炼狱','深渊','天劫','混沌','终焉','破晓','黄昏','永夜','焚天','冰封',
  '雷罚','风暴','陨星','灭世','归墟','洪荒','修罗','涅槃','无尽','绝境',
];

for (let i = 52; i <= 300; i++) {
  const waves = generateWave(`level_${i}`, i);
  writeFileSync(`src/data/waves/level_${i}.json`, JSON.stringify(waves, null, 2));

  const nameIdx = (i - 52) % levelNames.length;
  const nameSuffix = Math.floor((i - 52) / levelNames.length);
  const name = nameSuffix > 0 ? `${levelNames[nameIdx]}·${romanize(nameSuffix+1)}` : levelNames[nameIdx]!;

  const silver = 5000 + i * 200;
  const funds = 500 + Math.floor(i * 3);
  const seal = Math.max(0, 5 - Math.floor((i - 30) / 20));
  const barriers = Math.max(0, 3 - Math.floor((i - 40) / 25));

  levelEntries.push(`  { "id": "level_${i}", "name": "${name}", "order": ${i}, "description": "自动生成·第${i}关·${waveCount(waves)}波", "rewardSilver": ${silver}, "recommendedLevel": 10, "startingBattleFunds": ${funds}, "maxSquadSize": 5, "waveSetId": "level_${i}", "durationMs": ${60000 + i * 3000}, "barrier": { "sealHp": ${seal}, "barriersLeft": ${barriers} } }`);

  if (i % 50 === 0) console.log(`Generated up to level ${i}...`);
}

// Write levels.json entries
const levelsJson = JSON.parse(require('fs').readFileSync('src/data/levels.json', 'utf-8'));
// Remove last ] and add new entries
const existing = levelsJson.slice(0, -1).map((l: any) => JSON.stringify(l)).join(',\n');
const full = `[\n${existing},\n${levelEntries.join(',\n')}\n]`;
writeFileSync('src/data/levels.json', full);

// Generate loadData imports
const imports: string[] = [];
const registrations: string[] = [];
for (let i = 52; i <= 300; i++) {
  imports.push(`import wavesLevel${i} from './waves/level_${i}.json';`);
  registrations.push(`      level_${i}: wavesLevel${i} as WaveConfig[],`);
}

console.log(`\nAdd to loadData.ts:\n${imports.slice(0, 5).join('\n')}\n... (${imports.length} total)`);
console.log(`\nAdd to levels.json wave registrations:\n${registrations.slice(0, 3).join('\n')}\n... (${registrations.length} total)`);
console.log('\nDone! Generated 249 levels (52-300).');

function romanize(n: number): string {
  const vals = ['I','II','III','IV','V','VI','VII','VIII','IX','X'];
  return vals[n-1] ?? String(n);
}

function waveCount(w: any[]): number { return w.length; }
