# Faraday Safety Governor - Dashboard

Real-time monitoring interface for the Faraday Safety Governor.

## Quick Start

```bash
npm install
npm run dev
```

Dashboard available at `http://localhost:5173`

## Configuration

### Demo Mode (Default)
Runs with simulated sensor data.

### Production Mode
Edit `src/app/hooks/useSafetyGovernor.ts`:
```typescript
const ROS2_ENABLED = true;
const ROBOT_IP = 'YOUR_ROBOT_IP';
const ROBOT_PORT = 9090;
```

Launch rosbridge on robot:
```bash
ros2 launch rosbridge_server rosbridge_websocket_launch.xml
```

## Features

- Real-time robot status
- Live motion panel
- Safety event logs
- Configurable thresholds

## Architecture

Dashboard → WebSocket (rosbridge) → ROS2 Topics:
- `/imu/data` - Tilt detection
- `/odom` - SLAM quality
- `/scan` - Obstacles

## License

MIT - See [LICENSE](../LICENSE)
