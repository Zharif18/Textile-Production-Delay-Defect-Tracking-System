import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  AlertTriangle,
  FileBarChart2,
  Users,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const AppLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isManagerOrAdmin = user?.role === 'admin' || user?.role === 'manager';
  const isAdmin = user?.role === 'admin';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-icon">LP</div>
          <div>
            <span className="brand-title">LoomPulse</span>
            <span className="brand-sub">Textile Production Tracker</span>
          </div>
        </div>

        <nav className="nav-links">
          {isManagerOrAdmin && (
            <NavLink
              to="/dashboard"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={closeSidebar}
            >
              <LayoutDashboard size={18} />
              Dashboard
            </NavLink>
          )}

          <NavLink
            to="/orders"
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            onClick={closeSidebar}
          >
            <ClipboardList size={18} />
            Production Orders
          </NavLink>

          <NavLink
            to="/defects"
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            onClick={closeSidebar}
          >
            <AlertTriangle size={18} />
            Defects & Quality
          </NavLink>

          {isManagerOrAdmin && (
            <NavLink
              to="/reports"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={closeSidebar}
            >
              <FileBarChart2 size={18} />
              Analytics & Reports
            </NavLink>
          )}

          {isAdmin && (
            <NavLink
              to="/admin/users"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={closeSidebar}
            >
              <Users size={18} />
              User Management
            </NavLink>
          )}
        </nav>

        <button
          type="button"
          className="nav-item"
          style={{ background: 'none', border: 'none', cursor: 'pointer', width: '100%' }}
          onClick={handleLogout}
        >
          <LogOut size={18} />
          Sign Out
        </button>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-toggle"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle navigation"
            >
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>
              Textile Delay & Defect Tracking
            </span>
          </div>

          <div className="topbar-right">
            <div className="user-pill">
              <span>{user?.name}</span>
              <span className="role-tag">{user?.role}</span>
            </div>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
