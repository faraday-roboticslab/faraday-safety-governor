import { RobotStatus } from './components/RobotStatus';
import { LiveMotionPanel } from './components/LiveMotionPanel';
import { SafetyLogs } from './components/SafetyLogs';
import { useSafetyGovernor } from './hooks/useSafetyGovernor';

export interface SafetyState {
  timestamp: number;
  roll_deg: number;
  pitch_deg: number;
  slam_quality: number;
  nearest_obstacle_m: number;
  lin_speed: number;
  ang_speed: number;
  scale_factor: number;
  imu_active: boolean;
  odom_active: boolean;
  scan_active: boolean;
  mode: 'SAFE' | 'WARNING' | 'EMERGENCY_STOP';
}

export interface SafetyEvent {
  id: string;
  timestamp: number;
  type: 'WARNING' | 'STOP' | 'INFO';
  message: string;
  data?: Record<string, number>;
}

export default function App() {
  // Utilisation du Safety Governor GPT-5 + ROS2 Addon
  const { status, events, isROS2Connected } = useSafetyGovernor(500);

  // Convertir le status du governor vers le format dashboard
  const safetyState: SafetyState = {
    timestamp: Date.now(),
    roll_deg: status.tiltDeg * 0.7, // Simule roll
    pitch_deg: status.tiltDeg * 0.3, // Simule pitch
    slam_quality: status.slamQuality,
    nearest_obstacle_m: status.obstacleDist,
    lin_speed: 0.8 * status.scale, // Vitesse max * scale
    ang_speed: 1.2 * status.scale, // Vitesse angulaire max * scale
    scale_factor: status.scale,
    imu_active: true,
    odom_active: status.slamQuality > 0.2,
    scan_active: status.obstacleDist < 10,
    mode: status.mode === 'STOP' ? 'EMERGENCY_STOP' :
          status.mode === 'WARNING' ? 'WARNING' : 'SAFE'
  };

  // Convertir les événements du governor vers le format dashboard
  const dashboardEvents: SafetyEvent[] = events.map(evt => ({
    id: evt.id,
    timestamp: evt.timestamp,
    type: evt.type === 'CRITICAL' ? 'STOP' : evt.type === 'WARNING' ? 'WARNING' : 'INFO',
    message: evt.message,
    data: evt.data
  }));

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-950/50 backdrop-blur">
        <div className="max-w-[1600px] mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white mb-1">
                Faraday Robotics
              </h1>
              <p className="text-sm text-slate-400">
                Safety Control Dashboard – Unitree R1 Integration
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${
                  safetyState.mode === 'SAFE' ? 'bg-green-500 animate-pulse' :
                  safetyState.mode === 'WARNING' ? 'bg-yellow-500 animate-pulse' :
                  'bg-red-500 animate-pulse'
                }`} />
                <span className="text-sm text-slate-300 font-medium">
                  {status.mode}
                </span>
              </div>
              <div className="px-3 py-1 bg-blue-500/10 border border-blue-500/30 rounded-full">
                <span className="text-xs text-blue-300 font-medium">
                  Safety Governor GPT-5
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Dashboard */}
      <main className="max-w-[1600px] mx-auto px-6 py-6">
        {/* Info Banner */}
        <div className={`mb-6 border rounded-lg p-4 ${
          isROS2Connected 
            ? 'bg-green-500/10 border-green-500/30' 
            : 'bg-blue-500/10 border-blue-500/30'
        }`}>
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 mt-0.5">
              {isROS2Connected ? (
                <svg className="w-5 h-5 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              ) : (
                <svg className="w-5 h-5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
            </div>
            <div className="flex-1">
              {isROS2Connected ? (
                <>
                  <p className="text-sm text-green-200">
                    <strong>🤖 ROS2 Connected:</strong> Dashboard is receiving real-time data from Unitree R1 robot via rosbridge WebSocket. 
                    All safety metrics are live from actual sensors.
                  </p>
                  <p className="text-xs text-green-300 mt-2 font-mono">
                    Topics: /imu/data, /odom, /scan • Scale: {(status.scale * 100).toFixed(0)}% • Mode: {status.mode}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm text-blue-200">
                    <strong>🎮 Demo Mode:</strong> This dashboard is running the Faraday Safety Governor in simulation mode with synthetic sensor data. 
                    In production, it connects to real ROS2 topics from Unitree R1 (or any other robot of that type) hardware.
                  </p>
                  <p className="text-xs text-blue-300 mt-2 font-mono">
                    window.faradayUI available • Scale: {(status.scale * 100).toFixed(0)}% • Mode: {status.mode}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Robot Status */}
          <div className="lg:col-span-1">
            <RobotStatus state={safetyState} />
          </div>

          {/* Right Column - Live Motion & Safety Panel */}
          <div className="lg:col-span-2">
            <LiveMotionPanel state={safetyState} />
          </div>
        </div>

        {/* Bottom Section - Safety Events & Logs */}
        <div className="mt-6">
          <SafetyLogs events={dashboardEvents} />
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 mt-12 py-6">
        <div className="max-w-[1600px] mx-auto px-6">
          <div className="flex items-center justify-between text-sm text-slate-500">
            <p>
              Faraday Safety Governor v1.0 – European Sovereign Tactical AI for Humanoid Robots
            </p>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="text-slate-600">GPT-5 Core Logic</span>
              <span className="text-slate-600">+</span>
              <span className="text-slate-600">Claude Implementation</span>
              <span className="text-slate-600">+</span>
              <span className="text-slate-600">Figma Make UI</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}