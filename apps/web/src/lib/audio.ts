import { clamp, normalizeAngle, type Vec3, type WeaponId } from '@lightwars/shared';

const MAX_ACTIVE_VOICES = 12;

class TacticalAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxVolume = 0.75;
  private musicVolume = 0.35;
  private voiceVolume = 0.65;
  private activeVoices = 0;
  private lastVoiceAt = 0;
  private ambienceOscA: OscillatorNode | null = null;
  private ambienceOscB: OscillatorNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;

  private ambienceActive = false;
  private droneHumOsc: OscillatorNode | null = null;
  private droneHumGain: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private musicBus: GainNode | null = null;

  private get outputDest(): AudioNode | null {
    return this.masterLimiter ?? this.ctx?.destination ?? null;
  }

  private get sfxGain(): number {
    // Squared 0..1 slider curve per audio-design skill (even audible travel, true mute at 0)
    return this.sfxVolume <= 0.01 ? 0 : this.sfxVolume * this.sfxVolume;
  }

  private get musicGain(): number {
    return this.musicVolume <= 0.01 ? 0 : this.musicVolume * this.musicVolume;
  }

  setVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
  }

  setVoiceVolume(vol: number): void {
    this.voiceVolume = Math.max(0, Math.min(1, vol));
    if (this.voiceVolume <= 0.01 && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  playVoiceCallout(phrase: string): void {
    if (this.voiceVolume <= 0.01 || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    const now = Date.now();
    if (now - this.lastVoiceAt < 1800) return;
    this.lastVoiceAt = now;
    try {
      const utter = new SpeechSynthesisUtterance(phrase);
      utter.volume = clamp(this.voiceVolume, 0, 1);
      utter.rate = 1.12;
      utter.pitch = 0.92;
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis unavailable in headless/restricted environments
    }
  }

  setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.ambienceActive && !this.ambienceOscA && this.musicVolume > 0.01) {
      this.startAmbience();
    }
    if (this.ambienceGain && this.ctx) {
      const targetGain = 0.055 * this.musicGain;
      this.ambienceGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.08);
    }
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(this.musicGain, this.ctx.currentTime, 0.08);
    }
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        const limiter = this.ctx.createDynamicsCompressor();
        limiter.threshold.setValueAtTime(-3, this.ctx.currentTime);
        limiter.knee.setValueAtTime(6, this.ctx.currentTime);
        limiter.ratio.setValueAtTime(12, this.ctx.currentTime);
        limiter.attack.setValueAtTime(0.002, this.ctx.currentTime);
        limiter.release.setValueAtTime(0.15, this.ctx.currentTime);
        limiter.connect(this.ctx.destination);
        this.masterLimiter = limiter;

        const mBus = this.ctx.createGain();
        mBus.gain.setValueAtTime(this.musicGain, this.ctx.currentTime);
        mBus.connect(limiter);
        this.musicBus = mBus;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
  }

  startAmbience(): void {
    this.ambienceActive = true;
    if (this.musicVolume <= 0.01) return;
    this.unlock();
    if (!this.ctx || this.ambienceOscA) return;

    const now = this.ctx.currentTime;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055 * this.musicVolume, now + 0.8);

    const oscA = this.ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(55, now);

    const oscB = this.ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(82.41, now);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    oscA.start(now);
    oscB.start(now);

    this.ambienceOscA = oscA;
    this.ambienceOscB = oscB;
    this.ambienceFilter = filter;
    this.ambienceGain = gain;
  }

  stopAmbience(): void {
    this.ambienceActive = false;
    if (this.ambienceOscA) {
      try {
        this.ambienceOscA.stop();
        this.ambienceOscA.disconnect();
      } catch {
        // ignore
      }
      this.ambienceOscA = null;
    }
    if (this.ambienceOscB) {
      try {
        this.ambienceOscB.stop();
        this.ambienceOscB.disconnect();
      } catch {
        // ignore
      }
      this.ambienceOscB = null;
    }
    this.ambienceFilter?.disconnect();
    this.ambienceGain?.disconnect();
    this.ambienceFilter = null;
    this.ambienceGain = null;
  }

  private canSpawnVoice(): boolean {
    if (this.sfxVolume <= 0.01) return false;
    this.unlock();
    if (!this.ctx) return false;
    return this.activeVoices < MAX_ACTIVE_VOICES;
  }

  private trackOsc(osc: OscillatorNode, durationSec: number): void {
    if (!this.ctx) return;
    this.activeVoices += 1;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
    const now = this.ctx.currentTime;
    osc.start(now);
    osc.stop(now + durationSec);
  }

  private noiseBuffer: AudioBuffer | null = null;

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = ctx.sampleRate;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private playNoiseBurst(opts: {
    startAt: number;
    duration: number;
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    q?: number;
    gainPeak: number;
    destination?: AudioNode;
  }): void {
    if (!this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(this.ctx);
    // Subtle micro-variation to eliminate repetitive "machine gun" sameness
    const jitter = 0.94 + Math.random() * 0.12;
    const volJitter = 0.92 + Math.random() * 0.16;
    const filter = this.ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.frequency.setValueAtTime(opts.freqStart * jitter, opts.startAt);
    if (opts.freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd * jitter), opts.startAt + opts.duration);
    }
    if (opts.q !== undefined) filter.Q.setValueAtTime(opts.q, opts.startAt);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.001, opts.gainPeak * volJitter), opts.startAt);
    gain.gain.exponentialRampToValueAtTime(0.001, opts.startAt + opts.duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(opts.destination ?? this.outputDest ?? this.ctx.destination);
    src.start(opts.startAt);
    src.stop(opts.startAt + opts.duration + 0.02);
  }

  private playBodyPunch(startAt: number, freqStart: number, freqEnd: number, duration: number, gainPeak: number): void {
    if (!this.ctx) return;
    const jitter = 0.95 + Math.random() * 0.1;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqStart * jitter, startAt);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd * jitter), startAt + duration);
    gain.gain.setValueAtTime(Math.max(0.001, gainPeak), startAt);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration + 0.01);
    osc.connect(gain);
    gain.connect(this.outputDest ?? this.ctx.destination);
    this.trackOsc(osc, duration + 0.02);
  }

  playLaser(weaponId: WeaponId): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const v = this.sfxGain;

    if (weaponId === 'rail') {
      // High-caliber bolt-action rifle: sharp supersonic crack + deep kick + canyon tail + bolt cycle
      this.playNoiseBurst({ startAt: now, duration: 0.09, filterType: 'bandpass', freqStart: 1900, freqEnd: 520, q: 0.7, gainPeak: 0.42 * v });
      this.playNoiseBurst({ startAt: now, duration: 0.42, filterType: 'lowpass', freqStart: 880, freqEnd: 180, gainPeak: 0.34 * v });
      this.playBodyPunch(now, 130, 34, 0.095, 0.32 * v);
      // Delayed mechanical bolt-action cycle (noise scrape)
      this.playNoiseBurst({ startAt: now + 0.24, duration: 0.075, filterType: 'bandpass', freqStart: 2200, freqEnd: 1200, q: 2.2, gainPeak: 0.08 * v });
      this.playNoiseBurst({ startAt: now + 0.36, duration: 0.06, filterType: 'bandpass', freqStart: 1600, freqEnd: 2400, q: 2.0, gainPeak: 0.07 * v });
    } else if (weaponId === 'cannon') {
      // Heavy battle rifle / DMR (.308 / .50): thick bark + heavy low-end thump
      this.playNoiseBurst({ startAt: now, duration: 0.08, filterType: 'bandpass', freqStart: 1300, freqEnd: 380, q: 0.8, gainPeak: 0.38 * v });
      this.playNoiseBurst({ startAt: now, duration: 0.34, filterType: 'lowpass', freqStart: 760, freqEnd: 140, gainPeak: 0.32 * v });
      this.playBodyPunch(now, 118, 36, 0.09, 0.3 * v);
    } else if (weaponId === 'blaster') {
      // Tactical SMG (9mm): tight snappy rapid pop
      this.playNoiseBurst({ startAt: now, duration: 0.048, filterType: 'bandpass', freqStart: 2100, freqEnd: 780, q: 0.9, gainPeak: 0.24 * v });
      this.playNoiseBurst({ startAt: now, duration: 0.11, filterType: 'lowpass', freqStart: 1250, freqEnd: 300, gainPeak: 0.16 * v });
      this.playBodyPunch(now, 165, 58, 0.045, 0.17 * v);
    } else if (weaponId === 'scatter') {
      // 12-gauge combat shotgun: booming wide blast + delayed pump-action rack
      this.playNoiseBurst({ startAt: now, duration: 0.11, filterType: 'bandpass', freqStart: 1050, freqEnd: 260, q: 0.6, gainPeak: 0.44 * v });
      this.playNoiseBurst({ startAt: now, duration: 0.32, filterType: 'lowpass', freqStart: 640, freqEnd: 120, gainPeak: 0.36 * v });
      this.playBodyPunch(now, 102, 32, 0.11, 0.34 * v);
      // Delayed mechanical pump-action rack (ch-chk)
      this.playNoiseBurst({ startAt: now + 0.19, duration: 0.06, filterType: 'bandpass', freqStart: 1500, freqEnd: 850, q: 1.8, gainPeak: 0.09 * v });
      this.playNoiseBurst({ startAt: now + 0.27, duration: 0.06, filterType: 'bandpass', freqStart: 950, freqEnd: 1800, q: 1.8, gainPeak: 0.09 * v });
    } else {
      // Assault rifle (5.56mm): crisp crack + balanced mid punch
      this.playNoiseBurst({ startAt: now, duration: 0.065, filterType: 'bandpass', freqStart: 1650, freqEnd: 520, q: 0.8, gainPeak: 0.32 * v });
      this.playNoiseBurst({ startAt: now, duration: 0.18, filterType: 'lowpass', freqStart: 1050, freqEnd: 220, gainPeak: 0.22 * v });
      this.playBodyPunch(now, 140, 48, 0.06, 0.22 * v);
    }
  }

  playHit(crit: boolean): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const v = this.sfxGain;
    // Crisp percussive hitmarker tick
    this.playNoiseBurst({
      startAt: now,
      duration: crit ? 0.055 : 0.036,
      filterType: 'bandpass',
      freqStart: crit ? 3200 : 2100,
      q: 2.2,
      gainPeak: (crit ? 0.28 : 0.18) * v,
    });
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(crit ? 1760 : 1220, now);
    osc.frequency.exponentialRampToValueAtTime(crit ? 2640 : 860, now + 0.065);
    gain.gain.setValueAtTime((crit ? 0.22 : 0.16) * v, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.outputDest ?? this.ctx.destination);
    this.trackOsc(osc, 0.09);
    if (crit) {
      // Bright headshot confirmation ping
      const ping = this.ctx.createOscillator();
      const pingGain = this.ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(2200, now + 0.035);
      ping.frequency.exponentialRampToValueAtTime(2950, now + 0.11);
      pingGain.gain.setValueAtTime(0.18 * v, now + 0.035);
      pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      ping.connect(pingGain);
      pingGain.connect(this.outputDest ?? this.ctx.destination);
      ping.start(now + 0.035);
      ping.stop(now + 0.13);
    }
  }

  playKill(): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.04);
      gain.gain.setValueAtTime(0.14 * this.sfxVolume, now + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.14);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.04);
      osc.stop(now + i * 0.04 + 0.15);
    });
  }

  updateDroneHum(active: boolean): void {
    if (!active || this.sfxVolume <= 0.01) {
      if (this.droneHumOsc) {
        try {
          this.droneHumOsc.stop();
          this.droneHumOsc.disconnect();
        } catch {
          // ignore
        }
        this.droneHumOsc = null;
      }
      this.droneHumGain?.disconnect();
      this.droneHumGain = null;
      return;
    }
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.droneHumOsc) {
      if (this.droneHumGain) {
        this.droneHumGain.gain.setTargetAtTime(0.022 * this.sfxGain, this.ctx.currentTime, 0.25);
      }
      return;
    }
    try {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(74, this.ctx.currentTime);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(145, this.ctx.currentTime);
      gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.022 * this.sfxGain, this.ctx.currentTime + 0.6);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.outputDest ?? this.ctx.destination);
      osc.start();
      this.droneHumOsc = osc;
      this.droneHumGain = gain;
    } catch {
      // ignore if audio context unavailable
    }
  }

  playExplosion(): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const v = this.sfxGain;
    // Deep bass boom
    this.playBodyPunch(now, 128, 26, 0.42, 0.46 * v);
    // Filtered explosion crackle + rumble tail
    this.playNoiseBurst({ startAt: now, duration: 0.48, filterType: 'lowpass', freqStart: 1200, freqEnd: 110, gainPeak: 0.42 * v });
    this.playNoiseBurst({ startAt: now + 0.02, duration: 0.22, filterType: 'bandpass', freqStart: 2400, freqEnd: 480, q: 0.9, gainPeak: 0.24 * v });
  }

  playKamikazeAlert(): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.setValueAtTime(1480, now + 0.05);
    gain.gain.setValueAtTime(0.065 * this.sfxGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.outputDest ?? this.ctx.destination);
    this.trackOsc(osc, 0.12);
  }

  playSniperCharge(): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(1650, now + 0.45);
    gain.gain.setValueAtTime(0.045 * this.sfxGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain);
    gain.connect(this.outputDest ?? this.ctx.destination);
    this.trackOsc(osc, 0.5);
  }

  playReload(durationSec = 1.2): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const v = this.sfxGain;
    const safeDur = clamp(durationSec, 0.5, 2.5);

    // Stage 1: Mag release click + slide scrape
    this.playNoiseBurst({ startAt: now, duration: 0.06, filterType: 'bandpass', freqStart: 2400, freqEnd: 1100, q: 2.0, gainPeak: 0.14 * v });
    const outOsc = this.ctx.createOscillator();
    const outGain = this.ctx.createGain();
    outOsc.type = 'triangle';
    outOsc.frequency.setValueAtTime(520, now);
    outOsc.frequency.exponentialRampToValueAtTime(200, now + 0.08);
    outGain.gain.setValueAtTime(0.13 * v, now);
    outGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    outOsc.connect(outGain);
    outGain.connect(this.outputDest ?? this.ctx.destination);
    outOsc.start(now);
    outOsc.stop(now + 0.1);

    // Stage 2: Magazine insertion thud
    const inAt = now + safeDur * 0.52;
    this.playBodyPunch(inAt, 210, 95, 0.075, 0.18 * v);
    this.playNoiseBurst({ startAt: inAt, duration: 0.055, filterType: 'bandpass', freqStart: 1300, freqEnd: 1900, q: 1.6, gainPeak: 0.12 * v });

    // Stage 3: Crisp bolt / slide rack lock
    const lockAt = now + safeDur * 0.84;
    this.playNoiseBurst({ startAt: lockAt, duration: 0.07, filterType: 'bandpass', freqStart: 2600, freqEnd: 3600, q: 2.1, gainPeak: 0.16 * v });
    const lockOsc = this.ctx.createOscillator();
    const lockGain = this.ctx.createGain();
    lockOsc.type = 'square';
    lockOsc.frequency.setValueAtTime(600, lockAt);
    lockOsc.frequency.exponentialRampToValueAtTime(980, lockAt + 0.055);
    lockGain.gain.setValueAtTime(0.09 * v, lockAt);
    lockGain.gain.exponentialRampToValueAtTime(0.001, lockAt + 0.07);
    lockOsc.connect(lockGain);
    lockGain.connect(this.outputDest ?? this.ctx.destination);
    lockOsc.start(lockAt);
    lockOsc.stop(lockAt + 0.08);
  }

  playWeaponSwitch(): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.055);
    gain.gain.setValueAtTime(0.11 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    this.trackOsc(osc, 0.07);
  }

  playDodge(): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.13);
    gain.gain.setValueAtTime(0.14 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    this.trackOsc(osc, 0.15);
  }

  playHeal(): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 1046.5].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      gain.gain.setValueAtTime(0.13 * this.sfxVolume, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.17);
    });
  }

  playPickup(): void {
    this.playHeal();
  }

  playDamage(): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.18);
    gain.gain.setValueAtTime(0.22 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    this.trackOsc(osc, 0.2);
  }

  playCountdown(go: boolean): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(go ? 1046.5 : 523.25, now);
    gain.gain.setValueAtTime(0.14 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (go ? 0.22 : 0.1));
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    this.trackOsc(osc, go ? 0.24 : 0.12);
  }

  playVictory(): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.15 * this.sfxVolume, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.26);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.28);
    });
  }

  playDefeat(): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    [392, 349.23, 293.66, 220].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.12 * this.sfxVolume, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.27);
    });
  }

  playUiClick(): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    gain.gain.setValueAtTime(0.06 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    this.trackOsc(osc, 0.04);
  }

  playAds(entering: boolean): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(entering ? 380 : 540, now);
    osc.frequency.exponentialRampToValueAtTime(entering ? 560 : 340, now + 0.06);
    gain.gain.setValueAtTime(0.08 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    this.trackOsc(osc, 0.08);
  }

  playSpatialShot(weaponId: WeaponId, origin: Vec3, listenerPos: Vec3, listenerYaw: number): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const dx = origin.x - listenerPos.x;
    const dz = origin.z - listenerPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 48) return;
    const atten = 1 / (1 + dist * 0.14);
    const worldAngle = Math.atan2(dx, -dz);
    const relAngle = normalizeAngle(worldAngle + listenerYaw);
    const pan = clamp(Math.sin(relAngle), -0.95, 0.95);

    const now = this.ctx.currentTime;
    const panner = typeof this.ctx.createStereoPanner === 'function' ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(pan, now);
      panner.connect(this.ctx.destination);
    }
    const cutoff = Math.max(420, 1900 - dist * 35);
    const dur = weaponId === 'rail' ? 0.34 : weaponId === 'scatter' ? 0.28 : 0.16;
    this.playNoiseBurst({
      startAt: now,
      duration: dur,
      filterType: 'lowpass',
      freqStart: cutoff,
      freqEnd: 180,
      gainPeak: 0.28 * this.sfxVolume * atten,
      destination: panner ?? this.ctx.destination,
    });
  }

  playEmptyClick(): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1250, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);
    gain.gain.setValueAtTime(0.07 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    this.trackOsc(osc, 0.035);
  }

  playImpact(surface: 'body' | 'wall' | 'ground'): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (surface === 'wall') {
      // Concrete/metal chip spark burst
      this.playNoiseBurst({ startAt: now, duration: 0.055, filterType: 'bandpass', freqStart: 2200, freqEnd: 850, q: 1.6, gainPeak: 0.12 * this.sfxVolume });
    } else if (surface === 'ground') {
      // Dry dirt/concrete thud
      this.playNoiseBurst({ startAt: now, duration: 0.075, filterType: 'lowpass', freqStart: 480, freqEnd: 120, gainPeak: 0.13 * this.sfxVolume });
    } else {
      this.playNoiseBurst({ startAt: now, duration: 0.045, filterType: 'lowpass', freqStart: 620, freqEnd: 180, gainPeak: 0.1 * this.sfxVolume });
    }
  }

  playFootstep(stepIndex = 0): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = stepIndex % 2 === 0 ? 118 : 104;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.055);
    gain.gain.setValueAtTime(0.075 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    this.trackOsc(osc, 0.065);
  }

  playRespawn(): void {
    if (!this.canSpawnVoice() || !this.ctx) return;
    const now = this.ctx.currentTime;
    [330, 494, 659].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      gain.gain.setValueAtTime(0.11 * this.sfxVolume, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.14);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.15);
    });
  }
}

export const audioEngine = new TacticalAudioEngine();
