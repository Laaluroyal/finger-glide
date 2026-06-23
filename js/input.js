/**
 * Nova Glide - Input Processor
 * Maps raw normalized hand tracking coordinates (0.0 to 1.0) into the canvas space.
 * Applies adaptive smoothing (low-pass filter) to eliminate jitter and detects the pinch gesture.
 */

export class InputProcessor {
  constructor() {
    // Current smoothed coordinates in canvas space
    this.x = 0;
    this.y = 0;
    
    // Target (raw mapped coordinates)
    this.targetX = 0;
    this.targetY = 0;

    // Previous positions for velocity/direction calculations
    this.prevX = 0;
    this.prevY = 0;
    this.vx = 0;
    this.vy = 0;

    // Active state
    this.isActive = false;

    // Smoothing parameters
    this.baseAlpha = 0.12; // Lower = smoother, higher = faster
    this.adaptiveSmoothing = true;

    // Pinch gesture state
    this.isPinching = false;
    this.justPinched = false;
    this.pinchThreshold = 0.055; // Normalized Euclidean distance threshold
    
    // Calibration parameters
    this.calibrationOffset = { x: 0, y: 0 };
  }

  /**
   * Reset the input state (usually called when hand is lost/re-entered)
   */
  reset() {
    this.isActive = false;
    this.isPinching = false;
    this.justPinched = false;
    this.vx = 0;
    this.vy = 0;
  }

  /**
   * Processes raw coordinates from MediaPipe, applies mirroring, scaling, and smoothing.
   * @param {object} trackingData - Results from HandTracker (fingertip and thumb coordinates)
   * @param {number} canvasWidth - Current game canvas width
   * @param {number} canvasHeight - Current game canvas height
   */
  update(trackingData, canvasWidth, canvasHeight) {
    if (!trackingData || !trackingData.detected || !trackingData.fingertip) {
      this.isActive = false;
      return;
    }

    const finger = trackingData.fingertip;
    const thumb = trackingData.thumb;

    // 1. Mirror and Map coordinates (Camera feed is mirrored for natural gameplay feedback)
    // MediaPipe x=0 is left of camera image (user's right). So (1 - x) maps physical user right to screen right.
    const rawMappedX = (1 - finger.x) * canvasWidth;
    const rawMappedY = finger.y * canvasHeight;

    this.targetX = rawMappedX;
    this.targetY = rawMappedY;

    // 2. Initialize starting coordinates if first time active
    if (!this.isActive) {
      this.x = this.targetX;
      this.y = this.targetY;
      this.prevX = this.x;
      this.prevY = this.y;
      this.isActive = true;
    }

    // 3. Apply Adaptive Exponential Moving Average (Low-Pass Filter)
    let alpha = this.baseAlpha;
    if (this.adaptiveSmoothing) {
      // Calculate distance between current smoothed point and the new raw target
      const distance = Math.hypot(this.targetX - this.x, this.targetY - this.y);
      const normalizedDist = distance / Math.hypot(canvasWidth, canvasHeight);
      
      // If moving quickly, increase alpha (reduce smoothing) to reduce lag.
      // If stationary/moving slowly, decrease alpha (increase smoothing) to eliminate jitter.
      alpha = Math.min(this.baseAlpha + normalizedDist * 1.5, 0.45);
    }

    this.prevX = this.x;
    this.prevY = this.y;

    // Smooth movement formula
    this.x += (this.targetX - this.x) * alpha;
    this.y += (this.targetY - this.y) * alpha;

    // Calculate instantaneous velocity
    this.vx = this.x - this.prevX;
    this.vy = this.y - this.prevY;

    // 4. Gesture Detection: Pinch (Index finger tip close to thumb tip)
    if (thumb) {
      const dx = finger.x - thumb.x;
      const dy = finger.y - thumb.y;
      const dz = finger.z - thumb.z;
      const distance = Math.hypot(dx, dy, dz);

      const isPinchActive = distance < this.pinchThreshold;
      
      // Detect rising edge trigger (just pinched)
      if (isPinchActive && !this.isPinching) {
        this.justPinched = true;
      } else {
        this.justPinched = false;
      }
      this.isPinching = isPinchActive;
    } else {
      this.isPinching = false;
      this.justPinched = false;
    }
  }

  /**
   * Helper to check if finger is inside a normalized bounding box (used for calibration)
   * @param {object} trackingData - Raw tracking results
   * @param {object} box - { xMin, xMax, yMin, yMax } normalized bounds (0 to 1)
   */
  isHandInBox(trackingData, box) {
    if (!trackingData || !trackingData.detected || !trackingData.fingertip) {
      return false;
    }
    const x = trackingData.fingertip.x;
    const y = trackingData.fingertip.y;
    return x >= box.xMin && x <= box.xMax && y >= box.yMin && y <= box.yMax;
  }
}

export const input = new InputProcessor();
export default input;
