// Computes the samples of the music away from the main thread. Receives a key such as 'flute 72'.

import { renderSample } from './instruments.js';

addEventListener('message', ({ data: key }) => {
  try {
    const samples = renderSample(key);
    postMessage({ key, samples }, [samples.buffer]);
  } catch (err) {
    postMessage({ key, error: err?.message || String(err) });
  }
});
