// Cozy Audio Engine using Web Audio API (No external assets required!)
class CozyAudio {
  constructor() {
    this.ctx = null;
    this.isMuted = true;
    this.isLofiPlaying = false;
    this.lofiTimer = null;
    this.campfireGain = null;
    this.masterGain = null;
  }

  init() {
    if (this.ctx) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.5, this.ctx.currentTime);
    this.masterGain.connect(this.ctx.destination);
  }

  ensureContext() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMusic() {
    this.ensureContext();
    if (this.isLofiPlaying) {
      this.stopLofi();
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
    if (!this.ctx) return;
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
    if (!this.ctx) return;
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
    if (!this.ctx || Math.random() > 0.4) return;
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
    if (!this.ctx) return;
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
    if (!this.ctx) return;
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
    if (!this.ctx) return;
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
      if (!this.ctx) return;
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
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    
    // Water splash bubble
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(350, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.08);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);

    // High pitch alert chime "Ding!"
    const chime = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(880, now + 0.04);
    chime.frequency.setValueAtTime(1174.66, now + 0.12); // D6
    cGain.gain.setValueAtTime(0.09, now + 0.04);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    chime.connect(cGain);
    cGain.connect(this.masterGain);
    chime.start(now + 0.04);
    chime.stop(now + 0.38);
  }

  playFishCatch() {
    if (!this.ctx) return;
    // Joyful little 3-note victory arpeggio (C5 - E5 - G5 - C6)
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.32);
      }, idx * 80);
    });
  }

  playNibble() {
    if (!this.ctx) return;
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

  playReelCrank() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Mechanical click/ratchet
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(750 + Math.random() * 200, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.05);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playHeavySplash() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // White noise splash + low sine thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.3);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  playWhoosh() {
    if (!this.ctx) return;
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
    if (!this.ctx) return;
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
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Tri-tone cheerful meditation chime
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      setTimeout(() => {
        if (!this.ctx) return;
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
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [659.25, 880.0, 1174.66].forEach((freq, idx) => {
      setTimeout(() => {
        if (!this.ctx) return;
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
    if (!this.ctx) return;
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
}

export const cozyAudio = new CozyAudio();
