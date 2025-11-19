import { PoseLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { extractAllJoints } from '../utils/jointMapping';
import { calculateAllAngles } from '../utils/angleComputation';
import { PoseSmoother, AngleSmoother } from '../utils/smoothingFilters';

/**
 * Pose Detection Service
 * Handles MediaPipe BlazePose GHUM model loading and inference
 */
export class PoseDetectionService {
  constructor(options = {}) {
    this.targetFPS = options.targetFPS || 60; // Default to 60 FPS
    this.smoothingAlpha = options.smoothingAlpha || 0.5;
    this.modelPath = options.modelPath || 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm';
    this.modelAssetPath = options.modelAssetPath || 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task';
    
    this.poseLandmarker = null;
    this.isInitialized = false;
    this.isRunning = false;
    this.videoElement = null;
    this.animationFrameId = null;
    this.lastFrameTime = 0;
    this.frameInterval = 1000 / this.targetFPS;
    
    // FPS measurement
    this.fpsMeasurementWindow = 1000; // 1 second window
    this.frameTimes = []; // Array to store frame timestamps
    this.currentFPS = 0;
    this.lastFPSLogTime = 0;
    this.fpsLogInterval = 1000; // Log FPS every second
    
    // Smoothing filters
    this.poseSmoother = new PoseSmoother(this.smoothingAlpha);
    this.angleSmoother = new AngleSmoother(this.smoothingAlpha);
    
    // Callbacks
    this.onPoseDetected = options.onPoseDetected || null;
    this.onError = options.onError || null;
    
    // Stream subscribers
    this.subscribers = new Set();
    
    // Current pose data
    this.currentPoseData = null;
  }

  /**
   * Initialize and load the pose model
   */
  async initialize() {
    try {
      console.log('Initializing MediaPipe Pose Landmarker...');
      
      const vision = await FilesetResolver.forVisionTasks(this.modelPath);
      this.poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: this.modelAssetPath,
          delegate: 'GPU', // Use WebGPU
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
        outputSegmentationMasks: false,
      });

      this.isInitialized = true;
      console.log('Pose model loaded successfully');
      return true;
    } catch (error) {
      console.error('Error initializing pose model:', error);
      if (this.onError) {
        this.onError(error);
      }
      return false;
    }
  }

  /**
   * Start pose detection on a video element
   */
  async start(videoElement) {
    if (!this.isInitialized) {
      const initialized = await this.initialize();
      if (!initialized) {
        throw new Error('Failed to initialize pose detection');
      }
    }

    if (this.isRunning) {
      this.stop();
    }

    // Validate video element has valid dimensions
    if (!videoElement) {
      throw new Error('Video element is required');
    }

    // Check if video has valid dimensions
    if (videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
      // Wait a bit for video to be ready
      await new Promise((resolve, reject) => {
        let attempts = 0;
        const maxAttempts = 50; // 5 seconds max wait
        
        const check = () => {
          if (videoElement.videoWidth > 0 && videoElement.videoHeight > 0) {
            resolve();
          } else if (attempts < maxAttempts) {
            attempts++;
            setTimeout(check, 100);
          } else {
            reject(new Error(`Video element has invalid dimensions: ${videoElement.videoWidth}x${videoElement.videoHeight}`));
          }
        };
        
        check();
      });
    }

    // Final validation
    if (videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
      throw new Error(`Video element must have valid dimensions. Current: ${videoElement.videoWidth}x${videoElement.videoHeight}`);
    }

    this.videoElement = videoElement;
    this.isRunning = true;
    this.lastFrameTime = performance.now();
    this.processFrame();
  }

  /**
   * Stop pose detection
   */
  stop() {
    this.isRunning = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  /**
   * Calculate and log FPS
   */
  measureFPS(currentTime) {
    // Add current frame time
    this.frameTimes.push(currentTime);
    
    // Remove frames outside the measurement window
    const windowStart = currentTime - this.fpsMeasurementWindow;
    this.frameTimes = this.frameTimes.filter(time => time >= windowStart);
    
    // Calculate FPS
    if (this.frameTimes.length > 1) {
      const timeSpan = this.frameTimes[this.frameTimes.length - 1] - this.frameTimes[0];
      if (timeSpan > 0) {
        this.currentFPS = ((this.frameTimes.length - 1) / timeSpan) * 1000;
      }
    }
    
    // Log FPS to console every second
    if (currentTime - this.lastFPSLogTime >= this.fpsLogInterval) {
      const status = this.currentFPS >= this.targetFPS * 0.9 ? '✓' : '⚠';
      console.log(`[FPS] ${status} Actual: ${this.currentFPS.toFixed(1)} | Target: ${this.targetFPS} | Frames: ${this.frameTimes.length}`);
      this.lastFPSLogTime = currentTime;
    }
  }

  /**
   * Process a single frame at target FPS
   */
  processFrame = () => {
    if (!this.isRunning || !this.videoElement || !this.poseLandmarker) {
      return;
    }

    // Validate video element has valid dimensions before processing
    if (this.videoElement.videoWidth === 0 || this.videoElement.videoHeight === 0) {
      console.warn('Video element has invalid dimensions, skipping frame');
      this.animationFrameId = requestAnimationFrame(this.processFrame);
      return;
    }

    const currentTime = performance.now();
    const elapsed = currentTime - this.lastFrameTime;

    if (elapsed >= this.frameInterval) {
      try {
        const startTimeMs = performance.now();
        const results = this.poseLandmarker.detectForVideo(
          this.videoElement,
          startTimeMs
        );

        if (results.landmarks && results.landmarks.length > 0) {
          const landmarks = results.landmarks[0];
          
          // Extract joints
          const joints = extractAllJoints(landmarks);
          
          // Smooth joints
          const smoothedJoints = this.poseSmoother.update(joints);
          
          // Calculate angles
          const angles = calculateAllAngles(smoothedJoints);
          
          // Smooth angles
          const smoothedAngles = this.angleSmoother.update(angles);
          
          // Create pose data object
          const poseData = {
            landmarks,
            joints: smoothedJoints,
            angles: smoothedAngles,
            timestamp: currentTime,
            confidence: results.segmentationMasks ? results.segmentationMasks[0] : null,
          };

          // Store current pose data
          this.currentPoseData = poseData;

          // Measure FPS
          this.measureFPS(currentTime);

          // Notify subscribers
          this.notifySubscribers(poseData);

          // Call callback if provided
          if (this.onPoseDetected) {
            this.onPoseDetected(poseData);
          }
        }
      } catch (error) {
        console.error('Error processing frame:', error);
        if (this.onError) {
          this.onError(error);
        }
      }

      this.lastFrameTime = currentTime;
    }

    this.animationFrameId = requestAnimationFrame(this.processFrame);
  };

  /**
   * Subscribe to pose detection stream
   */
  subscribe(callback) {
    this.subscribers.add(callback);
    return () => {
      this.subscribers.delete(callback);
    };
  }

  /**
   * Notify all subscribers
   */
  notifySubscribers(poseData) {
    this.subscribers.forEach((callback) => {
      try {
        callback(poseData);
      } catch (error) {
        console.error('Error in subscriber callback:', error);
      }
    });
  }

  /**
   * Update target FPS
   */
  setTargetFPS(fps) {
    this.targetFPS = fps;
    this.frameInterval = 1000 / fps;
    console.log(`[FPS] Target FPS updated to: ${fps}`);
  }

  /**
   * Get current measured FPS
   */
  getCurrentFPS() {
    return this.currentFPS;
  }

  /**
   * Update smoothing alpha
   */
  setSmoothingAlpha(alpha) {
    this.smoothingAlpha = alpha;
    this.poseSmoother = new PoseSmoother(alpha);
    this.angleSmoother = new AngleSmoother(alpha);
  }

  /**
   * Cleanup
   */
  dispose() {
    this.stop();
    this.poseSmoother.reset();
    this.angleSmoother.reset();
    this.subscribers.clear();
    this.frameTimes = [];
    this.currentFPS = 0;
    this.poseLandmarker = null;
    this.isInitialized = false;
  }
}

