import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { defectsApi } from '../api/endpoints';
import { UPLOADS_BASE_URL } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';

export const DefectsPage = () => {
  const { user } = useAuth();
  const canResolve = ['admin', 'manager', 'supervisor'].includes(user?.role);

  const [defects, setDefects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [status, setStatus] = useState('');
  const [severity, setSeverity] = useState('');
  const [category, setCategory] = useState('');

  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({
    status: 'under_review',
    rootCause: '',
    correctiveAction: '',
    responsiblePerson: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadDefects = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await defectsApi.list({
        status: status || undefined,
        severity: severity || undefined,
        category: category || undefined,
      });
      setDefects(res.data.defects);
    } catch (err) {
      setError(err.message || 'Failed to load defects');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDefects();
  }, [status, severity, category]);

  const openEdit = (defect) => {
    setEditing(defect);
    setEditForm({
      status: defect.status,
      rootCause: defect.rootCause || '',
      correctiveAction: defect.correctiveAction || '',
      responsiblePerson: defect.responsiblePerson || '',
    });
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await defectsApi.update(editing._id, editForm);
      setEditing(null);
      loadDefects();
    } catch (err) {
      setError(err.message || 'Failed to update defect');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Defects & Quality Management</h1>
          <p className="page-subtitle">
            Review defect occurrences, evidence photos, root causes, and corrective actions
          </p>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All Dispositions</option>
            <option value="open">Open</option>
            <option value="under_review">Under Review</option>
            <option value="rework">Rework</option>
            <option value="accepted_deviation">Accepted with Deviation</option>
            <option value="closed">Closed</option>
          </select>

          <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="">All Severities</option>
            <option value="minor">Minor</option>
            <option value="major">Major</option>
            <option value="critical">Critical</option>
          </select>

          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All Categories</option>
            <option value="Fabric">Fabric</option>
            <option value="Cutting">Cutting</option>
            <option value="Stitching">Stitching</option>
            <option value="Finishing">Finishing</option>
            <option value="Measurement">Measurement</option>
            <option value="Packing">Packing</option>
          </select>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div style={{ padding: 24, color: '#64748b' }}>Loading defects...</div>
        ) : defects.length === 0 ? (
          <EmptyState
            title="No defects found"
            description="Log defects from any Production Order detail page."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Stage & Category</th>
                  <th>Defect Type</th>
                  <th>Qty</th>
                  <th>Severity</th>
                  <th>Disposition</th>
                  <th>Corrective Action</th>
                  <th>Evidence</th>
                  {canResolve && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {defects.map((d) => (
                  <tr key={d._id}>
                    <td>
                      {d.orderId ? (
                        <Link to={`/orders/${d.orderId._id}`} style={{ color: '#1d4ed8', fontWeight: 600 }}>
                          {d.orderId.orderCode}
                        </Link>
                      ) : '-'}
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{d.stageId?.stageName || '-'}</div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{d.category}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{d.defectType}</div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{d.description}</div>
                    </td>
                    <td>{d.quantityAffected}</td>
                    <td><StatusBadge value={d.severity} /></td>
                    <td><StatusBadge value={d.status} /></td>
                    <td style={{ fontSize: '0.82rem' }}>{d.correctiveAction || 'Pending'}</td>
                    <td>
                      {d.evidence?.url ? (
                        <a
                          href={`${UPLOADS_BASE_URL}${d.evidence.url}`}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: '#1d4ed8', fontSize: '0.82rem' }}
                        >
                          View Image
                        </a>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: '0.82rem' }}>None</span>
                      )}
                    </td>
                    {canResolve && (
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEdit(d)}
                        >
                          Review
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">Update Defect Disposition</h2>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(null)}>
                Close
              </button>
            </div>

            <form onSubmit={handleUpdate}>
              <div className="form-group">
                <label>Disposition Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                >
                  <option value="open">Open</option>
                  <option value="under_review">Under Review</option>
                  <option value="rework">Rework</option>
                  <option value="accepted_deviation">Accepted with Deviation</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              <div className="form-group">
                <label>Root Cause</label>
                <textarea
                  rows={2}
                  value={editForm.rootCause}
                  onChange={(e) => setEditForm({ ...editForm, rootCause: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Corrective Action</label>
                <textarea
                  rows={2}
                  value={editForm.correctiveAction}
                  onChange={(e) => setEditForm({ ...editForm, correctiveAction: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Responsible Person</label>
                <input
                  className="input"
                  value={editForm.responsiblePerson}
                  onChange={(e) => setEditForm({ ...editForm, responsiblePerson: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
