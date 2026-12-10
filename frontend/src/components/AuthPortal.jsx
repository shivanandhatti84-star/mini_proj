import React from 'react';

export default function AuthPortal({
  selectedAuthRole,
  setSelectedAuthRole,
  authMode,
  setAuthMode,
  authFormData,
  setAuthFormData,
  authError,
  setAuthError,
  onSubmit,
  onQuickDemoLogin
}) {
  return (
    <div className="auth-portal-hero">
      <div className="portal-header">
        <h1 className="portal-title">Welcome to TalentPulse</h1>
        <p className="portal-subtitle">
          The high-performance recruiter & candidate match portal. Choose your role below to sign in or create an account.
        </p>
      </div>

      <div className="portal-card">
        {/* Role Selector Tabs */}
        <div className="role-tab-group">
          <button
            type="button"
            className={`role-tab-btn ${selectedAuthRole === 'candidate' ? 'active' : ''}`}
            onClick={() => { setSelectedAuthRole('candidate'); setAuthError(''); }}
          >
            <span style={{ fontSize: '18px' }}>🎓</span>
            <span className="role-tab-title">Candidate</span>
            <span className="role-tab-sub">Seeking Engineering Jobs</span>
          </button>

          <button
            type="button"
            className={`role-tab-btn ${selectedAuthRole === 'recruiter' ? 'active' : ''}`}
            onClick={() => { setSelectedAuthRole('recruiter'); setAuthError(''); }}
          >
            <span style={{ fontSize: '18px' }}>💼</span>
            <span className="role-tab-title">Recruiter</span>
            <span className="role-tab-sub">Hiring Tech Talent</span>
          </button>
        </div>

        {/* Sub-Tabs: Sign In vs Sign Up */}
        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${authMode === 'login' ? 'active' : ''}`}
            onClick={() => { setAuthMode('login'); setAuthError(''); }}
          >
            Sign In as {selectedAuthRole === 'candidate' ? 'Candidate' : 'Recruiter'}
          </button>
          <button
            type="button"
            className={`auth-tab ${authMode === 'register' ? 'active' : ''}`}
            onClick={() => { setAuthMode('register'); setAuthError(''); }}
          >
            Create New {selectedAuthRole === 'candidate' ? 'Candidate' : 'Recruiter'} Account
          </button>
        </div>

        <form onSubmit={onSubmit} style={{ padding: '22px' }}>
          {authError && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px', borderRadius: '6px', fontSize: '13px', marginBottom: '14px' }}>
              {authError}
            </div>
          )}

          {authMode === 'register' && (
            <>
              <div className="form-group-clean">
                <label>Full Name *</label>
                <input
                  type="text"
                  required
                  className="form-control"
                  placeholder={selectedAuthRole === 'candidate' ? 'e.g. Alice Johnson' : 'e.g. Marcus Vance'}
                  value={authFormData.name}
                  onChange={(e) => setAuthFormData({ ...authFormData, name: e.target.value })}
                />
              </div>

              {selectedAuthRole === 'recruiter' && (
                <div className="form-group-clean">
                  <label>Hiring Organization / Company Name *</label>
                  <input
                    type="text"
                    required
                    className="form-control"
                    placeholder="e.g. TechCorp, Google, Stripe"
                    value={authFormData.company}
                    onChange={(e) => setAuthFormData({ ...authFormData, company: e.target.value })}
                  />
                </div>
              )}
            </>
          )}

          <div className="form-group-clean">
            <label>Email Address *</label>
            <input
              type="email"
              required
              className="form-control"
              placeholder={selectedAuthRole === 'candidate' ? 'candidate@example.com' : 'recruiter@example.com'}
              value={authFormData.email}
              onChange={(e) => setAuthFormData({ ...authFormData, email: e.target.value })}
            />
          </div>

          <div className="form-group-clean">
            <label>Password *</label>
            <input
              type="password"
              required
              className="form-control"
              placeholder="••••••••"
              value={authFormData.password}
              onChange={(e) => setAuthFormData({ ...authFormData, password: e.target.value })}
            />
          </div>

          <button type="submit" className="btn-primary" style={{ width: '100%', padding: '10px', marginTop: '8px' }}>
            {authMode === 'login' ? `Login as ${selectedAuthRole}` : `Create ${selectedAuthRole} Account`}
          </button>

          {/* 1-Click Demo Logins */}
          <div className="demo-login-box">
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#475569', textTransform: 'uppercase' }}>
              1-Click Instant Demo Login:
            </span>
            <div className="demo-buttons">
              <button
                type="button"
                className="btn-outline"
                style={{ fontSize: '12px', padding: '5px 12px' }}
                onClick={() => onQuickDemoLogin('candidate@example.com', 'Password123!')}
              >
                🎓 Login as Candidate (Alice)
              </button>
              <button
                type="button"
                className="btn-outline"
                style={{ fontSize: '12px', padding: '5px 12px' }}
                onClick={() => onQuickDemoLogin('recruiter@example.com', 'Password123!')}
              >
                💼 Login as Recruiter (Marcus)
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
