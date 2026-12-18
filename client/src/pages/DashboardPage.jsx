import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { analyticsApi } from '../api/endpoints';
import { KPIStatCard } from '../components/KPIStatCard';
import { StatusBadge } from '../components/StatusBadge';
import { ProgressBar } from '../components/ProgressBar';
import { EmptyState } from '../components/EmptyState';

const STATUS_COLORS = {
  completed: '#16a34a',
  in_progress: '#2563eb',
  planned: '#0ea5e9',
  at_risk: '#d97706',
  delayed: '#dc2626',
  draft: '#64748b',
  cancelled: '#94a3b8',
};

export const DashboardPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [priority, setPriority] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsApi.summary({ priority: priority || undefined });
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [priority]);

  if (loading) {
    return <div className="card">Loading production dashboard...</div>;
  }

  if (error) {
    return (
      <div className="alert alert-error">
        {error}{' '}
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadDashboard}>
          Retry
        </button>
      </div>
    );
  }

  const { kpis, charts, ordersRequiringAttention, recentActivity } = data;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Production & Quality Dashboard</h1>
          <p className="page-subtitle">
            Real-time overview of active orders, stage bottlenecks, and defect rates
          </p>
        </div>

        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            aria-label="Filter by priority"
          >
            <option value="">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <Link to="/orders" className="btn btn-primary">
            View All Orders
          </Link>
        </div>
      </div>

      <div className="kpi-grid">
        <KPIStatCard
          label="Active Orders"
          value={kpis.activeOrders}
          hint={`${kpis.totalOrders} total orders`}
        />
        <KPIStatCard
          label="At Risk"
          value={kpis.atRiskOrders}
          accentColor="#b45309"
          hint="Blocked or forecast late"
        />
        <KPIStatCard
          label="Delayed Orders"
          value={kpis.delayedOrders}
          accentColor="#b91c1c"
          hint="Past committed due date"
        />
        <KPIStatCard
          label="Completed"
          value={kpis.completedOrders}
          accentColor="#15803d"
        />
        <KPIStatCard
          label="Units Produced"
          value={kpis.totalUnitsProduced.toLocaleString()}
          hint={`${kpis.totalDowntimeHours} hrs downtime`}
        />
        <KPIStatCard
          label="Defect Rate"
          value={`${kpis.overallDefectRate}%`}
          accentColor={kpis.overallDefectRate > 5 ? '#b91c1c' : '#0f172a'}
          hint={`${kpis.openCriticalDefects} open critical defects`}
        />
      </div>

      <div className="grid-charts">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Daily Production Output Trend (Good vs Defect)</h2>
          </div>
          {charts.outputTrend.length === 0 ? (
            <EmptyState title="No production logs yet" description="Record stage output to see trends." />
          ) : (
            <div style={{ width: '100%', height: 270 }}>
              <ResponsiveContainer>
                <AreaChart data={charts.outputTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="goodQty"
                    name="Good Units"
                    stroke="#2563eb"
                    fill="#dbeafe"
                  />
                  <Area
                    type="monotone"
                    dataKey="defectQty"
                    name="Defective Units"
                    stroke="#dc2626"
                    fill="#fee2e2"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Order Status Distribution</h2>
          </div>
          {charts.orderStatusDistribution.length === 0 ? (
            <EmptyState title="No orders found" />
          ) : (
            <div style={{ width: '100%', height: 270 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={charts.orderStatusDistribution}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label={({ status, count }) => `${status.replace(/_/g, ' ')} (${count})`}
                  >
                    {charts.orderStatusDistribution.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={STATUS_COLORS[entry.status] || '#64748b'}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Defect Occurrences by Category</h2>
          </div>
          {charts.defectsByCategory.length === 0 ? (
            <EmptyState title="No defects recorded" />
          ) : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={charts.defectsByCategory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="category" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" name="Affected Qty" fill="#d97706" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Activity Feed</h2>
          </div>
          {recentActivity.length === 0 ? (
            <EmptyState title="No activity yet" />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 240, overflowY: 'auto' }}>
              {recentActivity.map((act) => (
                <div
                  key={act._id}
                  style={{
                    fontSize: '0.85rem',
                    paddingBottom: 8,
                    borderBottom: '1px solid #f1f5f9',
                  }}
                >
                  <div style={{ fontWeight: 500 }}>{act.message}</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    {act.actorId?.name || 'System'} •{' '}
                    {new Date(act.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Orders Requiring Attention (At Risk & Delayed)</h2>
        </div>
        {ordersRequiringAttention.length === 0 ? (
          <EmptyState
            title="All orders are on track"
            description="No delayed or blocked orders at the moment."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order Code</th>
                  <th>Customer / Product</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Progress</th>
                  <th>Due Date</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {ordersRequiringAttention.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link
                        to={`/orders/${o.id}`}
                        style={{ color: '#1d4ed8', fontWeight: 600 }}
                      >
                        {o.orderCode}
                      </Link>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{o.customerName}</div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{o.productName}</div>
                    </td>
                    <td><StatusBadge value={o.priority} /></td>
                    <td><StatusBadge value={o.status} /></td>
                    <td style={{ minWidth: 120 }}><ProgressBar value={o.completionPct} /></td>
                    <td>{new Date(o.dueDate).toLocaleDateString()}</td>
                    <td style={{ fontSize: '0.82rem', color: '#b91c1c' }}>
                      {o.riskReason || 'Schedule risk'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
