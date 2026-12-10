import React from 'react';
import CandidateCard from './CandidateCard';
import { POPULAR_SKILLS, openResumePdf } from '../utils/formatters';

export default function RecruiterDashboard({
  currentUser,
  token,
  recruiterViewTab,
  setRecruiterViewTab,
  query,
  setQuery,
  location,
  setLocation,
  minExp,
  setMinExp,
  candidates,
  candidateMetrics,
  loading,
  jobs,
  recentApplications,
  indexVersion,
  isRebuildingIndex,
  onSearchCandidates,
  onRebuildIndex,
  onSelectCandidate,
  onSelectApplication,
  onOpenPostJob,
  onOpenAddCandidate
}) {
  return (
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
            <button className="btn-primary" onClick={onOpenPostJob}>
              + Post New Job
            </button>
          </div>
        </div>
      </section>

      {/* TAB A: Recruiter Candidate Search */}
      {recruiterViewTab === 'search' && (
        <>
          <section className="search-banner">
            <div className="search-banner-inner">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSearchCandidates(query, location, minExp);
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
                      onSearchCandidates(query, e.target.value, minExp);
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
                      onSearchCandidates(query, location, e.target.value);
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
                {POPULAR_SKILLS.map(skill => (
                  <button
                    key={skill}
                    type="button"
                    className={`quick-tag-pill ${query.toLowerCase() === skill.toLowerCase() ? 'active' : ''}`}
                    onClick={() => {
                      setQuery(skill);
                      onSearchCandidates(skill, location, minExp);
                    }}
                  >
                    {skill}
                  </button>
                ))}
              </div>
            </div>
          </section>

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
                          onSearchCandidates(query, next, minExp);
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
                          onSearchCandidates(query, location, exp);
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
                  onClick={onRebuildIndex}
                  disabled={isRebuildingIndex}
                >
                  {isRebuildingIndex ? '⚡ Running 4 Worker Threads...' : '⚡ Rebuild Parallel Index'}
                </button>
              </div>

              <button
                className="btn-outline"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={onOpenAddCandidate}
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
                <CandidateCard
                  key={candidate.id}
                  candidate={candidate}
                  companyName={currentUser.company}
                  onInspect={onSelectCandidate}
                />
              ))}
            </main>
          </div>
        </>
      )}

      {/* TAB B: Job Postings Manager */}
      {recruiterViewTab === 'postings' && (
        <div className="main-content" style={{ flexDirection: 'column' }}>
          <div className="card" style={{ width: '100%', padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ color: '#0f172a' }}>All Active Job Postings ({jobs.length})</h3>
                <p style={{ fontSize: '13px', color: '#64748b' }}>Postings visible to candidates seeking opportunities.</p>
              </div>
              <button className="btn-primary" onClick={onOpenPostJob}>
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

      {/* TAB C: Applicants Inbox */}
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
                    <th>Email & Phone</th>
                    <th>Applied For</th>
                    <th>Experience & Location</th>
                    <th>Resume PDF</th>
                    <th>Status</th>
                    <th>Submitted At</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {recentApplications.map(app => (
                    <tr key={app.id}>
                      <td><strong>{app.applicant_name}</strong></td>
                      <td>
                        <div>{app.applicant_email}</div>
                        {app.applicant_phone && (
                          <div style={{ fontSize: '11px', color: '#64748b' }}>{app.applicant_phone}</div>
                        )}
                      </td>
                      <td><strong>{app.job_title}</strong> ({app.job_company})</td>
                      <td>{app.years_of_experience || 0} yrs • {app.applicant_location}</td>
                      <td>
                        {app.resume_filename ? (
                          <button
                            className="btn-outline"
                            style={{ fontSize: '11px', padding: '3px 8px' }}
                            onClick={() => openResumePdf(app.id, token)}
                          >
                            📄 View PDF
                          </button>
                        ) : (
                          <span style={{ fontSize: '11px', color: '#94a3b8' }}>—</span>
                        )}
                      </td>
                      <td>
                        <span className={`app-status-badge status-${app.status}`}>
                          {app.status}
                        </span>
                      </td>
                      <td>{new Date(app.created_at).toLocaleDateString()}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            className="btn-outline"
                            style={{ fontSize: '11px', padding: '3px 8px' }}
                            onClick={() => onSelectApplication(app)}
                          >
                            Inspect
                          </button>
                          <a
                            href={`mailto:${app.applicant_email}?subject=Regarding your application for ${app.job_title}`}
                            className="btn-outline"
                            style={{ fontSize: '11px', padding: '3px 8px' }}
                          >
                            Contact
                          </a>
                        </div>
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
  );
}
