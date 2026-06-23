/**
 * Nova Glide - Game Logic Engine
 * Implements the state machine, player mechanics, collision math, and full object pooling
 * for obstacles, collectibles, particles, and floating text.
 */

import { audio } from "./audio.js";

// --- Entity Class Definitions using Pre-allocated Objects ---

class Player {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.radius = 16;
    
    // Physical responsiveness
    this.inertia = 0.22; // Speed of matching fingertip coordinates
    
    // Stats
    this.shield = 100;
    this.maxShield = 100;
    this.empCharge = 1.0; // 0.0 to 1.0
    this.empCooldown = false;
    this.empPulseRadius = 0;
    this.empPulseMaxRadius = 320;
    this.isEmpActive = false;
    
    // Visual glow pulse
    this.pulseTime = 0;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.shield = this.maxShield;
    this.empCharge = 1.0;
    this.empCooldown = false;
    this.isEmpActive = false;
    this.empPulseRadius = 0;
  }

  update(targetX, targetY, isPinchTriggered) {
    // Smooth transition towards fingertip coordinates
    this.x += (targetX - this.x) * this.inertia;
    this.y += (targetY - this.y) * this.inertia;

    // EMP Shockwave triggers
    if (isPinchTriggered && this.empCharge >= 1.0 && !this.isEmpActive) {
      this.isEmpActive = true;
      this.empPulseRadius = 0;
      this.empCharge = 0.0;
      audio.playPinch();
    }

    if (this.isEmpActive) {
      this.empPulseRadius += 16; // Expand pulse outward
      if (this.empPulseRadius >= this.empPulseMaxRadius) {
        this.isEmpActive = false;
        this.empPulseRadius = 0;
      }
    } else if (this.empCharge < 1.0) {
      this.empCharge += 0.003; // Slowly recharge EMP over ~5 seconds
      if (this.empCharge >= 1.0) {
        this.empCharge = 1.0;
      }
    }

    this.pulseTime += 0.08;
  }
}

class Obstacle {
  constructor() {
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.size = 0;
    this.type = 0; // 0: Triangle, 1: Square, 2: Hexagon
    this.rotation = 0;
    this.rotSpeed = 0;
    this.pulse = 0;
  }

  spawn(x, y, vx, vy, size, type) {
    this.active = true;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.size = size;
    this.type = type;
    this.rotation = Math.random() * Math.PI * 2;
    this.rotSpeed = (Math.random() - 0.5) * 0.06;
  }

  update(speedMultiplier) {
    this.x += this.vx * speedMultiplier;
    this.y += this.vy * speedMultiplier;
    this.rotation += this.rotSpeed;
    this.pulse += 0.05;
  }
}

class EnergyCore {
  constructor() {
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.size = 0;
    this.pulse = 0;
  }

  spawn(x, y, vx, vy, size) {
    this.active = true;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.size = size;
    this.pulse = Math.random() * Math.PI;
  }

  update(speedMultiplier) {
    this.x += this.vx * speedMultiplier;
    this.y += this.vy * speedMultiplier;
    this.pulse += 0.1;
  }
}

class Particle {
  constructor() {
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.color = "";
    this.life = 0;
    this.maxLife = 0;
    this.size = 0;
  }

  spawn(x, y, vx, vy, color, maxLife, size) {
    this.active = true;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.maxLife = maxLife;
    this.life = maxLife;
    this.size = size;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.life--;
    if (this.life <= 0) {
      this.active = false;
    }
  }
}

class FloatingText {
  constructor() {
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.vy = 0;
    this.text = "";
    this.color = "";
    this.life = 0;
    this.maxLife = 0;
  }

  spawn(x, y, text, color, maxLife = 40) {
    this.active = true;
    this.x = x;
    this.y = y;
    this.vy = -1.2;
    this.text = text;
    this.color = color;
    this.life = maxLife;
    this.maxLife = maxLife;
  }

  update() {
    this.y += this.vy;
    this.life--;
    if (this.life <= 0) {
      this.active = false;
    }
  }
}

// --- Main Game Class ---

