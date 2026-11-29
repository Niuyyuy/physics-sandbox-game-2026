// Gravity Yard — every sound synthesised live with WebAudio, no files.
// Short blips for spawns and clicks, low thuds for hard impacts, and a
// filtered noise burst for explosions. Nothing plays before the first user
// gesture wakes the audio context, so staged screenshots stay silent.

/** The sound board: call a method, it plays if audio is awake. */
export function createAudio() {
  const board = {
    context: null,
    master: null,
    lastThud: 0,
  };

  /** Wake the context from a user gesture; safe to call any time. */
  board.wake = function wake() {
    try {
      if (board.context === null) {
        const AudioContext = window.AudioContext ?? window.webkitAudioContext;
        if (AudioContext === undefined) return;
        board.context = new AudioContext();
        board.master = board.context.createGain();
        board.master.gain.value = 0.22;
        board.master.connect(board.context.destination);
      }
      if (board.context.state === 'suspended') void board.context.resume();
    } catch {
      // No audio on this browser: the game plays on silently.
    }
  };

  function tone(freq, dur, type, slideTo) {
    if (board.context === null || board.master === null) return;
    try {
      const now = board.context.currentTime;
      const osc = board.context.createOscillator();
      const gain = board.context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      gain.gain.setValueAtTime(0.9, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(board.master);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // A failed note never stops the game.
    }
  }

  /** A click for picking a tool or spawning a piece. */
  board.click = function click() {
    tone(660, 0.07, 'square', 880);
  };

  /** A pop when a piece spawns. */
  board.pop = function pop() {
    tone(320, 0.12, 'sine', 620);
  };

  /** A thud scaled to an impact, at most one every 90 ms. */
  board.thud = function thud(strength) {
    const now = Date.now();
    if (now - board.lastThud < 90) return;
    board.lastThud = now;
    tone(90 + Math.min(140, strength * 0.08), 0.14, 'triangle', 55);
  };

  /** A chime when a tower block scores. */
  board.score = function score(combo) {
    tone(520 + combo * 60, 0.16, 'sine', 780 + combo * 60);
  };

  /** A noise burst for an explosion. */
  board.boom = function boom() {
    if (board.context === null || board.master === null) return;
    try {
      const now = board.context.currentTime;
      const length = Math.floor(board.context.sampleRate * 0.35);
      const buffer = board.context.createBuffer(1, length, board.context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) {
        data[index] = (Math.random() * 2 - 1) * (1 - index / length);
      }
      const source = board.context.createBufferSource();
      source.buffer = buffer;
      const filter = board.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.35);
      const gain = board.context.createGain();
      gain.gain.setValueAtTime(0.9, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(board.master);
      source.start(now);
    } catch {
      // A failed boom never stops the game.
    }
  };

  return board;
}
