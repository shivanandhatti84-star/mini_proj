import React from 'react';

export default function CandidateDossierModal({ candidate, onClose }) {
  if (!candidate) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">{candidate.name}</h3>
            <span className="modal-subtitle" style={{ color: '#475569' }}>
              {candidate.headline}
            </span>
          </div>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          <div className="detail-grid">
            <div className="detail-grid-item">
              <span className="detail-grid-label">Location</span>
              <span className="detail-grid-val">📍 {candidate.location}</span>
            </div>
            <div className="detail-grid-item">
              <span className="detail-grid-label">Experience</span>
              <span className="detail-grid-val">💼 {candidate.years_of_experience} Years</span>
            </div>
            <div className="detail-grid-item">
              <span className="detail-grid-label">Contact Email</span>
              <span className="detail-grid-val">✉️ {candidate.email}</span>
            </div>
            {candidate.match_score && (
              <div className="detail-grid-item">
                <span className="detail-grid-label">Relevance Match</span>
                <span className="detail-grid-val" style={{ color: '#16a34a' }}>★ Score {candidate.match_score}</span>
              </div>
            )}
          </div>

          <div>
            <span className="detail-section-heading">Verified Competencies & Core Skills</span>
            <div className="candidate-skills-row">
              {(candidate.skills || []).map((s, idx) => (
                <span key={idx} className="badge-skill">{s}</span>
              ))}
            </div>
          </div>

          <div>
            <span className="detail-section-heading">Candidate Resume Transcript & Dossier</span>
            <div className="detail-document-box">
              {candidate.resume_text}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Close</button>
          <a
            href={`mailto:${candidate.email}?subject=Job Opportunity regarding your profile`}
            className="btn-primary"
          >
            Send Email Inquiry
          </a>
        </div>
      </div>
    </div>
  );
}