export class GameEngine {
  constructor() {
    this.state = "START"; // START, CALIBRATION, PLAYING, PAUSED, GAMEOVER
    
    // Canvas dimensions (will be updated dynamically)
    this.width = 800;
    this.height = 600;

    // Entities
    this.player = new Player();

    // Object Pools (Zero garbage allocation inside loop)
    this.obstaclePool = Array.from({ length: 40 }, () => new Obstacle());
    this.corePool = Array.from({ length: 25 }, () => new EnergyCore());
    this.particlePool = Array.from({ length: 180 }, () => new Particle());
    this.floatTextPool = Array.from({ length: 15 }, () => new FloatingText());

    // Gameplay Stats
    this.score = 0;
    this.highScore = 0;
    this.level = 1;
    this.coresCollected = 0;
    this.multiplier = 1.0;
    this.difficultyTimer = 0;
    this.speedMultiplier = 1.0;

    // Spawning controls
    this.spawnTimerObstacle = 0;
    this.spawnIntervalObstacle = 90; // Frame interval
    this.spawnTimerCore = 0;
    this.spawnIntervalCore = 120;

    // Calibration variables
    this.calibrationProgress = 0;
    this.calibrationTarget = 100; // Frames required
    // Centered normalized calibration box
    this.calibrationBox = { xMin: 0.35, xMax: 0.65, yMin: 0.35, yMax: 0.65 };

    // Pause / Recovery
    this.handLostTimer = 0;
    this.handLostThreshold = 45; // Pause after ~750ms of no hand detected
  }

  /**
   * Reset game elements to initial state
   */
  startNewGame() {
    this.score = 0;
    this.level = 1;
    this.coresCollected = 0;
    this.multiplier = 1.0;
    this.difficultyTimer = 0;
    this.speedMultiplier = 1.05;
    this.spawnIntervalObstacle = 90;
    this.spawnIntervalCore = 120;
    this.spawnTimerObstacle = 0;
    this.spawnTimerCore = 0;

    // Clear object pools
    this.obstaclePool.forEach((o) => (o.active = false));
    this.corePool.forEach((c) => (c.active = false));
    this.particlePool.forEach((p) => (p.active = false));
    this.floatTextPool.forEach((f) => (f.active = false));

    // Reset player
    this.player.reset(this.width / 2, this.height * 0.7);

    // Save previous high score if any
    const saved = localStorage.getItem("novaglide_highscore");
    this.highScore = saved ? parseInt(saved, 10) : 0;

    this.state = "PLAYING";
  }

  /**
   * Trigger calibration mode
   */
  startCalibration() {
    this.calibrationProgress = 0;
    this.state = "CALIBRATION";
  }

  /**
   * Spawns a particle using the pre-allocated pool
   */
  createParticle(x, y, vx, vy, color, maxLife, size) {
    const p = this.particlePool.find((item) => !item.active);
    if (p) {
      p.spawn(x, y, vx, vy, color, maxLife, size);
    }
  }

  /**
   * Spawns a floating text popup
   */
  createFloatingText(x, y, text, color) {
    const f = this.floatTextPool.find((item) => !item.active);
    if (f) {
      f.spawn(x, y, text, color);
    }
  }

  /**
   * Main logic update cycle (called at 60 FPS)
   */
  update(inputData, trackingData) {
    // State machine updates
    switch (this.state) {
      case "CALIBRATION":
        this.updateCalibration(trackingData);
        break;
      case "PLAYING":
        this.updateGameplay(inputData, trackingData);
        break;
      case "PAUSED":
        this.updatePaused(trackingData);
        break;
    }

    // Always update visual effects (particles & text) even when paused
    this.particlePool.forEach((p) => {
      if (p.active) p.update();
    });
    this.floatTextPool.forEach((f) => {
      if (f.active) f.update();
    });
  }

  /**
   * Calibration step
   */
  updateCalibration(trackingData) {
    if (trackingData && trackingData.detected) {
      const x = trackingData.fingertip.x;
      const y = trackingData.fingertip.y;
      
      // Hand is inside target region
      if (x >= this.calibrationBox.xMin && x <= this.calibrationBox.xMax &&
          y >= this.calibrationBox.yMin && y <= this.calibrationBox.yMax) {
        this.calibrationProgress += 1;
        if (this.calibrationProgress >= this.calibrationTarget) {
          audio.playLevelUp();
          this.startNewGame();
        }
      } else {
        // Hand drifted out
        if (this.calibrationProgress > 0) this.calibrationProgress -= 1.5;
      }
    } else {
      if (this.calibrationProgress > 0) this.calibrationProgress -= 0.5;
    }
  }

