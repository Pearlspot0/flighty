let audioCtx: AudioContext | null = null;

/** Plays a crisp, subtle avionics cockpit chime for alerts (Web Audio API). */
export function playAvionicsChime(severity: 'critical' | 'warning' | 'info' = 'warning'): void {
  try {
    const AudioContextCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;
    if (!audioCtx) {
      audioCtx = new AudioContextCtor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const freqs =
      severity === 'critical' ? [880, 660, 880] : severity === 'warning' ? [698.46, 523.25] : [587.33];

    freqs.forEach((freq, idx) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.07, now + idx * 0.14 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.13);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.14);
    });
  } catch {
    // Audio playback may be blocked until user interaction
  }
}
