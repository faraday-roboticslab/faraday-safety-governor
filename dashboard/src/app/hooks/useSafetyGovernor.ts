// hooks/useSafetyGovernor.ts
// Hook React qui intègre le Safety Governor (GPT-5) + ROS2 Addon (Claude)

import { useState, useEffect, useRef } from 'react';

// ═══════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════

interface GovernorStatus {
  scale: number;
  mode: 'NOMINAL' | 'WARNING' | 'STOP';
  tiltDeg: number;
  slamQuality: number;
  obstacleDist: number;
}

interface SafetyEvent {
  id: string;
  timestamp: number;
  type: 'CRITICAL' | 'WARNING' | 'INFO';
  message: string;
  data?: Record<string, number>;
}

// ═══════════════════════════════════════════════════════════════
// SAFETY GOVERNOR CLASS (from GPT-5)
// ═══════════════════════════════════════════════════════════════

class SafetyGovernor {
  private config: {
    tiltWarnDeg: number;
    tiltStopDeg: number;
    minObstacleDist: number;
    slamWarn: number;
    slamStop: number;
  };

  private state: {
    tiltDeg: number;
    slamQuality: number;
    obstacleDist: number;
    scale: number;
    mode: 'NOMINAL' | 'WARNING' | 'STOP';
  };

  constructor(config = {}) {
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

  updateSensors({ tiltDeg, slamQuality, obstacleDist }: {
    tiltDeg: number;
    slamQuality: number;
    obstacleDist: number;
  }) {
    this.state.tiltDeg = tiltDeg;
    this.state.slamQuality = slamQuality;
    this.state.obstacleDist = obstacleDist;
    this.computeScale();
  }

  private computeScale() {
    let scale = 1.0;
    let mode: 'NOMINAL' | 'WARNING' | 'STOP' = 'NOMINAL';

    // Tilt constraint
    if (this.state.tiltDeg >= this.config.tiltStopDeg) {
      scale = 0.0;
      mode = 'STOP';
    } else if (this.state.tiltDeg > this.config.tiltWarnDeg) {
      const t = (this.config.tiltStopDeg - this.state.tiltDeg) /
                (this.config.tiltStopDeg - this.config.tiltWarnDeg);
      scale *= t;
      mode = 'WARNING';
    }

    // SLAM quality
    if (this.state.slamQuality < this.config.slamStop) {
      scale = Math.min(scale, 0.3);
      mode = 'WARNING';
    } else if (this.state.slamQuality < this.config.slamWarn) {
      scale *= this.state.slamQuality;
      mode = 'WARNING';
    }

    // Obstacle proximity
    if (this.state.obstacleDist < this.config.minObstacleDist) {
      scale = Math.min(scale, 0.2);
      mode = 'WARNING';
    }

    this.state.scale = Math.max(0, Math.min(scale, 1));
    this.state.mode = mode;
  }

  getStatus(): GovernorStatus {
    return {
      scale: this.state.scale,
      mode: this.state.mode,
      tiltDeg: this.state.tiltDeg,
      slamQuality: this.state.slamQuality,
      obstacleDist: this.state.obstacleDist
    };
  }
}

// ═══════════════════════════════════════════════════════════════
// ROS2 CONNECTOR (from Claude)
// ═══════════════════════════════════════════════════════════════

class ROS2Connector {
  private ws: WebSocket | null = null;
  private connected = false;
  private subscribers = new Map<string, (msg: any) => void>();
  private shouldReconnect = true;

  connect(ip: string, port: number, onConnected?: () => void, onError?: (error: Event) => void) {
    const url = `ws://${ip}:${port}`;
    console.log(`[ROS2] Connecting to ${url}...`);

    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      console.log('[ROS2] ✅ Connected');
      this.connected = true;
      if (onConnected) onConnected();
    };

