import React from 'react';

export const ProgressBar = ({ value = 0, color }) => {
  const pct = Math.min(100, Math.max(0, Number(value) || 0));
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div className="progress-track">
        <div
          className="progress-fill"
          style={{ width: `${pct}%`, background: color || undefined }}
        />
      </div>
      <span style={{ fontSize: '0.78rem', fontWeight: 600, minWidth: 34 }}>{pct}%</span>
    </div>
  );
};
