import React, { useState } from 'react';

const ENV_KEYS = [
  {
    key: 'JWT_SECRET',
    layer: 'Auth Middleware & Service',
    purpose: 'HMAC-SHA256 (HS256) symmetric signing secret for 15-minute access tokens',
    status: 'Configured (Masked)'
  },
  {
    key: 'DATABASE_URL',
    layer: 'Repository Layer (db.js)',
    purpose: 'Primary PostgreSQL connection string with TLS verification',
    status: 'Configured (Masked)'
  },
  {
    key: 'PORT',
    layer: 'Express Server (index.js)',
    purpose: 'Backend HTTP listener port (default: 5000)',
    status: '5000 (Default)'
  },
  {
    key: 'PG_USER / PG_HOST / PG_DATABASE / PG_PASSWORD / PG_PORT',
    layer: 'Repository Layer (db.js)',
    purpose: 'Fallback PostgreSQL connection parameters when DATABASE_URL is unset',
    status: 'Optional Fallback'
  }
];

const API_ENDPOINTS = [
  // Health
  { method: 'GET', path: '/', auth: 'Public', handler: 'index.js', description: 'API health check and endpoint summary' },
  { method: 'GET', path: '/api/db-test', auth: 'Public', handler: 'index.js', description: 'PostgreSQL connectivity & server time check' },
  // Auth
  { method: 'POST', path: '/api/auth/register', auth: 'Public', handler: 'authController -> authService -> userRepository', description: 'Register candidate, recruiter, or admin and issue HS256 JWT (15m)' },
  { method: 'POST', path: '/api/auth/login', auth: 'Public', handler: 'authController -> authService -> userRepository', description: 'Verify bcrypt password and issue minimal HS256 JWT ({ id, role })' },
  { method: 'POST', path: '/api/auth/logout', auth: 'Bearer JWT', handler: 'authController -> authService', description: 'Add active JWT to in-memory revocation deny-list' },
  { method: 'GET', path: '/api/auth/me', auth: 'Bearer JWT', handler: 'authController -> authService -> userRepository', description: 'Fetch authenticated user profile' },
  { method: 'GET', path: '/api/auth/users', auth: 'Admin Only', handler: 'authController -> authService -> userRepository', description: 'List all registered accounts' },
  // Candidates
  { method: 'GET', path: '/api/candidates', auth: 'Public', handler: 'candidateController -> candidateService -> candidateRepository', description: 'List candidates (supports location, min_exp, skill filters)' },
  { method: 'GET', path: '/api/candidates/:id', auth: 'Public', handler: 'candidateController -> candidateService -> candidateRepository', description: 'Inspect a single candidate dossier by ID' },
  { method: 'POST', path: '/api/candidates', auth: 'Public', handler: 'candidateController -> candidateService -> candidateRepository', description: 'Create a candidate and refresh in-memory search index' },
  { method: 'DELETE', path: '/api/candidates/:id', auth: 'Public', handler: 'candidateController -> candidateService -> candidateRepository', description: 'Remove candidate by ID and invalidate search cache' },
  // Search
  { method: 'GET', path: '/api/search?q=react', auth: 'Optional JWT', handler: 'searchController -> searchService -> searchRepository', description: 'BM25 + Min-Heap + Inverted Index search with role-based caching' },
  { method: 'GET', path: '/api/search/logs', auth: 'Optional JWT', handler: 'searchController -> searchService -> searchRepository', description: 'View recent query execution latency benchmarks' },
  // Jobs
  { method: 'GET', path: '/api/jobs', auth: 'Public', handler: 'jobController -> jobService -> jobRepository', description: 'List and filter engineering job openings' },
  { method: 'GET', path: '/api/jobs/:id', auth: 'Public', handler: 'jobController -> jobService -> jobRepository', description: 'Fetch single job posting by numeric ID or job_id' },
  { method: 'POST', path: '/api/jobs', auth: 'Recruiter / Admin', handler: 'jobController -> jobService -> jobRepository', description: 'Publish a new job requirement' },
  // Applications
  { method: 'POST', path: '/api/applications', auth: 'Bearer JWT', handler: 'applicationController -> applicationService -> applicationRepository', description: 'Submit full job application form + PDF resume upload (multipart/form-data)' },
  { method: 'GET', path: '/api/applications/my', auth: 'Bearer JWT', handler: 'applicationController -> applicationService -> applicationRepository', description: 'List applications submitted by the signed-in candidate' },
  { method: 'GET', path: '/api/applications/recent', auth: 'Recruiter / Admin', handler: 'applicationController -> applicationService -> applicationRepository', description: 'Recruiter inbox of recent candidate applications' },
  { method: 'GET', path: '/api/applications/:id/resume', auth: 'Owner / Recruiter', handler: 'applicationController -> applicationService -> applicationRepository', description: 'Download or stream uploaded PDF resume for an application' },
  // Parallel OS Index Engine
  { method: 'POST', path: '/api/index/rebuild', auth: 'Public', handler: 'indexController -> indexService -> supervisor -> indexRepository', description: 'Run 4-shard worker_threads rebuild + K-Way Heap Merge' },
  { method: 'GET', path: '/api/index/status', auth: 'Public', handler: 'indexController -> indexService -> indexRepository', description: 'View active index manifest and version history' }
];