    this.ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.op === 'publish' && data.topic) {
        const callback = this.subscribers.get(data.topic);
        if (callback) callback(data.msg);
      }
    };

    this.ws.onerror = (error) => {
      console.error('[ROS2] Error:', error);
      if (onError) onError(error);
    };

    this.ws.onclose = () => {
      console.log('[ROS2] Disconnected');
      this.connected = false;
      if (this.shouldReconnect) {
        setTimeout(() => this.connect(ip, port, onConnected, onError), 3000);
      }
    };
  }

  subscribe(topic: string, messageType: string, callback: (msg: any) => void) {
    this.send({
      op: 'subscribe',
      topic: topic,
      type: messageType
    });
    this.subscribers.set(topic, callback);
  }

  private send(message: any) {
    if (this.connected && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  disconnect() {
    this.shouldReconnect = false;
    this.ws?.close();
  }

  isConnected() {
    return this.connected;
  }
}

// ═══════════════════════════════════════════════════════════════
// REACT HOOK
// ═══════════════════════════════════════════════════════════════

export function useSafetyGovernor(updateInterval: number = 500) {
  // Configuration (peut être passé en props plus tard)
  const ROS2_ENABLED = false; // Change to TRUE pour connecter au robot
  const ROBOT_IP = 'localhost';
  const ROBOT_PORT = 9090;

  // ─────────────────────────────────────────────────────────
  // TOUS LES HOOKS DOIVENT ÊTRE APPELÉS EN PREMIER
  // (règle React : même ordre à chaque render)
  // ─────────────────────────────────────────────────────────
  const [status, setStatus] = useState<GovernorStatus>({
    scale: 1.0,
    mode: 'NOMINAL',
    tiltDeg: 0,
    slamQuality: 1.0,
    obstacleDist: 5.0
  });

  const [events, setEvents] = useState<SafetyEvent[]>([]);
  const [isROS2Connected, setIsROS2Connected] = useState(false);

  const governorRef = useRef<SafetyGovernor | null>(null);
  const ros2Ref = useRef<ROS2Connector | null>(null);
  const eventCounterRef = useRef(0);

  useEffect(() => {
    // Initialiser le governor
    governorRef.current = new SafetyGovernor();

    // Fonction pour logger les événements
    const logEvent = (type: 'CRITICAL' | 'WARNING' | 'INFO', message: string, data?: Record<string, number>) => {
      const event: SafetyEvent = {
        id: `evt-${Date.now()}-${eventCounterRef.current++}`,
        timestamp: Date.now(),
        type,
        message,
        data
      };

      setEvents(prev => [event, ...prev].slice(0, 50)); // Keep last 50 events
    };

    // Fonction pour check les événements
    const checkEvents = (currentStatus: GovernorStatus) => {
      if (currentStatus.mode === 'STOP') {
        logEvent('CRITICAL', 'Emergency stop activated', {
          tilt: currentStatus.tiltDeg,
          scale: currentStatus.scale
        });
      } else if (currentStatus.mode === 'WARNING') {
        if (currentStatus.tiltDeg > 12) {
          logEvent('WARNING', `High tilt detected: ${currentStatus.tiltDeg.toFixed(1)}°`, {
            tilt: currentStatus.tiltDeg
          });
        }
        if (currentStatus.obstacleDist < 0.8) {
          logEvent('WARNING', `Obstacle near: ${currentStatus.obstacleDist.toFixed(2)}m`, {
            distance: currentStatus.obstacleDist
          });
        }
        if (currentStatus.slamQuality < 0.5) {
          logEvent('INFO', `SLAM quality degraded: ${Math.round(currentStatus.slamQuality * 100)}%`, {
            quality: currentStatus.slamQuality
          });
        }
      }
    };

    if (ROS2_ENABLED) {
      // MODE PRODUCTION - Connecter au robot réel
      console.log('[Faraday] Starting in PRODUCTION mode - connecting to robot...');

      ros2Ref.current = new ROS2Connector();
      const sensorData = {
        tiltDeg: 0,
        slamQuality: 1.0,
        obstacleDist: 5.0
      };

      ros2Ref.current.connect(
        ROBOT_IP,
        ROBOT_PORT,
        () => {
          setIsROS2Connected(true);
          logEvent('INFO', `Connected to robot at ${ROBOT_IP}:${ROBOT_PORT}`);

          // Subscribe aux topics
          ros2Ref.current!.subscribe('/imu/data', 'sensor_msgs/Imu', (msg: any) => {
            const q = msg.orientation;
            const euler = quaternionToEuler(q.x, q.y, q.z, q.w);
            sensorData.tiltDeg = Math.max(
              Math.abs(euler.roll * 180 / Math.PI),
              Math.abs(euler.pitch * 180 / Math.PI)
            );
          });

          ros2Ref.current!.subscribe('/odom', 'nav_msgs/Odometry', (msg: any) => {
            const cov = msg.pose.covariance;
            const uncertainty = cov[0] + cov[7] + cov[14];
            sensorData.slamQuality = Math.max(0, 1 - (uncertainty / 0.5));
          });

          ros2Ref.current!.subscribe('/scan', 'sensor_msgs/LaserScan', (msg: any) => {
            let minDist = 999.0;
            for (let i = 0; i < msg.ranges.length; i++) {
              const r = msg.ranges[i];
              if (r >= msg.range_min && r <= msg.range_max) {
                minDist = Math.min(minDist, r);
              }
            }
            sensorData.obstacleDist = minDist;
          });
        },
        (error) => {
          console.error('[Faraday] Connection failed:', error);
          logEvent('CRITICAL', 'Failed to connect to robot');
        }
      );

      // Update loop avec vraies données
      const interval = setInterval(() => {
        if (governorRef.current) {
          governorRef.current.updateSensors(sensorData);
          const newStatus = governorRef.current.getStatus();
          setStatus(newStatus);
          checkEvents(newStatus);
        }
      }, updateInterval);

      return () => {
        clearInterval(interval);
        ros2Ref.current?.disconnect();
      };

    } else {
      // MODE DEMO - Simulation
      console.log('[Faraday] Starting in DEMO mode with simulated sensors');

      const interval = setInterval(() => {
        if (governorRef.current) {
          // Générer données simulées
          const simulatedSensors = {
            tiltDeg: 3 + Math.random() * 6,
            slamQuality: 0.4 + Math.random() * 0.6,
            obstacleDist: 0.5 + Math.random() * 2.0
          };

          governorRef.current.updateSensors(simulatedSensors);
          const newStatus = governorRef.current.getStatus();
          setStatus(newStatus);
          checkEvents(newStatus);
        }
      }, updateInterval);

      return () => clearInterval(interval);
    }
  }, [updateInterval, ROS2_ENABLED, ROBOT_IP, ROBOT_PORT]);

  return {
    status,
    events,
    isROS2Connected
  };
}

// Helper: Quaternion to Euler
function quaternionToEuler(x: number, y: number, z: number, w: number) {
  const sinr_cosp = 2.0 * (w * x + y * z);
  const cosr_cosp = 1.0 - 2.0 * (x * x + y * y);
  const roll = Math.atan2(sinr_cosp, cosr_cosp);

  const sinp = 2.0 * (w * y - z * x);
  const pitch = Math.abs(sinp) >= 1 
    ? Math.sign(sinp) * Math.PI / 2 
    : Math.asin(sinp);

  return { roll, pitch };
}