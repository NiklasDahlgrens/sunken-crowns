// Notes the way the score writes them: 'Fs5' is F sharp in the fifth octave, 'Bb4' is B flat in the fourth.
// Numbers are MIDI notes, so one semitone is always 1.

const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const ACCIDENTALS = { s: 1, b: -1 };

/** Splits 'Fs5' or a chord name such as 'Fsm' into its pitch class (0 is C, 11 is B) and whatever follows it. */
export function readPitch(name) {
  const [, letter, accidental, rest] = /^([A-G])([sb]?)(.*)$/.exec(name) ?? [];
  if (!letter) throw new Error(`Not a note: ${name}`);
  return { pitch: (LETTERS[letter] + (ACCIDENTALS[accidental] ?? 0) + 12) % 12, rest };
}

export function midiOf(name) {
  const { pitch, rest } = readPitch(name);
  return pitch + 12 * (Number(rest) + 1);
}

export const frequencyOf = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Reads 'D5 . Fs5+A5' as `{ step, notes }` for every step that starts notes. A dot lets the last one ring. */
export function readSteps(line) {
  return line
    .split(' ')
    .map((token, step) => ({ step, notes: token === '.' ? [] : token.split('+').map(midiOf) }))
    .filter(({ notes }) => notes.length > 0);
}
