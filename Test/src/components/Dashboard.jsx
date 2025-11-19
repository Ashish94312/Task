import React from 'react';
import './Dashboard.css';

export function Dashboard({ data, stats }) {
  if (!data) {
    return (
      <div className="dashboard">
        <div className="status-message">Waiting for data from Part A...</div>
      </div>
    );
  }

  const { position, velocity, force, jumpState, originalFrame } = data;
  
  // Extract goniometric angles from original frame data
  const angles = originalFrame?.angles || {};
  const leftKnee = angles.left_knee;
  const rightKnee = angles.right_knee;
  const leftHip = angles.left_hip;
  const rightHip = angles.right_hip;
  const leftElbow = angles.left_elbow;
  const rightElbow = angles.right_elbow;

  return (
    <div className="dashboard">
      <div className="dashboard-grid">
        {/* Real-time Metrics */}
        <div className="metric-card">
          <h3>Vertical Position</h3>
          <div className="metric-value">
            {(position * 100).toFixed(1)} cm
          </div>
        </div>

        <div className="metric-card">
          <h3>Vertical Velocity</h3>
          <div className={`metric-value ${velocity > 0 ? 'positive' : 'negative'}`}>
            {velocity.toFixed(2)} m/s
          </div>
        </div>

        <div className="metric-card">
          <h3>Force</h3>
          <div className="metric-value">
            {force.toFixed(1)} N
          </div>
        </div>

        {/* Jump Status */}
        <div className={`jump-status-card ${jumpState.isJumping ? 'jumping' : 'grounded'}`}>
          <h3>Jump Status</h3>
          <div className="jump-indicator">
            <div className={`jump-badge ${jumpState.isJumping ? 'active' : ''}`}>
              {jumpState.isJumping ? 'JUMPING' : 'GROUNDED'}
            </div>
            <div className="jump-phase">{jumpState.phase.toUpperCase()}</div>
          </div>
          {jumpState.isJumping && (
            <div className="jump-height">
              Current Height: {(jumpState.height * 100).toFixed(1)} cm
              {jumpState.maxHeight > 0 && (
                <div className="max-height">
                  Peak: {(jumpState.maxHeight * 100).toFixed(1)} cm
                </div>
              )}
              {jumpState.airtime && (
                <div className="airtime">
                  Airtime: {(jumpState.airtime * 1000).toFixed(0)} ms
                </div>
              )}
            </div>
          )}
          {jumpState.partAState && (
            <div className="part-a-info">
              Part A: {jumpState.partAState}
              {jumpState.confidence > 0 && (
                <span className="confidence"> ({Math.round(jumpState.confidence * 100)}%)</span>
              )}
            </div>
          )}
        </div>

        {/* Goniometric Angles */}
        <div className="angles-card">
          <h3>Goniometric Angles</h3>
          <div className="angles-grid">
            {leftKnee !== null && leftKnee !== undefined && (
              <div className="angle-item">
                <span className="angle-label">Left Knee:</span>
                <span className="angle-value">{leftKnee.toFixed(1)}°</span>
              </div>
            )}
            {rightKnee !== null && rightKnee !== undefined && (
              <div className="angle-item">
                <span className="angle-label">Right Knee:</span>
                <span className="angle-value">{rightKnee.toFixed(1)}°</span>
              </div>
            )}
            {leftHip !== null && leftHip !== undefined && (
              <div className="angle-item">
                <span className="angle-label">Left Hip:</span>
                <span className="angle-value">{leftHip.toFixed(1)}°</span>
              </div>
            )}
            {rightHip !== null && rightHip !== undefined && (
              <div className="angle-item">
                <span className="angle-label">Right Hip:</span>
                <span className="angle-value">{rightHip.toFixed(1)}°</span>
              </div>
            )}
            {leftElbow !== null && leftElbow !== undefined && (
              <div className="angle-item">
                <span className="angle-label">Left Elbow:</span>
                <span className="angle-value">{leftElbow.toFixed(1)}°</span>
              </div>
            )}
            {rightElbow !== null && rightElbow !== undefined && (
              <div className="angle-item">
                <span className="angle-label">Right Elbow:</span>
                <span className="angle-value">{rightElbow.toFixed(1)}°</span>
              </div>
            )}
          </div>
        </div>

        {/* Statistics */}
        {stats && (
          <div className="stats-card">
            <h3>Statistics</h3>
            <div className="stats-grid">
              <div className="stat-item">
                <span className="stat-label">Total Jumps:</span>
                <span className="stat-value">{stats.totalJumps}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Max Height:</span>
                <span className="stat-value">{(stats.maxHeight * 100).toFixed(1)} cm</span>
              </div>
              {stats.avgJumpHeight > 0 && (
                <div className="stat-item">
                  <span className="stat-label">Avg Height:</span>
                  <span className="stat-value">{(stats.avgJumpHeight * 100).toFixed(1)} cm</span>
                </div>
              )}
              {stats.airtimeHistory && stats.airtimeHistory.length > 0 && (
                <div className="stat-item">
                  <span className="stat-label">Avg Airtime:</span>
                  <span className="stat-value">
                    {(stats.airtimeHistory.reduce((a, b) => a + b, 0) / stats.airtimeHistory.length * 1000).toFixed(0)} ms
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

