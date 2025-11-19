import React, { useState, useEffect, useRef } from 'react';
import { ActionEngine } from './engine/ActionEngine';
import { DataStream } from './integration/DataStream';
import { Dashboard } from './components/Dashboard';
import { Graphs } from './components/Graphs';
import { VideoCapture } from './components/VideoCapture';
import { PoseDetectionService } from './services/poseDetectionService';
import { initializePoseStream } from './modules/poseStream';
import './App.css';

function App() {
  const [currentData, setCurrentData] = useState(null);
  const [dataHistory, setDataHistory] = useState([]);
  const [stats, setStats] = useState(null);
  const [isPoseDetectionReady, setIsPoseDetectionReady] = useState(false);
  const [useRealPoseDetection, setUseRealPoseDetection] = useState(true);
  const [poseDetectionError, setPoseDetectionError] = useState(null);
  
  const actionEngineRef = useRef(null);
  const dataStreamRef = useRef(null);
  const poseDetectionServiceRef = useRef(null);
  const simulationStopRef = useRef(null);
  const videoElementRef = useRef(null);

  // Initialize Action Engine and Data Stream
  useEffect(() => {
    // Initialize Action Engine with default values matching schema
    const engine = new ActionEngine({
      jumpThreshold: 0.15, // 15cm
      fps: 60, // 60 FPS target
      massEstimate: 68, // kg - from schema
      userHeight: 1.72 // meters - from schema
    });
    actionEngineRef.current = engine;

    // Initialize Data Stream
    const stream = new DataStream(engine);
    dataStreamRef.current = stream;

    // Subscribe to data updates
    const unsubscribe = stream.subscribe((data) => {
      setCurrentData(data);
      setStats(data.stats);
      
      // Update history (keep last 100 points)
      setDataHistory(prev => {
        const updated = [...prev, data];
        return updated.slice(-100);
      });
    });

    // Try to connect to real pose detection, fallback to simulation
    const initializePoseDetection = async () => {
      if (useRealPoseDetection) {
        try {
          // Initialize pose detection service
          const poseService = new PoseDetectionService({
            targetFPS: 60, // Target 60 FPS
            smoothingAlpha: 0.5,
            onError: (error) => {
              console.error('Pose detection error:', error);
              setPoseDetectionError(error.message);
            }
          });

          poseDetectionServiceRef.current = poseService;
          
          // Initialize pose stream
          initializePoseStream(poseService);
          
          // Try to connect DataStream to pose detection
          const connected = await stream.connectToPoseDetection();
          
          if (connected) {
            setIsPoseDetectionReady(true);
            // Initialize the model (but don't start until video is ready)
            await poseService.initialize();
          } else {
            // Fallback to simulation
            console.warn('Could not connect to pose detection, using simulation');
            setUseRealPoseDetection(false);
            stream.start();
            const stopSimulation = stream.simulateDataStream(30);
            simulationStopRef.current = stopSimulation;
          }
        } catch (error) {
          console.error('Error initializing pose detection:', error);
          setPoseDetectionError(error.message);
          // Fallback to simulation
          setUseRealPoseDetection(false);
          stream.start();
          const stopSimulation = stream.simulateDataStream(30);
          simulationStopRef.current = stopSimulation;
        }
      } else {
        // Use simulation mode
        stream.start();
        const stopSimulation = stream.simulateDataStream(30);
        simulationStopRef.current = stopSimulation;
      }
    };

    initializePoseDetection();

    return () => {
      unsubscribe();
      if (simulationStopRef.current) {
        simulationStopRef.current();
      }
      if (poseDetectionServiceRef.current) {
        poseDetectionServiceRef.current.stop();
        poseDetectionServiceRef.current.dispose();
      }
      stream.stop();
      initializePoseStream(null);
    };
  }, [useRealPoseDetection]);

  const handleReset = () => {
    if (actionEngineRef.current) {
      actionEngineRef.current.reset();
      setDataHistory([]);
      setStats(null);
    }
  };

  const handleVideoReady = async (videoElement) => {
    // Validate video element has valid dimensions
    if (!videoElement) {
      console.error('Video element is null');
      return;
    }
    
    // Wait for video to have valid dimensions
    const checkDimensions = () => {
      return new Promise((resolve, reject) => {
        let attempts = 0;
        const maxAttempts = 50; // 5 seconds max wait
        
        const check = () => {
          if (videoElement.videoWidth > 0 && videoElement.videoHeight > 0) {
            console.log(`Video ready: ${videoElement.videoWidth}x${videoElement.videoHeight}`);
            resolve();
          } else if (attempts < maxAttempts) {
            attempts++;
            setTimeout(check, 100);
          } else {
            reject(new Error('Video element did not get valid dimensions'));
          }
        };
        
        check();
      });
    };
    
    try {
      await checkDimensions();
      
      videoElementRef.current = videoElement;
      
      if (poseDetectionServiceRef.current && isPoseDetectionReady) {
        // Double-check dimensions before starting
        if (videoElement.videoWidth > 0 && videoElement.videoHeight > 0) {
          await poseDetectionServiceRef.current.start(videoElement);
          console.log('Pose detection started on video element');
        } else {
          throw new Error('Video element has invalid dimensions');
        }
      }
    } catch (error) {
      console.error('Error starting pose detection:', error);
      setPoseDetectionError(error.message || 'Failed to start pose detection');
    }
  };

  const handleVideoError = (error) => {
    console.error('Video error:', error);
    setPoseDetectionError('Failed to access camera. Using simulation mode.');
    setUseRealPoseDetection(false);
  };

  const toggleMode = () => {
    setUseRealPoseDetection(!useRealPoseDetection);
    setPoseDetectionError(null);
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>Action Engine - Part B</h1>
        <p>Jump Detection • Velocity Estimation • Force Approximation</p>
        <div className="header-controls">
          <button onClick={handleReset} className="reset-button">
            Reset Statistics
          </button>
          <button onClick={toggleMode} className="mode-toggle-button">
            {useRealPoseDetection ? 'Switch to Simulation' : 'Switch to Real Detection'}
          </button>
        </div>
      </header>

      <main className="app-main">
        {useRealPoseDetection && (
          <div className="video-section">
            <VideoCapture 
              onVideoReady={handleVideoReady}
              onError={handleVideoError}
            />
            {poseDetectionError && (
              <div className="error-banner">
                {poseDetectionError}
              </div>
            )}
            {!isPoseDetectionReady && !poseDetectionError && (
              <div className="loading-message">
                Initializing pose detection...
              </div>
            )}
          </div>
        )}
        
        <Dashboard data={currentData} stats={stats} />
        <Graphs dataHistory={dataHistory} />
      </main>

      <footer className="app-footer">
        <p>
          {useRealPoseDetection 
            ? 'Receiving data stream from Part A (Model Runtime + Joints + Angles)'
            : 'Running in simulation mode'}
        </p>
      </footer>
    </div>
  );
}

export default App;

