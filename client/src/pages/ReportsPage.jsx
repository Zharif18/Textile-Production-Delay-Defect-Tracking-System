import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { analyticsApi } from '../api/endpoints';
import { EmptyState } from '../components/EmptyState';

export const ReportsPage = () => {
  const [type, setType] = useState('orders');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [report, setReport] = useState({ headers: [], rows: [], filters: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReport = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsApi.report({
        type,
        from: from || undefined,
        to: to || undefined,
      });
      setReport(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [type]);

  const handleExportCsv = async () => {
    try {
      const blob = await analyticsApi.exportCsv({
        type,
        from: from || undefined,
        to: to || undefined,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `textile-${type}-report.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || 'Failed to export CSV');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics & Operational Reports</h1>
          <p className="page-subtitle">
            Generate filtered order, defect, and delay reports with CSV export
          </p>
        </div>

        <button type="button" className="btn btn-primary" onClick={handleExportCsv}>
          <Download size={16} />
          Export CSV
        </button>
      </div>

      <div className="card">
        <div className="filter-bar">
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="orders">Order-wise Production Report</option>
            <option value="defects">Defect & Quality Report</option>
            <option value="delays">Delay & Bottleneck Report</option>
          </select>

          <input
            type="date"
            className="input"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            aria-label="From date"
          />
          <input
            type="date"
            className="input"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            aria-label="To date"
          />

          <button type="button" className="btn btn-secondary" onClick={fetchReport}>
            Apply Filters
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div style={{ padding: 24, color: '#64748b' }}>Generating report...</div>
        ) : report.rows.length === 0 ? (
          <EmptyState title="No records found for the selected filters" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {report.headers.map((h) => (
                    <th key={h.key}>{h.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.rows.map((row, idx) => (
                  <tr key={idx}>
                    {report.headers.map((h) => (
                      <td key={h.key}>{row[h.key]}</td>
                    ))}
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
