/**
 * Nova Glide - Performance Monitor
 * Monitors FPS, tracking latency, memory usage, and triggers automatic graphics quality degradation if performance drops.
 */

class PerformanceMonitor {
  constructor() {
    this.fps = 60;
    this.trackingLatency = 0; // ms
    this.memoryUsed = 0; // MB
    this.quality = "HIGH"; // "HIGH", "MEDIUM", "LOW"

    // Moving windows for smoothing
    this.fpsHistory = [];
    this.latencyHistory = [];
    this.historyLength = 90; // Approx 1.5 seconds at 60 FPS

    // FPS counter state
    this.lastFpsUpdate = performance.now();
    this.frameCount = 0;

    // Cooldown to prevent rapid quality toggling
    this.lastQualityChange = performance.now();
    this.changeCooldownMs = 4000; // Wait 4 seconds between quality adjustments

    // Callbacks
    this.onQualityDegraded = null;
  }

  /**
   * Reset stats
   */
  reset() {
    this.fpsHistory = [];
    this.latencyHistory = [];
    this.frameCount = 0;
    this.lastFpsUpdate = performance.now();
  }

  /**
   * Call once per frame in the main render loop to track rendering FPS.
   */
  tick() {
    this.frameCount++;
    const now = performance.now();
    const elapsed = now - this.lastFpsUpdate;

    // Update FPS statistics every 500ms
    if (elapsed >= 500) {
      const currentFps = Math.round((this.frameCount * 1000) / elapsed);
      this.frameCount = 0;
      this.lastFpsUpdate = now;

      // Add to history
      this.fpsHistory.push(currentFps);
      if (this.fpsHistory.length > 30) {
        this.fpsHistory.shift();
      }

      // Smooth FPS calculation (average of last 30 readings ~ 15 seconds)
      const sum = this.fpsHistory.reduce((a, b) => a + b, 0);
      this.fps = Math.round(sum / this.fpsHistory.length);

      // Memory tracking (Chromium only)
      if (window.performance && window.performance.memory) {
        this.memoryUsed = Math.round(window.performance.memory.usedJSHeapSize / (1024 * 1024));
      }

      // Run automatic performance adjustments
      this.checkPerformance();
    }
  }

  /**
   * Records a tracking latency datapoint.
   * @param {number} latencyMs - Time taken in milliseconds for the MediaPipe tracker to process a frame.
   */
  recordLatency(latencyMs) {
    this.trackingLatency = Math.round(latencyMs);
    this.latencyHistory.push(latencyMs);
    if (this.latencyHistory.length > this.historyLength) {
      this.latencyHistory.shift();
    }
  }

  /**
   * Evaluates performance parameters and downscales quality if FPS is consistently low.
   */
  checkPerformance() {
    const now = performance.now();
    if (now - this.lastQualityChange < this.changeCooldownMs) return;

    // We need at least 5 readings to make a decision
    if (this.fpsHistory.length < 5) return;

    // Grab the average FPS of the last few readings
    const recentFps = this.fpsHistory.slice(-5);
    const avgRecentFps = recentFps.reduce((a, b) => a + b, 0) / recentFps.length;

    if (avgRecentFps < 50) {
      this.degradeQuality(now);
    }
  }

  /**
   * Drops quality level by one step.
   */
  degradeQuality(timeNow) {
    let nextQuality = this.quality;
    if (this.quality === "HIGH") {
      nextQuality = "MEDIUM";
    } else if (this.quality === "MEDIUM") {
      nextQuality = "LOW";
    }

    if (nextQuality !== this.quality) {
      console.warn(`Performance drop detected (FPS: ${this.fps}). Degrading graphics quality to ${nextQuality}.`);
      this.quality = nextQuality;
      this.lastQualityChange = timeNow;
      this.fpsHistory = []; // Reset history after quality change to establish new baseline

      if (typeof this.onQualityDegraded === "function") {
        this.onQualityDegraded(this.quality);
      }
    }
  }

  /**
   * Manually sets the quality level.
   */
  setQuality(newQuality) {
    if (["HIGH", "MEDIUM", "LOW"].includes(newQuality)) {
      this.quality = newQuality;
      this.lastQualityChange = performance.now();
      if (typeof this.onQualityDegraded === "function") {
        this.onQualityDegraded(this.quality);
      }
    }
  }

  getStats() {
    return {
      fps: this.fps,
      latency: this.trackingLatency,
      memory: this.memoryUsed,
      quality: this.quality
    };
  }
}

export const monitor = new PerformanceMonitor();
export default monitor;
