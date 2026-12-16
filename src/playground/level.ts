/** Where loudness comes from: the slider, a simulated voice or the real microphone. */
export type LevelSource = "manual" | "voice" | "mic";

/** Same smoothing as Engine's overlay: 40 ms attack, 180 ms release. */
export function smoothLevel(value: number, target: number, dtMs: number): number {
  const tau = target > value ? 40 : 180;
  return value + (target - value) * (1 - Math.exp(-dtMs / tau));
}

/** A speech-like envelope: syllables inside phrases, with pauses to breathe. */
export function fakeVoice(tSec: number): number {
  const phrase = Math.sin(tSec * 0.9) + 0.45 * Math.sin(tSec * 2.3 + 1);
  if (phrase < -0.35) return 0;
  const syllable = Math.abs(Math.sin(tSec * 8.2 + 1.7 * Math.sin(tSec * 1.9)));
  const stress = 0.55 + 0.45 * Math.sin(tSec * 3.1 + 2);
  return Math.min(1, 0.12 + 0.88 * syllable ** 1.6 * stress);
}

export interface Mic {
  read(): number;
  stop(): void;
}

/** Audio never leaves the page: only its loudness is read. */
export async function openMic(): Promise<Mic> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const audio = new AudioContext();
  const analyser = audio.createAnalyser();
  analyser.fftSize = 1024;
  audio.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  return {
    read() {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const s of samples) sum += s * s;
      const db = 20 * Math.log10(Math.sqrt(sum / samples.length) + 1e-6);
      return Math.min(1, Math.max(0, (db + 52) / 36)); // quiet room .. loud voice
    },
    stop() {
      for (const track of stream.getTracks()) track.stop();
      void audio.close();
    },
  };
}
