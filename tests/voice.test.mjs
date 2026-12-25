import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { STORY_CUTSCENES, CUTSCENE_ORDER } from '../src/data/cutscenes.js';
import { HERO_ORDER, SKILLS } from '../src/data/roster.js';
import { BOSS_VOICE_BANKS, CITY_ARRIVAL_REMARKS, HERO_VOICE_BANKS, SKILL_VOICE_VARIANTS } from '../src/data/voiceBarks.js';
import { WORLD_CITIES } from '../src/data/worldData.js';
import { VOICES } from '../src/sfx.js';
import { VOICE_CLIPS, voice } from '../src/voice.js';

const VOICE_DIR = path.resolve(import.meta.dirname, '..', 'assets', 'voice');

test('every registered voice clip exists on disk as a valid MP3', () => {
  assert.ok(VOICE_CLIPS.size >= 350, `expected at least 350 registered studio voice clips, got ${VOICE_CLIPS.size}`);
  for (const clipId of VOICE_CLIPS) {
    const filePath = path.join(VOICE_DIR, `${clipId}.mp3`);
    assert.ok(fs.existsSync(filePath), `missing assets/voice/${clipId}.mp3`);
    assert.ok(fs.statSync(filePath).size > 2000, `assets/voice/${clipId}.mp3 is unexpectedly small`);
  }
});

test('every special ability with a cut-in quote has all 3 recorded battle-cry variants', () => {
  for (const skill of Object.values(SKILLS)) {
    if (!skill.cutinQuote) continue;
    const variants = SKILL_VOICE_VARIANTS[skill.id];
    assert.ok(variants && variants.length >= 3, `expected 3 cut-in variants for ${skill.id}`);
    assert.equal(new Set(variants.map((v) => v.text)).size, variants.length, `duplicate variants in ${skill.id}`);
    for (const v of variants) {
      assert.ok(VOICE_CLIPS.has(v.clipId), `missing recorded cut-in variant ${v.clipId} for ${skill.id}`);
    }
    // Drawing 3 times must rotate across all 3 recorded battle cries without repeats
    const seen = new Set();
    for (let i = 0; i < 3; i++) {
      const picked = voice.pickSkillCutIn(skill.id, skill.cutinQuote);
      assert.ok(picked.clipId && VOICE_CLIPS.has(picked.clipId), `cut-in ${skill.id} dropped audio on draw ${i}`);
      seen.add(picked.clipId);
    }
    assert.equal(seen.size, 3, `expected 3 distinct voiced cut-in clips for ${skill.id}`);
  }
});

test('every voiced illustrated story cutscene beat has a matching voice clip', () => {
  for (const id of CUTSCENE_ORDER) {
    const cs = STORY_CUTSCENES[id];
    const isMainStory = cs.act === 'act1' || cs.act === 'act2' || cs.act === 'finale';
    if (isMainStory) {
      assert.ok(!cs.unvoiced, `main story cutscene ${id} must not be muted`);
    }
    cs.beats.forEach((beat, idx) => {
      if (isMainStory && !beat.narrator) {
        assert.ok(!beat.unvoiced, `main story cutscene ${id} beat ${idx} must be voiced`);
      }
      if (beat.voiceClip) {
        assert.ok(VOICE_CLIPS.has(beat.voiceClip), `missing explicit voiceClip ${beat.voiceClip} for ${id} beat ${idx}`);
      } else if (!cs.unvoiced && !beat.narrator && !beat.unvoiced) {
        assert.ok(VOICE_CLIPS.has(`cs_${id}_${idx}`), `missing voice clip for ${id} beat ${idx}`);
      }
    });
  }
});

test('every playable hero has 3 distinct voice lines across combat, victory, defeat, exploration and Triad', () => {
  const required = [
    'turnStart', 'basicAttack', 'crit', 'kill', 'hurt', 'lowHp', 'healed',
    'focus', 'levelUp', 'victory', 'defeat', 'cityArrive', 'rest', 'shop',
    'secret', 'triadWin', 'triadLose',
  ];
  for (const heroId of HERO_ORDER) {
    const bank = HERO_VOICE_BANKS[heroId];
    assert.ok(bank, `missing HERO_VOICE_BANKS entry for ${heroId}`);
    for (const cat of required) {
      assert.ok(Array.isArray(bank[cat]) && bank[cat].length >= 3, `${heroId}.${cat} needs at least 3 lines`);
      assert.equal(new Set(bank[cat]).size, bank[cat].length, `${heroId}.${cat} has duplicate lines`);
    }
  }
  for (const city of WORLD_CITIES) {
    assert.ok(CITY_ARRIVAL_REMARKS[city.id]?.length >= 3, `missing city arrival lines for ${city.id}`);
  }
});

