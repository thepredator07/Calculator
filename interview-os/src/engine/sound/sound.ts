/**
 * SOUND — synthesized with WebAudio (no assets, works offline). OFF by default.
 * To use real samples later, map a SoundName to an <audio> file in `play()`.
 */
export type SoundName = "xp" | "quest" | "level" | "boss" | "achievement" | "flip" | "error";

const NOTES: Record<SoundName, [number, number][]> = {
  xp: [[880, 0.06]],
  flip: [[520, 0.04]],
  quest: [[660, 0.08], [990, 0.12]],
  level: [[523, 0.09], [659, 0.09], [784, 0.09], [1047, 0.2]],
  boss: [[392, 0.12], [523, 0.12], [784, 0.25]],
  achievement: [[784, 0.08], [1175, 0.18]],
  error: [[220, 0.15]],
};

let ctx: AudioContext | null = null;
let enabled = false;
export const setSoundEnabled = (on: boolean) => (enabled = on);

export function play(name: SoundName) {
  if (!enabled || typeof window === "undefined") return;
  try {
    ctx ??= new AudioContext();
    let t = ctx.currentTime;
    for (const [freq, dur] of NOTES[name]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.06, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
      t += dur * 0.9;
    }
  } catch {
    /* audio unavailable */
  }
}
