// faradaySafetyEngine.js
// OSS Lite – In-browser Safety State Simulator
// Faraday Robotics – European Sovereign Tactical AI

export class FaradaySafetyEngine {
  constructor() {
    this.state = {
      speedScale: 1.0,
      tiltDeg: 5.0,
      slamQuality: 0.9,
      nearestObstacleM: 2.0,
      mode: "Safety-First",
      timestamp: Date.now()
    };
  }

  // Simulate sensor evolution
  update() {
    // Simulate tilt (small variations)
    this.state.tiltDeg += this.random(-0.5, 0.5);
    this.state.tiltDeg = this.clamp(this.state.tiltDeg, 0, 18);

    // Simulate obstacle distance
    this.state.nearestObstacleM += this.random(-0.2, 0.2);
    this.state.nearestObstacleM = this.clamp(
      this.state.nearestObstacleM,
      0.5,
      3.0
    );

    // Simulate SLAM confidence
    this.state.slamQuality += this.random(-0.03, 0.03);
    this.state.slamQuality = this.clamp(this.state.slamQuality, 0.6, 1.0);

    // Compute speed scaling (OSS Lite logic)
    this.state.speedScale = this.computeSpeedScale();

    this.state.timestamp = Date.now();
  }

  computeSpeedScale() {
    let scale = 1.0;

    // Tilt safety
    if (this.state.tiltDeg > 15) return 0.0;
    if (this.state.tiltDeg > 10) {
      scale *= (15 - this.state.tiltDeg) / 5;
    }

    // Obstacle safety
    if (this.state.nearestObstacleM < 0.7) return 0.0;
    if (this.state.nearestObstacleM < 1.2) {
      scale *=
        (this.state.nearestObstacleM - 0.7) / (1.2 - 0.7);
    }

    // SLAM confidence
    if (this.state.slamQuality < 0.7) {
      scale *= 0.5;
    }

    return this.clamp(scale, 0, 1);
  }

  getState() {
    return { ...this.state };
  }

  // Utils
  random(min, max) {
    return Math.random() * (max - min) + min;
  }

  clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }
}