test('all 8 playable heroes resolve every combat, victory, defeat, exploration and Triad bark to recorded multi-variant MP3s', () => {
  const categories = [
    'turnStart', 'basicAttack', 'crit', 'kill', 'hurt', 'lowHp', 'healed',
    'focus', 'levelUp', 'victory', 'defeat', 'cityArrive', 'rest', 'shop',
    'secret', 'triadWin', 'triadLose',
  ];
  for (const heroId of HERO_ORDER) {
    for (const cat of categories) {
      const seen = new Set();
      for (let i = 0; i < 2; i++) {
        const line = voice.pickHeroLine(heroId, cat);
        assert.ok(line?.clipId && VOICE_CLIPS.has(line.clipId), `${heroId}.${cat} draw ${i} missing recorded MP3`);
        seen.add(line.clipId);
      }
      assert.equal(seen.size, 2, `${heroId}.${cat} should rotate across at least 2 distinct voiced MP3 clips`);
    }
  }
});

test('shuffle bag avoids back-to-back repeats and exhausts all variants before reshuffling', () => {
  const pool = ['Line A', 'Line B', 'Line C'];
  let prev = null;
  const firstCycle = [];
  for (let i = 0; i < 30; i++) {
    const picked = voice.pickFromBag('test_no_repeat_bag', pool);
    if (i < 3) firstCycle.push(picked);
    assert.notEqual(picked, prev, `repeated "${picked}" back-to-back at draw ${i}`);
    prev = picked;
  }
  assert.equal(new Set(firstCycle).size, 3, 'first 3 draws must cover every variant once');
});

test('Dorian and Act II bosses have distinct synthesized vocal timbres and complete bark banks', () => {
  const act2Keys = ['dorian', 'archon_valerius', 'inquisitor_vespera', 'sovereign_echo'];
  const timbres = new Set();
  for (const key of act2Keys) {
    assert.ok(Array.isArray(VOICES[key]) && VOICES[key].length === 2, `missing synthesized timbre for ${key}`);
    const sig = `${VOICES[key][0]}:${VOICES[key][1]}`;
    assert.ok(!timbres.has(sig), `duplicate synthesized timbre ${sig} for ${key}`);
    timbres.add(sig);
  }

  const bossCategories = ['turnStart', 'basicAttack', 'crit', 'kill', 'hurt', 'lowHp', 'defeat'];
  for (const bossId of ['archon_valerius', 'inquisitor_vespera', 'sovereign_echo']) {
    assert.equal(voice.hasBossBank(bossId), true, `expected boss voice bank for ${bossId}`);
    const bank = BOSS_VOICE_BANKS[bossId];
    assert.ok(VOICES[bank.spriteKey], `boss ${bossId} spriteKey ${bank.spriteKey} missing from VOICES`);
    for (const cat of bossCategories) {
      assert.ok(Array.isArray(bank[cat]) && bank[cat].length >= 3, `${bossId}.${cat} needs at least 3 lines`);
      assert.equal(new Set(bank[cat]).size, bank[cat].length, `${bossId}.${cat} has duplicate lines`);
      const seen = new Set();
      for (let i = 0; i < 3; i++) {
        const picked = voice.pickBossLine(bossId, cat);
        assert.ok(picked?.text && picked.spriteKey === bank.spriteKey, `${bossId}.${cat} failed to resolve`);
        seen.add(picked.text);
      }
      assert.equal(seen.size, 3, `${bossId}.${cat} should rotate across all 3 lines without repeats`);
    }
  }

  for (const skillId of ['valerius_judgment', 'eclipse_seal', 'crown_decree']) {
    const variants = SKILL_VOICE_VARIANTS[skillId];
    assert.ok(variants && variants.length >= 3, `expected 3 battle-cry variants for ${skillId}`);
    assert.equal(new Set(variants.map((v) => v.text)).size, variants.length, `duplicate variants in ${skillId}`);
    const seen = new Set();
    for (let i = 0; i < 3; i++) {
      const picked = voice.pickSkillCutIn(skillId, SKILLS[skillId].bannerQuote);
      assert.ok(picked?.text, `missing text for ${skillId} draw ${i}`);
      seen.add(picked.text);
    }
    assert.equal(seen.size, 3, `${skillId} should rotate across all 3 variants`);
  }
});
