# Technical Architecture

Faraday Safety Governor is a real-time motion governance layer for humanoid robots built on ROS2.

This document describes the technical architecture, design principles, and implementation strategy.

---

## System Overview

```
┌─────────────────────────────────────────────────────────┐
│                 FARADAY SAFETY GOVERNOR                 │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │   Sensor     │  │   Safety     │  │   Motion     │ │
│  │   Fusion     │→ │   Rules      │→ │   Governor   │ │
│  └──────────────┘  └──────────────┘  └──────────────┘ │
│         ↓                  ↓                  ↓         │
│  ┌──────────────────────────────────────────────────┐  │
│  │           State Machine & Decision Logic         │  │
│  └──────────────────────────────────────────────────┘  │
│         ↓                                      ↓        │
│  ┌──────────────┐                     ┌──────────────┐ │
│  │ Audit Logger │                     │   Command    │ │
│  │              │                     │  Modulator   │ │
│  └──────────────┘                     └──────────────┘ │
│                                               ↓        │
└───────────────────────────────────────────────│────────┘
                                                ↓
┌───────────────────────────────────────────────────────┐
│                    ROS2 MIDDLEWARE                    │
├───────────────────────────────────────────────────────┤
│  Topics: /cmd_vel, /lowcmd, /imu, /slam, /obstacles  │
└───────────────────────────────────────────────────────┘
                        ↓
┌───────────────────────────────────────────────────────┐
│               ROBOT HARDWARE (Unitree, etc)           │
└───────────────────────────────────────────────────────┘
```

---

## Core Components

### 1. Sensor Fusion Module

**Purpose:** Aggregate and normalize sensor data from multiple sources.

**Inputs:**
- IMU data (`sensor_msgs/Imu`)
- SLAM state (`nav_msgs/Odometry` or vendor-specific)
- Obstacle detection (`sensor_msgs/LaserScan`, `sensor_msgs/PointCloud2`)
- Motor states (`unitree_go/LowState`, `unitree_hg/LowState`)
- Foot force sensors

**Outputs:**
- Unified safety state message (`faraday_msgs/SafetyState`)
- Sensor health metrics
- Data quality indicators

**Implementation:**
```python
class SensorFusionNode:
    def __init__(self):
        # Subscribers
        self.imu_sub = self.create_subscription(Imu, '/imu', self.imu_callback)
        self.slam_sub = self.create_subscription(Odometry, '/slam/odom', self.slam_callback)
        self.scan_sub = self.create_subscription(LaserScan, '/scan', self.scan_callback)
        
        # Publisher
        self.safety_state_pub = self.create_publisher(SafetyState, '/safety/state', 10)
        
    def fuse_sensors(self):
        # Combine IMU, SLAM, and obstacle data
        # Calculate safety metrics
        # Publish unified state
        pass
```

---

### 2. Safety Rules Engine

**Purpose:** Evaluate safety conditions and determine appropriate governance actions.

**Rules:**

| Rule | Trigger | Action | Priority |
|------|---------|--------|----------|
| **Tilt limit** | IMU roll/pitch > threshold | Reduce velocity | High |
| **SLAM degraded** | Covariance > threshold | Reduce velocity | High |
| **Obstacle proximity** | Distance < safe margin | Stop or slow | Critical |
| **Motor overheating** | Temperature > limit | Limit torque | Medium |
| **Battery low** | Voltage < threshold | Warn, limit power | Medium |
| **Communication loss** | Timeout on critical topic | Emergency stop | Critical |

**Configuration:**
```yaml
safety_rules:
  tilt:
    roll_max_deg: 15.0
    pitch_max_deg: 15.0
    action: reduce_velocity
    scale_factor: 0.5
  
  slam:
    covariance_threshold: 0.1
    action: reduce_velocity
    scale_factor: 0.7
  
  obstacles:
    critical_distance_m: 0.3
    warning_distance_m: 1.0
    action: emergency_stop
```

**Implementation:**
```python
class SafetyRulesEngine:
    def __init__(self, config):
        self.rules = self.load_rules(config)
        
    def evaluate(self, safety_state):
        violations = []
        for rule in self.rules:
            if rule.is_violated(safety_state):
                violations.append(rule)
        
        # Prioritize violations
        violations.sort(key=lambda r: r.priority, reverse=True)
        
        # Return highest priority action
        return violations[0].action if violations else None
```

