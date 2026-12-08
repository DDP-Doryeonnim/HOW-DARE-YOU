/**
 * How Dare You?! (성하체통) 절차적 Web Audio API 합성음 & BGM 자동 로드 훅
 * - 머지 레벨 L 비례 기저 주파수: f0(L) = 360 + 52 * L Hz
 * - 15ms 어택 + 지수 감쇠 엔벨로프
 * - ./assets/audio/bgm.mp3 존재 시 자동 로드·루프 재생 (미존재 시 무오류 침묵)
 */

class ImperialAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.volume = 0.7;
    this.bgmEnabled = true;
    this.hapticEnabled = true;
    this.bgmAudio = null;
    this.bgmAvailable = false;
    this.bgmProbed = false;
  }

  configure({ sfxEnabled, sfxVolume, bgmEnabled, hapticEnabled }) {
    if (typeof sfxEnabled === 'boolean') this.enabled = sfxEnabled;
    if (typeof sfxVolume === 'number') this.volume = Math.min(1, Math.max(0, sfxVolume));
    if (typeof hapticEnabled === 'boolean') this.hapticEnabled = hapticEnabled;
    if (typeof bgmEnabled === 'boolean') {
      this.bgmEnabled = bgmEnabled;
      this._syncBgmState();
    }
  }

  /**
   * 모바일 햅틱 진동 (Vibration API 지원 기기에서 안전 실행)
   */
  vibrate(pattern) {
    if (!this.hapticEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch (_) {
      // 미지원 브라우저/환경 무시
    }
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.bgmProbed) {
      this.probeBgm();
    } else {
      this._syncBgmState();
    }
  }

  async probeBgm() {
    if (this.bgmProbed) return;
    this.bgmProbed = true;
    try {
      const resp = await fetch('./assets/audio/bgm.mp3', { method: 'HEAD' });
      if (resp.ok) {
        this.bgmAudio = new Audio('./assets/audio/bgm.mp3');
        this.bgmAudio.loop = true;
        this.bgmAudio.volume = Math.min(0.45, this.volume * 0.55);
        this.bgmAvailable = true;
        this._syncBgmState();
      }
    } catch (_) {
      this.bgmAvailable = false;
    }
  }

  _syncBgmState() {
    if (!this.bgmAvailable || !this.bgmAudio) return;
    this.bgmAudio.volume = Math.min(0.45, this.volume * 0.55);
    if (this.bgmEnabled && this.enabled) {
      this.bgmAudio.play().catch(() => {});
    } else {
      this.bgmAudio.pause();
    }
  }

  _playTone(freq, duration = 0.16, type = 'triangle', gainScale = 0.25, delay = 0) {
    if (!this.enabled || this.volume <= 0.001) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    const peak = Math.max(0.002, this.volume * gainScale);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.015); // 15ms 어택
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playTap() {
    this._playTone(420, 0.075, 'sine', 0.16);
  }

  playSpawn() {
    this._playTone(392, 0.09, 'triangle', 0.18, 0);
    this._playTone(523.25, 0.11, 'sine', 0.15, 0.045);
    this.vibrate(8);
  }

  /**
   * 머지 레벨 L에 따른 청각적 성장감: f0(L) = 360 + 52 * L Hz + 모바일 작은 진동
   */
  playMerge(level = 2) {
    const L = Math.max(1, Math.min(10, level));
    const f0 = 360 + 52 * L;
    this._playTone(f0, 0.17, 'triangle', 0.24, 0);
    this._playTone(f0 * 1.25, 0.2, 'sine', 0.18, 0.055);
    this.vibrate(Math.min(34, 15 + L * 4));
  }

  playFuse() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => this._playTone(f, 0.22, 'sine', 0.2, idx * 0.05));
    this.vibrate([20, 28, 28]);
  }

  playCrossMerge() {
    // 궁중 오음계 팡파레 (궁·상·각·치·우) + 축하 진동
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    pentatonic.forEach((f, idx) => {
      this._playTone(f, 0.28, idx % 2 === 0 ? 'triangle' : 'sine', 0.24, idx * 0.065);
    });
    this.vibrate([26, 36, 42, 36, 56]);
  }

  playOrderDeliver(isMainMission = false) {
    this._playTone(587.33, 0.14, 'triangle', 0.22, 0);
    this._playTone(783.99, 0.18, 'triangle', 0.22, 0.07);
    this._playTone(1174.66, 0.28, 'sine', 0.2, 0.14);
    this.vibrate(isMainMission ? [32, 38, 48, 38, 65] : [22, 30, 38]);
  }

  playError() {
    this._playTone(190, 0.14, 'sawtooth', 0.11, 0);
  }

  playDialogueTick() {
    this._playTone(680 + Math.random() * 80, 0.032, 'sine', 0.045);
  }

  playSceneClear() {
    const chord = [440, 554.37, 659.25, 880, 1108.73];
    chord.forEach((f, idx) => this._playTone(f, 0.42, 'triangle', 0.22, idx * 0.075));
  }
}

export const sfx = new ImperialAudioEngine();
