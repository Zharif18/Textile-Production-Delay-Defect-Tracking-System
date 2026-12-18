import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { ordersApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';
import { ProgressBar } from '../components/ProgressBar';
import { EmptyState } from '../components/EmptyState';

export const OrdersPage = () => {
  const { user } = useAuth();
  const canCreate = user?.role === 'admin' || user?.role === 'manager';

  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [page, setPage] = useState(1);

  const [showModal, setShowModal] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    orderCode: '',
    customerName: '',
    productName: '',
    material: '',
    quantity: 500,
    unit: 'pieces',
    priority: 'medium',
    productionLine: 'Line A',
    plannedStartDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
    notes: '',
  });

  const fetchOrders = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await ordersApi.list({
        search: search || undefined,
        status: status || undefined,
        priority: priority || undefined,
        page,
        limit: 15,
      });
      setOrders(res.data.orders);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(err.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [status, priority, page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchOrders();
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      await ordersApi.create(form);
      setShowModal(false);
      setForm({
        ...form,
        orderCode: '',
        customerName: '',
        productName: '',
        material: '',
        notes: '',
      });
      fetchOrders();
    } catch (err) {
      setFormError(err.message || 'Failed to create order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Production Orders</h1>
          <p className="page-subtitle">
            Track textile batches across preparation, cutting, stitching, finishing, and dispatch
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowModal(true)}
          >
            <Plus size={16} />
            New Production Order
          </button>
        )}
      </div>

      <div className="card">
        <form className="filter-bar" onSubmit={handleSearchSubmit}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 220 }}>
            <Search size={16} color="#64748b" />
            <input
              className="input"
              style={{ width: '100%' }}
              placeholder="Search order code, customer, product, fabric..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          >
            <option value="">All Statuses</option>
            <option value="planned">Planned</option>
            <option value="in_progress">In Progress</option>
            <option value="at_risk">At Risk</option>
            <option value="delayed">Delayed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <select
            value={priority}
            onChange={(e) => { setPriority(e.target.value); setPage(1); }}
          >
            <option value="">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <button type="submit" className="btn btn-secondary">
            Apply
          </button>
        </form>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div style={{ padding: 24, color: '#64748b' }}>Loading orders...</div>
        ) : orders.length === 0 ? (
          <EmptyState
            title="No production orders match your filters"
            description="Try clearing filters or create a new production order."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Order Code</th>
                    <th>Customer</th>
                    <th>Product & Material</th>
                    <th>Qty</th>
                    <th>Current Stage</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Completion</th>
                    <th>Due Date</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order._id}>
                      <td>
                        <Link
                          to={`/orders/${order._id}`}
                          style={{ color: '#1d4ed8', fontWeight: 600 }}
                        >
                          {order.orderCode}
                        </Link>
                      </td>
                      <td>{order.customerName}</td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{order.productName}</div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{order.material}</div>
                      </td>
                      <td>{order.quantity} {order.unit}</td>
                      <td>{order.currentStage || '-'}</td>
                      <td><StatusBadge value={order.priority} /></td>
                      <td><StatusBadge value={order.status} /></td>
                      <td style={{ minWidth: 120 }}>
                        <ProgressBar value={order.completionPct} />
                      </td>
                      <td>{new Date(order.dueDate).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 14,
                fontSize: '0.85rem',
                color: '#475569',
              }}
            >
              <span>
                Page {pagination.page} of {pagination.pages || 1} ({pagination.total} orders)
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page >= pagination.pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {showModal && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">Create Production Order</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowModal(false)}
              >
                Close
              </button>
            </div>

            {formError && <div className="alert alert-error">{formError}</div>}

            <form onSubmit={handleCreateOrder}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Order Code *</label>
                  <input
                    className="input"
                    required
                    placeholder="TX-2026-015"
                    value={form.orderCode}
                    onChange={(e) => setForm({ ...form, orderCode: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Customer Name *</label>
                  <input
                    className="input"
                    required
                    placeholder="Demo Apparel Co."
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Product Name *</label>
                  <input
                    className="input"
                    required
                    placeholder="Cotton Polo Shirt"
                    value={form.productName}
                    onChange={(e) => setForm({ ...form, productName: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Fabric / Material *</label>
                  <input
                    className="input"
                    required
                    placeholder="Combed Cotton Jersey"
                    value={form.material}
                    onChange={(e) => setForm({ ...form, material: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    className="input"
                    required
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>Unit</label>
                  <input
                    className="input"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Production Line</label>
                  <input
                    className="input"
                    value={form.productionLine}
                    onChange={(e) => setForm({ ...form, productionLine: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Planned Start Date *</label>
                  <input
                    type="date"
                    className="input"
                    required
                    value={form.plannedStartDate}
                    onChange={(e) => setForm({ ...form, plannedStartDate: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Due Date *</label>
                  <input
                    type="date"
                    className="input"
                    required
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional route or quality instructions..."
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
