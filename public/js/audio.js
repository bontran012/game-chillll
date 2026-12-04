// Cozy Audio Engine using Web Audio API (No external assets required!)
class CozyAudio {
  constructor() {
    this.ctx = null;
    this.isMuted = true;
    this.isLofiPlaying = false;
    this.lofiTimer = null;
    this.campfireGain = null;
    this.masterGain = null;
    this.islandAudio = null;
    this.isIslandBgmPlaying = false;
    this.isIslandMuted = false;
    this.islandVolume = 0.30;
    this._pendingIslandAutoplay = false;
    this.raftAudio = null;
    this.raftVolume = 0.44;
    this.isSfxMuted = false;
    this._noiseCache = {};
    this.isMinigameBgmPlaying = false;
    this.minigameBgmTimer = null;
    this.minigameBgmGain = null;
    this._bindContextUnlockOnce();
  }

  _bindContextUnlockOnce() {
    if (typeof window === 'undefined' || this._ctxUnlockBound) return;
    this._ctxUnlockBound = true;
    const unlockCtx = () => {
      try {
        this.ensureContext();
        window.removeEventListener('pointerdown', unlockCtx);
        window.removeEventListener('keydown', unlockCtx);
      } catch (e) {}
    };
    window.addEventListener('pointerdown', unlockCtx, { passive: true });
    window.addEventListener('keydown', unlockCtx, { passive: true });
  }

