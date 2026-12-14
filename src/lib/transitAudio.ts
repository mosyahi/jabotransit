import { SimulatedVehicle } from "./vehicleSimulator";

/**
 * Zero-dependency Web Audio API + Indonesian Web Speech PA Announcement engine for JaboTransit 3D Chase View:
 * - Soft, warm procedural mode soundscapes (KRL traction + rail clack, KAI diesel rumble,
 *   MRT/LRT VVVF inverter glide, Transjakarta/Bus engine + urban Jakarta traffic ambient + air-brake hiss)
 * - Musical Jakarta station/halte arrival chimes + natural Bahasa Indonesia PA voice
 *   with async voice preloading (prefers Natural/Neural/Google Indonesian voices!)
 *   and user-selectable persona: "wanita" | "pria" | "chime".
 */

type SoundProfile = "krl" | "diesel" | "metro" | "bus";
export type VoicePersona = "wanita" | "pria" | "chime";

function getSoundProfile(v: SimulatedVehicle): SoundProfile {
  if (v.lineId === "krl-merak" || v.lineId === "krl-walahar") return "diesel";
  if (v.mode === "krl") return "krl";
  if (
    v.mode === "mrt" ||
    v.mode === "lrt_jabodebek" ||
    v.mode === "lrt_jakarta" ||
    v.mode === "ka_bandara"
  ) {
    return "metro";
  }
  return "bus";
}

function formatStopSpokenName(rawName: string, v: SimulatedVehicle): string {
  const clean = rawName
    .replace(
      /^(Stasiun Sentral|Stasiun|Halte TJ|Halte BRT|Halte|Terminal|MRT|LRT)\s+/i,
      ""
    )
    .replace(/\s*\([^)]*\)/g, "")
    .trim();
  if (v.mode === "mrt") return `Stasiun MRT ${clean}`;
  if (v.mode === "lrt_jabodebek" || v.mode === "lrt_jakarta") {
    return `Stasiun LRT ${clean}`;
  }
  if (v.isRail) return `Stasiun ${clean}`;
  return `Halte ${clean}`;
}

export function buildAnnouncementText(v: SimulatedVehicle): string | null {
  if (!v.isDwelling || !v.currentStopName) return null;
  const curLabel = formatStopSpokenName(v.currentStopName, v);
  const hasNext =
    v.afterNextStopName && v.afterNextStopName !== v.currentStopName;

  if (hasNext && v.afterNextStopName) {
    const nextLabel = formatStopSpokenName(v.afterNextStopName, v);
    const kindWord = v.isRail ? "Stasiun" : "Halte";
    return `Kita tiba di ${curLabel}. ${kindWord} selanjutnya yaitu ${nextLabel}.`;
  }
  const kindWord = v.isRail ? "stasiun" : "halte";
  return `Kita tiba di ${curLabel}, ${kindWord} tujuan akhir. Terima kasih telah menggunakan layanan kami.`;
}

function pickBestIndonesianVoice(
  voices: SpeechSynthesisVoice[],
  persona: "wanita" | "pria"
): SpeechSynthesisVoice | null {
  const idVoices = voices.filter((vo) =>
    /^id([-_]|$)/i.test(vo.lang) || /indonesi|bahasa/i.test(vo.name)
  );
  if (idVoices.length === 0) return null;

  const scoreVoice = (vo: SpeechSynthesisVoice): number => {
    const n = vo.name.toLowerCase();
    let score = 10;
    // Strongly prefer Natural / Neural / Online / Google / Enhanced voices over legacy SAPI
    if (/natural|neural|online/.test(n)) score += 60;
    if (/google/.test(n)) score += 50;
    if (/enhanced|premium|siri/.test(n)) score += 45;
    if (/andika/.test(n)) score -= 25; // Legacy robotic Windows SAPI fallback

    const isFemale = /gadis|damayanti|siti|female|wanita|putri|ayu/.test(n);
    const isMale = /ardi|male|pria|andika|budi/.test(n);
    if (persona === "wanita") {
      if (isFemale) score += 35;
      if (isMale) score -= 20;
    } else {
      if (isMale) score += 35;
      if (isFemale) score -= 15;
    }
    return score;
  };

  idVoices.sort((a, b) => scoreVoice(b) - scoreVoice(a));
  return idVoices[0] ?? null;
}

