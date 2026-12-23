// Comprehensive verification for the Cinematic 2-Act JRPG Story Overhaul:
// - 12 chronological illustrated cutscenes (8–12 beats each, camera/grade/SFX/music/silence cues, typographic quotes)
// - Chapter IV (The Drowned Crown) & Grand Finale (Wings of a Free Sky) CGs & narrative bindings
// - 33 Campfire Bond Theater conversations (11 pairs × C/B/A)
// - 14 Battlefield Rival Clashes & 7 Boss Phase 2 Musical/Narrative Escalations
// - Personalized Hero Epilogue Cards (reflecting Master Classes, Squad Captaincy, MVPs & Rank-A Bonds)

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { installStorage } from './helpers/browserless.mjs';

installStorage();
const { MOTE_COLORS, SCENE_TRACKS } = await import('../src/cutsceneEngine.js');
const { BOND_PAIRS, BOND_PAIR_LIST, BOND_THRESHOLDS } = await import('../src/data/bonds.js');
const { CHAPTERS } = await import('../src/data/chapters.js');
const { CUTSCENE_ORDER, STORY_CUTSCENES } = await import('../src/data/cutscenes.js');
const { PAIRED_BOND_EPILOGUES, buildHeroEpilogues, buildJourneySummary } = await import('../src/data/epilogues.js');
const { BOSS_PHASE_MOMENTS, RIVAL_CLASHES, findRivalClash, getBossPhaseMoment } = await import(
  '../src/data/rivalDialogues.js'
);
const { ENEMY_ARCHETYPES, HERO_DEFS, HERO_ORDER } = await import('../src/data/roster.js');
const { SOUNDS } = await import('../src/data/sounds.js');
const { CAST } = await import('../src/data/spriteCast.js');
const { OST_TRACKS } = await import('../src/music.js');
const { RECORDED_VOICE_CLIPS } = await import('../src/data/voiceManifest.js');
const { VOICES, sfx } = await import('../src/sfx.js');
const { CampaignState } = await import('../src/state.js');

