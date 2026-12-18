import React from 'react';

export const EmptyState = ({ title, description, action }) => (
  <div style={{ textAlign: 'center', padding: '36px 16px', color: '#475569' }}>
    <div style={{ fontWeight: 600, fontSize: '1rem', color: '#0f172a', marginBottom: 4 }}>
      {title}
    </div>
    {description && <div style={{ fontSize: '0.88rem', marginBottom: 14 }}>{description}</div>}
    {action}
  </div>
);
