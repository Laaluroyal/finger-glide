/**
 * Nova Glide - Canvas Renderer
 * Pre-renders game assets into an offscreen sprite sheet at boot,
 * then draws particles, entities, grids, and UI overlays using high-performance canvas stamping.
 */

export class CanvasRenderer {
  constructor(mainCanvas, previewCanvas) {
    if (!mainCanvas || !previewCanvas) {
      throw new Error("CanvasRenderer requires main and preview canvas elements.");
    }
    this.canvas = mainCanvas;
    this.ctx = mainCanvas.getContext("2d");
    this.previewCanvas = previewCanvas;
    this.pCtx = previewCanvas.getContext("2d");

    // Dimensions
    this.width = 800;
    this.height = 600;
    this.dpr = Math.min(window.devicePixelRatio || 1.0, 2.0); // Cap DPR at 2.0 for performance

    // Offscreen Canvas for Sprite Sheet Pre-Rendering
    this.spriteCanvas = document.createElement("canvas");
    this.spriteCtx = this.spriteCanvas.getContext("2d");
    this.spriteSize = 64; // Size of each sprite cell

    // Graphical quality levels
    this.quality = "HIGH"; // HIGH, MEDIUM, LOW
    
    // Background scroll position
    this.bgOffset = 0;

    // Initialize Sprite Sheet
    this.initSprites();
  }

  /**
   * Generates the offscreen sprite sheet.
   * This is a massive optimization: we render complex vector shapes with glow shadows
   * only ONCE at boot, and stamp them onto the screen every frame.
   */
  initSprites() {
    this.spriteCanvas.width = 512;
    this.spriteCanvas.height = 128;

    const sCtx = this.spriteCtx;
    const size = this.spriteSize;
    const half = size / 2;

    sCtx.clearRect(0, 0, this.spriteCanvas.width, this.spriteCanvas.height);

    // --- SPRITE 1: Player Ship (Cell 0: x=0, y=0) ---
    sCtx.save();
    sCtx.translate(half, half);
    sCtx.shadowBlur = 15;
    sCtx.shadowColor = "#00f3ff";
    sCtx.strokeStyle = "#00f3ff";
    sCtx.lineWidth = 3;
    sCtx.fillStyle = "rgba(0, 243, 255, 0.15)";
    sCtx.beginPath();
    // Beautiful chevron spaceship pointing up
    sCtx.moveTo(0, -20);
    sCtx.lineTo(18, 16);
    sCtx.lineTo(6, 10);
    sCtx.lineTo(-6, 10);
    sCtx.lineTo(-18, 16);
    sCtx.closePath();
    sCtx.fill();
    sCtx.stroke();
    sCtx.restore();

    // --- SPRITE 2: Energy Core (Cell 1: x=64, y=0) ---
    sCtx.save();
    sCtx.translate(size + half, half);
    sCtx.shadowBlur = 15;
    sCtx.shadowColor = "#00f3ff";
    sCtx.strokeStyle = "#00f3ff";
    sCtx.lineWidth = 3;
    sCtx.fillStyle = "rgba(255, 255, 255, 0.4)";
    // 4-pointed star
    sCtx.beginPath();
    sCtx.moveTo(0, -18);
    sCtx.lineTo(5, -5);
    sCtx.lineTo(18, 0);
    sCtx.lineTo(5, 5);
    sCtx.lineTo(0, 18);
    sCtx.lineTo(-5, 5);
    sCtx.lineTo(-18, 0);
    sCtx.lineTo(-5, -5);
    sCtx.closePath();
    sCtx.fill();
    sCtx.stroke();
    sCtx.restore();

    // --- SPRITE 3: Obstacle Triangle (Cell 2: x=128, y=0) ---
    sCtx.save();
    sCtx.translate(size * 2 + half, half);
    sCtx.shadowBlur = 15;
    sCtx.shadowColor = "#ff0055";
    sCtx.strokeStyle = "#ff0055";
    sCtx.lineWidth = 3.5;
    sCtx.fillStyle = "rgba(255, 0, 85, 0.1)";
    sCtx.beginPath();
    sCtx.moveTo(0, -18);
    sCtx.lineTo(16, 14);
    sCtx.lineTo(-16, 14);
    sCtx.closePath();
    sCtx.fill();
    sCtx.stroke();
    sCtx.restore();

    // --- SPRITE 4: Obstacle Square (Cell 3: x=192, y=0) ---
    sCtx.save();
    sCtx.translate(size * 3 + half, half);
    sCtx.shadowBlur = 15;
    sCtx.shadowColor = "#ff0055";
    sCtx.strokeStyle = "#ff0055";
    sCtx.lineWidth = 3.5;
    sCtx.fillStyle = "rgba(255, 0, 85, 0.1)";
    sCtx.beginPath();
    sCtx.rect(-15, -15, 30, 30);
    sCtx.fill();
    sCtx.stroke();
    sCtx.restore();

    // --- SPRITE 5: Obstacle Hexagon (Cell 4: x=256, y=0) ---
    sCtx.save();
    sCtx.translate(size * 4 + half, half);
    sCtx.shadowBlur = 15;
    sCtx.shadowColor = "#ff0055";
    sCtx.strokeStyle = "#ff0055";
    sCtx.lineWidth = 3.5;
    sCtx.fillStyle = "rgba(255, 0, 85, 0.1)";
    sCtx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i;
      const x = Math.cos(angle) * 16;
      const y = Math.sin(angle) * 16;
      if (i === 0) sCtx.moveTo(x, y);
      else sCtx.lineTo(x, y);
    }
    sCtx.closePath();
    sCtx.fill();
    sCtx.stroke();
    sCtx.restore();