const ASSETS_DIR = path.resolve(import.meta.dirname, '..', 'assets');
const VALID_CAMS = new Set(['wide', 'zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'focus-left', 'focus-right', 'dramatic']);
const VALID_GRADES = new Set(['dawn', 'alarm', 'storm', 'twilight', 'drowned', 'eclipse', 'campfire', 'finale']);

test('all 12 story cutscenes have unique chapter labels, valid CGs, 8–12 beats, valid audio cues and typographic quotes', () => {
  assert.equal(CUTSCENE_ORDER.length, 12);
  assert.deepEqual(Object.keys(STORY_CUTSCENES).sort(), [...CUTSCENE_ORDER].sort());

  // Chronological story spine check
  assert.deepEqual(CUTSCENE_ORDER.slice(0, 10), [
    'prologue_dawn',
    'ch1_bridge',
    'ch2_watchtower',
    'ch3_citadel',
    'epilogue_lanterns',
    'ch4_drowned_crown',
    'ch5_stormwall',
    'ch6_sky_vault',
    'ch7_sovereign_dawn',
    'finale_sovereign_dawn',
  ]);

  const seenCodes = new Set();
  for (const id of CUTSCENE_ORDER) {
    const cs = STORY_CUTSCENES[id];
    assert.ok(cs, `missing cutscene ${id}`);
    assert.ok(['act1', 'act2', 'finale', 'side'].includes(cs.act), `${id}: invalid act ${cs.act}`);
    assert.ok(!seenCodes.has(cs.chapterCode), `duplicate chapterCode "${cs.chapterCode}" on ${id}`);
    seenCodes.add(cs.chapterCode);

    const cgFile = cs.cgUrl.replace(/^\.\/assets\//, '');
    assert.ok(fs.existsSync(path.join(ASSETS_DIR, cgFile)), `${id}: missing primary CG ${cgFile}`);
    assert.ok(MOTE_COLORS[cs.particleTheme], `${id}: unknown particleTheme ${cs.particleTheme}`);
    if (cs.grade) assert.ok(VALID_GRADES.has(cs.grade), `${id}: unknown grade ${cs.grade}`);
    assert.ok(SCENE_TRACKS[cs.musicTheme], `${id}: unmapped musicTheme "${cs.musicTheme}" in SCENE_TRACKS`);
    assert.ok(OST_TRACKS[SCENE_TRACKS[cs.musicTheme]], `${id}: musicTheme does not resolve to OST_TRACKS`);

    assert.ok(
      cs.beats.length >= 8 && cs.beats.length <= 12,
      `${id}: expected 8–12 cinematic beats, got ${cs.beats.length}`
    );

    cs.beats.forEach((beat, idx) => {
      assert.ok(beat.line && beat.line.length >= 20, `${id}#${idx}: empty or trivial line`);
      assert.doesNotMatch(beat.line, /['"]/, `${id}#${idx}: straight quotes found in "${beat.line}"`);
      if (beat.cgUrl) {
        const beatCg = beat.cgUrl.replace(/^\.\/assets\//, '');
        assert.ok(fs.existsSync(path.join(ASSETS_DIR, beatCg)), `${id}#${idx}: missing beat CG ${beatCg}`);
      }
      if (beat.cam) assert.ok(VALID_CAMS.has(beat.cam), `${id}#${idx}: invalid cam ${beat.cam}`);
      if (beat.grade) assert.ok(VALID_GRADES.has(beat.grade), `${id}#${idx}: invalid grade ${beat.grade}`);
      if (beat.music && beat.music !== 'silence') {
        assert.ok(SCENE_TRACKS[beat.music], `${id}#${idx}: unmapped beat music "${beat.music}"`);
      }
      if (beat.sfx) {
        assert.ok(SOUNDS[beat.sfx] || typeof sfx[beat.sfx] === 'function', `${id}#${idx}: unknown sfx "${beat.sfx}"`);
      }
      if (!beat.narrator) {
        assert.ok(beat.speaker && beat.spriteKey, `${id}#${idx}: non-narrator beat missing speaker/spriteKey`);
        assert.ok(CAST[beat.spriteKey], `${id}#${idx}: unknown spriteKey "${beat.spriteKey}" in CAST`);
        assert.ok(VOICES[beat.spriteKey], `${id}#${idx}: spriteKey "${beat.spriteKey}" missing synthesized VOICES timbre`);
        assert.ok(['left', 'right'].includes(beat.side), `${id}#${idx}: invalid side "${beat.side}"`);
      }
    });
  }

  // Verify the 4 newly painted priority CGs exist and are substantial valid JPEGs
  for (const file of [
    'cg_ch4_drowned_crown.jpg',
    'cg_campfire_bonds.jpg',
    'cg_stormwall_vault_reveal.jpg',
    'cg_finale_free_skies.jpg',
  ]) {
    const full = path.join(ASSETS_DIR, file);
    assert.ok(fs.existsSync(full), `missing new CG ${file}`);
    assert.ok(fs.statSync(full).size > 100_000, `${file} unexpectedly small`);
  }
});

test('all 33 Campfire Bond scenes across 11 fellowship pairs have 4–5 expressive beats and paired Rank-A epilogues', () => {
  assert.equal(BOND_PAIR_LIST.length, 11);
  for (const pair of BOND_PAIR_LIST) {
    assert.ok(PAIRED_BOND_EPILOGUES[pair.id], `missing Rank-A paired epilogue for ${pair.id}`);
    for (const rank of ['C', 'B', 'A']) {
      assert.ok(pair.charm?.[rank], `${pair.id} missing Rank ${rank} stat charm`);
      const beats = pair.scenes?.[rank];
      assert.ok(Array.isArray(beats) && beats.length >= 4 && beats.length <= 6, `${pair.id}:${rank} expected 4–6 beats, got ${beats?.length}`);
      const speakersSeen = new Set();
      for (const beat of beats) {
        assert.ok(pair.heroes.includes(beat.spriteKey), `${pair.id}:${rank} unexpected spriteKey ${beat.spriteKey}`);
        assert.doesNotMatch(beat.line, /['"]/, `${pair.id}:${rank} straight quote in "${beat.line}"`);
        speakersSeen.add(beat.spriteKey);
      }
      assert.equal(speakersSeen.size, 2, `${pair.id}:${rank} both companions must speak`);
    }
  }
});

test('battlefield rival conversations and boss Phase 2 moments trigger cleanly once and resolve valid units/tracks', () => {
  const requiredClashes = [
    'astrid:imperial_captain',
    'corvus:prince_alaric',
    'astrid:archon_valerius',
    'corvus:inquisitor_vespera',
    'tala:sovereign_echo',
    'elowen:queen_ysolde',
  ];
  for (const key of requiredClashes) {
    assert.ok(RIVAL_CLASHES[key], `missing required rival clash ${key}`);
  }

  for (const [key, clash] of Object.entries(RIVAL_CLASHES)) {
    const [heroId, bossArch] = key.split(':');
    assert.ok(HERO_DEFS[heroId], `unknown hero ${heroId} in RIVAL_CLASHES`);
    assert.ok(ENEMY_ARCHETYPES[bossArch]?.isBoss, `expected boss archetype ${bossArch} in RIVAL_CLASHES`);
    assert.ok(clash.beats.length >= 2 && clash.beats.length <= 3, `${key}: expected 2–3 beats`);
    for (const b of clash.beats) {
      assert.ok(CAST[b.spriteKey], `${key}: unknown spriteKey ${b.spriteKey}`);
      assert.doesNotMatch(b.line, /['"]/, `${key}: straight quote in "${b.line}"`);
    }
  }

  // Triggering once marks triggeredSet and prevents duplicate firing
  const triggered = new Set();
  const astrid = { heroId: 'astrid', alive: true };
  const varo = { isBoss: true, archetype: 'imperial_captain', alive: true };
  const first = findRivalClash(astrid, [varo], triggered);
  assert.equal(first?.id, 'astrid:imperial_captain');
  triggered.add(first.id);
  assert.equal(findRivalClash(astrid, [varo], triggered), null, 'rival clash must not repeat once triggered');
  // Boss attacking hero also triggers if not yet triggered
  const triggered2 = new Set();
  assert.equal(findRivalClash(varo, [astrid], triggered2)?.id, 'astrid:imperial_captain');

  for (const [arch, def] of Object.entries(BOSS_PHASE_MOMENTS)) {
    assert.ok(ENEMY_ARCHETYPES[arch]?.isBoss, `unknown boss archetype ${arch}`);
    assert.ok(
      Array.isArray(ENEMY_ARCHETYPES[arch]?.phases) && ENEMY_ARCHETYPES[arch].phases.length >= 1,
      `${arch} in BOSS_PHASE_MOMENTS must define at least one phase in ENEMY_ARCHETYPES`
    );
    assert.ok(OST_TRACKS[def.escalateTrack], `${arch}: unknown escalateTrack ${def.escalateTrack}`);
    assert.doesNotMatch(def.bossBeat.line, /['"]/);
    const moment = getBossPhaseMoment(
      { archetype: arch, isBoss: true },
      HERO_ORDER.map((heroId) => ({ heroId, alive: true }))
    );
    assert.equal(moment.beats.length, 2, `${arch}: expected boss beat + hero reply when party is alive`);
  }

  // Every story cutscene beat must resolve to a globally unique voiceClip ID (preventing legacy index collisions)
  const recordedSet = new Set(RECORDED_VOICE_CLIPS);
  const usedClipIds = new Map();
  for (const [sceneId, scene] of Object.entries(STORY_CUTSCENES)) {
    scene.beats.forEach((beat, idx) => {
      if (beat.narrator || beat.unvoiced || scene.unvoiced) return;
      const clipId = beat.voiceClip || `cs_${sceneId}_${idx}`;
      assert.ok(
        !usedClipIds.has(clipId),
        `Duplicate cutscene voiceClip '${clipId}' shared by ${usedClipIds.get(clipId)} and ${sceneId}[${idx}]`
      );
      usedClipIds.set(clipId, `${sceneId}[${idx}]`);
    });
  }
  // Every single character beat of prologue_dawn must have a recorded matching MP3
  STORY_CUTSCENES.prologue_dawn.beats.forEach((beat, idx) => {
    if (beat.narrator) return;
    const clipId = beat.voiceClip || `cs_prologue_dawn_${idx}`;
    assert.ok(recordedSet.has(clipId), `prologue_dawn beat ${idx} (${beat.speaker}) missing recorded clip ${clipId}`);
  });

  // Chapter music progression check: early chapters start on battle/omen_crown so Phase 2 escalates dynamically
  assert.equal(CHAPTERS.find((c) => c.id === 1).musicTrack, 'battle');
  assert.equal(CHAPTERS.find((c) => c.id === 2).musicTrack, 'battle');
  assert.equal(CHAPTERS.find((c) => c.id === 7).musicTrack, 'omen_crown');
  assert.equal(CHAPTERS.find((c) => c.id === 10).musicTrack, 'act2_boss');
});

test('personalized Hero Epilogue Cards reflect Master Promotions, Squad Captaincy, MVPs and Rank-A Bonds', () => {
  installStorage();
  const camp = new CampaignState();
  camp.startNewGame(1);
  for (const id of HERO_ORDER) {
    camp.recruitHero(id);
    camp.heroes[id].level = 10;
  }
  camp.completedChapters = [1, 2, 3, 4, 6, 7, 8, 9, 10];
  camp.setSquadCaptain('astrid');
  camp.world.mvpCounts = { tala: 4, dorian: 2 };
  camp.addBondPoints('tala', 'kaelen', BOND_THRESHOLDS.A + 3);
  camp.addBondPoints('corvus', 'elowen', BOND_THRESHOLDS.A);

  const cards = buildHeroEpilogues(camp);
  assert.equal(cards.length, 8);

  const talaCard = cards.find((c) => c.heroId === 'tala');
  assert.equal(talaCard.classTitle, 'Haribon Sovereign');
  assert.equal(talaCard.mvpCount, 4);
  assert.equal(talaCard.bondA?.partnerId, 'kaelen');
  assert.ok(talaCard.pairedText?.includes('Kaelen'), 'Tala epilogue should include paired Rank-A Kaelen ending');
  assert.ok(talaCard.honorLine?.includes('4 decisive battles'), 'Tala epilogue should reflect 4 Battle MVPs');

  const astridCard = cards.find((c) => c.heroId === 'astrid');
  assert.equal(astridCard.isCaptain, true);
  assert.equal(astridCard.bondA, null);
  assert.equal(astridCard.pairedText, null);
  assert.ok(astridCard.honorLine?.includes('Squad Captain'));

  const elowenCard = cards.find((c) => c.heroId === 'elowen');
  assert.equal(elowenCard.bondA?.partnerId, 'corvus');
  assert.ok(elowenCard.pairedText?.includes('Corvus'));

  const summary = buildJourneySummary(camp);
  assert.equal(summary.heroesRecruited, '8 / 8');
  assert.equal(summary.chaptersCleared, '7 / 7');
  assert.equal(summary.totalMvps, '6');
  assert.ok(summary.bondsForged.includes('2 Rank A'));
});