export class TransitAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private motorOsc: OscillatorNode | null = null;
  private motorOsc2: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private activeUtterance: SpeechSynthesisUtterance | null = null;

  private active = false;
  private muted = false;
  private voicePersona: VoicePersona = "wanita";
  private profile: SoundProfile = "krl";
  private lastClackAt = 0;
  private lastSpeedRatio = 1;
  private lastBrakeHissAt = 0;
  private lastAnnouncedKey: string | null = null;
  private lastAnnounceTime = 0;

  constructor() {
    this.preloadVoices();
  }

  private preloadVoices() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      const synth = window.speechSynthesis;
      const load = () => {
        const list = synth.getVoices();
        if (list.length > 0) this.cachedVoices = list;
      };
      load();
      synth.addEventListener?.("voiceschanged", load);
    } catch {
      // ignore
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuf) return this.noiseBuf;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.038 * white) / 1.038;
      data[i] = last * 2.4;
    }
    this.noiseBuf = buf;
    return buf;
  }

  private teardownNodes() {
    try {
      this.motorOsc?.stop();
      this.motorOsc2?.stop();
    } catch {
      // ignore
    }
    this.motorOsc?.disconnect();
    this.motorOsc2?.disconnect();
    this.motorGain?.disconnect();
    this.ambientFilter?.disconnect();
    this.ambientGain?.disconnect();
    this.masterGain?.disconnect();
    this.motorOsc = null;
    this.motorOsc2 = null;
    this.motorGain = null;
    this.ambientFilter = null;
    this.ambientGain = null;
    this.masterGain = null;
  }

  start(v: SimulatedVehicle) {
    if (typeof window === "undefined") return;
    this.preloadVoices();
    this.stop();
    this.profile = getSoundProfile(v);
    this.active = true;
    this.lastAnnouncedKey = null;
    this.lastSpeedRatio = v.speedRatio;

    // Synchronously unlock browser SpeechSynthesis during the user's "Ikuti Armada 3D" tap
    // so subsequent station PA announcements ALWAYS play on Android Chrome, iOS Safari & Desktop!
    if ("speechSynthesis" in window && !this.muted) {
      try {
        const synth = window.speechSynthesis;
        synth.cancel();
        const primer = new SpeechSynthesisUtterance(" ");
        primer.lang = "id-ID";
        primer.volume = 0;
        synth.speak(primer);
      } catch {
        // ignore
      }
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(
      this.muted ? 0.0001 : 0.16,
      now + 0.5
    );
    master.connect(ctx.destination);
    this.masterGain = master;

    // 1. Soft, Warm Cabin Hum (Pure sine/triangle — zero harsh synth buzz!)
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const mFilter = ctx.createBiquadFilter();
    const mGain = ctx.createGain();

    if (this.profile === "krl") {
      osc1.type = "triangle";
      osc2.type = "sine";
      mFilter.type = "lowpass";
      mFilter.frequency.value = 310;
    } else if (this.profile === "diesel") {
      osc1.type = "triangle";
      osc2.type = "sine";
      mFilter.type = "lowpass";
      mFilter.frequency.value = 145;
    } else if (this.profile === "metro") {
      osc1.type = "sine";
      osc2.type = "sine";
      mFilter.type = "lowpass";
      mFilter.frequency.value = 360;
    } else {
      osc1.type = "triangle";
      osc2.type = "sine";
      mFilter.type = "lowpass";
      mFilter.frequency.value = 165;
    }

    osc1.frequency.setValueAtTime(75, now);
    osc2.frequency.setValueAtTime(112, now);
    mGain.gain.setValueAtTime(0.05, now);

    osc1.connect(mFilter);
    osc2.connect(mFilter);
    mFilter.connect(mGain);
    mGain.connect(master);
    osc1.start(now);
    osc2.start(now);

    this.motorOsc = osc1;
    this.motorOsc2 = osc2;
    this.motorGain = mGain;

    // 2. Soft Looping Ambient Road Traffic / Rail Wind
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.getNoiseBuffer(ctx);
    noiseSrc.loop = true;

    const aFilter = ctx.createBiquadFilter();
    aFilter.type = "bandpass";
    aFilter.frequency.setValueAtTime(this.profile === "bus" ? 460 : 280, now);
    aFilter.Q.value = 0.65;

    const aGain = ctx.createGain();
    aGain.gain.setValueAtTime(this.profile === "bus" ? 0.14 : 0.07, now);

    noiseSrc.connect(aFilter);
    aFilter.connect(aGain);
    aGain.connect(master);
    noiseSrc.start(now);

    this.ambientFilter = aFilter;
    this.ambientGain = aGain;
  }

  private playRailClack() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (const offset of [0, 0.11]) {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const filt = ctx.createBiquadFilter();
      filt.type = "bandpass";
      filt.frequency.value = 165 + Math.random() * 50;
      filt.Q.value = 2.0;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.28, now + offset + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.085);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.masterGain);
      src.start(now + offset);
      src.stop(now + offset + 0.095);
    }
  }

  private playBrakeHiss() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filt = ctx.createBiquadFilter();
    filt.type = "highpass";
    filt.frequency.value = 2200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.65);
  }

  private playStationChime(isRail: boolean) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Soft harmonic marimba-like station chime
    const notes = isRail ? [523.25, 659.25, 783.99] : [392.0, 523.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.17);
      g.gain.setValueAtTime(0.001, now + idx * 0.17);
      g.gain.linearRampToValueAtTime(0.32, now + idx * 0.17 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.17 + 0.52);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.17);
      osc.stop(now + idx * 0.17 + 0.55);
    });
  }

  private speakAnnouncement(text: string) {
    if (
      this.muted ||
      this.voicePersona === "chime" ||
      typeof window === "undefined" ||
      !("speechSynthesis" in window)
    ) {
      return;
    }
    try {
      const synth = window.speechSynthesis;
      const latest = synth.getVoices();
      const voices = latest.length > 0 ? latest : this.cachedVoices;
      const chosen = pickBestIndonesianVoice(voices, this.voicePersona);

      synth.cancel();
      if (synth.paused) synth.resume();

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "id-ID";
      if (chosen) {
        utter.voice = chosen;
      }
      // Natural warm female PA announcer cadence
      utter.rate = 0.94;
      utter.pitch = chosen && /gadis|damayanti/i.test(chosen.name) ? 1.02 : 1.06;
      utter.volume = 1.0;
      utter.onend = () => {
        if (this.activeUtterance === utter) this.activeUtterance = null;
      };
      utter.onerror = () => {
        if (this.activeUtterance === utter) this.activeUtterance = null;
      };
      // Hold reference so Chrome never garbage-collects the utterance mid-speech
      this.activeUtterance = utter;
      synth.speak(utter);
    } catch {
      // ignore
    }
  }

  update(v: SimulatedVehicle, simSpeed: number): string | null {
    if (!this.active) return null;

    const nextProf = getSoundProfile(v);
    if (nextProf !== this.profile) {
      this.start(v);
    }

    const ctx = this.ctx;
    const nowPerf = performance.now();
    const spd = Math.max(0, Math.min(1, v.speedRatio));

    if (
      ctx &&
      this.motorOsc &&
      this.motorOsc2 &&
      this.motorGain &&
      this.ambientGain &&
      this.ambientFilter
    ) {
      const t = ctx.currentTime;
      if (this.profile === "krl") {
        this.motorOsc.frequency.setTargetAtTime(72 + spd * 105, t, 0.14);
        this.motorOsc2.frequency.setTargetAtTime(108 + spd * 158, t, 0.14);
        this.motorGain.gain.setTargetAtTime(0.025 + spd * 0.1, t, 0.16);
        this.ambientGain.gain.setTargetAtTime(0.025 + spd * 0.1, t, 0.16);
      } else if (this.profile === "diesel") {
        const chug = Math.sin(nowPerf * 0.024 * (1 + spd * 1.3)) * 3.5;
        this.motorOsc.frequency.setTargetAtTime(46 + spd * 30 + chug, t, 0.12);
        this.motorOsc2.frequency.setTargetAtTime(92 + spd * 56, t, 0.12);
        this.motorGain.gain.setTargetAtTime(0.07 + spd * 0.1, t, 0.14);
        this.ambientGain.gain.setTargetAtTime(0.03 + spd * 0.09, t, 0.16);
      } else if (this.profile === "metro") {
        this.motorOsc.frequency.setTargetAtTime(124 + spd * 195, t, 0.15);
        this.motorOsc2.frequency.setTargetAtTime(186 + spd * 285, t, 0.15);
        this.motorGain.gain.setTargetAtTime(0.018 + spd * 0.085, t, 0.16);
        this.ambientGain.gain.setTargetAtTime(0.02 + spd * 0.09, t, 0.16);
      } else {
        this.motorOsc.frequency.setTargetAtTime(55 + spd * 46, t, 0.14);
        this.motorOsc2.frequency.setTargetAtTime(110 + spd * 80, t, 0.14);
        this.motorGain.gain.setTargetAtTime(0.045 + spd * 0.08, t, 0.16);
        this.ambientFilter.frequency.setTargetAtTime(340 + spd * 300, t, 0.2);
        this.ambientGain.gain.setTargetAtTime(0.1 + spd * 0.12, t, 0.18);
      }

      if (v.isRail && spd > 0.22) {
        const clackIntervalMs = Math.max(
          290,
          (this.profile === "metro" ? 1180 : 780) /
            (0.45 + spd * 0.85) /
            Math.min(2.2, Math.sqrt(simSpeed))
        );
        if (nowPerf - this.lastClackAt >= clackIntervalMs) {
          this.lastClackAt = nowPerf;
          this.playRailClack();
        }
      }

      if (
        this.lastSpeedRatio > 0.22 &&
        spd <= 0.22 &&
        nowPerf - this.lastBrakeHissAt > 4000
      ) {
        this.lastBrakeHissAt = nowPerf;
        this.playBrakeHiss();
      }
    }

    this.lastSpeedRatio = spd;

    if (v.isDwelling && v.currentStopId && v.currentStopName) {
      const announceKey = `${v.id}:${v.currentStopId}`;
      if (
        announceKey !== this.lastAnnouncedKey &&
        nowPerf - this.lastAnnounceTime > 2600
      ) {
        this.lastAnnouncedKey = announceKey;
        this.lastAnnounceTime = nowPerf;
        const text = buildAnnouncementText(v);
        if (text) {
          this.playStationChime(v.isRail);
          setTimeout(() => {
            if (this.active && !this.muted) {
              this.speakAnnouncement(text);
            }
          }, 340);
          return text;
        }
      }
    }

    return null;
  }

  setVoicePersona(persona: VoicePersona) {
    this.voicePersona = persona;
    if (
      persona === "chime" &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  getVoicePersona(): VoicePersona {
    return this.voicePersona;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.16, now, 0.08);
    }
    if (muted && typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  stop() {
    this.active = false;
    this.lastAnnouncedKey = null;
    this.teardownNodes();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }
}