  /**
   * Auto-resume check when in PAUSED state
   */
  updatePaused(trackingData) {
    if (trackingData && trackingData.detected) {
      // Re-initialize smoothed coordinates directly to hand position to avoid "snapping" lag
      this.handLostTimer = 0;
      this.state = "PLAYING";
    }
  }

  /**
   * Core gameplay state update
   */
  updateGameplay(inputData, trackingData) {
    // 1. Hand Presence / Auto-Pause Verification
    if (!trackingData || !trackingData.detected) {
      this.handLostTimer++;
      if (this.handLostTimer >= this.handLostThreshold) {
        this.state = "PAUSED";
        inputData.reset();
        return;
      }
    } else {
      this.handLostTimer = 0;
    }

    // 2. Update Player entity
    if (inputData.isActive) {
      this.player.update(inputData.x, inputData.y, inputData.justPinched);
      
      // Emit player engine sparks trail
      if (Math.random() < 0.6) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 2 + 1;
        this.createParticle(
          this.player.x, 
          this.player.y + 10, 
          Math.cos(angle) * 0.5, 
          speed, 
          "rgba(0, 243, 255, 0.4)", 
          20 + Math.random() * 15, 
          2 + Math.random() * 2
        );
      }
    }

    // 3. Difficulty scale
    this.difficultyTimer++;
    if (this.difficultyTimer % 180 === 0) { // Every 3 seconds
      this.speedMultiplier += 0.02;
    }

    // Decaying multiplier
    if (this.multiplier > 1.0) {
      this.multiplier -= 0.0006;
      if (this.multiplier < 1.0) this.multiplier = 1.0;
    }

    // 4. Update and Collision check obstacles
    this.obstaclePool.forEach((o) => {
      if (!o.active) return;
      
      o.update(this.speedMultiplier);

      // Offscreen deactivation
      if (o.y > this.height + o.size || o.x < -o.size || o.x > this.width + o.size) {
        o.active = false;
        return;
      }

      // Check collision with Player
      if (inputData.isActive) {
        const dx = o.x - this.player.x;
        const dy = o.y - this.player.y;
        const distance = Math.hypot(dx, dy);
        const colRadius = o.size * 0.7 + this.player.radius;

        if (distance < colRadius) {
          this.handlePlayerHit(o);
        }

        // Check collision with EMP Shockwave
        if (this.player.isEmpActive) {
          const empDist = Math.hypot(o.x - this.player.x, o.y - this.player.y);
          if (empDist < this.player.empPulseRadius + o.size) {
            this.handleObstacleDestroyed(o, true);
          }
        }
      }
    });

    // 5. Update and Collision check energy shards
    this.corePool.forEach((c) => {
      if (!c.active) return;
      
      c.update(this.speedMultiplier);

      // Offscreen check
      if (c.y > this.height + c.size) {
        c.active = false;
        return;
      }

      // Check collision with Player
      if (inputData.isActive) {
        const dx = c.x - this.player.x;
        const dy = c.y - this.player.y;
        const distance = Math.hypot(dx, dy);
        const colRadius = c.size + this.player.radius + 10; // slightly generous for coins

        if (distance < colRadius) {
          this.handleCollectCore(c);
        }
      }
    });

    // 6. Spawn Spiders / Obstacles & Collectibles
    this.spawnTimerObstacle++;
    if (this.spawnTimerObstacle >= this.spawnIntervalObstacle) {
      this.spawnTimerObstacle = 0;
      this.spawnObstacle();
    }

