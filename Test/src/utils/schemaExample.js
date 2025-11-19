/**
 * Example schema data matching Part A's output format
 * This can be used for testing or as a reference
 */

export const exampleSessionData = {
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
        shoulder_left: { x: 0.430, y: 0.260, z: -0.06, conf: 0.96 },
        elbow_left: { x: 0.410, y: 0.330, z: -0.05, conf: 0.95 },
        wrist_left: { x: 0.400, y: 0.400, z: -0.03, conf: 0.95 },
        shoulder_right: { x: 0.570, y: 0.260, z: -0.06, conf: 0.96 },
        elbow_right: { x: 0.590, y: 0.330, z: -0.05, conf: 0.95 },
        wrist_right: { x: 0.600, y: 0.400, z: -0.03, conf: 0.95 },
        hip_left: { x: 0.450, y: 0.500, z: -0.10, conf: 0.97 },
        knee_left: { x: 0.455, y: 0.640, z: -0.08, conf: 0.96 },
        ankle_left: { x: 0.460, y: 0.780, z: -0.06, conf: 0.95 },
        hip_right: { x: 0.550, y: 0.500, z: -0.10, conf: 0.97 },
        knee_right: { x: 0.545, y: 0.640, z: -0.08, conf: 0.96 },
        ankle_right: { x: 0.540, y: 0.780, z: -0.06, conf: 0.95 }
      },
      angles: {
        left_knee: 32.4,
        right_knee: 31.9,
        left_hip: 15.1,
        right_hip: 14.4,
        left_elbow: 12.4,
        right_elbow: 13.1,
        trunk_forward_lean: 7.3
      },
      actions: {
        jump: {
          state: "takeoff",
          takeoff_ts: 1710831222990,
          landing_ts: null,
          airtime_s: null,
          confidence: 0.92
        }
      },
      metrics: {
        com: { x: 0.502, y: 0.310, z: -0.07 },
        velocity: {
          vx: 0.01,
          vy: 1.18,
          vz: -0.02
        },
        acceleration: {
          ax: -0.02,
          ay: -8.14,
          az: 0.01
        },
        grf_N: 482.3,
        stability_index: 0.73
      }
    }
  ]
};

