/**
 * Nova Glide - Audio Engine
 * Procedural retro sound synthesis using Web Audio API.
 * No external network assets required.
 */

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.droneOsc = null;
    this.droneGain = null;
    this.muted = false;
    this.initialized = false;
  }

  /**
   * Initializes the AudioContext upon user interaction to satisfy browser policies.
   */
  init() {
    if (this.initialized) return;

    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        console.warn("Web Audio API is not supported in this browser.");
        return;
      }

      this.ctx = new AudioContextClass();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.15, this.ctx.currentTime); // Limit master volume
      this.masterGain.connect(this.ctx.destination);

      this.initialized = true;
      this.startDrone();
    } catch (e) {
      console.error("Failed to initialize AudioContext:", e);
    }
  }

  /**
   * Resumes the AudioContext if it was suspended (browser security).
   */
  async resume() {
    if (!this.initialized) {
      this.init();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      await this.ctx.resume();
    }
  }

  /**
   * Generates a neon coin/shard collection synth sound (arpeggio).
   */
  playCollect() {
    if (!this.initialized || this.muted || (this.ctx && this.ctx.state === "suspended")) return;

    const t = this.ctx.currentTime;
    
    // Play a dual sine wave arpeggio (C5 -> E5 -> G5 -> C6)
    const notes = [523.25, 659.25, 783.99, 1046.50];
    const duration = 0.06;

    notes.forEach((freq, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t + index * duration);

      gain.gain.setValueAtTime(0.12, t + index * duration);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (index + 1) * duration);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(t + index * duration);
      osc.stop(t + (index + 1.2) * duration);
    });
  }

  /**
   * Generates a metallic collision explosion sound.
   */
  playHit() {
    if (!this.initialized || this.muted || (this.ctx && this.ctx.state === "suspended")) return;

    const t = this.ctx.currentTime;
    const duration = 0.4;

    // Create noise buffer for explosion
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    // Lower frequency filter for explosion rumble
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(800, t);
    filter.frequency.exponentialRampToValueAtTime(20, t + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    noise.start(t);
    noise.stop(t + duration);

    // Synth sub-bass drop to accent the hit
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = "triangle";
    subOsc.frequency.setValueAtTime(150, t);
    subOsc.frequency.exponentialRampToValueAtTime(40, t + 0.3);

    subGain.gain.setValueAtTime(0.3, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

    subOsc.connect(subGain);
    subGain.connect(this.masterGain);

    subOsc.start(t);
    subOsc.stop(t + 0.3);
  }

  /**
   * Play an EMP pulse sound when pinching index and thumb.
   */
  playPinch() {
    if (!this.initialized || this.muted || (this.ctx && this.ctx.state === "suspended")) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(200, t);
    osc.frequency.exponentialRampToValueAtTime(1200, t + 0.25);

    // Bandpass sweep
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(300, t);
    filter.frequency.exponentialRampToValueAtTime(3000, t + 0.25);

    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.3);
  }

  /**
   * Play rising chord when leveling up.
   */
  playLevelUp() {
    if (!this.initialized || this.muted || (this.ctx && this.ctx.state === "suspended")) return;

    const t = this.ctx.currentTime;
    const baseFreqs = [261.63, 329.63, 392.00, 523.25]; // C major chord

    baseFreqs.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t + idx * 0.1);
      osc.frequency.linearRampToValueAtTime(freq * 2, t + idx * 0.1 + 0.3);

      gain.gain.setValueAtTime(0.0, t + idx * 0.1);
      gain.gain.linearRampToValueAtTime(0.12, t + idx * 0.1 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.1 + 0.4);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(t + idx * 0.1);
      osc.stop(t + idx * 0.1 + 0.4);
    });
  }

  /**
   * Low pitch ambient synth drone in the background.
   */
  startDrone() {
    if (!this.initialized || this.muted || this.droneOsc) return;

    try {
      const t = this.ctx.currentTime;

      this.droneOsc = this.ctx.createOscillator();
      this.droneGain = this.ctx.createGain();

      this.droneOsc.type = "sawtooth";
      this.droneOsc.frequency.setValueAtTime(55, t); // A1 note

      // Lowpass filter to make it a warm rumble
      const lowpass = this.ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.setValueAtTime(120, t);

      // Slow LFO to modulate volume
      this.droneGain.gain.setValueAtTime(0.04, t);

      this.droneOsc.connect(lowpass);
      lowpass.connect(this.droneGain);
      this.droneGain.connect(this.masterGain);

      this.droneOsc.start(t);
    } catch (e) {
      console.warn("Drone sound synthesis failed:", e);
    }
  }

  /**
   * Stop the background drone oscillator.
   */
  stopDrone() {
    if (this.droneOsc) {
      try {
        this.droneOsc.stop();
        this.droneOsc.disconnect();
      } catch (e) {}
      this.droneOsc = null;
      this.droneGain = null;
    }
  }

  /**
   * Toggle mute state.
   */
  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopDrone();
    } else {
      this.startDrone();
    }
    return this.muted;
  }
}

// Export single instance
export const audio = new AudioEngine();
export default audio;
