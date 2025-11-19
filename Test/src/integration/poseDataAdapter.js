/**
 * Pose Data Adapter
 * Transforms pose_detection (Part A) output format to ActionEngine (Part B) input format
 */

/**
 * Convert joint name from pose_detection format (UPPER_CASE) to ActionEngine format (snake_case)
 * Example: LEFT_HIP -> hip_left, RIGHT_KNEE -> knee_right
 */
function convertJointName(poseDetectionName) {
  const name = poseDetectionName.toLowerCase();
  
  // Map of common joint name conversions
  const jointMap = {
    'left_hip': 'hip_left',
    'right_hip': 'hip_right',
    'left_knee': 'knee_left',
    'right_knee': 'knee_right',
    'left_ankle': 'ankle_left',
    'right_ankle': 'ankle_right',
    'left_shoulder': 'shoulder_left',
    'right_shoulder': 'shoulder_right',
    'left_elbow': 'elbow_left',
    'right_elbow': 'elbow_right',
    'left_wrist': 'wrist_left',
    'right_wrist': 'wrist_right',
    'nose': 'nose',
    'chest': 'chest',
  };
  
  return jointMap[name] || name;
}

/**
 * Convert joint data format
 * pose_detection uses: {x, y, z, visibility}
 * ActionEngine expects: {x, y, z, conf}
 */
function convertJoint(joint) {
  if (!joint) return null;
  
  return {
    x: joint.x,
    y: joint.y,
    z: joint.z,
    conf: joint.visibility || joint.conf || 1.0
  };
}

/**
 * Convert angle name from camelCase to snake_case
 * Example: leftKnee -> left_knee, rightHip -> right_hip
 */
function convertAngleName(camelCase) {
  return camelCase.replace(/([A-Z])/g, '_$1').toLowerCase();
}

/**
 * Convert angles from pose_detection format to ActionEngine format
 * pose_detection: { jointAngles: { leftKnee: 120, ... }, segmentOrientations: { ... } }
 * ActionEngine: { left_knee: 120, right_knee: 130, ... }
 */
function convertAngles(angles) {
  if (!angles) return {};
  
  const converted = {};
  
  // Convert joint angles (goniometric)
  if (angles.jointAngles) {
    Object.keys(angles.jointAngles).forEach(key => {
      const value = angles.jointAngles[key];
      if (value !== null && value !== undefined) {
        converted[convertAngleName(key)] = value;
      }
    });
  }
  
  // Convert segment orientations (functional)
  if (angles.segmentOrientations) {
    Object.keys(angles.segmentOrientations).forEach(key => {
      const value = angles.segmentOrientations[key];
      if (value !== null && value !== undefined) {
        // Prefix segment orientations to avoid conflicts
        converted[`segment_${convertAngleName(key)}`] = value;
      }
    });
  }
  
  return converted;
}

/**
 * Convert joints from pose_detection format to ActionEngine format
 * pose_detection: { LEFT_HIP: {x, y, z, visibility}, ... }
 * ActionEngine: { hip_left: {x, y, z, conf}, ... }
 */
function convertJoints(joints) {
  if (!joints) return {};
  
  const converted = {};
  
  Object.keys(joints).forEach(key => {
    const joint = joints[key];
    if (joint) {
      const newKey = convertJointName(key);
      converted[newKey] = convertJoint(joint);
    }
  });
  
  return converted;
}

/**
 * Main adapter function: Transform pose_detection output to ActionEngine input
 * @param {Object} poseData - From pose_detection: { joints, angles, timestamp, landmarks, confidence }
 * @param {number} frameIndex - Optional frame index counter
 * @returns {Object} Frame data for ActionEngine: { joints, angles, timestamp_ms, frame_index, ... }
 */
export function adaptPoseDataToActionEngine(poseData, frameIndex = 0) {
  if (!poseData || !poseData.joints) {
    return null;
  }
  
  // Convert joints
  const joints = convertJoints(poseData.joints);
  
  // Convert angles
  const angles = convertAngles(poseData.angles);
  
  // Create frame data in ActionEngine format
  const frameData = {
    timestamp_ms: poseData.timestamp || Date.now(),
    frame_index: frameIndex,
    joints: joints,
    angles: angles,
    // Optional: actions and metrics can be added later if pose_detection provides them
    actions: poseData.actions || null,
    metrics: poseData.metrics || null,
  };
  
  return frameData;
}

/**
 * Create a frame index counter
 */
export function createFrameCounter() {
  let frameIndex = 0;
  return () => frameIndex++;
}

