// Background music & ambience. Placeholder with the final public API; the synthesizer lands in its own change.

class MusicPlayer {
  constructor() {
    this.current = null;
  }

  /** Cross-fades to a track. Calling it again with the track that is already playing does nothing. */
  play(trackId) {
    this.current = trackId;
  }

  stop() {
    this.current = null;
  }
}

export const music = new MusicPlayer();
