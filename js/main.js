/**
 * Nova Glide - Application Entry Point
 * Orchestrates initialization, binds events, runs the 60 FPS rendering loop,
 * and handles performance-based quality adjustments.
 */

import { CameraManager } from "./camera.js";
import { HandTracker } from "./tracker.js";
import { input } from "./input.js";
import { game } from "./game.js";
import { CanvasRenderer } from "./renderer.js";
import { ui } from "./ui.js";
import { monitor } from "./monitor.js";
import { audio } from "./audio.js";

// Global references inside main context
let cameraManager = null;
let handTracker = null;
let canvasRenderer = null;

// Tracking loop throttle controls
let lastTrackingTime = 0;
let trackingInterval = 33; // Run tracking at 30 FPS (~33ms) to save CPU
let lastTrackingResult = { detected: false, fingertip: null, thumb: null, latency: 0, confidence: 0, rawLandmarks: null };

/**
 * Initializes all modules and starts loops.
 * Triggered on user interaction to comply with browser media and audio policies.
 */
async function initializeApp() {
  ui.showScreen("loading");
  
  // 1. Initialize Web Audio synth (must be triggered by a click)
  audio.init();
  await audio.resume();

  try {
    // 2. Initialize Camera Management
    const videoElement = document.getElementById("webcam-video");
    cameraManager = new CameraManager(videoElement);
    ui.setLoadingStatus("Connecting to webcam...");
    await cameraManager.start("MEDIUM"); // Start at 640x480 for balanced performance

    // 3. Initialize MediaPipe Hand Tracker
    handTracker = new HandTracker(videoElement);
    await handTracker.init((statusText) => {
      ui.setLoadingStatus(statusText);
    });

    // 4. Initialize Canvas Renderer
    const mainCanvas = document.getElementById("game-canvas");
    const previewCanvas = document.getElementById("preview-canvas");
    canvasRenderer = new CanvasRenderer(mainCanvas, previewCanvas);

    // 5. Setup event resizing and baseline layout
    window.addEventListener("resize", handleResize);
    handleResize();

    // 6. Bind UIManager button events
    ui.bindEvents({
      onStartInit: null, // Already done
      onSkipCalibration: () => {
        audio.playLevelUp();
        game.startNewGame();
        ui.showScreen("hud");
      },
      onResume: () => {
        audio.resume();
        game.state = "PLAYING";
        ui.showScreen("hud");
      },
      onRecalibrate: () => {
        game.startCalibration();
        ui.showScreen("calibration");
      },
      onRestart: () => {
        audio.resume();
        game.startCalibration();
        ui.showScreen("calibration");
      }
    });

    // 7. Setup Performance Monitor callbacks
    monitor.onQualityDegraded = handleQualityDegraded;

    // 8. Start Game Loops
    game.startCalibration();
    ui.showScreen("calibration");
    
    // Start requestAnimationFrame loop
    requestAnimationFrame(gameLoop);

  } catch (err) {
    console.error("App startup crashed:", err);
    ui.showError(err.message || "Failed to initialize game systems.");
  }
}

/**
 * Handle screen dimensions resizing
 */
function handleResize() {
  if (canvasRenderer) {
    canvasRenderer.resize();
    game.resize(canvasRenderer.width, canvasRenderer.height);
  }
}

/**
 * Main game loop (runs at 60 FPS)
 */
function gameLoop(timestamp) {
  // 1. Tick Performance monitor (tracks render FPS)
  monitor.tick();

  // 2. Run Hand Tracking (throttled to 30 FPS to save CPU)
  if (cameraManager.isStreaming && game.state !== "GAMEOVER") {
    if (timestamp - lastTrackingTime >= trackingInterval) {
      lastTrackingTime = timestamp;
      
      const trackingData = handTracker.detect(timestamp);
      if (trackingData) {
        lastTrackingResult = trackingData;
        monitor.recordLatency(trackingData.latency);
      }
    }
  }

  // 3. Process Input coordinates (maps normalized coordinate space to canvas and smooths jitter)
  if (game.state === "PLAYING" || game.state === "CALIBRATION") {
    input.update(lastTrackingResult, game.width, game.height);
  }

  // 4. Update Game Logic Engine (colliders, speeds, score, level)
  const prevState = game.state;
  game.update(input, lastTrackingResult);

  // Handle state change triggers
  if (prevState !== game.state) {
    if (game.state === "PLAYING") {
      ui.showScreen("hud");
    } else if (game.state === "PAUSED") {
      ui.showScreen("paused");
    } else if (game.state === "GAMEOVER") {
      ui.showGameOver(game.score, game.highScore, game.level, game.coresCollected);
    }
  }

  // 5. Draw Frame to Canvas
  if (canvasRenderer) {
    canvasRenderer.render(game, input, lastTrackingResult);
  }

  // 6. Update UI overlays (HUD scores and performance diagnostics)
  updateUIOverlays();

  // Continue rendering
  requestAnimationFrame(gameLoop);
}

/**
 * Updates DOM overlays with game values and performance variables
 */
function updateUIOverlays() {
  // Update Gameplay HUD during active sessions
  if (game.state === "PLAYING") {
    ui.updateHUD(
      game.score,
      game.multiplier,
      game.level,
      game.player.shield,
      game.player.empCharge
    );
  }

  // Update Calibration screen meter
  if (game.state === "CALIBRATION") {
    const isHandInBox = input.isHandInBox(lastTrackingResult, game.calibrationBox);
    ui.updateCalibrationProgress(game.calibrationProgress, game.calibrationTarget, isHandInBox);
  }

  // Update performance monitor stats in HUD
  const stats = monitor.getStats();
  ui.updateDiagnostics(
    stats.fps,
    stats.latency,
    lastTrackingResult.confidence,
    stats.quality
  );
}

/**
 * Triggered by the PerformanceMonitor if the average FPS drops below 50.
 * Downgrades rendering qualities locally to maintain high frame rate without stutters.
 */
function handleQualityDegraded(newQuality) {
  if (!canvasRenderer) return;

  // Set Renderer quality (disables dynamic shadows, downscales canvas DPR if low)
  canvasRenderer.setQuality(newQuality);

  // Increase tracking skip interval to save CPU if performance drops
  if (newQuality === "MEDIUM") {
    trackingInterval = 45; // ~22 FPS hand tracking
  } else if (newQuality === "LOW") {
    trackingInterval = 66; // ~15 FPS hand tracking (with input interpolations smoothing it out)
  }

  // Update UI indicators
  ui.updateDiagnostics(
    monitor.fps,
    monitor.trackingLatency,
    lastTrackingResult.confidence,
    newQuality
  );
}

// Bind start button directly (DOM is guaranteed to be parsed since this is an ES Module)
const startBtn = document.getElementById("btn-start-init");
if (startBtn) {
  startBtn.addEventListener("click", () => {
    initializeApp();
  });
} else {
  console.error("Could not find start button '#btn-start-init'.");
}

