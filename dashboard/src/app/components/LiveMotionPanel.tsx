import { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { Gauge, TriangleAlert, Navigation } from 'lucide-react';
import type { SafetyState } from '../App';

interface LiveMotionPanelProps {
  state: SafetyState;
}

interface HistoryPoint {
  time: number;
  tilt: number;
  slam: number;
  scale: number;
  obstacle: number;
}

export function LiveMotionPanel({ state }: LiveMotionPanelProps) {
  const [history, setHistory] = useState<HistoryPoint[]>([]);

  useEffect(() => {
    const tilt = Math.max(Math.abs(state.roll_deg), Math.abs(state.pitch_deg));
    
    setHistory(prev => {
      const newPoint: HistoryPoint = {
        time: Date.now(),
        tilt,
        slam: state.slam_quality * 100,
        scale: state.scale_factor * 100,
        obstacle: state.nearest_obstacle_m
      };
      
      const updated = [...prev, newPoint];
      // Garder seulement les 60 derniers points (environ 6 secondes à 100ms/point)
      return updated.slice(-60);
    });
  }, [state]);

  const tilt = Math.max(Math.abs(state.roll_deg), Math.abs(state.pitch_deg));
  
  const getScaleColor = () => {
    if (state.scale_factor > 0.8) return 'text-green-400';
    if (state.scale_factor > 0.4) return 'text-yellow-400';
    return 'text-red-400';
  };

  const getTiltColor = () => {
    if (tilt < 10) return 'text-green-400';
    if (tilt < 18) return 'text-yellow-400';
    return 'text-red-400';
  };

  const getObstacleColor = () => {
    if (state.nearest_obstacle_m > 1.0) return 'text-green-400';
    if (state.nearest_obstacle_m > 0.45) return 'text-yellow-400';
    return 'text-red-400';
  };

  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-6 backdrop-blur">
      <h2 className="text-lg font-semibold text-white mb-6">Live Motion & Safety Panel</h2>
      
      {/* Speed Scaling Gauge */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Gauge className="w-5 h-5 text-slate-400" />
            <h3 className="text-sm font-medium text-slate-300">Speed Scaling Factor</h3>
          </div>
          <span className={`text-3xl font-bold font-mono ${getScaleColor()}`}>
            {(state.scale_factor * 100).toFixed(0)}%
          </span>
        </div>
        
        <div className="relative">
          <div className="w-full bg-slate-800 rounded-full h-8 overflow-hidden">
            <div 
              className={`h-8 transition-all duration-300 ${
                state.scale_factor > 0.8 ? 'bg-gradient-to-r from-green-600 to-green-500' :
                state.scale_factor > 0.4 ? 'bg-gradient-to-r from-yellow-600 to-yellow-500' :
                'bg-gradient-to-r from-red-600 to-red-500'
              }`}
              style={{ width: `${state.scale_factor * 100}%` }}
            >
              <div className="w-full h-full bg-white/20 animate-pulse" />
            </div>
          </div>
          
          <div className="flex justify-between mt-2 text-xs text-slate-500">
            <span>STOP</span>
            <span>WARNING</span>
            <span>NOMINAL</span>
          </div>
        </div>

        {state.scale_factor < 1.0 && (
          <div className="mt-3 flex items-start gap-2 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
            <TriangleAlert className="w-4 h-4 text-yellow-400 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-yellow-200">
              Motion commands are being scaled down due to safety constraints
            </p>
          </div>
        )}
      </div>

      {/* Tilt / Stability Graph */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Navigation className="w-5 h-5 text-slate-400" />
            <h3 className="text-sm font-medium text-slate-300">Tilt & Stability</h3>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-slate-500">Current Tilt</p>
              <p className={`text-xl font-bold font-mono ${getTiltColor()}`}>
                {tilt.toFixed(1)}°
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">SLAM Quality</p>
              <p className={`text-xl font-bold font-mono ${
                state.slam_quality > 0.6 ? 'text-green-400' :
                state.slam_quality > 0.35 ? 'text-yellow-400' :
                'text-red-400'
              }`}>
                {(state.slam_quality * 100).toFixed(0)}%
              </p>
            </div>
          </div>
        </div>

        <div className="bg-slate-950/50 rounded-lg p-4 border border-slate-800">
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={history}>
              <defs>
                <linearGradient id="colorTilt" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorSlam" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis 
                dataKey="time" 
                hide
              />
              <YAxis 
                stroke="#64748b" 
                tick={{ fill: '#64748b', fontSize: 12 }}
                domain={[0, 100]}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#0f172a', 
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#e2e8f0'
                }}
                formatter={(value: number, name: string) => {
                  if (name === 'tilt') return [value.toFixed(1) + '°', 'Tilt'];
                  if (name === 'slam') return [value.toFixed(0) + '%', 'SLAM Quality'];
                  return [value, name];
                }}
                labelFormatter={() => 'Live Data'}
              />
              <Area 
                type="monotone" 
                dataKey="tilt" 
                stroke="#f59e0b" 
                strokeWidth={2}
                fill="url(#colorTilt)" 
              />
              <Area 
                type="monotone" 
                dataKey="slam" 
                stroke="#3b82f6" 
                strokeWidth={2}
                fill="url(#colorSlam)" 
              />
            </AreaChart>
          </ResponsiveContainer>
          
          <div className="flex items-center justify-center gap-6 mt-3">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-yellow-500" />
              <span className="text-xs text-slate-400">Tilt (degrees)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-blue-500" />
              <span className="text-xs text-slate-400">SLAM Quality (%)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Obstacle Distance */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-medium text-slate-300">Nearest Obstacle</h3>
          <span className={`text-2xl font-bold font-mono ${getObstacleColor()}`}>
            {state.nearest_obstacle_m.toFixed(2)} m
          </span>
        </div>

        <div className="bg-slate-950/50 rounded-lg p-4 border border-slate-800">
          <ResponsiveContainer width="100%" height={120}>
            <LineChart data={history}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="time" hide />
              <YAxis 
                stroke="#64748b" 
                tick={{ fill: '#64748b', fontSize: 12 }}
                domain={[0, 5]}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#0f172a', 
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#e2e8f0'
                }}
                formatter={(value: number) => [value.toFixed(2) + ' m', 'Distance']}
                labelFormatter={() => 'Live Data'}
              />
              <Line 
                type="monotone" 
                dataKey="obstacle" 
                stroke="#10b981" 
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
          
          <div className="flex justify-between mt-3 text-xs">
            <span className="text-red-400">⚠ STOP (&lt; 0.45m)</span>
            <span className="text-yellow-400">⚠ WARNING (&lt; 1.0m)</span>
            <span className="text-green-400">✓ SAFE (&gt; 1.0m)</span>
          </div>
        </div>
      </div>
    </div>
  );
}