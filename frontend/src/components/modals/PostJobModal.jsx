import React from 'react';

export default function PostJobModal({
  isOpen,
  defaultCompany,
  token,
  onClose,
  onSuccess
}) {
  if (!isOpen) return null;

  const handleSubmit = async (e) => {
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
          <h3 className="modal-title">Post New Job Requirement</h3>
          <button className="modal-close-btn" onClick={onClose}>&times;</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group-clean">
              <label>Job Title *</label>
              <input name="title" required className="form-control" placeholder="e.g. Senior Backend Engineer" />
            </div>

            <div className="form-row">
              <div className="form-group-clean">
                <label>Company *</label>
                <input name="company" required className="form-control" placeholder="e.g. Netflix, Stripe" defaultValue={defaultCompany || ''} />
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
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary">Publish Job Opening</button>
          </div>
        </form>
      </div>
    </div>
  );
}