  /** Nhạc nền mặc định của Đảo Sinh Thái (Somewhere Sunny — acoustic guitar nhẹ nhàng, tự động phát). */
  startIslandDefaultBGM() {
    if (this.isIslandMuted) return false;
    this._pendingIslandAutoplay = true;
    if (!this.islandAudio) {
      this.islandAudio = new Audio('/audio/island_bgm.mp3');
      this.islandAudio.loop = true;
      this.islandAudio.preload = 'auto';
      this.islandAudio.volume = this.islandVolume;
    }
    if (!this.islandAudio.paused) {
      this.isIslandBgmPlaying = true;
      return true;
    }
    const p = this.islandAudio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (this._pendingIslandAutoplay && !this.isIslandMuted) {
          this.isIslandBgmPlaying = true;
        } else {
          this.islandAudio.pause();
          this.isIslandBgmPlaying = false;
        }
      }).catch(() => {
        // Trình duyệt chặn autoplay trước tương tác -> tự phát ngay khi người chơi bấm/nhấn phím đầu tiên
        this._attachIslandUnlockOnce();
      });
    } else {
      this.isIslandBgmPlaying = true;
    }
    return true;
  }

  _attachIslandUnlockOnce() {
    if (this._unlockBound) return;
    this._unlockBound = true;
    const unlock = () => {
      this._unlockBound = false;
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      if (this._pendingIslandAutoplay && !this.isIslandMuted && this.islandAudio) {
        this.islandAudio.play().then(() => {
          this.isIslandBgmPlaying = true;
        }).catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  stopIslandDefaultBGM() {
    this._pendingIslandAutoplay = false;
    this.isIslandBgmPlaying = false;
    if (this.islandAudio) {
      try { this.islandAudio.pause(); } catch (e) {}
    }
  }

  toggleIslandMute(currentSpace = null) {
    this.isIslandMuted = !this.isIslandMuted;
    if (this.isIslandMuted) {
      this.stopIslandDefaultBGM();
      if (this.raftAudio) {
        try { this.raftAudio.pause(); } catch (e) {}
      }
      if (this.minigameBgmTimer) {
        clearInterval(this.minigameBgmTimer);
        this.minigameBgmTimer = null;
      }
      this.isMinigameBgmPlaying = false;
    } else {
      const space = currentSpace || window.game?.currentRoom || 'island';
      if (this._activeMinigameBgmMode) {
        this.startMinigameBGM(this._activeMinigameBgmMode);
      } else if (space === 'island') {
        this.startIslandDefaultBGM();
      }
    }
    return this.isIslandMuted;
  }

  init() {
    if (this.ctx) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.90, this.ctx.currentTime);
    this.masterGain.connect(this.ctx.destination);
  }

  ensureContext() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMusic() {
    this.ensureContext();
    if (this.isLofiPlaying) {
      this.stopRadio();
      return false;
    } else {
      this.startLofi();
      this.startCampfire();
      return true;
    }
  }

  // Soft Ambient Campfire Crackle (White noise filtered + random pops)
  startCampfire() {
    if (!this.ctx || this.campfireGain) return;
    
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      // Pinkish noise with pops
      const pop = Math.random() < 0.002 ? (Math.random() - 0.5) * 4 : 0;
      output[i] = (Math.random() * 2 - 1) * 0.05 + pop;
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(450, this.ctx.currentTime);

    this.campfireGain = this.ctx.createGain();
    this.campfireGain.gain.setValueAtTime(0.08, this.ctx.currentTime);

    whiteNoise.connect(filter);
    filter.connect(this.campfireGain);
    this.campfireGain.connect(this.masterGain);

    whiteNoise.start(0);
    this.campfireSource = whiteNoise;
  }

  // Lofi generative relaxing chord progressions (Cmaj7 - Am7 - Dm7 - G7 vibes)
  startLofi() {
    this.isLofiPlaying = true;
    
    // Pentatonic / Maj7 notes in Hz (Warm low & mid frequencies)
    const chords = [
      [261.63, 329.63, 392.00, 493.88], // Cmaj7
      [220.00, 261.63, 329.63, 392.00], // Am7
      [293.66, 349.23, 440.00, 523.25], // Dm7
      [196.00, 246.94, 293.66, 349.23], // G7
      [349.23, 440.00, 523.25, 659.25], // Fmaj7
      [329.63, 392.00, 493.88, 587.33]  // Em7
    ];

    let chordIdx = 0;

    const playNextChord = () => {
      if (!this.isLofiPlaying || !this.ctx) return;
      const currentChord = chords[chordIdx % chords.length];
      chordIdx++;

      // Play soft bell/electric piano tone for each note in chord with slight arpeggio
      currentChord.forEach((freq, i) => {
        const delay = i * 0.18 + Math.random() * 0.05;
        setTimeout(() => {
          if (!this.isLofiPlaying) return;
          this.playWarmTone(freq, 2.5);
        }, delay * 1000);
      });

      // Schedule next chord in 3.5 - 4.5 seconds
      const nextTime = 3800 + Math.random() * 800;
      this.lofiTimer = setTimeout(playNextChord, nextTime);
    };

    playNextChord();
  }

  playWarmTone(freq, duration = 2.0) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    // Soft Rhodes / Celeste tone
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

    // Warm low-pass filter
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + duration);

    // Gentle envelope (soft attack, slow release)
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.1);
  }

  stopLofi() {
    this.isLofiPlaying = false;
    if (this.lofiTimer) clearTimeout(this.lofiTimer);
    if (this.campfireSource) {
      try { this.campfireSource.stop(); } catch(e) {}
      this.campfireSource = null;
      this.campfireGain = null;
    }
  }

  // Cute interactive sound effects
  playJump() {
    if (!this._sfxReady()) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.18);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.22);
  }

  playEmote() {
    if (!this._sfxReady()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, now); // D5
    osc.frequency.setValueAtTime(880.00, now + 0.1); // A5

    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.38);
  }

  playStep() {
    if (!this._sfxReady() || Math.random() > 0.4) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(130 + Math.random() * 30, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.08);

    gain.gain.setValueAtTime(0.02, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.09);
  }

  playWaterStep() {
    if (!this._sfxReady()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(260 + Math.random() * 80, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.1);

    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.12);
  }

  playBounce() {
    if (!this._sfxReady()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(700, now + 0.3);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.33);
  }

  // Fishing Sound Effects
  playCastRod() {
    if (!this._sfxReady()) return;
    const now = this.ctx.currentTime;
    
    // Whoosh / line cast sound
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.22);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);

    // Water plop splash
    setTimeout(() => {
      if (!this._sfxReady()) return;
      const t = this.ctx.currentTime;
      const plop = this.ctx.createOscillator();
      const pGain = this.ctx.createGain();
      plop.type = 'triangle';
      plop.frequency.setValueAtTime(280, t);
      plop.frequency.exponentialRampToValueAtTime(450, t + 0.12);
      pGain.gain.setValueAtTime(0.06, t);
      pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      plop.connect(pGain);
      pGain.connect(this.masterGain);
      plop.start(t);
      plop.stop(t + 0.16);
    }, 200);
  }

  playFishBite() {
    if (!this._sfxReady()) return;
    const now = this.ctx.currentTime;
    
    // Water splash bubble
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(350, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.08);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);

    // Crisp alert chime "Ding-Ding!"
    const chime = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(920, now + 0.04);
    chime.frequency.setValueAtTime(1318.5, now + 0.11); // E6
    cGain.gain.setValueAtTime(0.11, now + 0.04);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    chime.connect(cGain);
    cGain.connect(this.masterGain);
    chime.start(now + 0.04);
    chime.stop(now + 0.38);
  }

  playPerfectStrike() {
    if (!this._sfxReady()) return;
    const now = this.ctx.currentTime;
    [880, 1174.66, 1567.98].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playFishCatch(rarity = 'common') {
    if (!this._sfxReady()) return;
    const isBig = rarity === 'rare' || rarity === 'epic' || rarity === 'legendary';
    const notes = isBig
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
      : [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        if (!this._sfxReady()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = isBig ? 'triangle' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(isBig ? 0.12 : 0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + (isBig ? 0.42 : 0.3));
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.44);
      }, idx * (isBig ? 75 : 80));
    });
  }

  playNibble() {
    if (!this._sfxReady()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.08);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playReelCrank(progress01 = 0.5) {
    if (!this._sfxReady()) return;
    const now = this.ctx.currentTime;
    // Crisp tactile fishing reel ratchet click (pitch rises slightly as fish nears shore!)
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 620 + Math.max(0, Math.min(1, progress01)) * 420 + Math.random() * 90;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, now + 0.038);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playLineStrain(tension01 = 0.75) {
    if (!this._sfxReady()) return;
    const now = this.ctx.currentTime;
    // Taut monofilament line creak / warning pulse at high tension!
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    const f = 320 + Math.max(0, Math.min(1, tension01)) * 680;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.linearRampToValueAtTime(f * 1.18, now + 0.09);
    gain.gain.setValueAtTime(0.045 + tension01 * 0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playHeavySplash() {
    if (!this._sfxReady()) return;
    const now = this.ctx.currentTime;
    // White noise burst + low water thud for dramatic fish breach splash!
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.28);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.Q.value = 0.8;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.14, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.26);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  playWhoosh() {
    if (!this._sfxReady()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(450, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.18);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  playRodJerk() {
    if (!this._sfxReady()) return;
    const now = this.ctx.currentTime;
    // 1. High-tension rod whip / line snap
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.16);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);

    // 2. Heavy water tug & splash thud
    const plop = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    plop.type = 'triangle';
    plop.frequency.setValueAtTime(240, now + 0.02);
    plop.frequency.exponentialRampToValueAtTime(50, now + 0.22);
    pGain.gain.setValueAtTime(0.12, now + 0.02);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    plop.connect(pGain);
    pGain.connect(this.masterGain);
    plop.start(now + 0.02);
    plop.stop(now + 0.25);
  }

  // ==========================================
  // LOFI RADIO & PROCEDURAL MULTI-CHANNEL
  // ==========================================
  setMasterVolume(val) {
    this.ensureContext();
    if (this.masterGain) {
      const clamped = Math.max(0, Math.min(1, val));
      this.masterGain.gain.setValueAtTime(clamped, this.ctx.currentTime);
    }
  }

  playChannel(chanIdx = 0) {
    this.ensureContext();
    this.stopRadio();
    this.currentChannel = chanIdx;
    this.isLofiPlaying = true;

    if (chanIdx === 0) {
      // 0. Lofi Chill Campus (Warm E-Piano)
      this.startLofi();
      this.startCampfire();
    } else if (chanIdx === 1) {
      // 1. Rainy Library (Gentle Rain + Slow Reflective Piano)
      this.startRainAtmosphere();
      this.startRainyPiano();
    } else if (chanIdx === 2) {
      // 2. Campfire Acoustic (Crackle + Warm Guitar Plucks)
      this.startCampfire();
      this.startAcousticGuitar();
    } else if (chanIdx === 3) {
      // 3. Ocean Waves Dream (Rolling Waves + Chimes)
      this.startOceanWaves();
      this.startChimes();
    }
  }

  stopRadio() {
    this.stopLofi();
    if (this.campfireSource) {
      try { this.campfireSource.stop(); } catch (e) {}
      this.campfireSource = null;
      this.campfireGain = null;
    }
    if (this.rainSource) {
      try { this.rainSource.stop(); } catch (e) {}
      this.rainSource = null;
      this.rainGain = null;
    }
    if (this.oceanTimer) {
      clearInterval(this.oceanTimer);
      this.oceanTimer = null;
    }
    if (this.ambientMusicTimer) {
      clearTimeout(this.ambientMusicTimer);
      this.ambientMusicTimer = null;
    }
    this.isLofiPlaying = false;
  }

  startRainAtmosphere() {
    if (!this.ctx || this.rainSource) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * 0.08;
    }
    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, this.ctx.currentTime);

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.setValueAtTime(0.09, this.ctx.currentTime);

    whiteNoise.connect(filter);
    filter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);

    whiteNoise.start(0);
    this.rainSource = whiteNoise;
  }

  startRainyPiano() {
    const notes = [261.63, 329.63, 392.0, 440.0, 523.25, 659.25];
    const loop = () => {
      if (!this.isLofiPlaying || this.currentChannel !== 1) return;
      const note = notes[Math.floor(Math.random() * notes.length)];
      this.playWarmTone(note, 3.2);
      this.ambientMusicTimer = setTimeout(loop, 2400 + Math.random() * 1600);
    };
    loop();
  }

  startAcousticGuitar() {
    const triads = [
      [196.0, 246.94, 293.66], // G
      [220.0, 261.63, 329.63], // Am
      [174.61, 220.0, 261.63], // F
      [130.81, 164.81, 196.0]  // C
    ];
    let idx = 0;
    const loop = () => {
      if (!this.isLofiPlaying || this.currentChannel !== 2) return;
      const chord = triads[idx % triads.length];
      idx++;
      chord.forEach((freq, i) => {
        setTimeout(() => {
          if (!this.isLofiPlaying) return;
          this.playWarmTone(freq, 2.8);
        }, i * 220);
      });
      this.ambientMusicTimer = setTimeout(loop, 3600 + Math.random() * 800);
    };
    loop();
  }

  startOceanWaves() {
    if (!this.ctx) return;
    const playWaveSwell = () => {
      if (!this.isLofiPlaying || this.currentChannel !== 3) return;
      const now = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 4;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = (Math.random() * 2 - 1) * 0.12;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(250, now);
      filter.frequency.exponentialRampToValueAtTime(750, now + 1.8);
      filter.frequency.exponentialRampToValueAtTime(200, now + 3.8);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 1.8);
      gain.gain.linearRampToValueAtTime(0.001, now + 3.9);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      noise.start(now);
      noise.stop(now + 4.0);
    };

    playWaveSwell();
    this.oceanTimer = setInterval(playWaveSwell, 5500);
  }

  startChimes() {
    const chimeFreqs = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0];
    const loop = () => {
      if (!this.isLofiPlaying || this.currentChannel !== 3) return;
      const freq = chimeFreqs[Math.floor(Math.random() * chimeFreqs.length)];
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.0);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 2.1);

      this.ambientMusicTimer = setTimeout(loop, 3000 + Math.random() * 3000);
    };
    loop();
  }

  // Pomodoro Focus Completion Bell
  playPomodoroBell() {
    if (!this._sfxReady()) return;
    // Tri-tone cheerful meditation chime
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      setTimeout(() => {
        if (!this._sfxReady()) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.14, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 1.25);
      }, idx * 160);
    });
  }

  playQuizSuccess() {
    if (!this._sfxReady()) return;
    [659.25, 880.0, 1174.66].forEach((freq, idx) => {
      setTimeout(() => {
        if (!this._sfxReady()) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.38);
      }, idx * 90);
    });
  }

  playQuizWrong() {
    if (!this._sfxReady()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.linearRampToValueAtTime(190, now + 0.25);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  _sfxReady() {
    if (this.isSfxMuted) return false;
    try {
      this.ensureContext();
    } catch (e) {
      return false;
    }
    return Boolean(this.ctx && this.masterGain);
  }

  _getNoiseBuffer(seconds = 0.5) {
    const key = seconds.toFixed(2);
    if (this._noiseCache[key]) return this._noiseCache[key];
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this._noiseCache[key] = buf;
    return buf;
  }

  _playTone({
    type = 'sine',
    freq = 440,
    endFreq = null,
    duration = 0.2,
    volume = 0.12,
    delay = 0,
    attack = 0.01,
    filterFreq = null,
    filterType = 'lowpass',
    dest = null,
  }) {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, t + duration);
    }

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + Math.min(attack, duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    let tail = osc;
    if (filterFreq) {
      const flt = this.ctx.createBiquadFilter();
      flt.type = filterType;
      flt.frequency.setValueAtTime(filterFreq, t);
      osc.connect(flt);
      tail = flt;
    }
    tail.connect(gain);
    gain.connect(dest || this.masterGain);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  _playNoise({
    duration = 0.2,
    volume = 0.12,
    delay = 0,
    filterType = 'bandpass',
    freq = 600,
    endFreq = null,
    q = 1.2,
    dest = null,
  }) {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this._getNoiseBuffer(Math.max(0.25, duration));
    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, t);
    flt.Q.setValueAtTime(q, t);
    if (endFreq && endFreq > 0) {
      flt.frequency.exponentialRampToValueAtTime(endFreq, t + duration);
    }
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(flt);
    flt.connect(gain);
    gain.connect(dest || this.masterGain);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  // ==========================================
  // MINIGAME ARCADE SFX & RACE BGM
  // ==========================================

  /** Tiếng tút đếm ngược (3, 2, 1) kiểu arcade. */
  playCountdownBeep(digit = 3) {
    if (!this._sfxReady()) return;
    const baseFreq = digit === 1 ? 587.33 : digit === 2 ? 493.88 : 440;
    this._playTone({ type: 'triangle', freq: baseFreq, endFreq: baseFreq * 0.96, duration: 0.24, volume: 0.30, filterFreq: 2600 });
    this._playTone({ type: 'sine', freq: baseFreq * 2, endFreq: baseFreq * 1.95, duration: 0.18, volume: 0.12 });
  }

  /** Tiếng kèn xuất phát ("XUẤT PHÁT!" / bắt đầu trận). */
  playCountdownGo() {
    if (!this._sfxReady()) return;
    const notes = [
      { f: 523.25, d: 0.00, dur: 0.14, v: 0.26 },
      { f: 659.25, d: 0.07, dur: 0.15, v: 0.27 },
      { f: 783.99, d: 0.14, dur: 0.17, v: 0.28 },
      { f: 1046.5, d: 0.21, dur: 0.45, v: 0.32 },
    ];
    notes.forEach((n) => {
      this._playTone({ type: 'sawtooth', freq: n.f, duration: n.dur, volume: n.v * 0.55, delay: n.d, filterFreq: 3000 });
      this._playTone({ type: 'triangle', freq: n.f, duration: n.dur, volume: n.v * 0.80, delay: n.d });
    });
  }

  /** Nhạc fanfare về đích / podium / chiến thắng trận đấu. */
  playVictoryFanfare(rank = 1) {
    if (!this._sfxReady()) return;
    let seq;
    if (rank <= 1) {
      seq = [
        { f: 523.25, d: 0.00, dur: 0.14, v: 0.26 },
        { f: 659.25, d: 0.11, dur: 0.14, v: 0.26 },
        { f: 783.99, d: 0.22, dur: 0.15, v: 0.28 },
        { f: 1046.5, d: 0.34, dur: 0.55, v: 0.32 },
        { f: 783.99, d: 0.34, dur: 0.52, v: 0.16 },
        { f: 1318.5, d: 0.46, dur: 0.58, v: 0.20 },
      ];
    } else if (rank <= 3) {
      seq = [
        { f: 392.00, d: 0.00, dur: 0.14, v: 0.24 },
        { f: 493.88, d: 0.11, dur: 0.14, v: 0.24 },
        { f: 587.33, d: 0.22, dur: 0.15, v: 0.25 },
        { f: 783.99, d: 0.34, dur: 0.46, v: 0.28 },
      ];
    } else {
      seq = [
        { f: 523.25, d: 0.00, dur: 0.15, v: 0.22 },
        { f: 659.25, d: 0.13, dur: 0.15, v: 0.22 },
        { f: 587.33, d: 0.26, dur: 0.34, v: 0.24 },
      ];
    }
    seq.forEach((n) => {
      this._playTone({ type: 'triangle', freq: n.f, duration: n.dur, volume: n.v, delay: n.d });
      this._playTone({ type: 'sine', freq: n.f * 2, duration: n.dur * 0.85, volume: n.v * 0.35, delay: n.d });
    });
  }

  /** Tiếng pháo hoa nổ lấp lánh khi về đích / lên đỉnh. */
  playFireworkPop() {
    if (!this._sfxReady()) return;
    this._playTone({ type: 'sine', freq: 380, endFreq: 1180, duration: 0.13, volume: 0.15 });
    this._playNoise({ duration: 0.26, volume: 0.20, delay: 0.08, filterType: 'bandpass', freq: 1800, endFreq: 650, q: 0.9 });
    [1318.5, 1567.98, 2093.0].forEach((f, idx) => {
      this._playTone({ type: 'sine', freq: f, duration: 0.20, volume: 0.10, delay: 0.10 + idx * 0.045 });
    });
  }

  /** Tiếng mái chèo khua nước tự nhiên khi chèo thuyền. */
  playPaddleStroke() {
    if (!this._sfxReady()) return;
    const jitter = 0.92 + Math.random() * 0.16;
    this._playNoise({ duration: 0.18, volume: 0.22, filterType: 'bandpass', freq: 620 * jitter, endFreq: 210, q: 1.4 });
    this._playTone({ type: 'sine', freq: 145 * jitter, endFreq: 62, duration: 0.14, volume: 0.16 });
  }

  /** Tiếng tăng tốc nước / Turbo Boost. */
  playBoostJet() {
    if (!this._sfxReady()) return;
    this._playNoise({ duration: 0.38, volume: 0.22, filterType: 'bandpass', freq: 450, endFreq: 2400, q: 1.0 });
    this._playTone({ type: 'triangle', freq: 240, endFreq: 760, duration: 0.30, volume: 0.22 });
    this._playTone({ type: 'sine', freq: 520, endFreq: 1040, duration: 0.24, volume: 0.13, delay: 0.05 });
  }

  /** Tiếng nhặt sao / sen vàng / vật phẩm buff. */
  playCollectStar() {
    if (!this._sfxReady()) return;
    this._playTone({ type: 'sine', freq: 880, duration: 0.11, volume: 0.22 });
    this._playTone({ type: 'triangle', freq: 1318.5, duration: 0.22, volume: 0.24, delay: 0.055 });
  }

  /** Tiếng vượt cửa đập / qua checkpoint thành công. */
  playFloodgatePass() {
    if (!this._sfxReady()) return;
    this._playTone({ type: 'triangle', freq: 587.33, duration: 0.13, volume: 0.23 });
    this._playTone({ type: 'sine', freq: 880, duration: 0.25, volume: 0.23, delay: 0.07 });
    this._playNoise({ duration: 0.16, volume: 0.12, filterType: 'highpass', freq: 1600 });
  }

  /** Tiếng va chạm chướng ngại vật (đá, thùng gỗ, con lắc, cửa đóng). */
  playHazardHit() {
    if (!this._sfxReady()) return;
    this._playTone({ type: 'triangle', freq: 135, endFreq: 42, duration: 0.22, volume: 0.30 });
    this._playNoise({ duration: 0.18, volume: 0.24, filterType: 'lowpass', freq: 520, endFreq: 140 });
  }

  /** Tiếng húc vỡ rào gỗ (Breakable Barricade). */
  playWoodSmash() {
    if (!this._sfxReady()) return;
    this._playTone({ type: 'sawtooth', freq: 240, endFreq: 75, duration: 0.19, volume: 0.24, filterFreq: 950 });
    this._playNoise({ duration: 0.20, volume: 0.28, filterType: 'bandpass', freq: 1100, endFreq: 320, q: 0.9 });
    this._playNoise({ duration: 0.15, volume: 0.20, delay: 0.06, filterType: 'bandpass', freq: 1650, endFreq: 480, q: 1.1 });
  }

  /** Tiếng đặt bom. */
  playBombPlant() {
    if (!this._sfxReady()) return;
    this._playTone({ type: 'sine', freq: 210, endFreq: 85, duration: 0.10, volume: 0.15 });
    this._playTone({ type: 'triangle', freq: 620, endFreq: 340, duration: 0.05, volume: 0.06, delay: 0.02 });
  }

  /** Tiếng nổ bom 3D. */
  playExplosion() {
    if (!this._sfxReady()) return;
    this._playTone({ type: 'sine', freq: 120, endFreq: 30, duration: 0.38, volume: 0.24 });
    this._playTone({ type: 'sawtooth', freq: 95, endFreq: 28, duration: 0.30, volume: 0.12, filterFreq: 380 });
    this._playNoise({ duration: 0.42, volume: 0.22, filterType: 'lowpass', freq: 950, endFreq: 140 });
  }

  /** Tiếng tích tắc cảnh báo giây cuối trận đấu. */
  playTickAlert() {
    if (!this._sfxReady()) return;
    this._playTone({ type: 'triangle', freq: 980, endFreq: 740, duration: 0.06, volume: 0.11 });
  }

  /** Nạp trước nhạc nền Đua Thuyền để vào trận phát ngay không bị trễ. */
  preloadMinigameBGM(mode = 'raft_race') {
    if (mode !== 'raft_race') return;
    if (!this.raftAudio) {
      this.raftAudio = new Audio('/audio/raft_bgm.mp3');
      this.raftAudio.loop = true;
      this.raftAudio.preload = 'auto';
      this.raftAudio.volume = this.raftVolume;
    }
  }

  /** Nhạc nền sôi động cho Đua Thuyền (Adventures in Adventureland — CC-BY 4.0, tách riêng khỏi nhạc Đảo). */
  startMinigameBGM(mode = 'raft_race') {
    this.stopMinigameBGM();
    this._activeMinigameBgmMode = mode;
    if (this.isIslandMuted) return false;
    this.stopIslandDefaultBGM();

    if (mode === 'raft_race') {
      this.preloadMinigameBGM('raft_race');
      this.isMinigameBgmPlaying = true;
      try { this.raftAudio.currentTime = 0; } catch {}
      this.raftAudio.volume = this.raftVolume;
      const p = this.raftAudio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          this._attachRaftUnlockOnce();
        });
      }
      return true;
    }

    try {
      this.ensureContext();
    } catch (e) {
      return false;
    }
    if (!this.ctx || !this.masterGain) return false;

    this.isMinigameBgmPlaying = true;
    this.minigameBgmGain = this.ctx.createGain();
    this.minigameBgmGain.gain.setValueAtTime(0.48, this.ctx.currentTime);
    this.minigameBgmGain.connect(this.masterGain);

    const bassPattern = [130.81, 0, 130.81, 155.56, 174.61, 0, 196.00, 174.61];
    const leadPattern = [523.25, 0, 622.25, 587.33, 523.25, 0, 698.46, 783.99];
    let step = 0;
    const playStep = () => {
      if (!this.isMinigameBgmPlaying || !this.ctx || this.isIslandMuted || !this.minigameBgmGain) return;
      const b = bassPattern[step % bassPattern.length];
      const l = leadPattern[step % leadPattern.length];
      if (b > 0) this._playTone({ type: 'triangle', freq: b, duration: 0.18, volume: 0.11, filterFreq: 720, dest: this.minigameBgmGain });
      if (l > 0) this._playTone({ type: 'sine', freq: l, duration: 0.16, volume: 0.08, dest: this.minigameBgmGain });
      step++;
    };

    playStep();
    this.minigameBgmTimer = setInterval(playStep, 230);
    return true;
  }

  _attachRaftUnlockOnce() {
    if (this._raftUnlockBound) return;
    this._raftUnlockBound = true;
    const unlock = () => {
      this._raftUnlockBound = false;
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      if (this.isMinigameBgmPlaying && !this.isIslandMuted && this._activeMinigameBgmMode === 'raft_race' && this.raftAudio) {
        this.raftAudio.play().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  stopMinigameBGM() {
    this._activeMinigameBgmMode = null;
    this.isMinigameBgmPlaying = false;
    if (this.raftAudio) {
      try {
        this.raftAudio.pause();
        this.raftAudio.currentTime = 0;
      } catch (e) {}
    }
    if (this.minigameBgmTimer) {
      clearInterval(this.minigameBgmTimer);
      this.minigameBgmTimer = null;
    }
    if (this.minigameBgmGain && this.ctx) {
      const oldGain = this.minigameBgmGain;
      this.minigameBgmGain = null;
      try {
        oldGain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.12);
        setTimeout(() => { try { oldGain.disconnect(); } catch (e) {} }, 150);
      } catch (e) {}
    }
  }
}

export const cozyAudio = new CozyAudio();
if (typeof window !== 'undefined') {
  window.cozyAudio = cozyAudio;
}
