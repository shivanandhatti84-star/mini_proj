import React from 'react';
import JobCard from './JobCard';
import { openResumePdf } from '../utils/formatters';

export default function CandidateDashboard({
  currentUser,
  token,
  candidateViewTab,
  setCandidateViewTab,
  jobs,
  jobQuery,
  setJobQuery,
  jobLocation,
  setJobLocation,
  jobWorkType,
  setJobWorkType,
  myApplications,
  appliedJobIds,
  onSearchJobs,
  onSelectJob,
  onApplyToJob
}) {
  return (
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

      {/* TAB A: Job Hiring Cards */}
      {candidateViewTab === 'jobs' && (
        <>
          <section className="search-banner">
            <div className="search-banner-inner">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSearchJobs(jobQuery, jobLocation, jobWorkType);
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
                      onSearchJobs(jobQuery, e.target.value, jobWorkType);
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
                      onSearchJobs(jobQuery, jobLocation, e.target.value);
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

              {jobs.map(job => (
                <JobCard
                  key={job.id}
                  job={job}
                  isAlreadyApplied={appliedJobIds.has(job.id)}
                  onSelectJob={onSelectJob}
                  onApply={onApplyToJob}
                />
              ))}
            </main>
          </div>
        </>
      )}

      {/* TAB B: My Applications Tracker */}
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
                    <th>Resume PDF</th>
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
