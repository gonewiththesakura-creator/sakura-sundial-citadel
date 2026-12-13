// Procedural Web Audio SFX synthesizer (100% offline, zero external audio assets).

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, endFreq, dur, type = 'triangle', gainPeak = 0.14, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playSelect() {
    tone(520, 740, 0.08, 'sine', 0.08);
  }

  function playMove() {
    tone(260, 340, 0.09, 'triangle', 0.09);
    tone(340, 420, 0.08, 'triangle', 0.06, 0.05);
  }

  function playHit() {
    tone(210, 85, 0.16, 'sawtooth', 0.15);
    tone(480, 190, 0.12, 'triangle', 0.12, 0.02);
  }

  function playBeam() {
    tone(640, 980, 0.14, 'sine', 0.12);
    tone(320, 560, 0.22, 'triangle', 0.1, 0.04);
  }

  function playSplash() {
    tone(380, 120, 0.24, 'sine', 0.16);
    tone(190, 75, 0.3, 'triangle', 0.12, 0.06);
  }

  function playVictory() {
    [440, 554, 659, 880].forEach((f, idx) => tone(f, f * 1.01, 0.22, 'triangle', 0.11, idx * 0.09));
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return {
    playSelect,
    playMove,
    playHit,
    playBeam,
    playSplash,
    playVictory,
    toggleMute,
    isMuted: () => muted,
  };
}
