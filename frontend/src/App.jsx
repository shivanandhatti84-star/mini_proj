import React, { useState, useEffect } from 'react';
import './App.css';

export default function App() {
  // Auth State
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [currentUser, setCurrentUser] = useState(null);

  // Auth Portal Form State (Candidate vs Recruiter)
  const [selectedAuthRole, setSelectedAuthRole] = useState('candidate'); // 'candidate' | 'recruiter'
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [authFormData, setAuthFormData] = useState({
    name: '',
    email: '',
    password: '',
    company: ''
  });
  const [authError, setAuthError] = useState('');

  // Candidate Dashboard State
  const [candidateViewTab, setCandidateViewTab] = useState('jobs'); // 'jobs' | 'my-applications'
  const [myApplications, setMyApplications] = useState([]);
  const [appliedJobIds, setAppliedJobIds] = useState(new Set());

  // Recruiter Dashboard State
  const [recruiterViewTab, setRecruiterViewTab] = useState('search'); // 'search' | 'postings' | 'applicants'
  const [recentApplications, setRecentApplications] = useState([]);

  // Job Search State (Kaggle arshkon/linkedin-job-postings)
  const [jobs, setJobs] = useState([]);
  const [jobQuery, setJobQuery] = useState('');
  const [jobLocation, setJobLocation] = useState('');
  const [jobWorkType, setJobWorkType] = useState('');
  const [selectedJob, setSelectedJob] = useState(null);
  const [isPostJobOpen, setIsPostJobOpen] = useState(false);

  // Candidate Search State (For Recruiters)
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [minExp, setMinExp] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [candidateMetrics, setCandidateMetrics] = useState({ latency: null, totalMatches: 0, tokens: [] });
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [isAddCandidateOpen, setIsAddCandidateOpen] = useState(false);

  // General Loading & Status
  const [loading, setLoading] = useState(false);
  const [systemStatus, setSystemStatus] = useState({ connected: false, db: 'Checking...', ping: null });
  const [indexVersion, setIndexVersion] = useState(null);
  const [isRebuildingIndex, setIsRebuildingIndex] = useState(false);

  // Initial Data Load
  useEffect(() => {
    checkHealth();
    fetchIndexStatus();
    fetchJobs('', '', '');
    fetchCandidates('', '', '');
    if (token) {
      fetchCurrentUser(token);
    }
  }, []);

  // Fetch current user details
  const fetchCurrentUser = async (authToken) => {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      const data = await res.json();
      if (data.success) {
        setCurrentUser(data.user);
        if (data.user.role === 'candidate') {
          fetchMyApplications(authToken);
        } else {
          fetchRecentApplications(authToken);
        }
      } else {
        handleLogout();
      }
    } catch (err) {
      console.error('Failed to verify user token:', err);
    }
  };

  const checkHealth = async () => {
    try {
      const start = performance.now();
      const res = await fetch('/api/db-test');
      const data = await res.json();
      const ping = Math.round(performance.now() - start);
      if (data.status === 'connected') {
        setSystemStatus({ connected: true, db: 'Online', ping });
      }
    } catch (err) {
      setSystemStatus({ connected: false, db: 'Offline', ping: null });
    }
  };

  const fetchIndexStatus = async () => {
    try {
      const res = await fetch('/api/index/status');
      const data = await res.json();
      if (data.success && data.activeVersion) {
        setIndexVersion(data.activeVersion);
      }
    } catch (err) {
      console.error('Failed to load index status:', err);
    }
  };

  const handleRebuildIndex = async () => {
    setIsRebuildingIndex(true);
    try {
      const res = await fetch('/api/index/rebuild', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shards: 4 })
      });
      const data = await res.json();
      if (data.success) {
        setIndexVersion(data.version);
        alert(`⚡ Parallel Indexing Complete!\n• Shards: 4 Parallel Workers\n• K-Way Merge: ${data.mergeElapsedMs}ms\n• Total Time: ${data.totalDurationMs}ms\n• Published Version #${data.version.version_number}`);
        fetchCandidates(query, location, minExp);
      }
    } catch (err) {
      alert('Index rebuild error: ' + err.message);
    } finally {
      setIsRebuildingIndex(false);
    }
  };

  // --- Auth Handlers ---
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';

    try {
      const payload = {
        ...authFormData,
        role: selectedAuthRole
      };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.success) {
        localStorage.setItem('token', data.token);
        setToken(data.token);
        setCurrentUser(data.user);
        setAuthFormData({ name: '', email: '', password: '', company: '' });
        if (data.user.role === 'candidate') {
          fetchMyApplications(data.token);
        } else {
          fetchRecentApplications(data.token);
        }
      } else {
        setAuthError(data.message || 'Authentication error.');
      }
    } catch (err) {
      setAuthError('Network error connecting to backend.');
    }
  };

  const handleQuickDemoLogin = async (email, password) => {
    setAuthError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem('token', data.token);
        setToken(data.token);
        setCurrentUser(data.user);
        if (data.user.role === 'candidate') {
          fetchMyApplications(data.token);
        } else {
          fetchRecentApplications(data.token);
        }
      } else {
        setAuthError(data.message);
      }
    } catch (err) {
      setAuthError('Failed to login.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken('');
    setCurrentUser(null);
    setMyApplications([]);
    setAppliedJobIds(new Set());
  };

  // --- Candidate Actions ---
  const fetchMyApplications = async (authToken) => {
    try {
      const res = await fetch('/api/applications/my', {
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      const data = await res.json();
      if (data.success) {
        setMyApplications(data.data);
        const ids = new Set(data.data.map(a => a.job_id));
        setAppliedJobIds(ids);
      }
    } catch (err) {
      console.error('Error fetching my applications:', err);
    }
  };

  const handleApplyToJob = async (job) => {
    if (!token) {
      alert('Please sign in as a candidate to apply.');
      return;
    }
    try {
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          job_id: job.id,
          years_of_experience: 3.0,
          location: job.location,
          resume_note: `Application submitted by ${currentUser?.name || 'Candidate'}`
        })
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message);
        fetchMyApplications(token);
        fetchJobs(jobQuery, jobLocation, jobWorkType);
      } else {
        if (res.status === 401) {
          handleLogout();
        }
        alert(data.message || 'Application failed.');
      }
    } catch (err) {
      alert('Network error submitting application.');
    }
  };

  // --- Recruiter Actions ---
  const fetchRecentApplications = async (authToken) => {
    try {
      const res = await fetch('/api/applications/recent', {
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      const data = await res.json();
      if (data.success) {
        setRecentApplications(data.data);
      }
    } catch (err) {
      console.error('Error fetching recent applications:', err);
    }
  };

  const fetchJobs = async (jq, jloc, jwt) => {
    try {
      const params = new URLSearchParams();
      if (jq) params.append('q', jq);
      if (jloc) params.append('location', jloc);
      if (jwt) params.append('work_type', jwt);

      const res = await fetch(`/api/jobs?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setJobs(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch jobs:', err);
    }
  };

  const fetchCandidates = async (searchQ, loc, exp) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQ) params.append('q', searchQ);
      if (loc) params.append('location', loc);
      if (exp) params.append('min_exp', exp);

      const endpoint = searchQ || loc || exp 
        ? `/api/search?${params.toString()}`
        : '/api/candidates';

      const res = await fetch(endpoint);
      const data = await res.json();

      if (data.success) {
        if (data.results) {
          setCandidates(data.results);
          setCandidateMetrics({
            latency: data.execution_time_ms,
            totalMatches: data.total_matches,
            tokens: data.normalized_tokens || [],
            algorithm: data.algorithm || 'Okapi BM25 + Min-Heap'
          });
        } else if (data.data) {
          setCandidates(data.data);
          setCandidateMetrics({
            latency: 1.2,
            totalMatches: data.count,
            tokens: [],
            algorithm: 'Direct DB Scan'
          });
        }
      }
    } catch (err) {
      console.error('Search candidates error:', err);
    } finally {
      setLoading(false);
    }
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.split(' ');
    return parts.length > 1 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : parts[0][0].toUpperCase();
  };

  const popularSkills = ['React', 'JavaScript', 'Python', 'PostgreSQL', 'Docker', 'AWS', 'Node.js', 'Kubernetes'];

  return (
    <div className="app-wrapper">
      {/* 1. Universal Top Navigation Bar */}
      <header className="navbar">
        <div className="navbar-inner">
          <div className="navbar-left">
            <div className="navbar-brand">
              <div className="brand-badge">in</div>
              <div>
                <span className="brand-title">TalentPulse</span>
                <span className="brand-subtitle">
                  {currentUser ? (currentUser.role === 'recruiter' ? 'Recruiter Command Center' : 'Candidate Portal') : 'Career & Hiring Portal'}
                </span>
              </div>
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

                <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '12px' }} onClick={handleLogout}>
                  Sign Out
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '8px' }}>
                <button 
                  className="btn-outline" 
                  onClick={() => { setSelectedAuthRole('candidate'); setAuthMode('login'); }}
                >
                  Candidate Login
                </button>
                <button 
                  className="btn-primary" 
                  onClick={() => { setSelectedAuthRole('recruiter'); setAuthMode('login'); }}
                >
                  Recruiter Login
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* =========================================================================
          VIEW 1: UNAUTHENTICATED LANDING / ROLE-BASED LOGIN PAGE
          ========================================================================= */}
      {!currentUser && (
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

            <form onSubmit={handleAuthSubmit} style={{ padding: '22px' }}>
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

              {/* 1-Click Demo Logins for Instant Testing */}
              <div className="demo-login-box">
                <span style={{ fontSize: '11px', fontWeight: '700', color: '#475569', textTransform: 'uppercase' }}>
                  1-Click Instant Demo Login:
                </span>
                <div className="demo-buttons">
                  <button 
                    type="button" 
                    className="btn-outline" 
                    style={{ fontSize: '12px', padding: '5px 12px' }}
                    onClick={() => handleQuickDemoLogin('candidate@example.com', 'Password123!')}
                  >
                    🎓 Login as Candidate (Alice)
                  </button>
                  <button 
                    type="button" 
                    className="btn-outline" 
                    style={{ fontSize: '12px', padding: '5px 12px' }}
                    onClick={() => handleQuickDemoLogin('recruiter@example.com', 'Password123!')}
                  >
                    💼 Login as Recruiter (Marcus)
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 2: CANDIDATE DASHBOARD (Candidate Point of View with Job Hiring Cards)
          ========================================================================= */}
      {currentUser && currentUser.role === 'candidate' && (
        <>
          {/* Candidate Welcome Banner */}
          <section className="dashboard-banner">
            <div className="dashboard-banner-inner">
              <div className="dashboard-greeting">
                <h2>Welcome, {currentUser.name} 🎓</h2>
                <p>Explore {jobs.length} verified engineering openings and track your application statuses in real time.</p>
              </div>

              <div className="view-tabs" style={{ margin: 0 }}>
                <button 
                  className={`view-tab-btn ${candidateViewTab === 'jobs' ? 'active' : ''}`}
                  onClick={() => setCandidateViewTab('jobs')}
                >
                  💼 Explore Openings ({jobs.length})
                </button>
                <button 
                  className={`view-tab-btn ${candidateViewTab === 'my-applications' ? 'active' : ''}`}
                  onClick={() => setCandidateViewTab('my-applications')}
                >
                  📋 My Applications ({myApplications.length})
                </button>
              </div>
            </div>
          </section>

          {/* TAB A: Job Hiring Cards (Candidate Point of View) */}
          {candidateViewTab === 'jobs' && (
            <>
              {/* Naukri-Style Job Search Bar */}
              <section className="search-banner">
                <div className="search-banner-inner">
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      fetchJobs(jobQuery, jobLocation, jobWorkType);
                    }} 
                    className="search-bar-card"
                  >
                    <div className="search-field">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                      </svg>
                      <input
                        type="text"
                        placeholder="Search by role, company, or tech stack (e.g. 'Google', 'React', 'Python')..."
                        value={jobQuery}
                        onChange={(e) => setJobQuery(e.target.value)}
                      />
                    </div>

                    <div className="search-field-divider"></div>

                    <div className="search-field-location">
                      <select 
                        value={jobLocation} 
                        onChange={(e) => {
                          setJobLocation(e.target.value);
                          fetchJobs(jobQuery, e.target.value, jobWorkType);
                        }}
                      >
                        <option value="">All Locations</option>
                        <option value="Bangalore">Bangalore</option>
                        <option value="Hyderabad">Hyderabad</option>
                        <option value="Pune">Pune</option>
                        <option value="Remote">Remote</option>
                      </select>
                    </div>

                    <div className="search-field-divider"></div>

                    <div className="search-field-exp">
                      <select 
                        value={jobWorkType} 
                        onChange={(e) => {
                          setJobWorkType(e.target.value);
                          fetchJobs(jobQuery, jobLocation, e.target.value);
                        }}
                      >
                        <option value="">All Work Types</option>
                        <option value="Full-time">Full-time</option>
                        <option value="Hybrid">Hybrid</option>
                        <option value="Remote">Remote</option>
                      </select>
                    </div>

                    <div className="search-btn-wrap">
                      <button type="submit" className="btn-primary" style={{ padding: '10px 22px' }}>
                        Find Jobs
                      </button>
                    </div>
                  </form>
                </div>
              </section>

              {/* Job Hiring Cards Feed */}
              <div className="main-content">
                <aside className="sidebar">
                  <div className="card filter-card">
                    <span className="filter-title">Candidate Profile</span>
                    <div style={{ marginTop: '10px', fontSize: '13px' }}>
                      <div style={{ fontWeight: '700', color: '#0f172a' }}>{currentUser.name}</div>
                      <div style={{ color: '#64748b', fontSize: '12px' }}>{currentUser.email}</div>
                    </div>

                    <div style={{ marginTop: '14px', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
                      <div className="stat-row">
                        <span>Jobs Applied:</span>
                        <strong style={{ color: '#0a66c2' }}>{myApplications.length}</strong>
                      </div>
                      <div className="stat-row">
                        <span>Total Openings:</span>
                        <strong>{jobs.length}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="stats-box">
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#0f172a', display: 'block', marginBottom: '6px' }}>
                      Verified Job Partners
                    </span>
                    <p style={{ fontSize: '12px', color: '#64748b', lineHeight: '1.4' }}>
                      Live roles synced from Google, Netflix, Stripe, Apple, Amazon, and top startups.
                    </p>
                  </div>
                </aside>

                <main className="results-column">
                  <div className="card results-header-bar">
                    <span className="results-count">
                      Showing <strong>{jobs.length}</strong> Job Hiring Cards
                      {jobQuery && <span> matching <strong>"{jobQuery}"</strong></span>}
                    </span>
                  </div>

                  {jobs.map(job => {
                    const isAlreadyApplied = appliedJobIds.has(job.id);

                    return (
                      <div key={job.id} className="card job-card">
                        <div className="job-card-top">
                          <div>
                            <h4 className="job-title" onClick={() => setSelectedJob(job)}>
                              {job.title}
                            </h4>
                            <div className="job-company">{job.company}</div>
                          </div>

                          {isAlreadyApplied ? (
                            <span className="app-status-badge status-applied">
                              ✓ Applied
                            </span>
                          ) : (
                            <span className="linkedin-source-badge">
                              {job.source === 'linkedin' ? 'LinkedIn Verified' : 'Direct Hiring'}
                            </span>
                          )}
                        </div>

                        <div className="job-tags-row">
                          <span className="work-type-pill">📍 {job.location} • {job.work_type}</span>
                          {job.salary_info && <span className="salary-tag">💰 {job.salary_info}</span>}
                          <span style={{ fontSize: '12px', color: '#64748b' }}>
                            💼 {job.min_experience} yrs min exp
                          </span>
                          <span style={{ fontSize: '12px', color: '#64748b' }}>
                            👁️ {job.views_count} views • 👥 {job.applies_count} applicants
                          </span>
                        </div>

                        <p className="job-desc-preview">
                          {job.description.length > 220 ? `${job.description.slice(0, 220)}...` : job.description}
                        </p>

                        <div className="candidate-skills-row">
                          {(job.required_skills || []).map((skill, i) => (
                            <span key={i} className="badge-skill">
                              {skill}
                            </span>
                          ))}
                        </div>

                        <div className="job-card-actions">
                          <button className="btn-outline" onClick={() => setSelectedJob(job)}>
                            View Job Details
                          </button>

                          {isAlreadyApplied ? (
                            <button className="btn-secondary" disabled style={{ cursor: 'default' }}>
                              ✓ Application Submitted
                            </button>
                          ) : (
                            <button 
                              className="btn-primary"
                              onClick={() => handleApplyToJob(job)}
                            >
                               Easy Apply
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </main>
              </div>
            </>
          )}

          {/* TAB B: My Applications (Candidate Tracker) */}
          {candidateViewTab === 'my-applications' && (
            <div className="main-content" style={{ flexDirection: 'column' }}>
              <div className="card" style={{ width: '100%', padding: '20px' }}>
                <h3 style={{ marginBottom: '12px', color: '#0f172a' }}>
                  📋 My Submitted Job Applications
                </h3>
                <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '18px' }}>
                  Track your application status across top companies.
                </p>

                {myApplications.length === 0 ? (
                  <div className="empty-box">
                    <h4>No Applications Submitted Yet</h4>
                    <p style={{ color: '#64748b', fontSize: '13px', margin: '8px 0 16px' }}>
                      Browse the open job hiring cards and click "Easy Apply" to apply in one click!
                    </p>
                    <button className="btn-primary" onClick={() => setCandidateViewTab('jobs')}>
                      Browse Job Openings
                    </button>
                  </div>
                ) : (
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Job Title</th>
                        <th>Company</th>
                        <th>Location</th>
                        <th>Work Type</th>
                        <th>Compensation</th>
                        <th>Application Status</th>
                        <th>Applied On</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myApplications.map(app => (
                        <tr key={app.id}>
                          <td><strong>{app.job_title}</strong></td>
                          <td style={{ color: '#0a66c2', fontWeight: '600' }}>{app.job_company}</td>
                          <td>📍 {app.job_location}</td>
                          <td>{app.work_type}</td>
                          <td>{app.salary_info || 'Competitive'}</td>
                          <td>
                            <span className={`app-status-badge status-${app.status}`}>
                              {app.status}
                            </span>
                          </td>
                          <td>{new Date(app.created_at).toLocaleDateString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* =========================================================================
          VIEW 3: RECRUITER DASHBOARD (Recruiter Point of View - Search & Post Jobs)
          ========================================================================= */}
      {currentUser && (currentUser.role === 'recruiter' || currentUser.role === 'system_administrator') && (
        <>
          {/* Recruiter Welcome Banner */}
          <section className="dashboard-banner">
            <div className="dashboard-banner-inner">
              <div className="dashboard-greeting">
                <h2>Recruiter Command Center 💼</h2>
                <p>
                  Hiring for <strong>{currentUser.company || 'Enterprise Talent'}</strong>. Search candidate dossiers with BM25 algorithmic scoring or publish new openings.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button 
                  className={`view-tab-btn ${recruiterViewTab === 'search' ? 'active' : ''}`}
                  onClick={() => setRecruiterViewTab('search')}
                >
                  👥 Candidate Search
                </button>
                <button 
                  className={`view-tab-btn ${recruiterViewTab === 'postings' ? 'active' : ''}`}
                  onClick={() => setRecruiterViewTab('postings')}
                >
                  💼 Job Postings ({jobs.length})
                </button>
                <button 
                  className={`view-tab-btn ${recruiterViewTab === 'applicants' ? 'active' : ''}`}
                  onClick={() => setRecruiterViewTab('applicants')}
                >
                  📥 Applicants Inbox ({recentApplications.length})
                </button>
                <button 
                  className="btn-primary"
                  onClick={() => setIsPostJobOpen(true)}
                >
                  + Post New Job
                </button>
              </div>
            </div>
          </section>

          {/* TAB A: Recruiter Candidate Search */}
          {recruiterViewTab === 'search' && (
            <>
              {/* Recruiter Search Controls */}
              <section className="search-banner">
                <div className="search-banner-inner">
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      fetchCandidates(query, location, minExp);
                    }} 
                    className="search-bar-card"
                  >
                    <div className="search-field">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                      </svg>
                      <input
                        type="text"
                        placeholder="Search candidate skills, designation (e.g. 'React', 'js', 'Python lead')..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </div>

                    <div className="search-field-divider"></div>

                    <div className="search-field-location">
                      <select 
                        value={location} 
                        onChange={(e) => {
                          setLocation(e.target.value);
                          fetchCandidates(query, e.target.value, minExp);
                        }}
                      >
                        <option value="">All Locations</option>
                        <option value="Bangalore">Bangalore</option>
                        <option value="Hyderabad">Hyderabad</option>
                        <option value="Pune">Pune</option>
                        <option value="Remote">Remote</option>
                      </select>
                    </div>

                    <div className="search-field-divider"></div>

                    <div className="search-field-exp">
                      <select 
                        value={minExp} 
                        onChange={(e) => {
                          setMinExp(e.target.value);
                          fetchCandidates(query, location, e.target.value);
                        }}
                      >
                        <option value="">Any Experience</option>
                        <option value="2">2+ Years</option>
                        <option value="4">4+ Years</option>
                        <option value="6">6+ Years</option>
                      </select>
                    </div>

                    <div className="search-btn-wrap">
                      <button type="submit" className="btn-primary" style={{ padding: '10px 22px' }}>
                        Search Candidates
                      </button>
                    </div>
                  </form>

                  <div className="quick-tags">
                    <span className="quick-tag-label">Popular Searches:</span>
                    {popularSkills.map(skill => (
                      <button
                        key={skill}
                        type="button"
                        className={`quick-tag-pill ${query.toLowerCase() === skill.toLowerCase() ? 'active' : ''}`}
                        onClick={() => {
                          setQuery(skill);
                          fetchCandidates(skill, location, minExp);
                        }}
                      >
                        {skill}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Recruiter Candidate Feed */}
              <div className="main-content">
                <aside className="sidebar">
                  <div className="card filter-card">
                    <span className="filter-title">Recruiter Filters</span>
                    <div className="filter-group" style={{ marginTop: '12px' }}>
                      <label className="filter-label">Location</label>
                      {['Bangalore', 'Hyderabad', 'Pune', 'Remote'].map(loc => (
                        <label key={loc} className="filter-option">
                          <input
                            type="radio"
                            name="recLoc"
                            checked={location === loc}
                            onChange={() => {
                              const next = location === loc ? '' : loc;
                              setLocation(next);
                              fetchCandidates(query, next, minExp);
                            }}
                          />
                          <span>{loc}</span>
                        </label>
                      ))}
                    </div>

                    <div className="filter-group">
                      <label className="filter-label">Min Experience</label>
                      {['', '2', '4', '6'].map(exp => (
                        <label key={exp} className="filter-option">
                          <input
                            type="radio"
                            name="recExp"
                            checked={minExp === exp}
                            onChange={() => {
                              setMinExp(exp);
                              fetchCandidates(query, location, exp);
                            }}
                          />
                          <span>{exp ? `${exp}+ Years` : 'Any Experience'}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="stats-box">
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#0f172a', display: 'block', marginBottom: '8px' }}>
                      IR Search Algorithms
                    </span>
                    <div className="stat-row">
                      <span>Ranking Algorithm:</span>
                      <strong style={{ color: '#0a66c2' }}>{candidateMetrics.algorithm || 'Okapi BM25'}</strong>
                    </div>
                    <div className="stat-row">
                      <span>Selection Heap:</span>
                      <strong>Bounded Min-Heap O(N log K)</strong>
                    </div>
                    <div className="stat-row">
                      <span>Execution Time:</span>
                      <strong>{candidateMetrics.latency !== null ? `${candidateMetrics.latency} ms` : '—'}</strong>
                    </div>
                    <div className="stat-row">
                      <span>Token Aliases:</span>
                      <strong>{candidateMetrics.tokens.length > 0 ? candidateMetrics.tokens.join(', ') : 'Direct Scan'}</strong>
                    </div>
                  </div>

                  {/* OS Parallel Sharded Indexing Engine (E3) */}
                  <div className="stats-box" style={{ marginTop: '12px' }}>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#0f172a', display: 'block', marginBottom: '8px' }}>
                      ⚡ OS Sharded Index Engine (E3)
                    </span>
                    <div className="stat-row">
                      <span>Active Manifest:</span>
                      <strong style={{ color: '#16a34a' }}>v{indexVersion?.version_number || 2} [ACTIVE]</strong>
                    </div>
                    <div className="stat-row">
                      <span>Worker Shards:</span>
                      <strong>{indexVersion?.shard_count || 4} Parallel Cores</strong>
                    </div>
                    <div className="stat-row">
                      <span>K-Way Merge Vocab:</span>
                      <strong>{indexVersion?.total_terms || 221} Terms</strong>
                    </div>
                    <div className="stat-row">
                      <span>Partitioning:</span>
                      <strong>hash(doc_id) % 4</strong>
                    </div>

                    <button 
                      className="btn-outline" 
                      style={{ width: '100%', justifyContent: 'center', marginTop: '10px', fontSize: '12px', padding: '6px' }}
                      onClick={handleRebuildIndex}
                      disabled={isRebuildingIndex}
                    >
                      {isRebuildingIndex ? '⚡ Running 4 Worker Threads...' : '⚡ Rebuild Parallel Index'}
                    </button>
                  </div>

                  <button 
                    className="btn-outline" 
                    style={{ width: '100%', justifyContent: 'center' }}
                    onClick={() => setIsAddCandidateOpen(true)}
                  >
                    + Add New Candidate
                  </button>
                </aside>

                <main className="results-column">
                  <div className="card results-header-bar">
                    <span className="results-count">
                      Showing <strong>{candidates.length}</strong> Candidate Profiles
                    </span>
                    {loading && <span style={{ fontSize: '13px', color: '#0a66c2' }}>Searching...</span>}
                  </div>

                  {candidates.map(candidate => (
                    <div key={candidate.id} className="card candidate-card">
                      <div className="candidate-card-header">
                        <div className="candidate-avatar">
                          {getInitials(candidate.name)}
                        </div>

                        <div className="candidate-main-info">
                          <div className="candidate-name-row">
                            <span className="candidate-name" onClick={() => setSelectedCandidate(candidate)}>
                              {candidate.name}
                            </span>
                            {candidate.match_score !== undefined && candidate.match_score > 0 && (
                              <span className="badge-match">
                                ★ Score: {candidate.match_score}
                              </span>
                            )}
                          </div>

                          <div className="candidate-headline">
                            {candidate.headline || 'Full Stack Software Engineer'}
                          </div>

                          <div className="candidate-meta-row">
                            <div className="candidate-meta-item">
                              <span>💼 {candidate.years_of_experience} Yrs Experience</span>
                            </div>
                            <div className="candidate-meta-item">
                              <span>📍 {candidate.location}</span>
                            </div>
                            <div className="candidate-meta-item">
                              <span>✉️ {candidate.email}</span>
                            </div>
                          </div>

                          <div className="candidate-snippet">
                            {candidate.resume_text}
                          </div>

                          <div className="candidate-skills-row">
                            {(candidate.skills || []).map((skill, index) => (
                              <span key={index} className="badge-skill">
                                {skill}
                              </span>
                            ))}
                          </div>

                          <div className="candidate-actions">
                            <button className="btn-outline" onClick={() => setSelectedCandidate(candidate)}>
                              Inspect Dossier
                            </button>
                            <a 
                              href={`mailto:${candidate.email}?subject=Job Opportunity at ${currentUser.company || 'Our Company'}`}
                              className="btn-primary"
                            >
                              Contact Candidate
                            </a>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </main>
              </div>
            </>
          )}

          {/* TAB B: Recruiter Job Postings Manager */}
          {recruiterViewTab === 'postings' && (
            <div className="main-content" style={{ flexDirection: 'column' }}>
              <div className="card" style={{ width: '100%', padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <div>
                    <h3 style={{ color: '#0f172a' }}>All Active Job Postings ({jobs.length})</h3>
                    <p style={{ fontSize: '13px', color: '#64748b' }}>Postings visible to candidates seeking opportunities.</p>
                  </div>
                  <button className="btn-primary" onClick={() => setIsPostJobOpen(true)}>
                    + Post New Job
                  </button>
                </div>

                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Job ID</th>
                      <th>Title</th>
                      <th>Company</th>
                      <th>Location</th>
                      <th>Work Type</th>
                      <th>Applicants</th>
                      <th>Views</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobs.slice(0, 20).map(j => (
                      <tr key={j.id}>
                        <td>#{j.job_id || j.id}</td>
                        <td><strong>{j.title}</strong></td>
                        <td style={{ color: '#0a66c2' }}>{j.company}</td>
                        <td>{j.location}</td>
                        <td>{j.work_type}</td>
                        <td><strong style={{ color: '#16a34a' }}>{j.applies_count}</strong></td>
                        <td>{j.views_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB C: Recruiter Applicants Inbox */}
          {recruiterViewTab === 'applicants' && (
            <div className="main-content" style={{ flexDirection: 'column' }}>
              <div className="card" style={{ width: '100%', padding: '20px' }}>
                <h3 style={{ marginBottom: '12px', color: '#0f172a' }}>
                  📥 Received Job Applications Inbox
                </h3>
                <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '18px' }}>
                  Candidates who clicked "Easy Apply" on your job openings.
                </p>

                {recentApplications.length === 0 ? (
                  <div className="empty-box">
                    <h4>No Applications in Inbox</h4>
                    <p style={{ color: '#64748b', fontSize: '13px' }}>
                      When candidates apply to jobs, their dossiers and contact info will appear here.
                    </p>
                  </div>
                ) : (
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Candidate Name</th>
                        <th>Email</th>
                        <th>Applied For</th>
                        <th>Location</th>
                        <th>Status</th>
                        <th>Submitted At</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentApplications.map(app => (
                        <tr key={app.id}>
                          <td><strong>{app.applicant_name}</strong></td>
                          <td>{app.applicant_email}</td>
                          <td><strong>{app.job_title}</strong> ({app.job_company})</td>
                          <td>{app.applicant_location}</td>
                          <td>
                            <span className={`app-status-badge status-${app.status}`}>
                              {app.status}
                            </span>
                          </td>
                          <td>{new Date(app.created_at).toLocaleDateString()}</td>
                          <td>
                            <a 
                              href={`mailto:${app.applicant_email}?subject=Regarding your application for ${app.job_title}`}
                              className="btn-outline"
                              style={{ fontSize: '11px', padding: '3px 8px' }}
                            >
                              Contact
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* =========================================================================
          MODALS: JOB DETAILS, CANDIDATE DOSSIER, POST A JOB, ADD CANDIDATE
          ========================================================================= */}
      {selectedJob && (
        <div className="modal-overlay" onClick={() => setSelectedJob(null)}>
          <div className="modal-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">{selectedJob.title}</h3>
                <span className="modal-subtitle">
                  {selectedJob.company} • 📍 {selectedJob.location}
                </span>
              </div>
              <button className="modal-close-btn" onClick={() => setSelectedJob(null)}>✕</button>
            </div>

            <div className="modal-body">
              <div className="detail-grid">
                <div className="detail-grid-item">
                  <span className="detail-grid-label">Work Type</span>
                  <span className="detail-grid-val">{selectedJob.work_type}</span>
                </div>
                <div className="detail-grid-item">
                  <span className="detail-grid-label">Compensation</span>
                  <span className="detail-grid-val">{selectedJob.salary_info || 'Competitive'}</span>
                </div>
                <div className="detail-grid-item">
                  <span className="detail-grid-label">Experience</span>
                  <span className="detail-grid-val">{selectedJob.min_experience} Years Min</span>
                </div>
                <div className="detail-grid-item">
                  <span className="detail-grid-label">Activity</span>
                  <span className="detail-grid-val">{selectedJob.views_count} views • {selectedJob.applies_count} applicants</span>
                </div>
              </div>

              <div>
                <span className="detail-section-heading">Verified Tech Stack & Requirements</span>
                <div className="candidate-skills-row">
                  {(selectedJob.required_skills || []).map((s, idx) => (
                    <span key={idx} className="badge-skill">{s}</span>
                  ))}
                </div>
              </div>

              <div>
                <span className="detail-section-heading">Full Job Description & Expectations</span>
                <div className="detail-document-box">
                  {selectedJob.description}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setSelectedJob(null)}>Close</button>
              {currentUser?.role === 'candidate' && (
                appliedJobIds.has(selectedJob.id) ? (
                  <button className="btn-secondary" disabled style={{ cursor: 'default' }}>
                    ✓ Application Submitted
                  </button>
                ) : (
                  <button 
                    className="btn-primary" 
                    onClick={() => {
                      handleApplyToJob(selectedJob);
                      setSelectedJob(null);
                    }}
                  >
                    ⚡ Easy Apply Now
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* Candidate Dossier Inspection Modal */}
      {selectedCandidate && (
        <div className="modal-overlay" onClick={() => setSelectedCandidate(null)}>
          <div className="modal-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">{selectedCandidate.name}</h3>
                <span className="modal-subtitle" style={{ color: '#475569' }}>
                  {selectedCandidate.headline}
                </span>
              </div>
              <button className="modal-close-btn" onClick={() => setSelectedCandidate(null)}>✕</button>
            </div>

            <div className="modal-body">
              <div className="detail-grid">
                <div className="detail-grid-item">
                  <span className="detail-grid-label">Location</span>
                  <span className="detail-grid-val">📍 {selectedCandidate.location}</span>
                </div>
                <div className="detail-grid-item">
                  <span className="detail-grid-label">Experience</span>
                  <span className="detail-grid-val">💼 {selectedCandidate.years_of_experience} Years</span>
                </div>
                <div className="detail-grid-item">
                  <span className="detail-grid-label">Contact Email</span>
                  <span className="detail-grid-val">✉️ {selectedCandidate.email}</span>
                </div>
                {selectedCandidate.match_score && (
                  <div className="detail-grid-item">
                    <span className="detail-grid-label">Relevance Match</span>
                    <span className="detail-grid-val" style={{ color: '#16a34a' }}>★ Score {selectedCandidate.match_score}</span>
                  </div>
                )}
              </div>

              <div>
                <span className="detail-section-heading">Verified Competencies & Core Skills</span>
                <div className="candidate-skills-row">
                  {(selectedCandidate.skills || []).map((s, idx) => (
                    <span key={idx} className="badge-skill">{s}</span>
                  ))}
                </div>
              </div>

              <div>
                <span className="detail-section-heading">Candidate Resume Transcript & Dossier</span>
                <div className="detail-document-box">
                  {selectedCandidate.resume_text}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setSelectedCandidate(null)}>Close</button>
              <a 
                href={`mailto:${selectedCandidate.email}?subject=Job Opportunity regarding your profile`}
                className="btn-primary"
              >
                Send Email Inquiry
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Post a Job Modal (Recruiters) */}
      {isPostJobOpen && (
        <div className="modal-overlay" onClick={() => setIsPostJobOpen(false)}>
          <div className="modal-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Post New Job Requirement</h3>
              <button className="modal-close-btn" onClick={() => setIsPostJobOpen(false)}>✕</button>
            </div>

            <form onSubmit={async (e) => {
              e.preventDefault();
              const f = e.target;
              const res = await fetch('/api/jobs', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                  title: f.title.value,
                  company: f.company.value,
                  location: f.location.value,
                  work_type: f.work_type.value,
                  min_experience: parseFloat(f.min_experience.value),
                  salary_info: f.salary_info.value,
                  description: f.description.value,
                  required_skills: f.required_skills.value.split(',').map(s => s.trim()).filter(Boolean)
                })
              });
              const data = await res.json();
              if (data.success) {
                setIsPostJobOpen(false);
                fetchJobs('', '', '');
              } else {
                alert(data.message);
              }
            }}>
              <div className="modal-body">
                <div className="form-group-clean">
                  <label>Job Title *</label>
                  <input name="title" required className="form-control" placeholder="e.g. Senior Backend Engineer" />
                </div>

                <div className="form-row">
                  <div className="form-group-clean">
                    <label>Company *</label>
                    <input name="company" required className="form-control" placeholder="e.g. Netflix, Stripe" defaultValue={currentUser?.company || ''} />
                  </div>
                  <div className="form-group-clean">
                    <label>Location</label>
                    <input name="location" className="form-control" placeholder="e.g. Bangalore, Remote" defaultValue="Remote" />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group-clean">
                    <label>Work Type</label>
                    <select name="work_type" className="form-control">
                      <option value="Full-time">Full-time</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="Remote">Remote</option>
                    </select>
                  </div>
                  <div className="form-group-clean">
                    <label>Min Experience (Yrs)</label>
                    <input name="min_experience" type="number" step="0.5" defaultValue="3" className="form-control" />
                  </div>
                </div>

                <div className="form-group-clean">
                  <label>Salary Range</label>
                  <input name="salary_info" className="form-control" placeholder="e.g. $130,000 - $160,000 / yr" defaultValue="$120,000 - $160,000 / yr" />
                </div>

                <div className="form-group-clean">
                  <label>Required Skills (Comma separated)</label>
                  <input name="required_skills" className="form-control" placeholder="e.g. React, Python, PostgreSQL, Docker" />
                </div>

                <div className="form-group-clean">
                  <label>Job Description *</label>
                  <textarea name="description" rows="4" required className="form-control" placeholder="Detailed job responsibilities and technical expectations..." />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setIsPostJobOpen(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Publish Job Opening</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Candidate Modal (Recruiters) */}
      {isAddCandidateOpen && (
        <div className="modal-overlay" onClick={() => setIsAddCandidateOpen(false)}>
          <div className="modal-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Deposit Candidate to Index</h3>
              <button className="modal-close-btn" onClick={() => setIsAddCandidateOpen(false)}>✕</button>
            </div>

            <form onSubmit={async (e) => {
              e.preventDefault();
              const f = e.target;
              const res = await fetch('/api/candidates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  name: f.name.value,
                  email: f.email.value,
                  location: f.location.value,
                  years_of_experience: parseFloat(f.years_of_experience.value),
                  headline: f.headline.value,
                  skills: f.skills.value.split(',').map(s => s.trim()).filter(Boolean),
                  resume_text: f.resume_text.value
                })
              });
              const data = await res.json();
              if (data.success) {
                setIsAddCandidateOpen(false);
                fetchCandidates('', '', '');
              } else {
                alert(data.message);
              }
            }}>
              <div className="modal-body">
                <div className="form-group-clean">
                  <label>Candidate Full Name *</label>
                  <input name="name" required className="form-control" placeholder="e.g. Rahul Sharma" />
                </div>

                <div className="form-group-clean">
                  <label>Email Address *</label>
                  <input name="email" type="email" required className="form-control" placeholder="rahul@example.com" />
                </div>

                <div className="form-row">
                  <div className="form-group-clean">
                    <label>Location</label>
                    <select name="location" className="form-control">
                      <option value="Bangalore">Bangalore</option>
                      <option value="Hyderabad">Hyderabad</option>
                      <option value="Pune">Pune</option>
                      <option value="Remote">Remote</option>
                    </select>
                  </div>
                  <div className="form-group-clean">
                    <label>Years of Exp</label>
                    <input name="years_of_experience" type="number" step="0.5" defaultValue="3.5" className="form-control" />
                  </div>
                </div>

                <div className="form-group-clean">
                  <label>Headline</label>
                  <input name="headline" className="form-control" placeholder="e.g. Senior Frontend Engineer (React)" />
                </div>

                <div className="form-group-clean">
                  <label>Key Skills</label>
                  <input name="skills" className="form-control" placeholder="e.g. React, JavaScript, TypeScript, CSS" />
                </div>

                <div className="form-group-clean">
                  <label>Resume Transcript *</label>
                  <textarea name="resume_text" rows="4" required className="form-control" placeholder="Paste resume qualifications..." />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setIsAddCandidateOpen(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Save Candidate</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Universal Footer */}
      <footer className="footer">
        TalentPulse • Career & Hiring Portal • 262 Live Engineering Opportunities
      </footer>
    </div>
  );
}
