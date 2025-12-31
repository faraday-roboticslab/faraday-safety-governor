// SafetyGovernor.ts
// Code GPT-5 - Safety Governor avec configuration avancée
// Faraday Robotics – European Sovereign Tactical AI

export interface SafetyGovernorConfig {
  tiltWarnDeg: number;
  tiltStopDeg: number;
  minObstacleDist: number;
  slamWarn: number;
  slamStop: number;
}

export interface SensorData {
  tiltDeg: number;
  slamQuality: number;
  obstacleDist: number;
}

export interface SafetyStatus {
  scale: number;
  mode: 'NOMINAL' | 'WARNING' | 'STOP';
  tiltDeg: number;
  slamQuality: number;
  obstacleDist: number;
}

export class SafetyGovernor {
  private config: SafetyGovernorConfig;
  private state: SafetyStatus;

  constructor(config: Partial<SafetyGovernorConfig> = {}) {
    this.config = {
      tiltWarnDeg: 8,
      tiltStopDeg: 15,
      minObstacleDist: 0.6,
      slamWarn: 0.6,
      slamStop: 0.3,
      ...config
    };

    this.state = {
      tiltDeg: 0,
      slamQuality: 1.0,
      obstacleDist: 5.0,
      scale: 1.0,
      mode: 'NOMINAL'
    };
  }

  updateSensors({ tiltDeg, slamQuality, obstacleDist }: SensorData): void {
    this.state.tiltDeg = tiltDeg;
    this.state.slamQuality = slamQuality;
    this.state.obstacleDist = obstacleDist;
    this.computeScale();
  }

  private computeScale(): void {
    let scale = 1.0;
    let mode: 'NOMINAL' | 'WARNING' | 'STOP' = 'NOMINAL';

    // Tilt
    if (this.state.tiltDeg >= this.config.tiltStopDeg) {
      scale = 0.0;
      mode = 'STOP';
    } else if (this.state.tiltDeg > this.config.tiltWarnDeg) {
      const t = (this.config.tiltStopDeg - this.state.tiltDeg) /
                (this.config.tiltStopDeg - this.config.tiltWarnDeg);
      scale *= t;
      mode = 'WARNING';
    }

    // SLAM
    if (this.state.slamQuality < this.config.slamStop) {
      scale = Math.min(scale, 0.3);
      mode = 'WARNING';
    } else if (this.state.slamQuality < this.config.slamWarn) {
      scale *= this.state.slamQuality;
      mode = 'WARNING';
    }

    // Obstacle
    if (this.state.obstacleDist < this.config.minObstacleDist) {
      scale = Math.min(scale, 0.2);
      mode = 'WARNING';
    }

    this.state.scale = Math.max(0, Math.min(scale, 1));
    this.state.mode = mode;
  }

  getStatus(): SafetyStatus {
    return {
      scale: this.state.scale,
      mode: this.state.mode,
      tiltDeg: this.state.tiltDeg,
      slamQuality: this.state.slamQuality,
      obstacleDist: this.state.obstacleDist
    };
  }

  getConfig(): SafetyGovernorConfig {
    return { ...this.config };
  }

  updateConfig(newConfig: Partial<SafetyGovernorConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.computeScale(); // Recalcule avec les nouveaux seuils
  }
}

// Simulateur de capteurs pour démo
export function generateSensorData(): SensorData {
  return {
    tiltDeg: 3 + Math.random() * 6,
    slamQuality: 0.4 + Math.random() * 0.6,
    obstacleDist: 0.5 + Math.random() * 2.0
  };
}
