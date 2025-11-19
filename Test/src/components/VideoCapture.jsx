import React, { useRef, useEffect, useState } from 'react';
import './VideoCapture.css';

/**
 * Video Capture Component
 * Handles camera access and video element for pose detection
 */
export function VideoCapture({ onVideoReady, onError }) {
  const videoRef = useRef(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    return () => {
      // Cleanup: stop all tracks when component unmounts
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    try {
      setError(null);
      
      // Request camera access
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user' // Front-facing camera
        }
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsStreaming(true);
        
        // Wait for video to be ready with valid dimensions
        const checkVideoReady = () => {
          const video = videoRef.current;
          if (video && video.videoWidth > 0 && video.videoHeight > 0) {
            // Video has valid dimensions, wait a bit more for it to be fully ready
            setTimeout(() => {
              if (video.videoWidth > 0 && video.videoHeight > 0 && onVideoReady) {
                onVideoReady(video);
              }
            }, 100);
          } else {
            // Check again after a short delay
            setTimeout(checkVideoReady, 50);
          }
        };
        
        // Set up event listeners
        videoRef.current.onloadedmetadata = () => {
          checkVideoReady();
        };
        
        videoRef.current.onloadeddata = () => {
          checkVideoReady();
        };
        
        // Fallback: check after video starts playing
        videoRef.current.onplaying = () => {
          checkVideoReady();
        };
      }
    } catch (err) {
      const errorMessage = err.name === 'NotAllowedError' 
        ? 'Camera access denied. Please allow camera access and try again.'
        : err.name === 'NotFoundError'
        ? 'No camera found. Please connect a camera and try again.'
        : 'Failed to access camera: ' + err.message;
      
      setError(errorMessage);
      if (onError) {
        onError(err);
      }
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
      setIsStreaming(false);
    }
  };

  return (
    <div className="video-capture">
      <div className="video-container">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="video-element"
        />
        {!isStreaming && (
          <div className="video-placeholder">
            <p>Camera not started</p>
            <button onClick={startCamera} className="start-camera-button">
              Start Camera
            </button>
          </div>
        )}
      </div>
      
      {isStreaming && (
        <div className="video-controls">
          <button onClick={stopCamera} className="stop-camera-button">
            Stop Camera
          </button>
        </div>
      )}
      
      {error && (
        <div className="error-message">
          {error}
        </div>
      )}
    </div>
  );
}

