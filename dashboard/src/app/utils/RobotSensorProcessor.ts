// ═══════════════════════════════════════════════════════════════
// FARADAY ROBOT SENSOR PROCESSOR
// ═══════════════════════════════════════════════════════════════
// Convertit les données ROS2 du robot en format SafetyGovernor
// Topics: /imu/data, /odom, /scan
// ═══════════════════════════════════════════════════════════════

import { ROS2Connector } from './ROS2Connector';
import { SafetyGovernor, type SensorData } from './SafetyGovernor';

interface Quaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}

interface EulerAngles {
  roll: number;
  pitch: number;
  yaw: number;
}

export class RobotSensorProcessor {
  private governor: SafetyGovernor;
  private ros: ROS2Connector;
  private sensorData: SensorData;
  private updateInterval: NodeJS.Timeout | null = null;

  constructor(governor: SafetyGovernor) {
    this.governor = governor;
    this.ros = new ROS2Connector();
    this.sensorData = {
      tiltDeg: 0,
      slamQuality: 1.0,
      obstacleDist: 5.0
    };
  }

  start(robotIP: string, robotPort: number): void {
    this.ros.connect(robotIP, robotPort);

    // Attendre la connexion puis setup les subscriptions
    setTimeout(() => {
      if (this.ros.connected) {
        this.setupSubscriptions();
      }
    }, 1000);
  }

  private setupSubscriptions(): void {
    // ─────────────────────────────────────────────────────────
    // 1. IMU pour le tilt
    // ─────────────────────────────────────────────────────────
    this.ros.subscribe('/imu/data', 'sensor_msgs/Imu', (msg: any) => {
      // Convertir quaternion en angles euler
      const q: Quaternion = msg.orientation;
      const euler = this.quaternionToEuler(q.x, q.y, q.z, q.w);
      
      // Prendre le max entre roll et pitch
      this.sensorData.tiltDeg = Math.max(
        Math.abs(euler.roll * 180 / Math.PI),
        Math.abs(euler.pitch * 180 / Math.PI)
      );
    });

    // ─────────────────────────────────────────────────────────
    // 2. Odometry pour SLAM quality
    // ─────────────────────────────────────────────────────────
    this.ros.subscribe('/odom', 'nav_msgs/Odometry', (msg: any) => {
      // Lire la covariance de position
      const cov: number[] = msg.pose.covariance;
      
      // Somme des variances x, y, z (indices 0, 7, 14)
      const uncertainty = cov[0] + cov[7] + cov[14];
      
      // Convertir en quality (plus l'incertitude est haute, moins c'est bon)
      // Formule simple : quality = 1 - (uncertainty / seuil)
      this.sensorData.slamQuality = Math.max(0, 1 - (uncertainty / 0.5));
    });

    // ─────────────────────────────────────────────────────────
    // 3. Laser scan pour obstacle distance
    // ─────────────────────────────────────────────────────────
    this.ros.subscribe('/scan', 'sensor_msgs/LaserScan', (msg: any) => {
      // Trouver la distance minimale valide
      let minDist = 999.0;
      
      for (let i = 0; i < msg.ranges.length; i++) {
        const range = msg.ranges[i];
        
        // Ignorer les valeurs invalides
        if (range >= msg.range_min && range <= msg.range_max) {
          minDist = Math.min(minDist, range);
        }
      }
      
      this.sensorData.obstacleDist = minDist;
    });

    // ─────────────────────────────────────────────────────────
    // 4. Update le governor à 10 Hz
    // ─────────────────────────────────────────────────────────
    this.updateInterval = setInterval(() => {
      this.governor.updateSensors(this.sensorData);
      
      console.log('[ROS2] Sensors:', {
        tilt: this.sensorData.tiltDeg.toFixed(1) + '°',
        slam: Math.round(this.sensorData.slamQuality * 100) + '%',
        obstacle: this.sensorData.obstacleDist.toFixed(2) + 'm'
      });
    }, 100);
  }

  // Helper: Convertir quaternion en euler
  private quaternionToEuler(x: number, y: number, z: number, w: number): EulerAngles {
    // Roll (rotation autour de X)
    const sinr_cosp = 2.0 * (w * x + y * z);
    const cosr_cosp = 1.0 - 2.0 * (x * x + y * y);
    const roll = Math.atan2(sinr_cosp, cosr_cosp);

    // Pitch (rotation autour de Y)
    const sinp = 2.0 * (w * y - z * x);
    const pitch = Math.abs(sinp) >= 1 
      ? Math.sign(sinp) * Math.PI / 2 
      : Math.asin(sinp);

    // Yaw (rotation autour de Z)
    const siny_cosp = 2.0 * (w * z + x * y);
    const cosy_cosp = 1.0 - 2.0 * (y * y + z * z);
    const yaw = Math.atan2(siny_cosp, cosy_cosp);

    return { roll, pitch, yaw };
  }

  stop(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
    this.ros.disconnect();
  }

  isConnected(): boolean {
    return this.ros.connected;
  }

  getSensorData(): SensorData {
    return { ...this.sensorData };
  }
}
