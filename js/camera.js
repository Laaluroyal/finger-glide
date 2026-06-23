/**
 * Nova Glide - Camera Manager
 * Manages webcam streams, requests permissions, configures resolutions, and handles orientation changes.
 */

export class CameraManager {
  constructor(videoElement) {
    if (!videoElement) {
      throw new Error("CameraManager requires a valid HTMLVideoElement.");
    }
    this.video = videoElement;
    this.stream = null;
    this.currentPreset = "MEDIUM";
    this.isStreaming = false;

    // Resolutions presets
    this.presets = {
      LOW: { width: 320, height: 240, fps: 30 },
      MEDIUM: { width: 640, height: 480, fps: 30 },
      HIGH: { width: 1280, height: 720, fps: 30 }
    };
  }

  /**
   * Starts the webcam stream with the chosen resolution preset.
   * @param {string} preset - "LOW", "MEDIUM", or "HIGH"
   * @returns {Promise<MediaStream>}
   */
  async start(preset = "MEDIUM") {
    this.stop(); // Stop any existing streams
    
    this.currentPreset = preset;
    const config = this.presets[preset] || this.presets.MEDIUM;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Your browser or device does not support webcam access. Make sure you are using HTTPS or localhost.");
    }

    // Modern mobile and desktop constraints
    const constraints = {
      audio: false,
      video: {
        facingMode: "user",
        width: { ideal: config.width },
        height: { ideal: config.height },
        frameRate: { ideal: config.fps }
      }
    };

    try {
      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.video.srcObject = this.stream;
      
      // Wait for metadata to load and video to play
      await new Promise((resolve, reject) => {
        this.video.onloadedmetadata = () => {
          this.video.play()
            .then(() => {
              this.isStreaming = true;
              resolve();
            })
            .catch(reject);
        };
        this.video.onerror = (e) => reject(new Error("Video playback error: " + e.message));
      });

      return this.stream;
    } catch (err) {
      this.stop();
      console.error("Camera connection error:", err);
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        throw new Error("Camera access denied. Please grant webcam permissions in your browser settings to play.");
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        throw new Error("No webcam found on this device. Please connect a camera and try again.");
      } else {
        throw new Error(`Webcam initialization failed: ${err.message}`);
      }
    }
  }

  /**
   * Stops the active webcam stream and releases hardware tracks.
   */
  stop() {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => {
        track.stop();
      });
      this.stream = null;
    }
    this.video.srcObject = null;
    this.isStreaming = false;
  }

  /**
   * Retrieves the video dimensions
   */
  getDimensions() {
    return {
      width: this.video.videoWidth || 640,
      height: this.video.videoHeight || 480
    };
  }
}

export default CameraManager;
