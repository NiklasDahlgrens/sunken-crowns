import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { STORY_CUTSCENES, CUTSCENE_ORDER } from '../src/data/cutscenes.js';
import { SKILLS } from '../src/data/roster.js';
import { VOICE_CLIPS } from '../src/voice.js';

const VOICE_DIR = path.resolve(import.meta.dirname, '..', 'assets', 'voice');

test('every registered voice clip exists on disk as a valid MP3', () => {
  assert.ok(VOICE_CLIPS.size >= 31, 'expected at least 31 registered voice clips');
  for (const clipId of VOICE_CLIPS) {
    const filePath = path.join(VOICE_DIR, `${clipId}.mp3`);
    assert.ok(fs.existsSync(filePath), `missing assets/voice/${clipId}.mp3`);
    assert.ok(fs.statSync(filePath).size > 2000, `assets/voice/${clipId}.mp3 is unexpectedly small`);
  }
});

test('every special ability with a cut-in quote has a matching voice clip', () => {
  for (const skill of Object.values(SKILLS)) {
    if (!skill.cutinQuote) continue;
    assert.ok(VOICE_CLIPS.has(`cutin_${skill.id}`), `missing voice clip for skill ${skill.id}`);
  }
});

test('every illustrated story cutscene beat has a matching voice clip', () => {
  for (const id of CUTSCENE_ORDER) {
    const cs = STORY_CUTSCENES[id];
    cs.beats.forEach((_, idx) => {
      assert.ok(VOICE_CLIPS.has(`cs_${id}_${idx}`), `missing voice clip for ${id} beat ${idx}`);
    });
  }
});
