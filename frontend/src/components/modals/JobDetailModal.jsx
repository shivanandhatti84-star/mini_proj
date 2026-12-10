import React from 'react';

export default function JobDetailModal({
  job,
  currentUserRole,
  isAlreadyApplied,
  onClose,
  onApply
}) {
  if (!job) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">{job.title}</h3>
            <span className="modal-subtitle">
              {job.company} • 📍 {job.location}
            </span>
          </div>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          <div className="detail-grid">
            <div className="detail-grid-item">
              <span className="detail-grid-label">Work Type</span>
              <span className="detail-grid-val">{job.work_type}</span>
            </div>
            <div className="detail-grid-item">
              <span className="detail-grid-label">Compensation</span>
              <span className="detail-grid-val">{job.salary_info || 'Competitive'}</span>
            </div>
            <div className="detail-grid-item">
              <span className="detail-grid-label">Experience</span>
              <span className="detail-grid-val">{job.min_experience} Years Min</span>
            </div>
            <div className="detail-grid-item">
              <span className="detail-grid-label">Activity</span>
              <span className="detail-grid-val">{job.views_count} views • {job.applies_count} applicants</span>
            </div>
          </div>

          <div>
            <span className="detail-section-heading">Verified Tech Stack & Requirements</span>
            <div className="candidate-skills-row">
              {(job.required_skills || []).map((s, idx) => (
                <span key={idx} className="badge-skill">{s}</span>
              ))}
            </div>
          </div>

          <div>
            <span className="detail-section-heading">Full Job Description & Expectations</span>
            <div className="detail-document-box">
              {job.description}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Close</button>
          {currentUserRole === 'candidate' && (
            isAlreadyApplied ? (
              <button className="btn-secondary" disabled style={{ cursor: 'default' }}>
                ✓ Application Submitted
              </button>
            ) : (
              <button
                className="btn-primary"
                onClick={() => {
                  onApply(job);
                  onClose();
                }}
              >
                ⚡ Easy Apply Now
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
