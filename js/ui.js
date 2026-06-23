/**
 * Nova Glide - UI Manager
 * Handles showing and hiding game overlay cards, updating the HUD,
 * updating diagnostic text, and attaching DOM click listeners.
 */

export class UIManager {
  constructor() {
    // Screen cards
    this.overlay = document.getElementById("screen-overlay");
    this.screens = {
      start: document.getElementById("screen-start"),
      loading: document.getElementById("screen-loading"),
      calibration: document.getElementById("screen-calibration"),
      paused: document.getElementById("screen-paused"),
      gameover: document.getElementById("screen-gameover"),
      error: document.getElementById("screen-error")
    };

    // HUD items
    this.hud = document.getElementById("game-hud");
    this.hudScore = document.getElementById("hud-score");
    this.hudMultiplier = document.getElementById("hud-multiplier");
    this.hudLevel = document.getElementById("hud-level");
    this.hudShieldFill = document.getElementById("hud-shield-fill");
    this.hudPowerup = document.getElementById("hud-powerup-indicator");

    // Diagnostics items
    this.debugFps = document.getElementById("debug-fps");
    this.debugLatency = document.getElementById("debug-latency");
    this.debugConfidence = document.getElementById("debug-confidence");
    this.debugQuality = document.getElementById("debug-quality");

    // Calibration elements
    this.calibrationGuide = document.getElementById("calibration-guide");
    this.calibrationBar = document.getElementById("calibration-bar");
    this.calibrationInstruction = document.getElementById("calibration-instruction");

    // UI State
    this.activeScreen = "start";
  }

  /**
   * Transition overlay display to a specific screen card
   * @param {string} screenKey - The key of the screen card in this.screens (or 'hud')
   */
  showScreen(screenKey) {
    // Handle HUD visibility separately
    if (screenKey === "hud") {
      this.hud.classList.remove("hidden");
      this.overlay.classList.add("hidden");
      this.calibrationGuide.classList.add("hidden");
      return;
    }

    // Show screen container
    this.overlay.classList.remove("hidden");
    this.hud.classList.add("hidden");

    // Toggle target screen
    Object.keys(this.screens).forEach((key) => {
      const el = this.screens[key];
      if (key === screenKey) {
        el.classList.remove("hidden");
        el.classList.add("active");
        this.activeScreen = screenKey;
      } else {
        el.classList.add("hidden");
        el.classList.remove("active");
      }
    });

    // Display calibration guide overlays only during Calibration mode
    if (screenKey === "calibration") {
      this.calibrationGuide.classList.remove("hidden");
    } else {
      this.calibrationGuide.classList.add("hidden");
    }
  }

  /**
   * Bind event listeners to interactive DOM elements
   * @param {object} handlers - Object mapping button actions to functions
   */
  bindEvents(handlers) {
    // Click: Initialize Camera & start tracking loading
    document.getElementById("btn-start-init").addEventListener("click", () => {
      if (handlers.onStartInit) handlers.onStartInit();
    });

    // Click: Skip hand calibration and jump right in
    document.getElementById("btn-skip-calibration").addEventListener("click", () => {
      if (handlers.onSkipCalibration) handlers.onSkipCalibration();
    });

    // Click: Resume paused game
    document.getElementById("btn-resume").addEventListener("click", () => {
      if (handlers.onResume) handlers.onResume();
    });

    // Click: Go back to calibration from pause
    document.getElementById("btn-recalibrate").addEventListener("click", () => {
      if (handlers.onRecalibrate) handlers.onRecalibrate();
    });

    // Click: Restart game after game over
    document.getElementById("btn-restart").addEventListener("click", () => {
      if (handlers.onRestart) handlers.onRestart();
    });

    // Click: Retry loading after errors
    document.getElementById("btn-error-retry").addEventListener("click", () => {
      window.location.reload();
    });
  }

  /**
   * Update the game HUD data
   */
  updateHUD(score, multiplier, level, shield, empCharge) {
    // Pad score with leading zeroes
    this.hudScore.textContent = String(score).padStart(6, "0");
    this.hudMultiplier.textContent = `${multiplier.toFixed(1)}x`;
    this.hudLevel.textContent = level;
    this.hudShieldFill.style.width = `${Math.max(0, shield)}%`;

    // Alert color triggers for low shields
    if (shield <= 35) {
      this.hudShieldFill.style.background = "#ff0055"; // Low shield red alert
    } else {
      this.hudShieldFill.style.background = "linear-gradient(90deg, #00b4d8, #00f3ff)";
    }

    // Toggle EMP shockwave prompt indicator
    if (empCharge >= 1.0) {
      this.hudPowerup.textContent = "EMP READY (PINCH)";
      this.hudPowerup.style.borderColor = "#ffaa00";
      this.hudPowerup.style.color = "#ffaa00";
      this.hudPowerup.classList.remove("hidden");
    } else {
      this.hudPowerup.classList.add("hidden");
    }
  }

  /**
   * Sets loading message
   */
  setLoadingStatus(msg) {
    document.getElementById("loading-status").textContent = msg;
  }

  /**
   * Updates calibration meter & text instructions
   */
  updateCalibrationProgress(progress, target, handInBox) {
    const percentage = Math.round((progress / target) * 100);
    this.calibrationBar.style.width = `${percentage}%`;

    if (!handInBox) {
      this.calibrationInstruction.textContent = "Waiting for index finger inside box...";
      this.calibrationInstruction.style.color = "#ff0055"; // Warn red
    } else {
      this.calibrationInstruction.textContent = `Calibrating: ${percentage}% (Keep hand steady)`;
      this.calibrationInstruction.style.color = "#00f3ff"; // Cyan progress
    }
  }

  /**
   * Render diagnostic overlays
   */
  updateDiagnostics(fps, latency, confidence, quality) {
    this.debugFps.textContent = fps;
    this.debugLatency.textContent = `${latency} ms`;
    this.debugConfidence.textContent = confidence.toFixed(2);
    this.debugQuality.textContent = quality;

    // Optional visual alerts on debug logs
    if (fps < 50) {
      this.debugFps.style.color = "#ff0055";
    } else {
      this.debugFps.style.color = "#39ff14";
    }

    if (latency > 50) {
      this.debugLatency.style.color = "#ffaa00";
    } else {
      this.debugLatency.style.color = "#fff";
    }
  }

  /**
   * Renders Game Over Stats
   */
  showGameOver(score, highScore, level, cores) {
    document.getElementById("go-score").textContent = score;
    document.getElementById("go-highscore").textContent = highScore;
    document.getElementById("go-level").textContent = level;
    document.getElementById("go-cores").textContent = cores;
    this.showScreen("gameover");
  }

  /**
   * Render system failures page
   */
  showError(message) {
    document.getElementById("error-message").textContent = message;
    this.showScreen("error");
  }
}

export const ui = new UIManager();
export default ui;
