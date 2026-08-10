import React, { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useBranch, ALL_BRANCHES } from '../hooks/useBranch.jsx';
import { canAccess, ROLE_LABELS } from '../lib/permissions.js';

const ALL_NAV_ITEMS = [
  { path: '/', icon: '📊', label: 'نظرة عامة', end: true },
  { path: '/cashier', icon: '🧾', label: 'الكاشير' },
  { path: '/sales', icon: '📈', label: 'تقارير المبيعات' },
  { path: '/customers', icon: '👥', label: 'العملاء' },
  { path: '/products', icon: '📦', label: 'المنتجات' },
  { path: '/inventory', icon: '📉', label: 'المخزون' },
  { path: '/accounting', icon: '💰', label: 'الحسابات' },
  { path: '/branches', icon: '🏬', label: 'مقارنة الفروع' },
  { path: '/users', icon: '🧑‍💼', label: 'المستخدمون' },
  { path: '/activity', icon: '🕒', label: 'آخر الأنشطة' }
];

export default function AppShell({ profile, onLogout }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [showTrialAlert, setShowTrialAlert] = useState(
    () => typeof window !== 'undefined' && !sessionStorage.getItem('trial-alert-dismissed')
  );
  const location = useLocation();
  const { branches, selected, setSelected, locked } = useBranch();
  const isAdmin = profile?.role === 'admin';

  function dismissTrialAlert() {
    sessionStorage.setItem('trial-alert-dismissed', '1');
    setShowTrialAlert(false);
  }

  const NAV_ITEMS = ALL_NAV_ITEMS.filter((item) => canAccess(item.path, profile.role));
  const BOTTOM_MAIN = NAV_ITEMS.slice(0, 4);
  const BOTTOM_MORE = NAV_ITEMS.slice(4);
  const isMoreActive = BOTTOM_MORE.some((item) => location.pathname === item.path);
  const roleLabel = ROLE_LABELS[profile.role] || profile.role;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">ك</div>
          <div className="brand-text">لوحة التحكم</div>
        </div>
        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="avatar">{(profile?.full_name || '؟').charAt(0)}</div>
            <div>
              <div className="u-name">{profile?.full_name}</div>
              <div className="u-role">{roleLabel}</div>
            </div>
          </div>
          <button className="nav-item" onClick={onLogout}>
            <span className="nav-icon">🚪</span>
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <h1>لوحة التحكم</h1>
          <div className="flex items-center gap-12">
            {!isAdmin ? (
              <span className="badge badge-muted">
                🏬 {branches.find((b) => b.id === selected)?.name || 'لا يوجد فرع مخصص لهذا الحساب'}
              </span>
            ) : (
              <select
                className="input"
                style={{ padding: '6px 10px', width: 160 }}
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
              >
                <option value={ALL_BRANCHES}>كل الفروع</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            )}
            <button className="btn btn-ghost btn-sm" onClick={onLogout}>🚪 خروج</button>
          </div>
        </header>
        <div className="content-scroll">
          <Outlet />
        </div>
      </div>

      <nav className="bottom-nav">
        {BOTTOM_MAIN.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}
            className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="bn-icon">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
        <button className={`bottom-nav-item ${isMoreActive ? 'active' : ''}`} onClick={() => setMoreOpen(true)}>
          <span className="bn-icon">⋯</span>
          <span>المزيد</span>
        </button>
      </nav>

      {moreOpen && (
        <div className="more-sheet-overlay" onClick={() => setMoreOpen(false)}>
          <div className="more-sheet" onClick={(e) => e.stopPropagation()}>
            {[...BOTTOM_MORE, { path: '__logout', icon: '🚪', label: 'خروج' }].map((item) =>
              item.path === '__logout' ? (
                <button key="logout" className="more-sheet-item" onClick={onLogout}>
                  <span className="ms-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              ) : (
                <NavLink key={item.path} to={item.path} className="more-sheet-item" onClick={() => setMoreOpen(false)}>
                  <span className="ms-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </NavLink>
              )
            )}
          </div>
        </div>
      )}

      {showTrialAlert && (
        <div className="modal-overlay" onClick={dismissTrialAlert}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>⚠️ نسخة تجريبية</h3>
              <button className="btn btn-ghost btn-sm" onClick={dismissTrialAlert}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 12, lineHeight: 1.8 }}>
                أنت الآن تستخدم النسخة التجريبية من لوحة الإدارة، لذلك بعض المميزات غير متاحة أو تعمل بشكل محدود.
              </p>
              <p style={{ marginBottom: 12, lineHeight: 1.8 }}>
                جميع المميزات الكاملة مثل الإعدادات المتقدمة، التعديلات، الإضافات، التقارير الشاملة، وإدارة النظام بالكامل متوفرة داخل نسخة نظام الكاشير الأساسية.
              </p>
              <p style={{ lineHeight: 1.8 }}>
                شكرًا لتجربتك للنظام، ونسعى دائمًا لتقديم أفضل تجربة ممكنة.
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={dismissTrialAlert}>تمام، فهمت</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
