(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});

  const BIOME_SCALES = {
    hub: [146.83, 174.61, 196, 220, 261.63, 293.66],
    vault: [110, 130.81, 146.83, 164.81, 196, 220],
    fungal: [98, 116.54, 130.81, 155.56, 174.61, 196],
    foundry: [82.41, 98, 110, 123.47, 146.83, 164.81],
    sanctum: [123.47, 146.83, 164.81, 185, 220, 246.94],
    cryo: [130.81, 155.56, 174.61, 196, 233.08, 261.63],
    cyber: [110, 130.81, 164.81, 196, 246.94, 293.66],
    crimson: [73.42, 87.31, 98, 110, 130.81, 146.83],
    clockwork: [146.83, 164.81, 185.00, 220.00, 246.94, 293.66],
    sunken: [98.00, 116.54, 130.81, 146.83, 174.61, 196.00],
    radiant: [130.81, 138.59, 164.81, 174.61, 196.00, 233.08],
    abyss: [65.41, 77.78, 87.31, 98, 116.54, 130.81],
    cathedral: [87.31, 103.83, 116.54, 130.81, 155.56, 174.61],
    core: [77.78, 92.5, 110, 123.47, 138.59, 164.81],
    astral: [164.81, 196.00, 246.94, 293.66, 329.63, 392.00],
    mirror: [155.56, 185.00, 207.65, 233.08, 277.18, 311.13],
    singularity: [110.00, 116.54, 146.83, 164.81, 207.65, 220.00]
  };

  let ctx = null;
  let masterNode = null;
  let noiseBuf = null;
  let bgmTimer = null;
  let bgmStep = 0;
  let currentBiome = null;
  let currentMood = null;
  let sfxVol = 0.7;
  let bgmVol = 0.35;
  let muted = false;

  function canUseAudio() {
    return typeof global.AudioContext === 'function' || typeof global.webkitAudioContext === 'function';
  }

  function ensureContext() {
    if (!canUseAudio()) return null;
    if (!ctx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      ctx = new AC();
      if (typeof ctx.createDynamicsCompressor === 'function') {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.connect(ctx.destination);
        masterNode = comp;
      } else {
        masterNode = ctx.destination;
      }
      noiseBuf = createNoiseBuffer(ctx);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function outDest() {
    return masterNode || (ctx && ctx.destination);
  }

  function createNoiseBuffer(ac) {
    const len = ac.sampleRate * 0.5;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  function gainLevel(base, isBgm) {
    if (muted) return 0;
    return base * (isBgm ? bgmVol : sfxVol);
  }

  function tone(freqStart, freqEnd, duration, type, vol, delay) {
    const ac = ctx;
    if (!ac || muted || sfxVol <= 0) return;
    const now = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    const peak = Math.max(0.001, gainLevel(vol || 0.14, false));
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noise(duration, filterFreq, vol, filterType, delay) {
    const ac = ctx;
    if (!ac || !noiseBuf || muted || sfxVol <= 0) return;
    const now = ac.currentTime + (delay || 0);
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ac.createBiquadFilter();
    filter.type = filterType || 'lowpass';
    filter.frequency.setValueAtTime(filterFreq || 1200, now);
    const g = ac.createGain();
    const peak = Math.max(0.001, gainLevel(vol || 0.14, false));
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  const Audio = {
    unlock() {
      ensureContext();
    },
    configure(settings) {
      if (!settings) return;
      if (typeof settings.sfxVol === 'number') sfxVol = settings.sfxVol;
      if (typeof settings.bgmVol === 'number') bgmVol = settings.bgmVol;
      if (typeof settings.muted === 'boolean') muted = settings.muted;
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    playShoot(type) {
      if (!ensureContext()) return;
      if (type === 'shotgun') {
        noise(0.14, 950, 0.22, 'lowpass');
        tone(170, 55, 0.13, 'sawtooth', 0.15);
      } else if (type === 'rail') {
        tone(860, 140, 0.24, 'sawtooth', 0.17);
        noise(0.18, 2800, 0.12, 'bandpass');
      } else if (type === 'minigun') {
        tone(280 + Math.random() * 60, 100, 0.055, 'square', 0.07);
      } else if (type === 'void') {
        tone(520, 220, 0.14, 'sine', 0.11);
        tone(780, 310, 0.12, 'triangle', 0.06, 0.02);
      } else if (type === 'frost') {
        tone(680, 260, 0.16, 'triangle', 0.12);
        noise(0.1, 3200, 0.08, 'highpass');
      } else if (type === 'scythe') {
        tone(340, 160, 0.14, 'sawtooth', 0.1);
      } else if (type === 'melee') {
        noise(0.1, 1800, 0.14, 'bandpass');
        tone(220, 90, 0.11, 'sawtooth', 0.12);
      } else if (type === 'flame') {
        noise(0.09, 680, 0.1, 'bandpass');
        tone(140, 90, 0.08, 'sawtooth', 0.06);
      } else if (type === 'hammer') {
        tone(130, 38, 0.28, 'sawtooth', 0.22);
        noise(0.24, 520, 0.18, 'lowpass');
      } else if (type === 'tesla') {
        tone(760, 320, 0.14, 'square', 0.1);
        tone(1140, 480, 0.1, 'sawtooth', 0.07, 0.02);
      } else if (type === 'solar') {
        tone(440, 160, 0.22, 'sine', 0.15);
        noise(0.18, 1500, 0.12, 'bandpass');
      } else if (type === 'bow') {
        tone(620, 240, 0.1, 'triangle', 0.12);
        noise(0.07, 2600, 0.09, 'highpass');
      } else if (type === 'smg') {
        tone(360 + Math.random() * 80, 140, 0.055, 'square', 0.065);
      } else {
        tone(500 + Math.random() * 50, 190, 0.085, 'triangle', 0.1);
      }
    },
    playSlash() {
      if (!ensureContext()) return;
      noise(0.13, 2400, 0.16, 'bandpass');
      tone(320, 110, 0.12, 'sawtooth', 0.12);
    },
    playParry() {
      if (!ensureContext()) return;
      tone(1180, 1680, 0.12, 'sine', 0.16);
      tone(1760, 980, 0.18, 'triangle', 0.12, 0.02);
    },
    playDodge() {
      if (!ensureContext()) return;
      noise(0.12, 1600, 0.1, 'bandpass');
      tone(220, 420, 0.1, 'sine', 0.07);
    },
    playPerfectDodge() {
      if (!ensureContext()) return;
      tone(660, 1320, 0.22, 'sine', 0.18);
      tone(990, 1980, 0.26, 'triangle', 0.12, 0.05);
    },
    playHit(isCrit) {
      if (!ensureContext()) return;
      if (isCrit) {
        tone(420, 140, 0.11, 'sawtooth', 0.14);
        tone(980, 1480, 0.08, 'triangle', 0.1);
      } else {
        tone(190 + Math.random() * 40, 85, 0.06, 'square', 0.06);
      }
    },
    playPlayerHurt() {
      if (!ensureContext()) return;
      tone(180, 62, 0.24, 'sawtooth', 0.2);
      noise(0.18, 600, 0.16, 'lowpass');
    },
    playEnemyDie() {
      if (!ensureContext()) return;
      noise(0.15, 900, 0.12, 'lowpass');
      tone(260, 60, 0.18, 'triangle', 0.11);
    },
    playCoin() {
      if (!ensureContext()) return;
      tone(980, 1320, 0.07, 'sine', 0.1);
      tone(1320, 1760, 0.11, 'sine', 0.09, 0.05);
    },
    playHeal() {
      if (!ensureContext()) return;
      tone(523.25, 659.25, 0.16, 'sine', 0.12);
      tone(659.25, 783.99, 0.2, 'sine', 0.12, 0.09);
    },
    playRelic() {
      if (!ensureContext()) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => tone(n, n * 1.02, 0.24, 'triangle', 0.13, i * 0.06));
    },
    playExplosion() {
      if (!ensureContext()) return;
      noise(0.38, 420, 0.28, 'lowpass');
      tone(120, 32, 0.34, 'sawtooth', 0.22);
    },
    playDoorOpen() {
      if (!ensureContext()) return;
      tone(140, 260, 0.18, 'triangle', 0.12);
      noise(0.16, 700, 0.09, 'bandpass');
    },
    playOverdrive() {
      if (!ensureContext()) return;
      tone(220, 880, 0.32, 'sawtooth', 0.16);
      tone(440, 110, 0.42, 'sine', 0.18, 0.08);
      noise(0.35, 1600, 0.16, 'bandpass');
    },
    playBossRoar() {
      if (!ensureContext()) return;
      tone(110, 42, 0.55, 'sawtooth', 0.22);
      tone(165, 58, 0.5, 'square', 0.1, 0.04);
      noise(0.45, 520, 0.16, 'lowpass');
    },
    playBossEntrance() {
      if (!ensureContext()) return;
      tone(92, 46, 0.95, 'sawtooth', 0.24);
      tone(138, 69, 0.9, 'triangle', 0.16, 0.05);
      tone(65, 32, 1.1, 'sine', 0.25, 0.08);
      noise(0.8, 380, 0.18, 'lowpass');
    },
    playVictoryFanfare() {
      if (!ensureContext()) return;
      const notes = [392, 493.88, 587.33, 783.99, 987.77];
      notes.forEach((n, i) => {
        tone(n, n * 1.01, 0.38, 'triangle', 0.14, i * 0.09);
        tone(n * 0.5, n * 0.5, 0.4, 'sine', 0.09, i * 0.09);
      });
    },
    playUiClick() {
      if (!ensureContext()) return;
      tone(640, 420, 0.045, 'triangle', 0.06);
    },
    playTalkBlip(pitch) {
      if (!ensureContext()) return;
      const f = Math.max(120, Math.min(960, pitch || 440)) * (0.94 + Math.random() * 0.12);
      tone(f, f * 1.04, 0.032, 'triangle', 0.035);
    },
    playBuy() {
      if (!ensureContext()) return;
      tone(740, 987, 0.08, 'sine', 0.12);
      tone(987, 1480, 0.14, 'triangle', 0.12, 0.06);
    },
    startBgm(biomeId, mood) {
      if (!canUseAudio()) return;
      const targetBiome = biomeId || 'vault';
      const targetMood = mood || 'explore';
      if (currentBiome === targetBiome && currentMood === targetMood && bgmTimer) return;
      this.stopBgm();
      currentBiome = targetBiome;
      currentMood = targetMood;
      bgmStep = 0;

      const stepMs = targetMood === 'boss_p2' ? 185 : (targetMood === 'boss' ? 210 : (targetMood === 'hub' ? 375 : 260));
      const bgmTone = (freq, dur, type, vol, filtFreq) => {
        const ac = ctx;
        const dest = outDest();
        if (!ac || !dest) return;
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(Math.max(24, freq), now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(Math.max(0.001, gainLevel(vol, true)), now + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        if (filtFreq) {
          const filt = ac.createBiquadFilter();
          filt.type = 'lowpass';
          filt.frequency.setValueAtTime(filtFreq, now);
          osc.connect(filt);
          filt.connect(g);
        } else {
          osc.connect(g);
        }
        g.connect(dest);
        osc.start(now);
        osc.stop(now + dur + 0.03);
      };
      const bgmDrum = (kind) => {
        const ac = ctx;
        const dest = outDest();
        if (!ac || !dest || !noiseBuf) return;
        const now = ac.currentTime;
        if (kind === 'kick') {
          const osc = ac.createOscillator();
          const g = ac.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(125, now);
          osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
          g.gain.setValueAtTime(Math.max(0.001, gainLevel(0.22, true)), now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
          osc.connect(g); g.connect(dest);
          osc.start(now); osc.stop(now + 0.18);
        } else {
          const src = ac.createBufferSource();
          src.buffer = noiseBuf;
          const filt = ac.createBiquadFilter();
          filt.type = kind === 'snare' ? 'bandpass' : 'highpass';
          filt.frequency.setValueAtTime(kind === 'snare' ? 1400 : 4200, now);
          const g = ac.createGain();
          g.gain.setValueAtTime(Math.max(0.001, gainLevel(kind === 'snare' ? 0.1 : 0.035, true)), now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'snare' ? 0.11 : 0.04));
          src.connect(filt); filt.connect(g); g.connect(dest);
          src.start(now); src.stop(now + 0.13);
        }
      };

      bgmTimer = global.setInterval(() => {
        if (!ctx || ctx.state !== 'running' || muted || bgmVol <= 0.01) return;
        const scale = BIOME_SCALES[currentBiome] || BIOME_SCALES.vault;

        if (currentMood === 'hub') {
          // Warm Sanctuary Hub theme
          if (bgmStep % 8 === 0) {
            const root = scale[(bgmStep >> 3) % 4];
            bgmTone(root * 0.5, 2.4, 'sine', 0.09, 320);
            bgmTone(root, 2.1, 'triangle', 0.045, 520);
          }
          if (bgmStep % 2 === 0) {
            const arp = scale[(bgmStep / 2 + (bgmStep >> 3)) % scale.length] * 2;
            bgmTone(arp, 0.55, 'sine', 0.055);
          }
        } else if (currentMood === 'boss' || currentMood === 'boss_p2') {
          const p2 = currentMood === 'boss_p2';
          // Driving boss percussion
          if (bgmStep % 4 === 0 || (p2 && bgmStep % 2 === 0 && bgmStep % 8 !== 6)) bgmDrum('kick');
          if (bgmStep % 4 === 2) bgmDrum('snare');
          if (bgmStep % 2 === 1 || p2) bgmDrum('hat');
          // Heavy bass ostinato
          const bNote = scale[[0, 0, 3, 2, 0, 1, 4, 2][bgmStep % 8]] * 0.5;
          bgmTone(bNote, 0.2, 'sawtooth', 0.13, p2 ? 480 : 340);
          // Tension organ/brass stab on bar start
          if (bgmStep % 8 === 0) {
            bgmTone(scale[0], 0.9, 'sawtooth', 0.06, 650);
            bgmTone(scale[3], 0.9, 'sawtooth', 0.05, 650);
          }
          // Urgent melody lead
          if (p2 || bgmStep % 2 === 0) {
            const lead = scale[(bgmStep * 3 + (bgmStep >> 3)) % scale.length] * (p2 ? 4 : 2);
            bgmTone(lead, 0.16, p2 ? 'square' : 'sawtooth', 0.045, 1800);
          }
        } else {
          // Layered dungeon exploration theme
          if (bgmStep % 8 === 0) bgmDrum('kick');
          if (bgmStep % 4 === 2) bgmDrum('hat');
          if (bgmStep % 2 === 0) {
            const bNote = scale[(bgmStep >> 2) % 4] * 0.5;
            bgmTone(bNote, 0.36, 'sawtooth', 0.1, 280);
          }
          if (bgmStep % 8 === 0) {
            bgmTone(scale[0], 1.6, 'sine', 0.05, 420);
          }
          if (bgmStep % 2 === 1 || (bgmStep % 8 === 4)) {
            const arp = scale[(bgmStep * 3 + Math.floor(bgmStep / 8)) % scale.length] * 2;
            bgmTone(arp, 0.3, currentBiome === 'sanctum' || currentBiome === 'cryo' ? 'sine' : 'triangle', 0.048);
          }
        }
        bgmStep = (bgmStep + 1) % 32;
      }, stepMs);
    },
    stopBgm() {
      if (bgmTimer) {
        global.clearInterval(bgmTimer);
        bgmTimer = null;
      }
      currentBiome = null;
      currentMood = null;
    }
  };

  XLY.Audio = Audio;
})(globalThis);
