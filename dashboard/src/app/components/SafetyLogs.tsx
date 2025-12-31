import { CircleAlert, TriangleAlert, Info } from 'lucide-react';
import type { SafetyEvent } from '../App';

interface SafetyLogsProps {
  events: SafetyEvent[];
}

export function SafetyLogs({ events }: SafetyLogsProps) {
  const getEventIcon = (type: SafetyEvent['type']) => {
    switch (type) {
      case 'STOP':
        return <CircleAlert className="w-4 h-4 text-red-400" />;
      case 'WARNING':
        return <TriangleAlert className="w-4 h-4 text-yellow-400" />;
      case 'INFO':
        return <Info className="w-4 h-4 text-blue-400" />;
    }
  };

  const getEventColor = (type: SafetyEvent['type']) => {
    switch (type) {
      case 'STOP':
        return 'bg-red-500/10 border-red-500/30 text-red-200';
      case 'WARNING':
        return 'bg-yellow-500/10 border-yellow-500/30 text-yellow-200';
      case 'INFO':
        return 'bg-blue-500/10 border-blue-500/30 text-blue-200';
    }
  };

  const formatTimestamp = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { 
      hour12: false, 
      hour: '2-digit', 
      minute: '2-digit', 
      second: '2-digit',
      fractionalSecondDigits: 3
    });
  };

  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-6 backdrop-blur">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-white">Safety Events & System Logs</h2>
        <span className="text-sm text-slate-400">
          {events.length} events recorded
        </span>
      </div>

      <div className="space-y-2 max-h-[400px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-slate-900">
        {events.length === 0 ? (
          <div className="text-center py-12">
            <Info className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-500">No events logged yet</p>
            <p className="text-xs text-slate-600 mt-1">Safety events will appear here in real-time</p>
          </div>
        ) : (
          events.map((event) => (
            <div 
              key={event.id}
              className={`border rounded-lg p-4 ${getEventColor(event.type)} transition-all duration-300 hover:scale-[1.01]`}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  {getEventIcon(event.type)}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-4">
                    <p className="font-medium">
                      {event.message}
                    </p>
                    <span className="text-xs font-mono text-slate-400 whitespace-nowrap">
                      {formatTimestamp(event.timestamp)}
                    </span>
                  </div>
                  
                  {event.data && (
                    <div className="mt-2 flex flex-wrap gap-3 text-xs font-mono">
                      {Object.entries(event.data).map(([key, value]) => (
                        <span key={key} className="text-slate-400">
                          {key}: <span className="text-white">{value.toFixed(2)}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {events.length > 0 && (
        <div className="mt-4 pt-4 border-t border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1">
                <CircleAlert className="w-3 h-3 text-red-400" />
                <span>{events.filter(e => e.type === 'STOP').length} stops</span>
              </div>
              <div className="flex items-center gap-1">
                <TriangleAlert className="w-3 h-3 text-yellow-400" />
                <span>{events.filter(e => e.type === 'WARNING').length} warnings</span>
              </div>
              <div className="flex items-center gap-1">
                <Info className="w-3 h-3 text-blue-400" />
                <span>{events.filter(e => e.type === 'INFO').length} info</span>
              </div>
            </div>
            <span>Showing last 50 events</span>
          </div>
        </div>
      )}
    </div>
  );
}