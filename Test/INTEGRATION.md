# Integration Guide: pose_detection + Test

This document describes the integration between **pose_detection** (Part A) and **Test** (Part B).

## Architecture

### Part A - pose_detection (Model Runtime + Joints + Angles)
- **Location**: `/Users/ashishkumar/Task/pose_detection`
- **Responsibilities**:
  - Loading the pose model (MediaPipe BlazePose GHUM)
  - Running inference at target FPS
  - Joint mapping (33 body landmarks)
  - Angle computation (goniometric and functional)
  - Smoothing filters
  - Exposing stream to Part B

### Part B - Test (Action Engine + UI + Forces)
- **Location**: `/Users/ashishkumar/Task/Test`
- **Responsibilities**:
  - Jump detection logic
  - Vertical velocity estimation
  - Force approximation
  - UI view (React)
  - Integrating data from Part A

## Data Flow

```
pose_detection (Part A)
    ↓
PoseDetectionService
    ↓
poseStream module
    ↓
DataStream.connectToPoseDetection()
    ↓
poseDataAdapter (format conversion)
    ↓
ActionEngine.processFrameData()
    ↓
UI Components (Dashboard, Graphs)
```

## Integration Components

### 1. Data Format Adapter (`src/integration/poseDataAdapter.js`)
Converts pose_detection output format to ActionEngine input format:
- Joint names: `LEFT_HIP` → `hip_left`
- Angle names: `leftKnee` → `left_knee`
- Timestamp: `timestamp` → `timestamp_ms`
- Adds `frame_index` counter

### 2. DataStream Integration (`src/integration/DataStream.js`)
- `connectToPoseDetection()`: Connects to pose_detection stream
- Subscribes to pose updates and forwards to ActionEngine
- Falls back to simulation mode if connection fails

### 3. Video Capture Component (`src/components/VideoCapture.jsx`)
- Handles camera access
- Provides video element for pose detection
- Error handling for camera permissions

### 4. App Integration (`src/App.jsx`)
- Initializes both pose detection and action engine
- Connects data stream
- Toggles between real detection and simulation
- Handles video element lifecycle

## Setup Instructions

### 1. Install Dependencies

```bash
cd /Users/ashishkumar/Task/Test
npm install
```

This will install:
- React and React DOM
- `@mediapipe/tasks-vision` (for pose detection)

### 2. File Structure

The pose_detection service files have been copied to Test project:
```
Test/src/
├── services/
│   └── poseDetectionService.js    # Copied from pose_detection
├── utils/
│   ├── jointMapping.js            # Copied from pose_detection
│   ├── angleComputation.js        # Copied from pose_detection
│   └── smoothingFilters.js        # Copied from pose_detection
├── modules/
│   └── poseStream.js              # Copied from pose_detection
└── integration/
    ├── DataStream.js              # Updated with integration
    └── poseDataAdapter.js         # New adapter
```

### 3. Running the Application

```bash
cd /Users/ashishkumar/Task/Test
npm run dev
```

## Usage

### Real Pose Detection Mode (Default)
1. Click "Start Camera" button
2. Allow camera access when prompted
3. Pose detection will start automatically
4. Jump detection and metrics will update in real-time

### Simulation Mode
1. Click "Switch to Simulation" button
2. Simulated jumping motion will be displayed
3. Useful for testing without camera

## Data Format

### Input (from pose_detection)
```javascript
{
  joints: {
    LEFT_HIP: { x, y, z, visibility },
    RIGHT_KNEE: { x, y, z, visibility },
    // ... 33 joints
  },
  angles: {
    jointAngles: { leftKnee: 120, rightKnee: 130, ... },
    segmentOrientations: { leftThigh: 45, ... }
  },
  timestamp: 1234567890
}
```

### Output (to ActionEngine)
```javascript
{
  joints: {
    hip_left: { x, y, z, conf },
    knee_right: { x, y, z, conf },
    // ... converted joints
  },
  angles: {
    left_knee: 120,
    right_knee: 130,
    segment_left_thigh: 45,
    // ... converted angles
  },
  timestamp_ms: 1234567890,
  frame_index: 42
}
```

## Troubleshooting

### Camera Access Denied
- Check browser permissions
- Use HTTPS (required for camera access)
- Try a different browser

### Pose Detection Not Initializing
- Check browser console for errors
- Ensure `@mediapipe/tasks-vision` is installed
- Verify WebGPU support in browser

### No Data Flow
- Check that pose stream is initialized
- Verify DataStream connection
- Check browser console for errors

## Future Improvements

1. **Shared Package**: Create a shared npm package for pose detection
2. **WebSocket Stream**: Use WebSocket for remote pose detection
3. **Metrics from Part A**: Add COM, velocity, acceleration from pose_detection
4. **Action Detection**: Add jump detection to pose_detection side

