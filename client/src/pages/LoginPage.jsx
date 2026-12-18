import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const LoginPage = () => {
  const { login, signup } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('Production');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirectForRole = (user) => {
    if (user.role === 'admin' || user.role === 'manager') {
      navigate('/dashboard');
    } else {
      navigate('/orders');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user =
        mode === 'login'
          ? await login(email, password)
          : await signup({ name, email, password, department });
      redirectForRole(user);
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail, demoPw) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPw);
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
          <div className="brand-icon">LP</div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.25rem' }}>LoomPulse</h1>
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#475569' }}>
              Textile Production Delay & Defect Tracker
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          <button
            type="button"
            className={`btn ${mode === 'login' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ flex: 1 }}
            onClick={() => { setMode('login'); setError(''); }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`btn ${mode === 'signup' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ flex: 1 }}
            onClick={() => { setMode('signup'); setError(''); }}
          >
            Create Account
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <>
              <div className="form-group">
                <label htmlFor="name">Full Name</label>
                <input
                  id="name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="e.g. Meera Krishnan"
                />
              </div>
              <div className="form-group">
                <label htmlFor="department">Department / Section</label>
                <input
                  id="department"
                  className="input"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Stitching Line A"
                />
              </div>
            </>
          )}

          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="manager@textiletrack.demo"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 6 }}
            disabled={submitting}
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In to Workspace'
              : 'Register as Operator'}
          </button>
        </form>

        <div className="demo-box">
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>
            Quick Fill Demo Accounts (after seeding):
          </div>
          <div className="demo-grid">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillDemo('manager@textiletrack.demo', 'Manager@123')}
            >
              Manager
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillDemo('supervisor@textiletrack.demo', 'Supervisor@123')}
            >
              Supervisor
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillDemo('operator@textiletrack.demo', 'Operator@123')}
            >
              Operator
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillDemo('admin@textiletrack.demo', 'Admin@123')}
            >
              Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
