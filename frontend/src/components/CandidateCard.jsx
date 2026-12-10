import React from 'react';
import { getInitials } from '../utils/formatters';

export default function CandidateCard({ candidate, companyName, onInspect }) {
  return (
    <div className="card candidate-card">
      <div className="candidate-card-header">
        <div className="candidate-avatar">
          {getInitials(candidate.name)}
        </div>

        <div className="candidate-main-info">
          <div className="candidate-name-row">
            <span className="candidate-name" onClick={() => onInspect(candidate)}>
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
            <button className="btn-outline" onClick={() => onInspect(candidate)}>
              Inspect Dossier
            </button>
            <a
              href={`mailto:${candidate.email}?subject=Job Opportunity at ${companyName || 'Our Company'}`}
              className="btn-primary"
            >
              Contact Candidate
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