const METHOD_COLORS = {
  GET: { bg: '#e0f2fe', color: '#0369a1' },
  POST: { bg: '#dcfce7', color: '#15803d' },
  DELETE: { bg: '#fee2e2', color: '#b91c1c' }
};

export default function ApiKeysPage({ currentUser, token, onBack }) {
  const [copied, setCopied] = useState(false);
  const [probeResult, setProbeResult] = useState(null);

  const maskedToken = token
    ? `${token.slice(0, 20)}...${token.slice(-12)}`
    : 'Not signed in (Sign in to generate a Bearer JWT)';

  const handleCopyToken = async () => {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      alert('Copy failed — please copy manually.');
    }
  };

  const handleTestGet = async (path) => {
    try {
      const start = performance.now();
      const res = await fetch(path, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const json = await res.json();
      setProbeResult({
        path,
        status: res.status,
        ms: (performance.now() - start).toFixed(1),
        preview: JSON.stringify(json, null, 2).slice(0, 500)
      });
    } catch (err) {
      setProbeResult({ path, status: 'ERR', ms: '-', preview: err.message });
    }
  };

  return (
    <>
      <section className="dashboard-banner">
        <div className="dashboard-banner-inner">
          <div className="dashboard-greeting">
            <h2>🔑 API Keys, Auth Tokens & Endpoints Reference</h2>
            <p>
              All authentication keys, environment configuration keys, and {API_ENDPOINTS.length} REST API endpoints on one page.
            </p>
          </div>
          <button className="btn-outline" onClick={onBack}>
            ← Back to Portal
          </button>
        </div>
      </section>

      <div className="main-content" style={{ flexDirection: 'column', gap: '18px' }}>
        {/* 1. Active JWT & Security Keys */}
        <div className="card" style={{ padding: '20px', width: '100%' }}>
          <h3 style={{ marginBottom: '6px', color: '#0f172a' }}>
            1. Active Session JWT & Auth Configuration
          </h3>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '14px' }}>
            Authentication uses HMAC-SHA256 (<code>HS256</code>) with 15-minute expiration, minimal payload (<code>id</code>, <code>role</code>), deny-list revocation, and SHA-256 role-based cache keys.
          </p>

          <div className="detail-grid" style={{ marginBottom: '14px' }}>
            <div className="detail-grid-item">
              <span className="detail-grid-label">Header Format</span>
              <span className="detail-grid-val"><code>Authorization: Bearer &lt;token&gt;</code></span>
            </div>
            <div className="detail-grid-item">
              <span className="detail-grid-label">Algorithm & Expiry</span>
              <span className="detail-grid-val">HS256 • 15 Minutes</span>
            </div>
            <div className="detail-grid-item">
              <span className="detail-grid-label">Current Role</span>
              <span className="detail-grid-val">{currentUser ? currentUser.role : 'Unauthenticated (public)'}</span>
            </div>
            <div className="detail-grid-item">
              <span className="detail-grid-label">Role Cache Key Pattern</span>
              <span className="detail-grid-val"><code>cache:&lt;role&gt;:&lt;endpoint&gt;:&lt;sha256_16&gt;</code></span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '10px 14px' }}>
            <div style={{ fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <strong style={{ color: '#0f172a' }}>Your Active JWT Bearer Token: </strong>
              <code style={{ color: '#0a66c2' }}>{maskedToken}</code>
            </div>
            {token && (
              <button className="btn-outline" style={{ fontSize: '12px', padding: '5px 12px', flexShrink: 0 }} onClick={handleCopyToken}>
                {copied ? '✓ Copied!' : 'Copy Full JWT'}
              </button>
            )}
          </div>
        </div>

        {/* 2. Environment Keys */}
        <div className="card" style={{ padding: '20px', width: '100%' }}>
          <h3 style={{ marginBottom: '6px', color: '#0f172a' }}>
            2. Server Environment & Secret Keys (<code>backend/.env</code>)
          </h3>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '14px' }}>
            External third-party API keys used: <strong>None</strong> (100% self-hosted Node.js + PostgreSQL + Python PyJWT). Raw secret values remain server-side only.
          </p>

          <table className="admin-table">
            <thead>
              <tr>
                <th>Key Name</th>
                <th>Used By</th>
                <th>Purpose</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {ENV_KEYS.map(item => (
                <tr key={item.key}>
                  <td><code><strong>{item.key}</strong></code></td>
                  <td>{item.layer}</td>
                  <td>{item.purpose}</td>
                  <td><span className="badge-skill">{item.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 3. All REST API Endpoints */}
        <div className="card" style={{ padding: '20px', width: '100%' }}>
          <h3 style={{ marginBottom: '6px', color: '#0f172a' }}>
            3. All Backend REST API Endpoints ({API_ENDPOINTS.length})
          </h3>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '14px' }}>
            Base URL: <code>http://localhost:5000</code> (proxied from frontend via <code>/api</code>) • Architecture: <code>Controller → Service → Repository</code>
          </p>

          {probeResult && (
            <div style={{ marginBottom: '16px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '12px' }}>
                <span>
                  <strong>Live Probe:</strong> <code>{probeResult.path}</code> — HTTP <strong>{probeResult.status}</strong> ({probeResult.ms} ms)
                </span>
                <button className="btn-secondary" style={{ padding: '2px 8px', fontSize: '11px' }} onClick={() => setProbeResult(null)}>
                  Clear
                </button>
              </div>
              <pre style={{ fontSize: '11px', color: '#334155', whiteSpace: 'pre-wrap', margin: 0 }}>{probeResult.preview}</pre>
            </div>
          )}

          <table className="admin-table">
            <thead>
              <tr>
                <th>Method</th>
                <th>Endpoint</th>
                <th>Auth Requirement</th>
                <th>Architecture Flow</th>
                <th>Description</th>
                <th>Test</th>
              </tr>
            </thead>
            <tbody>
              {API_ENDPOINTS.map(ep => {
                const badge = METHOD_COLORS[ep.method] || METHOD_COLORS.GET;
                const canProbe = ep.method === 'GET' && !ep.path.includes(':id') && ep.auth !== 'Admin Only';
                return (
                  <tr key={`${ep.method}-${ep.path}`}>
                    <td>
                      <span style={{ background: badge.bg, color: badge.color, fontWeight: '700', fontSize: '11px', padding: '2px 7px', borderRadius: '4px' }}>
                        {ep.method}
                      </span>
                    </td>
                    <td><code><strong>{ep.path}</strong></code></td>
                    <td><span className="badge-skill">{ep.auth}</span></td>
                    <td style={{ fontSize: '12px', color: '#475569' }}><code>{ep.handler}</code></td>
                    <td style={{ fontSize: '12px' }}>{ep.description}</td>
                    <td>
                      {canProbe ? (
                        <button
                          className="btn-outline"
                          style={{ fontSize: '11px', padding: '3px 8px' }}
                          onClick={() => handleTestGet(ep.path)}
                        >
                          Ping
                        </button>
                      ) : (
                        <span style={{ fontSize: '11px', color: '#94a3b8' }}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
