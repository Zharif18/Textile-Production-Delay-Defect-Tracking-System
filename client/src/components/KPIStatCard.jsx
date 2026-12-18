import React from 'react';

export const KPIStatCard = ({ label, value, hint, accentColor }) => (
  <div className="kpi-card">
    <div className="kpi-label">{label}</div>
    <div className="kpi-value" style={accentColor ? { color: accentColor } : undefined}>
      {value}
    </div>
    {hint && <div className="kpi-hint">{hint}</div>}
  </div>
);
