/**
 * Nova Glide - Hand Tracker (MediaPipe HandLandmarker wrapper)
 * Loads the WebAssembly (WASM) models from CDN and handles frame-by-frame coordinate extraction.
 */

import { HandLandmarker, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/vision_bundle.mjs";

export class HandTracker {
  constructor(videoElement) {
    if (!videoElement) {
      throw new Error("HandTracker requires a valid HTMLVideoElement.");
    }
    this.video = videoElement;
    this.landmarker = null;
    this.initialized = false;
    
    // Performance state
    this.lastVideoTime = -1;
    this.handDetected = false;
    this.trackingConfidence = 0;
    
    // Last successful landmarks
    this.landmarks = null;
    this.handedness = null;
  }

  /**
   * Initializes the MediaPipe resolver and loads the HandLandmarker task file.
   * @param {function} progressCallback - Optional callback for loading status
   */
  async init(progressCallback) {
    if (this.initialized) return;

    try {
      if (progressCallback) progressCallback("Downloading WebAssembly fileset...");
      
      // Load FilesetResolver targeting the WASM directory
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm"
      );

      if (progressCallback) progressCallback("Downloading hand tracking model...");

      // Create HandLandmarker instance
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
          delegate: "GPU" // Request GPU acceleration
        },
        runningMode: "VIDEO",
        numHands: 1, // Only track 1 hand for maximum performance
        minHandDetectionConfidence: 0.45,
        minHandPresenceConfidence: 0.45,
        minTrackingConfidence: 0.45
      });

      this.initialized = true;
      if (progressCallback) progressCallback("Tracker ready!");
    } catch (err) {
      console.error("Failed to load MediaPipe HandLandmarker:", err);
      throw new Error(`MediaPipe model loading failed: ${err.message}`);
    }
  }

  /**
   * Processes the current frame of the video.
   * @param {number} timestamp - The current timestamp (e.g. performance.now())
   * @returns {object|null} Results representing detected fingertip, thumb, and presence.
   */
  detect(timestamp) {
    if (!this.initialized || !this.landmarker || this.video.readyState < 2) {
      return null;
    }

    // Skip processing if the video frame hasn't updated
    if (this.video.currentTime === this.lastVideoTime) {
      return this.getCachedResult();
    }

    this.lastVideoTime = this.video.currentTime;
    
    const startTime = performance.now();
    const result = this.landmarker.detectForVideo(this.video, timestamp);
    const latency = performance.now() - startTime;

    // Parse landmarks
    if (result && result.landmarks && result.landmarks.length > 0) {
      this.handDetected = true;
      this.landmarks = result.landmarks[0];
      this.handedness = result.handedness[0] ? result.handedness[0][0] : null;
      this.trackingConfidence = this.handedness ? this.handedness.score : 1.0;

      // Extract required landmarks (Index tip: 8, Thumb tip: 4)
      const indexFingertip = this.landmarks[8];
      const thumbTip = this.landmarks[4];

      return {
        detected: true,
        fingertip: indexFingertip, // {x, y, z} relative to video dimensions (0 to 1)
        thumb: thumbTip,           // {x, y, z} relative to video dimensions (0 to 1)
        latency: latency,
        confidence: this.trackingConfidence,
        rawLandmarks: this.landmarks
      };
    } else {
      this.handDetected = false;
      this.trackingConfidence = 0;
      return {
        detected: false,
        fingertip: null,
        thumb: null,
        latency: latency,
        confidence: 0,
        rawLandmarks: null
      };
    }
  }

  /**
   * Returns a mock representation if detection was skipped on a frame
   */
  getCachedResult() {
    if (this.handDetected && this.landmarks) {
      return {
        detected: true,
        fingertip: this.landmarks[8],
        thumb: this.landmarks[4],
        latency: 0,
        confidence: this.trackingConfidence,
        rawLandmarks: this.landmarks
      };
    }
    return {
      detected: false,
      fingertip: null,
      thumb: null,
      latency: 0,
      confidence: 0,
      rawLandmarks: null
    };
  }
}

export default HandTracker;
