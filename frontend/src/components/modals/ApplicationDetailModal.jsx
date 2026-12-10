import React from 'react';
import { formatBytes, openResumePdf } from '../../utils/formatters';

export default function ApplicationDetailModal({ application, token, onClose }) {
  if (!application) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">{application.applicant_name}</h3>
            <span className="modal-subtitle">
              Applied for <strong>{application.job_title}</strong> at {application.job_company}
            </span>
          </div>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          <div className="detail-grid">
            <div className="detail-grid-item">
              <span className="detail-grid-label">Email</span>
              <span className="detail-grid-val">✉️ {application.applicant_email}</span>
            </div>
            <div className="detail-grid-item">
              <span className="detail-grid-label">Phone</span>
              <span className="detail-grid-val">📞 {application.applicant_phone || 'Not provided'}</span>
            </div>
            <div className="detail-grid-item">
              <span className="detail-grid-label">Location</span>
              <span className="detail-grid-val">📍 {application.applicant_location || 'Not Specified'}</span>
            </div>
            <div className="detail-grid-item">
              <span className="detail-grid-label">Experience</span>
              <span className="detail-grid-val">💼 {application.years_of_experience} Years</span>
            </div>
            <div className="detail-grid-item">
              <span className="detail-grid-label">Current Role</span>
              <span className="detail-grid-val">
                {application.current_title || '—'}{application.current_company ? ` @ ${application.current_company}` : ''}
              </span>
            </div>
            <div className="detail-grid-item">
              <span className="detail-grid-label">Notice & Expected Pay</span>
              <span className="detail-grid-val">
                {application.notice_period || '—'} • {application.expected_salary || 'Negotiable'}
              </span>
            </div>
          </div>

          {(application.linkedin_url || application.portfolio_url) && (
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              {application.linkedin_url && (
                <a href={application.linkedin_url} target="_blank" rel="noreferrer" className="btn-outline" style={{ fontSize: '12px' }}>
                  🔗 LinkedIn Profile
                </a>
              )}
              {application.portfolio_url && (
                <a href={application.portfolio_url} target="_blank" rel="noreferrer" className="btn-outline" style={{ fontSize: '12px' }}>
                  🌐 Portfolio / GitHub
                </a>
              )}
            </div>
          )}

          {application.skills && application.skills.length > 0 && (
            <div>
              <span className="detail-section-heading">Candidate Skills</span>
              <div className="candidate-skills-row">
                {application.skills.map((skill, idx) => (
                  <span key={idx} className="badge-skill">{skill}</span>
                ))}
              </div>
            </div>
          )}

          <div>
            <span className="detail-section-heading">Uploaded PDF Resume</span>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '10px 14px' }}>
              <span style={{ fontSize: '13px', color: '#0f172a' }}>
                {application.resume_filename
                  ? `📄 ${application.resume_filename} ${application.resume_size_bytes ? `(${formatBytes(application.resume_size_bytes)})` : ''}`
                  : 'No PDF attached'}
              </span>
              {application.resume_filename && (
                <button
                  className="btn-primary"
                  style={{ fontSize: '12px', padding: '6px 12px' }}
                  onClick={() => openResumePdf(application.id, token)}
                >
                  Open PDF Resume
                </button>
              )}
            </div>
          </div>

          <div>
            <span className="detail-section-heading">Cover Letter / Note</span>
            <div className="detail-document-box">
              {application.resume_note || 'No additional cover note provided.'}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Close</button>
          <a
            href={`mailto:${application.applicant_email}?subject=Regarding your application for ${application.job_title}`}
            className="btn-primary"
          >
            Contact Applicant
          </a>
        </div>
      </div>
    </div>
  );
}
