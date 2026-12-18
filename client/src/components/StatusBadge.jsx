import React from 'react';

const STATUS_CLASS = {
  completed: 'badge-success',
  on_track: 'badge-success',
  closed: 'badge-success',
  accepted_deviation: 'badge-success',
  in_progress: 'badge-info',
  planned: 'badge-info',
  under_review: 'badge-info',
  at_risk: 'badge-warning',
  rework: 'badge-warning',
  major: 'badge-warning',
  high: 'badge-warning',
  delayed: 'badge-danger',
  blocked: 'badge-danger',
  critical: 'badge-danger',
  urgent: 'badge-danger',
  open: 'badge-danger',
  not_started: 'badge-neutral',
  draft: 'badge-neutral',
  cancelled: 'badge-neutral',
  minor: 'badge-neutral',
  low: 'badge-neutral',
  medium: 'badge-info',
};

export const StatusBadge = ({ value }) => {
  const label = String(value || 'unknown').replace(/_/g, ' ');
  const cls = STATUS_CLASS[value] || 'badge-neutral';
  return <span className={`badge ${cls}`}>{label}</span>;
};
