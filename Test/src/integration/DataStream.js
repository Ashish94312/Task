/**
 * Data Stream Integration - Receives data from Part A
 * This module handles the interface between Part A (Model Runtime) and Part B (Action Engine)
 */

import { adaptPoseDataToActionEngine, createFrameCounter } from './poseDataAdapter';

export class DataStream {
  constructor(actionEngine) {
    this.actionEngine = actionEngine;
    this.isRunning = false;
    this.subscribers = [];
    this.lastProcessedData = null;
    this.frameCounter = createFrameCounter();
    this.poseStreamUnsubscribe = null;
  }

  /**
   * Subscribe to processed data updates
   */
  subscribe(callback) {
    this.subscribers.push(callback);
    return () => {
      this.subscribers = this.subscribers.filter(cb => cb !== callback);
    };
  }

  /**
   * Notify all subscribers of new data
   */
  notifySubscribers(data) {
    this.subscribers.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error('Error in subscriber callback:', error);
      }
    });
  }

  /**
   * Process session data from Part A
   * Expected format from Part A:
   * {
   *   session_id: string,
   *   meta: { user_height_m, user_mass_kg, model, app_version },
   *   frames: [ { timestamp_ms, frame_index, joints, angles, actions, metrics } ]
   * }
   */
  processSession(sessionData) {
    if (!sessionData || !sessionData.frames || !Array.isArray(sessionData.frames)) {
      console.warn('Invalid session data format');
      return null;
    }

    // Update engine config from session metadata
    if (sessionData.meta) {
      if (this.actionEngine) {
        this.actionEngine.updateConfig({
          userHeight: sessionData.meta.user_height_m,
          massEstimate: sessionData.meta.user_mass_kg
        });
      }
    }

    // Process each frame
    const results = [];
    for (const frame of sessionData.frames) {
      const result = this.processFrame(frame);
      if (result) {
        results.push(result);
      }
    }

    return results;
  }

  /**
   * Process a single frame from Part A
   * Expected format:
   * {
   *   timestamp_ms: number,
   *   frame_index: number,
   *   joints: { [jointName]: { x, y, z, conf } },
   *   angles: { [angleName]: number },
   *   actions: { jump: { state, takeoff_ts, landing_ts, airtime_s, confidence } },
   *   metrics: { com, velocity, acceleration, grf_N, stability_index }
   * }
   */
  processFrame(frameData) {
    if (!this.actionEngine) {
      console.warn('Action Engine not initialized');
      return null;
    }

    try {
      // Process through action engine
      const result = this.actionEngine.processFrameData(frameData);
      
      if (result) {
        this.lastProcessedData = result;
        
        // Combine original frame data with action engine results
        const combinedData = {
          ...result,
          originalFrame: {
            joints: frameData.joints,
            angles: frameData.angles,
            actions: frameData.actions
          }
        };

        // Notify subscribers
        this.notifySubscribers(combinedData);
      }

      return result;
    } catch (error) {
      console.error('Error processing frame data:', error);
      return null;
    }
  }

  /**
   * Legacy method for backward compatibility
   * @deprecated Use processFrame() instead
   */
  processPoseData(poseData) {
    // Convert legacy format to frame format
    const frameData = {
      timestamp_ms: poseData.timestamp || Date.now(),
      frame_index: poseData.frame_index || 0,
      joints: poseData.joints,
      angles: poseData.angles,
      actions: poseData.actions,
      metrics: poseData.metrics
    };
    return this.processFrame(frameData);
  }

  /**
   * Start receiving data stream (simulated or real)
   * In production, this would connect to Part A's data stream
   */
  start() {
    this.isRunning = true;
    console.log('Data stream started - ready to receive data from Part A');
  }

  /**
   * Connect to pose_detection (Part A) stream
   * This connects to the local poseStream module (copied from pose_detection)
   * @param {Object} options - Configuration options
   * @returns {Promise<boolean>} Success status
   */
  async connectToPoseDetection(options = {}) {
    try {
      // Import pose stream from local modules (copied from pose_detection)
      const { subscribeToPoseStream } = await import('../modules/poseStream.js');
      
      // Subscribe to pose detection stream
      this.poseStreamUnsubscribe = subscribeToPoseStream((poseData) => {
        if (this.isRunning) {
          // Adapt data format and process
          const frameIndex = this.frameCounter();
          const adaptedData = adaptPoseDataToActionEngine(poseData, frameIndex);
          
          if (adaptedData) {
            this.processFrame(adaptedData);
          }
        }
      });
      
      this.isRunning = true;
      console.log('Connected to pose_detection stream');
      return true;
    } catch (error) {
      console.error('Error connecting to pose_detection:', error);
      console.warn('Falling back to simulation mode');
      return false;
    }
  }

  /**
   * Stop receiving data stream
   */
  stop() {
    this.isRunning = false;
    
    // Unsubscribe from pose stream if connected
    if (this.poseStreamUnsubscribe) {
      this.poseStreamUnsubscribe();
      this.poseStreamUnsubscribe = null;
    }
    
    console.log('Data stream stopped');
  }

  /**
   * Get last processed data
   */
  getLastData() {
    return this.lastProcessedData;
  }

  /**
   * Simulate data stream for testing (remove in production)
   * This simulates receiving data from Part A
   */
  simulateDataStream(fps = 30) {
    if (!this.isRunning) {
      this.start();
    }

    let frameCount = 0;
    // In MediaPipe: lower normalized y = higher position in image (jumping up)
    // We'll work with normalized coordinates directly (0-1 range)
    // Baseline normalized y for hip (around 0.5 = middle of image)
    let normalizedY = 0.5; // Normalized y coordinate (0 = top, 1 = bottom)
    let verticalVelocity = 0; // In m/s (positive = upward)
    let isJumping = false;
    let jumpStartFrame = 0;

    const interval = setInterval(() => {
      if (!this.isRunning) {
        clearInterval(interval);
        return;
      }

      frameCount++;
      const dt = 1 / fps; // Time step in seconds

      // Simulate jumping motion every 3 seconds (90 frames at 30fps)
      if (frameCount % 90 === 0 && !isJumping) {
        isJumping = true;
        jumpStartFrame = frameCount;
        verticalVelocity = 2.5; // Initial upward velocity in m/s
        console.log('[Simulation] Jump started at frame', frameCount);
      }

      if (isJumping) {
        // Apply gravity
        verticalVelocity -= 9.81 * dt; // Gravity acceleration
        
        // Update position: when jumping up, normalized y decreases
        // Convert velocity (m/s) to normalized coordinate change
        // Assuming user height of 1.72m, a velocity of 1 m/s ≈ 0.58 normalized units per second
        const normalizedVelocity = -verticalVelocity / 1.72; // Negative because up = lower y
        normalizedY += normalizedVelocity * dt;
        
        // Clamp normalized y to reasonable range
        normalizedY = Math.max(0.1, Math.min(0.9, normalizedY));

        // Check if landed (back to baseline or below)
        if (normalizedY >= 0.5 && verticalVelocity < 0) {
          normalizedY = 0.5;
          isJumping = false;
          verticalVelocity = 0;
          const airtime = (frameCount - jumpStartFrame) / fps;
          console.log('[Simulation] Jump landed at frame', frameCount, 'airtime:', (airtime * 1000).toFixed(0) + 'ms');
        }
      } else {
        // Small random movement when grounded
        normalizedY = 0.5 + (Math.sin(frameCount / 20) * 0.01);
      }

      // Calculate world position for metrics (in meters)
      // Lower normalized y = higher world position
      const worldPosition = (0.5 - normalizedY) * 1.72; // Displacement from baseline in meters
      
      // Simulate frame data from Part A (matching actual schema)
      // normalizedY represents hip position (0 = top of image, 1 = bottom)
      // When jumping, normalizedY decreases (body moves up in image)
      const hipY = Math.max(0.1, Math.min(0.9, normalizedY)); // Clamp hip position
      const clampY = (y) => Math.max(0.05, Math.min(0.95, y)); // Helper to clamp y coordinates
      
      const simulatedFrame = {
        timestamp_ms: Date.now(),
        frame_index: frameCount,
        joints: {
          nose: { x: 0.502, y: clampY(hipY - 0.35), z: -0.12, conf: 0.98 }, // Nose is above hip
          chest: { x: 0.500, y: clampY(hipY - 0.25), z: -0.08, conf: 0.97 }, // Chest is above hip
          shoulder_left: { x: 0.430, y: clampY(hipY - 0.20), z: -0.06, conf: 0.96 },
          elbow_left: { x: 0.410, y: clampY(hipY - 0.10), z: -0.05, conf: 0.95 },
          wrist_left: { x: 0.400, y: clampY(hipY - 0.05), z: -0.03, conf: 0.95 },
          shoulder_right: { x: 0.570, y: clampY(hipY - 0.20), z: -0.06, conf: 0.96 },
          elbow_right: { x: 0.590, y: clampY(hipY - 0.10), z: -0.05, conf: 0.95 },
          wrist_right: { x: 0.600, y: clampY(hipY - 0.05), z: -0.03, conf: 0.95 },
          hip_left: { x: 0.450, y: hipY, z: -0.10, conf: 0.97 }, // Hip at normalizedY
          knee_left: { x: 0.455, y: clampY(hipY + 0.15), z: -0.08, conf: 0.96 }, // Knee below hip
          ankle_left: { x: 0.460, y: clampY(hipY + 0.30), z: -0.06, conf: 0.95 }, // Ankle below hip
          hip_right: { x: 0.550, y: hipY, z: -0.10, conf: 0.97 }, // Hip at normalizedY
          knee_right: { x: 0.545, y: clampY(hipY + 0.15), z: -0.08, conf: 0.96 }, // Knee below hip
          ankle_right: { x: 0.540, y: clampY(hipY + 0.30), z: -0.06, conf: 0.95 } // Ankle below hip
        },
        angles: {
          left_knee: 32.4 + Math.sin(frameCount / 10) * 10,
          right_knee: 31.9 + Math.sin(frameCount / 10) * 10,
          left_hip: 15.1,
          right_hip: 14.4
        },
        actions: {
          jump: {
            state: isJumping ? (verticalVelocity > 0 ? 'takeoff' : 'airborne') : 'grounded',
            takeoff_ts: isJumping && verticalVelocity > 0 ? Date.now() - ((frameCount - jumpStartFrame) * 1000 / fps) : null,
            landing_ts: null,
            airtime_s: isJumping ? (frameCount - jumpStartFrame) / fps : null,
            confidence: isJumping ? 0.92 : 0.1
          }
        },
        metrics: {
          com: { x: 0.502, y: clampY(hipY - 0.15), z: -0.07 }, // COM is above hip, around chest level
          velocity: {
            vx: 0.01,
            vy: verticalVelocity, // Positive = upward
            vz: -0.02
          },
          acceleration: {
            ax: -0.02,
            ay: isJumping ? -9.81 : 0,
            az: 0.01
          },
          grf_N: isJumping ? 0 : 70 * 9.81,
          stability_index: 0.73
        }
      };

      this.processFrame(simulatedFrame);
    }, 1000 / fps);

    return () => clearInterval(interval);
  }
}