---

### 3. Motion Governor

**Purpose:** Modulate motion commands based on safety rules.

**Modes:**

| Mode | Description | Velocity Scale | Use Case |
|------|-------------|----------------|----------|
| **SAFE** | All safety conditions met | 1.0 (100%) | Normal operation |
| **WARNING** | Minor violations detected | 0.5-0.8 (50-80%) | Degraded conditions |
| **CRITICAL** | Major violations detected | 0.0-0.3 (0-30%) | High risk |
| **STOP** | Critical safety violation | 0.0 (0%) | Emergency |

**Command Modulation:**
```python
class MotionGovernor:
    def modulate_command(self, cmd_in, safety_action):
        if safety_action == SafetyAction.STOP:
            return self.generate_stop_command()
        
        elif safety_action == SafetyAction.REDUCE_VELOCITY:
            cmd_out = cmd_in
            cmd_out.linear.x *= safety_action.scale_factor
            cmd_out.linear.y *= safety_action.scale_factor
            cmd_out.angular.z *= safety_action.scale_factor
            return cmd_out
        
        else:  # SAFE
            return cmd_in
```

---

### 4. State Machine

**Purpose:** Manage operational states and transitions.

**States:**
```
┌──────────┐
│   INIT   │
└────┬─────┘
     ↓
┌──────────┐
│  STANDBY │ ←──────────┐
└────┬─────┘            │
     ↓                  │
┌──────────┐            │
│  ACTIVE  │ ────→ (safety violation)
└────┬─────┘            │
     ↓                  ↓
┌──────────┐       ┌──────────┐
│ DEGRADED │       │ E-STOP   │
└──────────┘       └──────────┘
```

**Transitions:**
- `INIT → STANDBY`: All systems initialized
- `STANDBY → ACTIVE`: Start command received, safety OK
- `ACTIVE → DEGRADED`: Minor safety violations
- `ACTIVE → E-STOP`: Critical safety violation
- `DEGRADED → ACTIVE`: Safety conditions restored
- `E-STOP → STANDBY`: Manual reset + safety OK

---

### 5. Audit Logger

**Purpose:** Record all safety-relevant events for compliance and analysis.

**Log Format:**
```json
{
  "timestamp": "2024-12-31T10:23:45.123Z",
  "event_type": "safety_violation",
  "severity": "warning",
  "rule": "tilt_limit",
  "details": {
    "roll_deg": 16.2,
    "pitch_deg": 3.4,
    "threshold_deg": 15.0
  },
  "action_taken": "reduce_velocity",
  "scale_factor": 0.5,
  "robot_state": {
    "position": [1.23, 4.56, 0.32],
    "velocity": [0.5, 0.0, 0.0],
    "mode": "active"
  }
}
```

**Storage:**
- Local disk (ROS2 bag format + JSON)
- Optional remote logging (for fleet management)
- Signed logs (PRO version)

---

## ROS2 Integration

### Topics

**Subscribed:**
- `/imu` - IMU data
- `/slam/odom` - SLAM odometry
- `/scan` or `/points` - Obstacle detection
- `/lowstate` - Motor states (vendor-specific)
- `/cmd_vel` - Velocity commands (input)

**Published:**
- `/safety/state` - Current safety state
- `/safety/events` - Safety events log
- `/cmd_vel_safe` - Modulated velocity commands (output)

**Services:**
- `/safety/set_profile` - Change safety profile
- `/safety/reset` - Reset from E-STOP
- `/safety/get_status` - Get detailed status

---

## Configuration

### Safety Profiles

**Conservative:**
```yaml
profile: conservative
tilt_max: 10.0  # degrees
slam_covariance_max: 0.05
obstacle_margin: 1.5  # meters
velocity_scale_warning: 0.3
velocity_scale_critical: 0.1
```

**Normal:**
```yaml
profile: normal
tilt_max: 15.0
slam_covariance_max: 0.1
obstacle_margin: 1.0
velocity_scale_warning: 0.5
velocity_scale_critical: 0.2
```

