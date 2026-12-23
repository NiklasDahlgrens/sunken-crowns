// The score: the four themes stay as they were composed, and every place has an arrangement that can be played.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { installStorage } from './helpers/browserless.mjs';

installStorage();
const { arrange, STEPS } = await import('../src/audio/arranger.js');
const { INSTRUMENTS, renderSample, sampleSpeed } = await import('../src/audio/instruments.js');
const { readSteps } = await import('../src/audio/notes.js');
const { TRACKS } = await import('../src/data/score.js');
const { OST_TRACKS, music } = await import('../src/music.js');

const THEMES = {
  town: {
    bpm: 102,
    bass: 'D3 . . . A2 . . . B2 . . . G2 . A2 .',
    arp: 'D4 Fs4 A4 D5 A3 E4 A4 Cs5 B3 D4 Fs4 B4 G3 B3 D4 A4',
    lead: 'Fs5 . E5 D5 E5 . . A4 D5 . Cs5 B4 A4 . Fs4 .',
  },
  triad: {
    bpm: 124,
    bass: 'E2 . G2 A2 B2 . A2 G2 E2 . D2 E2 G2 . A2 B2',
    arp: 'E4 . B4 . G4 E4 . D4 E4 . B4 D5 B4 . A4 G4',
    lead: 'E5 . D5 B4 . A4 G4 A4 B4 . E5 . D5 B4 A4 .',
  },
  battle: {
    bpm: 118,
    bass: 'D2 . D2 A2 D2 . F2 G2 Bb2 . Bb2 F2 A2 . G2 A2',
    arp: 'D4 F4 A4 D4 D4 F4 A4 C5 Bb3 D4 F4 Bb4 A3 Cs4 E4 A4',
    lead: 'A4 . D5 . F5 E5 D5 C5 D5 . Bb4 A4 A4 . E4 .',
  },
  mystic: {
    bpm: 82,
    bass: 'Fs3 . . . Cs3 . . . B2 . . . Gs3 . . .',
    arp: 'Fs4 Cs5 As4 Fs5 E4 B4 Gs4 E5 B3 Fs4 Ds4 B4 Cs4 Gs4 E4 Cs5',
    lead: 'Cs5 . . B4 Gs4 . Fs4 . B4 . Cs5 . Gs4 . . .',
  },
};

const PLACES = {
  title: 'town',
  map: 'town',
  'city:banaue_aerie': 'town',
  'city:port_solis': 'town',
  'city:watchtower_outpost': 'town',
  'city:observatory_quarter': 'mystic',
  'city:mist_hollow': 'mystic',
  'city:stormwall_bastion': 'town',
  bond_camp: 'town',
  omen_crown: 'battle',
  lanterns_remember: 'mystic',
  wings_free_sky: 'town',
  triad: 'triad',
  triad_final: 'triad',
  battle: 'battle',
  boss: 'battle',
  act2_boss: 'battle',
  victory: 'town',
  defeat: 'battle',
};

test('every place plays its own theme, note for note as it was composed', () => {
  assert.deepEqual(Object.keys(TRACKS).sort(), Object.keys(PLACES).sort());
  for (const [id, name] of Object.entries(PLACES)) {
    const { song, form } = TRACKS[id];
    const { bass, arp, lead } = song.bars.theme;
    assert.deepEqual({ bpm: song.bpm, bass, arp, lead }, THEMES[name], id);
    assert.ok(form.some(({ bars }) => bars.split(' ').includes('theme')), `${id} never plays its theme`);
  }
});

test('every bar is written out in full', () => {
  for (const { bars } of new Set(Object.values(TRACKS).map(({ song }) => song))) {
    for (const [name, { chords, ...lines }] of Object.entries(bars)) {
      assert.equal(STEPS % chords.split(' ').length, 0, `${name}: chords`);
      for (const [line, written] of Object.entries(lines)) {
        assert.equal(written.split(' ').length, STEPS, `${name}: ${line}`);
        assert.doesNotThrow(() => readSteps(written), `${name}: ${line}`);
      }
    }
  }
});

test('every arrangement can be played, uses all its parts and loops on a bar', () => {
  for (const [id, definition] of Object.entries(TRACKS)) {
    const { notes, parts, length, loopStart, beat } = arrange(definition);
    assert.equal(new Set(notes.map(({ part }) => part)).size, parts.length, `${id}: a part never plays`);
    for (const { time, midi, level, length: held, part } of notes) {
      const { instrument } = parts[part];
      assert.ok(time >= 0 && time < length && held > 0 && level > 0, `${id}: ${instrument}`);
      if (instrument in INSTRUMENTS) assert.ok(midi >= 28 && midi <= 96, `${id}: ${instrument} plays ${midi}`);
      const speed = sampleSpeed(instrument, midi);
      assert.ok(speed > 0.88 && speed < 1.13, `${id}: ${instrument} stretches a sample too far`);
    }
    if (loopStart !== null) assert.ok(Math.abs((loopStart / beat) % 4) < 1e-6, `${id}: loop`);
    for (const next of definition.followedBy ?? []) assert.ok(TRACKS[next], `${id}: ${next}`);
  }
});

test('every instrument renders a clean sample that neither clips nor ends with a click', () => {
  const keys = Object.values(TRACKS).flatMap((definition) => arrange(definition).samples);
  const onePerName = new Map(keys.map((key) => [key.split(' ')[0], key]));
  for (const [name, key] of onePerName) {
    const samples = renderSample(key);
    const peak = samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
    assert.ok(peak > 0.05 && peak <= 1, `${name}: peak ${peak}`);
    const seam = Math.abs(samples.at(-1) - samples[0]);
    assert.ok(seam < 0.2, `${name}: jumps by ${seam} where the loop closes`);
  }
});

test('the game may ask for music where there is no audio', () => {
  assert.doesNotThrow(() => ['title', 'battle', 'no_such_track'].forEach((id) => music.play(id)));
  assert.equal(music.current, null);
  music.stop();
});

test('every game track maps to an existing studio orchestral MP3 in assets/music', () => {
  const musicDir = path.resolve(import.meta.dirname, '..', 'assets', 'music');
  for (const id of Object.keys(TRACKS)) {
    const ost = OST_TRACKS[id];
    assert.ok(ost?.file, `missing OST_TRACKS mapping for ${id}`);
    const mp3 = path.join(musicDir, `${ost.file}.mp3`);
    assert.ok(fs.existsSync(mp3), `missing assets/music/${ost.file}.mp3 for track ${id}`);
    assert.ok(fs.statSync(mp3).size > 200_000, `assets/music/${ost.file}.mp3 is unexpectedly small`);
  }
});
