import React from 'react';

export default function AddCandidateModal({ isOpen, onClose, onSuccess }) {
  if (!isOpen) return null;

  const handleSubmit = async (e) => {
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
      onClose();
      onSuccess();
    } else {
      alert(data.message);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Deposit Candidate to Index</h3>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit}>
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
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary">Save Candidate</button>
          </div>
        </form>
      </div>
    </div>
  );
}
