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
  const lastSfxMs = {};

  function sfxReady(key, minMs) {
    const now = Date.now();
    if (now - (lastSfxMs[key] || 0) < minMs) return false;
    lastSfxMs[key] = now;
    return true;
  }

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
      if (!sfxReady('shoot', 46)) return;
      if (!ensureContext()) return;
      const pv = 0.94 + Math.random() * 0.12;
      if (type === 'shotgun') {
        noise(0.16, 1150 * pv, 0.28, 'lowpass');
        tone(185 * pv, 44, 0.15, 'sawtooth', 0.2);
        tone(110, 36, 0.16, 'sine', 0.18);
      } else if (type === 'rail') {
        tone(920 * pv, 130, 0.26, 'sawtooth', 0.19);
        tone(140, 42, 0.22, 'sine', 0.2);
        noise(0.2, 3100, 0.15, 'bandpass');
      } else if (type === 'minigun') {
        tone(290 * pv, 95, 0.055, 'square', 0.075);
        noise(0.04, 2200 * pv, 0.07, 'bandpass');
      } else if (type === 'void') {
        tone(540 * pv, 210, 0.15, 'sine', 0.13);
        tone(820 * pv, 300, 0.13, 'triangle', 0.08, 0.015);
      } else if (type === 'frost') {
        tone(720 * pv, 240, 0.17, 'triangle', 0.14);
        noise(0.12, 3600, 0.11, 'highpass');
      } else if (type === 'scythe') {
        noise(0.11, 2400 * pv, 0.11, 'bandpass');
        tone(380 * pv, 150, 0.15, 'sawtooth', 0.12);
      } else if (type === 'melee') {
        noise(0.12, 2100 * pv, 0.18, 'bandpass');
        tone(250 * pv, 78, 0.13, 'sawtooth', 0.16);
        tone(120, 45, 0.1, 'sine', 0.14);
      } else if (type === 'flame') {
        noise(0.1, 740 * pv, 0.12, 'bandpass');
        tone(150 * pv, 88, 0.085, 'sawtooth', 0.07);
      } else if (type === 'hammer') {
        tone(140 * pv, 34, 0.32, 'sawtooth', 0.25);
        tone(90, 28, 0.3, 'sine', 0.24);
        noise(0.26, 560, 0.22, 'lowpass');
      } else if (type === 'tesla') {
        tone(800 * pv, 300, 0.15, 'square', 0.11);
        tone(1200 * pv, 460, 0.11, 'sawtooth', 0.08, 0.018);
      } else if (type === 'solar') {
        tone(460 * pv, 130, 0.24, 'sine', 0.18);
        tone(125, 42, 0.22, 'triangle', 0.16);
        noise(0.2, 1650, 0.15, 'bandpass');
      } else if (type === 'bow') {
        tone(660 * pv, 220, 0.11, 'triangle', 0.14);
        noise(0.08, 3000, 0.12, 'highpass');
      } else if (type === 'smg') {
        tone(370 * pv, 135, 0.055, 'square', 0.07);
        noise(0.04, 2600 * pv, 0.06, 'highpass');
      } else {
        tone(520 * pv, 175, 0.09, 'triangle', 0.12);
        noise(0.045, 2200 * pv, 0.08, 'bandpass');
      }
    },
    playWeaponSwap() {
      if (!ensureContext()) return;
      tone(520, 880, 0.055, 'triangle', 0.09);
      noise(0.045, 3400, 0.08, 'highpass', 0.015);
    },
    playRicochet() {
      if (!sfxReady('ricochet', 65)) return;
      if (!ensureContext()) return;
      const pv = 0.9 + Math.random() * 0.24;
      tone(1320 * pv, 760 * pv, 0.075, 'sine', 0.075);
    },
    playPowerAscend(tier) {
      if (!ensureContext()) return;
      const base = 360 + (tier || 1) * 90;
      tone(base, base * 1.5, 0.16, 'triangle', 0.16);
      tone(base * 1.5, base * 2.25, 0.22, 'sine', 0.16, 0.07);
      tone(140, 60, 0.24, 'sine', 0.18);
      noise(0.16, 2600, 0.11, 'bandpass', 0.04);
    },
    playIntroRumble() {
      if (!ensureContext()) return;
      tone(82, 34, 0.65, 'sawtooth', 0.18);
      tone(110, 44, 0.55, 'sine', 0.2);
      noise(0.45, 420, 0.12, 'lowpass');
    },
    playIntroSlash() {
      if (!ensureContext()) return;
      noise(0.22, 3400, 0.18, 'highpass');
      tone(980, 180, 0.18, 'sawtooth', 0.18);
      tone(1560, 2240, 0.24, 'triangle', 0.14, 0.05);
      tone(110, 38, 0.3, 'sine', 0.22, 0.04);
    },
    playTutorialStep() {
      if (!ensureContext()) return;
      tone(587, 880, 0.09, 'triangle', 0.12);
      tone(880, 1175, 0.14, 'sine', 0.13, 0.06);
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
      if (!sfxReady(isCrit ? 'hit_crit' : 'hit', isCrit ? 28 : 44)) return;
      if (!ensureContext()) return;
      const pv = 0.92 + Math.random() * 0.16;
      if (isCrit) {
        tone(150, 46, 0.12, 'sine', 0.2);
        tone(460 * pv, 150, 0.11, 'sawtooth', 0.15);
        tone(1040 * pv, 1680 * pv, 0.09, 'triangle', 0.13);
        noise(0.07, 2800, 0.12, 'bandpass');
      } else {
        tone(140 * pv, 54, 0.065, 'sine', 0.11);
        tone(220 * pv, 92, 0.055, 'square', 0.065);
        noise(0.04, 1900 * pv, 0.07, 'bandpass');
      }
    },
    playPlayerHurt() {
      if (!ensureContext()) return;
      tone(180, 62, 0.24, 'sawtooth', 0.2);
      noise(0.18, 600, 0.16, 'lowpass');
    },
    playEnemyDie() {
      if (!sfxReady('die', 50)) return;
      if (!ensureContext()) return;
      const pv = 0.9 + Math.random() * 0.2;
      noise(0.16, 1100 * pv, 0.16, 'lowpass');
      tone(290 * pv, 52, 0.19, 'triangle', 0.15);
      tone(110, 38, 0.15, 'sine', 0.16);
    },
    playKillConfirm(combo, isElite, isBoss, isOverkill) {
      if (!sfxReady('kill_cf', 45)) return;
      if (!ensureContext()) return;
      const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
      const idx = Math.min(scale.length - 1, Math.max(0, Math.floor((combo || 1) / 2)));
      const baseF = scale[idx];
      tone(baseF, baseF * 1.12, isElite || isBoss ? 0.24 : 0.12, 'triangle', isElite || isBoss ? 0.15 : 0.09);
      if (isOverkill || isElite || isBoss) {
        tone(128, 42, isBoss ? 0.34 : 0.18, 'sine', isBoss ? 0.22 : 0.16);
        tone(baseF * 1.5, baseF * 2.0, 0.22, 'sine', 0.1, 0.04);
      }
      if (isElite) {
        tone(baseF * 1.25, baseF * 1.5, 0.26, 'sawtooth', 0.07, 0.05);
      }
    },
    playPropBreak(kind) {
      if (!ensureContext()) return;
      if (kind === 'crystal_cluster') {
        tone(1240, 1860, 0.11, 'sine', 0.09);
        tone(1620, 2180, 0.1, 'triangle', 0.07, 0.03);
      } else if (kind === 'bone_urn') {
        noise(0.09, 2400, 0.12, 'highpass');
        tone(420, 160, 0.08, 'triangle', 0.08);
      } else {
        noise(0.11, 950, 0.12, 'bandpass');
        tone(190, 74, 0.09, 'square', 0.07);
      }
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
    playFishingCast() {
      if (!ensureContext()) return;
      noise(0.14, 1900, 0.1, 'bandpass');
      tone(320, 940, 0.13, 'triangle', 0.09);
    },
    playSplash() {
      if (!ensureContext()) return;
      noise(0.22, 680, 0.16, 'lowpass');
      tone(420, 180, 0.14, 'sine', 0.14);
      tone(620, 940, 0.12, 'sine', 0.09, 0.08);
    },
    playBiteAlert() {
      if (!ensureContext()) return;
      tone(880, 1320, 0.09, 'sine', 0.15);
      tone(1175, 1760, 0.12, 'triangle', 0.16, 0.08);
    },
    playSizzle() {
      if (!ensureContext()) return;
      noise(0.24, 3400, 0.11, 'bandpass');
      tone(120, 78, 0.2, 'sine', 0.06);
    },
    playWokToss() {
      if (!ensureContext()) return;
      tone(520, 840, 0.11, 'triangle', 0.13);
      noise(0.16, 2200, 0.13, 'bandpass');
      tone(280, 160, 0.08, 'square', 0.06, 0.04);
    },
    playHammer() {
      if (!ensureContext()) return;
      tone(260, 90, 0.09, 'square', 0.14);
      tone(1240, 880, 0.11, 'triangle', 0.11, 0.01);
      noise(0.06, 1500, 0.1, 'bandpass');
    },
    playInspire() {
      if (!ensureContext()) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => tone(n, n * 1.01, 0.22, 'sine', 0.12, i * 0.055));
    },
    playZoneWarp() {
      if (!ensureContext()) return;
      tone(240, 520, 0.24, 'sine', 0.12);
      noise(0.22, 1200, 0.08, 'bandpass');
    },
    playOrbPop(idx) {
      if (!sfxReady('orb', 45)) return;
      if (!ensureContext()) return;
      const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      const f = scale[Math.abs(Math.floor(idx || 0)) % scale.length];
      tone(f, f * 1.06, 0.08, 'sine', 0.085);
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