**Aggressive:**
```yaml
profile: aggressive
tilt_max: 20.0
slam_covariance_max: 0.2
obstacle_margin: 0.5
velocity_scale_warning: 0.7
velocity_scale_critical: 0.3
```

---

## Performance Requirements

| Metric | Target | Rationale |
|--------|--------|-----------|
| Sensor fusion rate | 100 Hz | Match typical IMU rate |
| Rule evaluation latency | < 10 ms | Real-time response |
| Command modulation latency | < 5 ms | Minimal motion delay |
| Total end-to-end latency | < 20 ms | Acceptable for safety-critical |
| CPU usage | < 20% | Leave headroom for other processes |
| Memory footprint | < 500 MB | Deployable on robot compute |

---

## Vendor Support

### Unitree Robots (Go2, H1, G1, B2)

**Message types:**
- `unitree_go::msg::LowState`
- `unitree_go::msg::LowCmd`
- `unitree_hg::msg::LowState` (for G1, H1-2)

**Integration:**
```python
from unitree_go.msg import LowState, LowCmd

class UnitreeAdapter:
    def parse_low_state(self, msg: LowState):
        # Extract IMU from LowState
        imu_data = msg.imu_state
        
        # Extract motor states
        motor_states = msg.motor_state
        
        # Extract foot forces
        foot_forces = msg.foot_force
        
        return SafetyState(imu=imu_data, motors=motor_states, forces=foot_forces)
```

### UBTech Walker X

**Message types:**
- Custom UBTech messages (to be integrated)

### Generic ROS2 Robots

**Standard messages:**
- `sensor_msgs::Imu`
- `nav_msgs::Odometry`
- `geometry_msgs::Twist`

---

## Extensibility

### Custom Rules

Users can add custom safety rules via plugin system:

```python
from faraday_safety import SafetyRule

class CustomRule(SafetyRule):
    def __init__(self):
        super().__init__(name="custom_rule", priority=SafetyPriority.MEDIUM)
    
    def evaluate(self, state: SafetyState) -> Optional[SafetyAction]:
        # Custom logic
        if state.custom_metric > threshold:
            return SafetyAction.REDUCE_VELOCITY
        return None

# Register
safety_engine.register_rule(CustomRule())
```

### Custom Actions

Define custom actions beyond velocity scaling:

```python
class CustomAction(SafetyAction):
    def execute(self, robot_interface):
        # Custom behavior (e.g., change gait, activate stabilizers)
        robot_interface.change_gait("cautious")
```

---

## Testing Strategy

### Unit Tests
- Sensor fusion logic
- Rule evaluation
- State machine transitions
- Command modulation

### Integration Tests
- ROS2 topic communication
- Vendor adapter compatibility
- End-to-end latency

### Simulation Tests
- Gazebo scenarios (stairs, obstacles, slopes)
- MuJoCo physics validation
- Edge cases (sensor failures, communication loss)

### Hardware Tests
- Real robot deployments
- Various safety conditions
- Performance benchmarking

---

## Deployment

### Requirements
- ROS2 Humble or later
- Ubuntu 22.04 (or compatible)
- Python 3.10+
- Real-time kernel (recommended for PRO)

### Installation
```bash
# Clone repository
git clone https://github.com/faraday-roboticslab/faraday-safety-governor.git

# Install dependencies
cd faraday-safety-governor
rosdep install --from-paths . --ignore-src -r -y

# Build
colcon build --symlink-install

# Source
source install/setup.bash
```

### Launch
```bash
# With default config
ros2 launch faraday_safety safety_governor.launch.py

# With custom profile
ros2 launch faraday_safety safety_governor.launch.py profile:=conservative

# With specific robot
ros2 launch faraday_safety safety_governor.launch.py robot:=unitree_go2
```

---

## Future Enhancements (PRO)

- **Recovery behaviors** - Auto-stabilization, safe crouch
- **Predictive safety** - Machine learning for anticipatory actions
- **Advanced SLAM integration** - Covariance-aware velocity scaling
- **Fleet coordination** - Multi-robot safety coordination
- **Certified logging** - Tamper-proof audit trails
- **Cloud integration** - Remote monitoring and diagnostics

---

*Architecture subject to refinement based on implementation and testing.*

**Version:** 1.0  
**Last updated:** December 2024
