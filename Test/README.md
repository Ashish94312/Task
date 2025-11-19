# Action Engine - Part B

This is **Part B** of the pose estimation system, responsible for:
- **Jump Detection Logic** - Detects when a person is jumping based on vertical position and velocity
- **Vertical Velocity Estimation** - Calculates vertical velocity from position data
- **Force Approximation** - Estimates forces using physics (F = ma)
- **UI View** - React-based dashboard for real-time visualization
- **Data Integration** - Receives and processes data stream from Part A

## Architecture

### Components

1. **ActionEngine** (`src/engine/ActionEngine.js`)
   - Core logic for jump detection, velocity estimation, and force calculation
   - Processes pose data from Part A
   - Maintains state and statistics

2. **DataStream** (`src/integration/DataStream.js`)
   - Interface for receiving data from Part A
   - Subscribes to pose data updates
   - Handles data processing pipeline

3. **UI Components**
   - `Dashboard.jsx` - Real-time metrics display
   - `Graphs.jsx` - Time-series visualization of position, velocity, and force

## Data Format from Part A

Part A should send data in the following format (session-based):

```javascript
{
  session_id: "session_1710831223",
  meta: {
    user_height_m: 1.72,
    user_mass_kg: 68,
    model: "BlazePose GHUM WebGPU",
    app_version: "1.0.0"
  },
  frames: [
    {
      timestamp_ms: 1710831223001,
      frame_index: 1,
      joints: {
        nose: { x: 0.502, y: 0.112, z: -0.12, conf: 0.98 },
        chest: { x: 0.500, y: 0.210, z: -0.08, conf: 0.97 },
        hip_left: { x: 0.450, y: 0.500, z: -0.10, conf: 0.97 },
        hip_right: { x: 0.550, y: 0.500, z: -0.10, conf: 0.97 },
        // ... other joints (coordinates are normalized 0-1)
      },
      angles: {
        left_knee: 32.4,
        right_knee: 31.9,
        // ... other angles
      },
      actions: {
        jump: {
          state: "takeoff", // or "airborne", "landed", "grounded"
          takeoff_ts: 1710831222990,
          landing_ts: null,
          airtime_s: null,
          confidence: 0.92
        }
      },
      metrics: {
        com: { x: 0.502, y: 0.310, z: -0.07 }, // Center of mass (normalized)
        velocity: { vx: 0.01, vy: 1.18, vz: -0.02 }, // m/s
        acceleration: { ax: -0.02, ay: -8.14, az: 0.01 }, // m/s²
        grf_N: 482.3, // Ground reaction force in Newtons
        stability_index: 0.73
      }
    }
  ]
}
```

**Note:** Joint coordinates are normalized (0-1) and will be converted to meters using `user_height_m` from metadata.

## Installation

```bash
npm install
```

## Development

```bash
npm run dev
```

The app will start on `http://localhost:3000`

## Integration with Part A

To integrate with Part A, use the `DataStream` class:

### Option 1: Process Session Data (Recommended)

```javascript
import { ActionEngine } from './engine/ActionEngine';
import { DataStream } from './integration/DataStream';

const engine = new ActionEngine({
  userHeight: 1.72, // Will be updated from session metadata
  massEstimate: 68  // Will be updated from session metadata
});

const dataStream = new DataStream(engine);

// Subscribe to processed data
dataStream.subscribe((processedData) => {
  console.log('Position:', processedData.position);
  console.log('Velocity:', processedData.velocity);
  console.log('Force:', processedData.force);
  console.log('Jump State:', processedData.jumpState);
});

// Process session data from Part A
const sessionData = {
  session_id: "session_123",
  meta: { user_height_m: 1.72, user_mass_kg: 68, ... },
  frames: [ /* frame data */ ]
};

dataStream.processSession(sessionData);
```

### Option 2: Process Individual Frames

```javascript
// Process a single frame
const frame = {
  timestamp_ms: Date.now(),
  frame_index: 1,
  joints: { /* ... */ },
  angles: { /* ... */ },
  actions: { /* ... */ },
  metrics: { /* ... */ }
};

dataStream.processFrame(frame);
```

### Option 3: Real-time Stream

```javascript
dataStream.start();

// When Part A sends frames in real-time:
partA.onFrame((frame) => {
  dataStream.processFrame(frame);
});
```

## Features

### Jump Detection
- Detects jumps based on vertical displacement threshold (default: 15cm)
- Tracks jump phases: ascending, peak, descending
- Records jump statistics (count, max height, average height)

### Velocity Estimation
- Uses linear regression on position history for stable velocity calculation
- Applies exponential smoothing to reduce noise
- Configurable window size for velocity calculation

### Force Approximation
- Calculates force using F = ma
- Accounts for gravity during jumps
- Different force calculations for ascending, descending, and grounded states

### Real-time Visualization
- Live dashboard with key metrics
- Time-series graphs for position, velocity, and force
- Jump status indicators with visual feedback
- Statistics tracking

## Configuration

The ActionEngine can be configured with:

```javascript
const engine = new ActionEngine({
  jumpThreshold: 0.15,      // meters - minimum jump height
  velocityWindow: 5,         // frames for velocity calculation
  smoothingAlpha: 0.3,       // exponential smoothing factor
  gravity: 9.81,             // m/s²
  massEstimate: 70,          // kg
  fps: 30                    // frames per second
});
```

## Build

```bash
npm run build
```

## License

MIT