    // --- SPRITES 6: Particles (Cyan, Red, Gold) (Cell 5: x=320, y=0) ---
    // Cyan Core particle
    sCtx.save();
    sCtx.shadowBlur = 8;
    sCtx.shadowColor = "#00f3ff";
    sCtx.fillStyle = "#00f3ff";
    sCtx.beginPath();
    sCtx.arc(320 + 8, 8, 4, 0, Math.PI * 2);
    sCtx.fill();
    sCtx.restore();

    // Red Obstacle particle
    sCtx.save();
    sCtx.shadowBlur = 8;
    sCtx.shadowColor = "#ff0055";
    sCtx.fillStyle = "#ff0055";
    sCtx.beginPath();
    sCtx.arc(320 + 24, 8, 4, 0, Math.PI * 2);
    sCtx.fill();
    sCtx.restore();

    // Golden EMP particle
    sCtx.save();
    sCtx.shadowBlur = 8;
    sCtx.shadowColor = "#ffaa00";
    sCtx.fillStyle = "#ffaa00";
    sCtx.beginPath();
    sCtx.arc(320 + 40, 8, 4, 0, Math.PI * 2);
    sCtx.fill();
    sCtx.restore();
  }

  /**
   * Resizes the canvas to match client viewport with high DPI support
   */
  resize() {
    const parent = this.canvas.parentElement;
    this.width = parent.clientWidth;
    this.height = parent.clientHeight;

    // Match device pixel ratio
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;

    this.ctx.scale(this.dpr, this.dpr);
    
    // Style dimensions
    this.canvas.style.width = this.width + "px";
    this.canvas.style.height = this.height + "px";
  }

  /**
   * Main render loop
   */
  render(game, input, trackingData) {
    const ctx = this.ctx;
    
    // 1. Clear screen
    ctx.clearRect(0, 0, this.width, this.height);

    // 2. Draw Scrolling Grid background
    this.renderBackground(game.speedMultiplier);

    // 3. Render Shards (Energy Cores)
    game.corePool.forEach((c) => {
      if (!c.active) return;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.pulse);
      const scale = c.size / 15;
      ctx.scale(scale, scale);
      
      // Stamp energy core from cell 1
      ctx.drawImage(
        this.spriteCanvas,
        this.spriteSize, 0, this.spriteSize, this.spriteSize,
        -this.spriteSize / 2, -this.spriteSize / 2, this.spriteSize, this.spriteSize
      );
      ctx.restore();
    });

    // 4. Render Obstacles
    game.obstaclePool.forEach((o) => {
      if (!o.active) return;
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.rotation);
      
      // Scale sprite based on obstacle size
      const scale = (o.size * 2) / this.spriteSize;
      ctx.scale(scale, scale);

      // Determine sprite cell (Cell 2: Triangle, Cell 3: Square, Cell 4: Hexagon)
      const sx = this.spriteSize * (2 + o.type);
      ctx.drawImage(
        this.spriteCanvas,
        sx, 0, this.spriteSize, this.spriteSize,
        -this.spriteSize / 2, -this.spriteSize / 2, this.spriteSize, this.spriteSize
      );
      ctx.restore();
    });

    // 5. Render EMP Shockwave Pulse
    if (game.player.isEmpActive) {
      ctx.save();
      if (this.quality !== "LOW") {
        ctx.shadowBlur = 20;
        ctx.shadowColor = "#ffaa00";
      }
      ctx.strokeStyle = `rgba(255, 170, 0, ${1 - game.player.empPulseRadius / game.player.empPulseMaxRadius})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(game.player.x, game.player.y, game.player.empPulseRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Render Particles
    game.particlePool.forEach((p) => {
      if (!p.active) return;
      
      ctx.save();
      ctx.globalAlpha = p.life / p.maxLife;

      // Select sprite index based on color
      let sx = 320; // Default cyan
      if (p.color === "#ff0055") sx = 336; // Red
      else if (p.color === "#ffaa00") sx = 352; // Orange

      const scale = p.size / 6;
      ctx.translate(p.x, p.y);
      ctx.scale(scale, scale);

      ctx.drawImage(
        this.spriteCanvas,
        sx, 0, 16, 16,
        -8, -8, 16, 16
      );
      ctx.restore();
    });

    // 7. Render Player Ship
    if (input.isActive) {
      ctx.save();
      ctx.translate(game.player.x, game.player.y);
      
      // Dynamic tilting (rotation) based on horizontal velocity
      const tilt = Math.max(-0.45, Math.min(0.45, input.vx * 0.03));
      ctx.rotate(tilt);

      // Pulse scaling slightly
      const pulseScale = 1.0 + Math.sin(game.player.pulseTime) * 0.05;
      ctx.scale(pulseScale, pulseScale);

      // Stamp ship from cell 0
      ctx.drawImage(
        this.spriteCanvas,
        0, 0, this.spriteSize, this.spriteSize,
        -this.spriteSize / 2, -this.spriteSize / 2, this.spriteSize, this.spriteSize
      );
      ctx.restore();
    }

    // 8. Render Fingertip Indicator (Target cursor)
    if (input.isActive && game.state === "PLAYING") {
      ctx.save();
      ctx.strokeStyle = "rgba(0, 243, 255, 0.4)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(input.x, input.y, 14, 0, Math.PI * 2);
      ctx.stroke();

      // Smaller inner dot
      ctx.fillStyle = input.isPinching ? "#ffaa00" : "#00f3ff";
      ctx.beginPath();
      ctx.arc(input.x, input.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. Render Floating Texts
    game.floatTextPool.forEach((f) => {
      if (!f.active) return;
      ctx.save();
      ctx.globalAlpha = f.life / f.maxLife;
      ctx.fillStyle = f.color;
      ctx.font = "bold 13px 'Share Tech Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    });

    // 10. Update Mini webcam preview (landmarks outline)
    this.renderPreview(trackingData);
  }

  /**
   * Draws a retro moving matrix grid pattern in the background
   */
  renderBackground(speedMultiplier) {
    const ctx = this.ctx;
    
    // Increment scroll
    this.bgOffset += 0.8 * speedMultiplier;
    if (this.bgOffset >= 40) this.bgOffset = 0;

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.02)";
    ctx.lineWidth = 1;

    // Draw horizontal grid lines moving down
    for (let y = this.bgOffset; y < this.height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    // Draw vertical grid lines static
    for (let x = 0; x < this.width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }

    // Draw calibration overlay frame if calibrating
    ctx.restore();
  }

  /**
   * Draws the hand outline skeleton in the small bottom-right preview window
   */
  renderPreview(trackingData) {
    const ctx = this.pCtx;
    const w = this.previewCanvas.width;
    const h = this.previewCanvas.height;

    // Clear preview
    ctx.fillStyle = "#0c0d14";
    ctx.fillRect(0, 0, w, h);

    // If tracker detected hand landmarks, sketch it!
    if (trackingData && trackingData.detected && trackingData.rawLandmarks) {
      const landmarks = trackingData.rawLandmarks;

      ctx.strokeStyle = "rgba(0, 243, 255, 0.6)";
      ctx.fillStyle = "rgba(57, 255, 20, 0.9)";
      ctx.lineWidth = 1.5;

      // Draw skeleton connecting paths
      const connections = [
        [0, 1, 2, 3, 4], // Thumb
        [0, 5, 6, 7, 8], // Index
        [9, 10, 11, 12], // Middle
        [13, 14, 15, 16], // Ring
        [0, 17, 18, 19, 20], // Pinky
        [5, 9, 13, 17] // Palm bridge
      ];

      connections.forEach((path) => {
        ctx.beginPath();
        path.forEach((idx, i) => {
          const pt = landmarks[idx];
          // Coordinates in MediaPipe are 0..1, map to preview dimensions.
          // In index.html, the preview canvas has scaleX(-1) to mirror it.
          // Since it's mirrored in CSS, we draw standard coordinates.
          const x = pt.x * w;
          const y = pt.y * h;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      });

      // Highlight fingertips (Thumb 4, Index 8, Middle 12, Ring 16, Pinky 20)
      [4, 8, 12, 16, 20].forEach((idx) => {
        const pt = landmarks[idx];
        ctx.beginPath();
        // Highlight index fingertip in cyan
        if (idx === 8) {
          ctx.fillStyle = "#00f3ff";
          ctx.arc(pt.x * w, pt.y * h, 3.5, 0, Math.PI * 2);
        } else {
          ctx.fillStyle = "rgba(57, 255, 20, 0.9)";
          ctx.arc(pt.x * w, pt.y * h, 2, 0, Math.PI * 2);
        }
        ctx.fill();
      });
    } else {
      // Draw a friendly guide message in the mini-canvas
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.font = "9px Arial";
      ctx.textAlign = "center";
      ctx.fillText("NO HAND DETECTED", w / 2, h / 2 + 3);
    }
  }

  /**
   * Quality settings updater.
   * Disables visual elements if low setting.
   */
  setQuality(level) {
    this.quality = level;
    if (level === "LOW") {
      this.dpr = 1.0; // Downscale rendering output resolution for speed
    } else {
      this.dpr = Math.min(window.devicePixelRatio || 1.0, 2.0);
    }
    this.resize();
  }
}

export default CanvasRenderer;
