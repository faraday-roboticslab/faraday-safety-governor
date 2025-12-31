import { Activity, Wifi, WifiOff, Radio } from 'lucide-react';
import type { SafetyState } from '../App';

interface RobotStatusProps {
  state: SafetyState;
}

export function RobotStatus({ state }: RobotStatusProps) {
  const sensors = [
    {
      name: 'IMU',
      active: state.imu_active,
      icon: Activity,
      status: state.imu_active ? 'Active' : 'Offline',
      color: state.imu_active ? 'text-green-400' : 'text-red-400'
    },
    {
      name: 'SLAM / Odom',
      active: state.odom_active,
      icon: Radio,
      status: state.odom_active ? 'Tracking' : 'Lost',
      color: state.odom_active ? 'text-green-400' : 'text-red-400'
    },
    {
      name: 'LiDAR Scan',
      active: state.scan_active,
      icon: state.scan_active ? Wifi : WifiOff,
      status: state.scan_active ? 'Online' : 'Stale',
      color: state.scan_active ? 'text-green-400' : 'text-yellow-400'
    }
  ];

  const getModeColor = () => {
    switch (state.mode) {
      case 'SAFE': return 'from-green-500/20 to-green-500/5 border-green-500/30';
      case 'WARNING': return 'from-yellow-500/20 to-yellow-500/5 border-yellow-500/30';
      case 'EMERGENCY_STOP': return 'from-red-500/20 to-red-500/5 border-red-500/30';
    }
  };

  const getModeText = () => {
    switch (state.mode) {
      case 'SAFE': return 'System Nominal';
      case 'WARNING': return 'Safety Constraints Active';
      case 'EMERGENCY_STOP': return 'Emergency Stop Engaged';
    }
  };

  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-6 backdrop-blur">
      <h2 className="text-lg font-semibold text-white mb-6">Robot Status</h2>
      
      {/* Mode Status Card */}
      <div className={`bg-gradient-to-br ${getModeColor()} border rounded-lg p-4 mb-6`}>
        <div className="flex items-start justify-between mb-2">
          <span className="text-sm text-slate-300 font-medium">Operating Mode</span>
          <div className={`w-2 h-2 rounded-full ${
            state.mode === 'SAFE' ? 'bg-green-500' :
            state.mode === 'WARNING' ? 'bg-yellow-500' :
            'bg-red-500'
          } animate-pulse`} />
        </div>
        <p className={`text-xl font-bold ${
          state.mode === 'SAFE' ? 'text-green-400' :
          state.mode === 'WARNING' ? 'text-yellow-400' :
          'text-red-400'
        }`}>
          {getModeText()}
        </p>
      </div>

      {/* Sensors Status */}
      <div className="space-y-4 mb-6">
        <h3 className="text-sm font-medium text-slate-400">Sensor Health</h3>
        {sensors.map((sensor) => {
          const Icon = sensor.icon;
          return (
            <div key={sensor.name} className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg">
              <div className="flex items-center gap-3">
                <Icon className={`w-5 h-5 ${sensor.color}`} />
                <div>
                  <p className="text-sm font-medium text-white">{sensor.name}</p>
                  <p className="text-xs text-slate-400">{sensor.status}</p>
                </div>
              </div>
              <div className={`w-2 h-2 rounded-full ${sensor.active ? 'bg-green-500' : 'bg-red-500'}`} />
            </div>
          );
        })}
      </div>

      {/* Speed Metrics */}
      <div className="space-y-4">
        <h3 className="text-sm font-medium text-slate-400">Current Motion</h3>
        
        <div className="p-3 bg-slate-800/50 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-slate-300">Linear Speed</span>
            <span className="text-sm font-mono text-white">
              {state.lin_speed.toFixed(2)} m/s
            </span>
          </div>
          <div className="w-full bg-slate-700 rounded-full h-2">
            <div 
              className="bg-blue-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(state.lin_speed / 0.8) * 100}%` }}
            />
          </div>
        </div>

        <div className="p-3 bg-slate-800/50 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-slate-300">Angular Speed</span>
            <span className="text-sm font-mono text-white">
              {state.ang_speed.toFixed(2)} rad/s
            </span>
          </div>
          <div className="w-full bg-slate-700 rounded-full h-2">
            <div 
              className="bg-purple-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(state.ang_speed / 1.2) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Faraday Badge */}
      <div className="mt-6 pt-6 border-t border-slate-800">
        <div className="text-center">
          <p className="text-xs text-slate-500 mb-1">Powered by</p>
          <p className="text-sm font-bold text-white">Faraday Safety Governor</p>
          <p className="text-xs text-slate-600">v1.0.0 – ROS2 Integration</p>
        </div>
      </div>
    </div>
  );
}
