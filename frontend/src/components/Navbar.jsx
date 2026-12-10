import React from 'react';
import { getInitials } from '../utils/formatters';

export default function Navbar({
  currentUser,
  showApiKeysPage,
  onToggleApiKeysPage,
  onLogout,
  onSelectAuthRole
}) {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="navbar-left">
          <div className="navbar-brand" onClick={() => showApiKeysPage && onToggleApiKeysPage(false)}>
            <div className="brand-badge">in</div>
            <div>
              <span className="brand-title">TalentPulse</span>
              <span className="brand-subtitle">
                {currentUser
                  ? (currentUser.role === 'recruiter' ? 'Recruiter Command Center' : 'Candidate Portal')
                  : 'Career & Hiring Portal'}
              </span>
            </div>
          </div>

          <div className="nav-links">
            <button
              type="button"
              className={`nav-tab ${showApiKeysPage ? 'active' : ''}`}
              onClick={() => onToggleApiKeysPage(!showApiKeysPage)}
            >
              🔑 API Keys & Endpoints
            </button>
          </div>
        </div>

        <div className="navbar-right">
          {currentUser ? (
            <div className="user-profile-menu">
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>
                  {currentUser.name}
                </div>
                <span className={`user-badge badge-${currentUser.role === 'system_administrator' ? 'admin' : currentUser.role}`}>
                  {currentUser.role}
                </span>
              </div>

              <div className="candidate-avatar" style={{ width: '34px', height: '34px', fontSize: '13px' }}>
                {getInitials(currentUser.name)}
              </div>

              <button
                className="btn-secondary"
                style={{ padding: '6px 12px', fontSize: '12px' }}
                onClick={onLogout}
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                className="btn-outline"
                onClick={() => onSelectAuthRole('candidate')}
              >
                Candidate Login
              </button>
              <button
                className="btn-primary"
                onClick={() => onSelectAuthRole('recruiter')}
              >
                Recruiter Login
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
