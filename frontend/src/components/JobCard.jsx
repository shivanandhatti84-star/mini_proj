import React from 'react';

export default function JobCard({ job, isAlreadyApplied, onSelectJob, onApply }) {
  return (
    <div className="card job-card">
      <div className="job-card-top">
        <div>
          <h4 className="job-title" onClick={() => onSelectJob(job)}>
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
        <button className="btn-outline" onClick={() => onSelectJob(job)}>
          View Job Details
        </button>

        {isAlreadyApplied ? (
          <button className="btn-secondary" disabled style={{ cursor: 'default' }}>
            ✓ Application Submitted
          </button>
        ) : (
          <button className="btn-primary" onClick={() => onApply(job)}>
            ⚡ Easy Apply
          </button>
        )}
      </div>
    </div>
  );
}