    this.spawnTimerCore++;
    if (this.spawnTimerCore >= this.spawnIntervalCore) {
      this.spawnTimerCore = 0;
      this.spawnEnergyCore();
    }
  }

  /**
   * Spawns an obstacle from the top boundary
   */
  spawnObstacle() {
    const size = Math.random() * 24 + 18; // Size of obstacle
    const x = Math.random() * (this.width - size * 2) + size;
    const y = -size;
    const vx = (Math.random() - 0.5) * 2;
    const vy = Math.random() * 3 + 2.5; // Base drift downward speed
    const type = Math.floor(Math.random() * 3); // Shape type

    const o = this.obstaclePool.find((item) => !item.active);
    if (o) {
      o.spawn(x, y, vx, vy, size, type);
    }
  }

  /**
   * Spawns a collectible neon shard
   */
  spawnEnergyCore() {
    const size = 12;
    const x = Math.random() * (this.width - size * 2) + size;
    const y = -size;
    const vx = (Math.random() - 0.5) * 1.5;
    const vy = Math.random() * 2 + 1.8;

    const c = this.corePool.find((item) => !item.active);
    if (c) {
      c.spawn(x, y, vx, vy, size);
    }
  }

  /**
   * Triggers player damage
   */
  handlePlayerHit(obstacle) {
    obstacle.active = false;
    audio.playHit();
    
    // Spawn debris particles
    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 6 + 2;
      this.createParticle(
        obstacle.x,
        obstacle.y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        "#ff0055", // Neon red particles
        25 + Math.random() * 20,
        2 + Math.random() * 3
      );
    }

    // Damage player shield
    const damage = 35;
    this.player.shield -= damage;

    // Score deduction or reset multiplier
    this.multiplier = 1.0;

    // Spawn floating text
    this.createFloatingText(this.player.x, this.player.y - 25, "SHIELD HIT! -35", "#ff0055");

    if (this.player.shield <= 0) {
      this.player.shield = 0;
      this.triggerGameOver();
    }
  }

  /**
   * Triggers core collectible pickup
   */
  handleCollectCore(core) {
    core.active = false;
    audio.playCollect();

    // Reward calculations
    this.coresCollected++;
    const points = Math.round(100 * this.multiplier);
    this.score += points;

    // High score save check
    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem("novaglide_highscore", this.highScore);
    }

    // Increment multiplier
    this.multiplier += 0.15;
    if (this.multiplier > 5.0) this.multiplier = 5.0; // Cap multiplier at 5x

    // Recover small shield
    this.player.shield = Math.min(this.player.maxShield, this.player.shield + 4);

    // Spawn particles
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 4 + 1.5;
      this.createParticle(
        core.x,
        core.y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        "#00f3ff", // Neon cyan particles
        15 + Math.random() * 15,
        1.5 + Math.random() * 2
      );
    }

    // Floating score popup
    this.createFloatingText(core.x, core.y - 15, `+${points}`, "#00f3ff");

    // Level up check (every 1000 points)
    const newLevel = Math.floor(this.score / 1500) + 1;
    if (newLevel > this.level) {
      this.triggerLevelUp(newLevel);
    }
  }

  /**
   * Destroys obstacle from EMP shockwave
   */
  handleObstacleDestroyed(obstacle, isEmp = false) {
    obstacle.active = false;
    
    // Reward points for EMP clears
    const points = Math.round(50 * this.multiplier);
    this.score += points;

    // Spawn debris particles
    for (let i = 0; i < 15; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 5 + 1;
      this.createParticle(
        obstacle.x,
        obstacle.y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        isEmp ? "#ffaa00" : "#ff0055", // Golden sparks for EMP
        20 + Math.random() * 15,
        1.5 + Math.random() * 2
      );
    }

    this.createFloatingText(obstacle.x, obstacle.y, `+${points}`, isEmp ? "#ffaa00" : "#ff0055");
  }

  /**
   * Level up progression
   */
  triggerLevelUp(newLevel) {
    this.level = newLevel;
    audio.playLevelUp();

    // Adjust gameplay difficulty configurations
    this.spawnIntervalObstacle = Math.max(45, 90 - (this.level * 6));
    this.spawnIntervalCore = Math.max(80, 120 - (this.level * 4));
    
    // Fully recharge shields upon leveling up
    this.player.shield = this.player.maxShield;

    this.createFloatingText(this.player.x, this.player.y - 45, `LEVEL UP! LEVEL ${this.level}`, "#39ff14");
  }

  /**
   * Handles player death
   */
  triggerGameOver() {
    this.state = "GAMEOVER";
    audio.stopDrone();
  }

  /**
   * Resizes internal coordinates mapping constraints
   */
  resize(width, height) {
    this.width = width;
    this.height = height;
    
    // Readjust player if out of bounds
    if (this.player.x > width) this.player.x = width / 2;
    if (this.player.y > height) this.player.y = height * 0.7;
  }
}

export const game = new GameEngine();
export default game;
