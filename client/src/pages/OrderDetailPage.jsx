import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { ordersApi } from '../api/endpoints';
import { UPLOADS_BASE_URL } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';
import { ProgressBar } from '../components/ProgressBar';

export const OrderDetailPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const canRecordDelay = ['admin', 'manager', 'supervisor'].includes(user?.role);

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Stage progress modal
  const [activeStage, setActiveStage] = useState(null);
  const [progressForm, setProgressForm] = useState({
    status: '',
    shift: 'morning',
    inputQty: 0,
    goodQty: 0,
    defectQty: 0,
    reworkQty: 0,
    downtimeMinutes: 0,
    blockedReason: '',
    remarks: '',
  });
  const [progressError, setProgressError] = useState('');

  // Defect modal
  const [showDefectModal, setShowDefectModal] = useState(false);
  const [defectForm, setDefectForm] = useState({
    stageId: '',
    category: 'Stitching',
    defectType: '',
    severity: 'minor',
    quantityAffected: 1,
    description: '',
    machineCode: '',
    shift: 'morning',
  });
  const [evidenceFile, setEvidenceFile] = useState(null);
  const [defectError, setDefectError] = useState('');

  // Delay modal
  const [showDelayModal, setShowDelayModal] = useState(false);
  const [delayForm, setDelayForm] = useState({
    stageId: '',
    reason: 'machine_breakdown',
    lostMinutes: 30,
    notes: '',
  });
  const [delayError, setDelayError] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const loadOrder = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await ordersApi.getById(id);
      setDetail(res.data);
      if (res.data.stages.length > 0 && !defectForm.stageId) {
        setDefectForm((f) => ({ ...f, stageId: res.data.stages[0]._id }));
        setDelayForm((f) => ({ ...f, stageId: res.data.stages[0]._id }));
      }
    } catch (err) {
      setError(err.message || 'Failed to load order details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [id]);

  const openStageModal = (stage) => {
    setActiveStage(stage);
    setProgressError('');
    setProgressForm({
      status: stage.status,
      shift: 'morning',
      inputQty: 0,
      goodQty: 0,
      defectQty: 0,
      reworkQty: 0,
      downtimeMinutes: 0,
      blockedReason: stage.blockedReason || '',
      remarks: '',
    });
  };

  const handleStageSubmit = async (e) => {
    e.preventDefault();
    setProgressError('');
    setSubmitting(true);
    try {
      await ordersApi.recordStageProgress(activeStage._id, progressForm);
      setActiveStage(null);
      setToast('Stage progress recorded and order status recalculated.');
      loadOrder();
    } catch (err) {
      setProgressError(err.message || 'Failed to record progress');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDefectSubmit = async (e) => {
    e.preventDefault();
    setDefectError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(defectForm).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) fd.append(k, v);
      });
      if (evidenceFile) {
        fd.append('evidence', evidenceFile);
      }
      await ordersApi.logDefect(id, fd);
      setShowDefectModal(false);
      setEvidenceFile(null);
      setDefectForm({ ...defectForm, defectType: '', description: '', quantityAffected: 1 });
      setToast('Defect logged successfully.');
      loadOrder();
    } catch (err) {
      setDefectError(err.message || 'Failed to log defect');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelaySubmit = async (e) => {
    e.preventDefault();
    setDelayError('');
    setSubmitting(true);
    try {
      await ordersApi.recordDelay(id, delayForm);
      setShowDelayModal(false);
      setDelayForm({ ...delayForm, notes: '', lostMinutes: 30 });
      setToast('Delay event recorded.');
      loadOrder();
    } catch (err) {
      setDelayError(err.message || 'Failed to record delay');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="card">Loading order details...</div>;
  if (error) return <div className="alert alert-error">{error}</div>;

  const { order, stages, logs, defects, delays, activities } = detail;

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <Link to="/orders" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#1d4ed8', fontSize: '0.88rem', fontWeight: 500 }}>
          <ArrowLeft size={16} /> Back to Production Orders
        </Link>
      </div>

      {toast && (
        <div className="alert alert-success" style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>{toast}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setToast('')}>
            Dismiss
          </button>
        </div>
      )}

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="page-header" style={{ marginBottom: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 className="page-title">{order.orderCode}</h1>
              <StatusBadge value={order.status} />
              <StatusBadge value={order.priority} />
            </div>
            <p className="page-subtitle">
              {order.customerName} • {order.productName} ({order.material}) •{' '}
              <strong>{order.quantity} {order.unit}</strong>
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowDefectModal(true)}
            >
              <AlertTriangle size={15} /> Log Defect
            </button>
            {canRecordDelay && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowDelayModal(true)}
              >
                <Clock size={15} /> Record Delay
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, marginBottom: 14 }}>
          <div>
            <div className="kpi-label">Planned Start</div>
            <div style={{ fontWeight: 600 }}>{new Date(order.plannedStartDate).toLocaleDateString()}</div>
          </div>
          <div>
            <div className="kpi-label">Committed Due Date</div>
            <div style={{ fontWeight: 600 }}>{new Date(order.dueDate).toLocaleDateString()}</div>
          </div>
          <div>
            <div className="kpi-label">Production Line</div>
            <div style={{ fontWeight: 600 }}>{order.productionLine || 'Line A'}</div>
          </div>
          <div>
            <div className="kpi-label">Overall Completion</div>
            <ProgressBar value={order.completionPct} />
          </div>
        </div>

        {order.riskReason && (
          <div className="alert alert-error" style={{ marginBottom: 0 }}>
            <strong>Delay / Risk Indicator:</strong> {order.riskReason}
          </div>
        )}
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <h2 className="card-title">Stage-by-Stage Production Route</h2>
        </div>

        <div className="stage-list">
          {stages.map((stage) => (
            <div key={stage._id} className="stage-card">
              <div className="stage-card-top">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontWeight: 700, color: '#475569' }}>#{stage.sequence}</span>
                  <span style={{ fontWeight: 600 }}>{stage.stageName}</span>
                  <StatusBadge value={stage.status} />
                </div>

                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openStageModal(stage)}
                >
                  Update Progress
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8, fontSize: '0.82rem', marginBottom: 10 }}>
                <div>Target: <strong>{stage.targetQty}</strong></div>
                <div>Good: <strong style={{ color: '#15803d' }}>{stage.goodQty}</strong></div>
                <div>Defects: <strong style={{ color: '#b91c1c' }}>{stage.defectQty}</strong></div>
                <div>Rework: <strong>{stage.reworkQty}</strong></div>
                <div>Downtime: <strong>{stage.downtimeMinutes} min</strong></div>
                <div>Planned End: <strong>{new Date(stage.plannedEnd).toLocaleDateString()}</strong></div>
              </div>

              <ProgressBar value={stage.completionPct} />
              {stage.blockedReason && (
                <div style={{ fontSize: '0.8rem', color: '#b91c1c', marginTop: 6 }}>
                  Blocked reason: {stage.blockedReason}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Defects ({defects.length})</h2>
          </div>
          {defects.length === 0 ? (
            <div style={{ color: '#64748b', fontSize: '0.88rem' }}>No defects logged for this order.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {defects.map((d) => (
                <div key={d._id} style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{d.defectType} ({d.quantityAffected} pcs)</strong>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <StatusBadge value={d.severity} />
                      <StatusBadge value={d.status} />
                    </div>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: 3 }}>
                    {d.stageId?.stageName} • {d.description}
                  </div>
                  {d.evidence?.url && (
                    <a
                      href={`${UPLOADS_BASE_URL}${d.evidence.url}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontSize: '0.78rem', color: '#1d4ed8' }}
                    >
                      View Evidence Photo
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Delay Events & Activity ({delays.length} delays)</h2>
          </div>
          {delays.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              {delays.map((dl) => (
                <div key={dl._id} style={{ padding: '8px 10px', background: '#fef2f2', borderRadius: 7, marginBottom: 8, fontSize: '0.84rem' }}>
                  <strong style={{ color: '#b91c1c', textTransform: 'capitalize' }}>
                    {dl.reason.replace(/_/g, ' ')} ({dl.lostMinutes} min)
                  </strong>
                  <div>{dl.stageId?.stageName || 'Order-wide'} — {dl.notes || 'No notes'}</div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
            {activities.map((a) => (
              <div key={a._id} style={{ fontSize: '0.82rem', borderBottom: '1px solid #f1f5f9', paddingBottom: 6 }}>
                <CheckCircle2 size={13} style={{ verticalAlign: 'middle', marginRight: 5, color: '#2563eb' }} />
                {a.message}
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                  {a.actorId?.name} • {new Date(a.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Stage Progress Modal */}
      {activeStage && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">Record Progress — {activeStage.stageName}</h2>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActiveStage(null)}>
                Close
              </button>
            </div>
            {progressError && <div className="alert alert-error">{progressError}</div>}
            <form onSubmit={handleStageSubmit}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Stage Status</label>
                  <select
                    value={progressForm.status}
                    onChange={(e) => setProgressForm({ ...progressForm, status: e.target.value })}
                  >
                    <option value="not_started">Not Started</option>
                    <option value="in_progress">In Progress</option>
                    <option value="blocked">Blocked</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Shift</label>
                  <select
                    value={progressForm.shift}
                    onChange={(e) => setProgressForm({ ...progressForm, shift: e.target.value })}
                  >
                    <option value="morning">Morning</option>
                    <option value="afternoon">Afternoon</option>
                    <option value="night">Night</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Input Qty</label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    value={progressForm.inputQty}
                    onChange={(e) => setProgressForm({ ...progressForm, inputQty: Number(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>Good Output Qty</label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    value={progressForm.goodQty}
                    onChange={(e) => setProgressForm({ ...progressForm, goodQty: Number(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>Defect Qty</label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    value={progressForm.defectQty}
                    onChange={(e) => setProgressForm({ ...progressForm, defectQty: Number(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>Rework Qty</label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    value={progressForm.reworkQty}
                    onChange={(e) => setProgressForm({ ...progressForm, reworkQty: Number(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>Downtime (minutes)</label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    value={progressForm.downtimeMinutes}
                    onChange={(e) => setProgressForm({ ...progressForm, downtimeMinutes: Number(e.target.value) })}
                  />
                </div>
              </div>

              {progressForm.status === 'blocked' && (
                <div className="form-group">
                  <label>Blocked Reason</label>
                  <input
                    className="input"
                    required
                    placeholder="e.g. Machine breakdown or fabric shortage"
                    value={progressForm.blockedReason}
                    onChange={(e) => setProgressForm({ ...progressForm, blockedReason: e.target.value })}
                  />
                </div>
              )}

              <div className="form-group">
                <label>Remarks</label>
                <textarea
                  rows={2}
                  value={progressForm.remarks}
                  onChange={(e) => setProgressForm({ ...progressForm, remarks: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setActiveStage(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Progress'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Log Defect Modal */}
      {showDefectModal && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">Log Quality Defect</h2>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowDefectModal(false)}>
                Close
              </button>
            </div>
            {defectError && <div className="alert alert-error">{defectError}</div>}
            <form onSubmit={handleDefectSubmit}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Stage *</label>
                  <select
                    value={defectForm.stageId}
                    onChange={(e) => setDefectForm({ ...defectForm, stageId: e.target.value })}
                  >
                    {stages.map((s) => (
                      <option key={s._id} value={s._id}>{s.stageName}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Category</label>
                  <select
                    value={defectForm.category}
                    onChange={(e) => setDefectForm({ ...defectForm, category: e.target.value })}
                  >
                    <option value="Fabric">Fabric</option>
                    <option value="Cutting">Cutting</option>
                    <option value="Stitching">Stitching</option>
                    <option value="Finishing">Finishing</option>
                    <option value="Measurement">Measurement</option>
                    <option value="Packing">Packing</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Defect Type *</label>
                  <input
                    className="input"
                    required
                    placeholder="e.g. Open seam, Stain, Hole"
                    value={defectForm.defectType}
                    onChange={(e) => setDefectForm({ ...defectForm, defectType: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Severity</label>
                  <select
                    value={defectForm.severity}
                    onChange={(e) => setDefectForm({ ...defectForm, severity: e.target.value })}
                  >
                    <option value="minor">Minor</option>
                    <option value="major">Major</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Quantity Affected *</label>
                  <input
                    type="number"
                    min="1"
                    className="input"
                    required
                    value={defectForm.quantityAffected}
                    onChange={(e) => setDefectForm({ ...defectForm, quantityAffected: Number(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>Evidence Photo (JPEG/PNG/WebP, max 5MB)</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Description *</label>
                <textarea
                  rows={2}
                  required
                  value={defectForm.description}
                  onChange={(e) => setDefectForm({ ...defectForm, description: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowDefectModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Defect'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Delay Modal */}
      {showDelayModal && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">Record Delay Event</h2>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowDelayModal(false)}>
                Close
              </button>
            </div>
            {delayError && <div className="alert alert-error">{delayError}</div>}
            <form onSubmit={handleDelaySubmit}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Affected Stage</label>
                  <select
                    value={delayForm.stageId}
                    onChange={(e) => setDelayForm({ ...delayForm, stageId: e.target.value })}
                  >
                    {stages.map((s) => (
                      <option key={s._id} value={s._id}>{s.stageName}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Delay Reason *</label>
                  <select
                    value={delayForm.reason}
                    onChange={(e) => setDelayForm({ ...delayForm, reason: e.target.value })}
                  >
                    <option value="machine_breakdown">Machine Breakdown</option>
                    <option value="material_shortage">Material Shortage</option>
                    <option value="labour_shortage">Labour Shortage</option>
                    <option value="quality_rework">Quality Rework</option>
                    <option value="power_issue">Power Interruption</option>
                    <option value="planning_issue">Planning Issue</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Lost Minutes *</label>
                <input
                  type="number"
                  min="1"
                  className="input"
                  required
                  value={delayForm.lostMinutes}
                  onChange={(e) => setDelayForm({ ...delayForm, lostMinutes: Number(e.target.value) })}
                />
              </div>
              <div className="form-group">
                <label>Notes</label>
                <textarea
                  rows={2}
                  value={delayForm.notes}
                  onChange={(e) => setDelayForm({ ...delayForm, notes: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowDelayModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Recording...' : 'Record Delay'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
