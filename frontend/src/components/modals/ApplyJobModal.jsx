import React, { useState, useEffect, useRef } from 'react';
import { formatBytes } from '../../utils/formatters';

export default function ApplyJobModal({
  job,
  currentUser,
  token,
  onClose,
  onSuccess,
  onUnauthorized
}) {
  const formRef = useRef(null);
  const [step, setStep] = useState(1); // 1 = Candidate Info, 2 = PDF Resume Upload & Confirm
  const [formState, setFormState] = useState({
    name: '',
    email: '',
    phone: '',
    location: '',
    current_title: '',
    current_company: '',
    years_of_experience: '2',
    notice_period: 'Immediate',
    expected_salary: '',
    skills: '',
    linkedin_url: '',
    portfolio_url: '',
    resume_note: ''
  });
  const [resumeFile, setResumeFile] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (job) {
      setStep(1);
      setFormState({
        name: currentUser?.name || '',
        email: currentUser?.email || '',
        phone: '',
        location: job.location || '',
        current_title: '',
        current_company: '',
        years_of_experience: String(job.min_experience || 2),
        notice_period: 'Immediate',
        expected_salary: '',
        skills: (job.required_skills || []).slice(0, 5).join(', '),
        linkedin_url: '',
        portfolio_url: '',
        resume_note: ''
      });
      setResumeFile(null);
      setError('');
      setSubmitting(false);
    }
  }, [job, currentUser]);

  if (!job) return null;

  const handleGoToStep2 = () => {
    setError('');
    if (formRef.current && !formRef.current.reportValidity()) {
      return;
    }
    setStep(2);
  };

  const handleFileChange = (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) {
      setResumeFile(null);
      return;
    }

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setError('Only PDF (.pdf) files are accepted for resume upload.');
      e.target.value = '';
      setResumeFile(null);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Resume PDF size must be 5 MB or less.');
      e.target.value = '';
      setResumeFile(null);
      return;
    }

    setResumeFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (step === 1) {
      handleGoToStep2();
      return;
    }

    if (!token) {
      setError('Please sign in as a candidate to apply.');
      return;
    }

    if (!resumeFile) {
      setError('Please upload your resume in PDF format before confirming.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('job_id', job.id);
      Object.entries(formState).forEach(([key, val]) => {
        payload.append(key, val);
      });
      payload.append('resume_pdf', resumeFile);

      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: payload
      });

      const data = await res.json();
      if (data.success) {
        onSuccess(data.message);
        onClose();
      } else {
        if (res.status === 401 && onUnauthorized) {
          onUnauthorized();
        }
        setError(data.message || 'Application submission failed.');
      }
    } catch (err) {
      setError('Network error submitting application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Apply to {job.title}</h3>
            <span className="modal-subtitle">
              {job.company} | {job.location} | {job.work_type}
            </span>
          </div>
          <button className="modal-close-btn" onClick={onClose}>&times;</button>
        </div>

        {/* Stepper Bar */}
        <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', flexShrink: 0 }}>
          <button
            type="button"
            className={`auth-tab ${step === 1 ? 'active' : ''}`}
            onClick={() => { setError(''); setStep(1); }}
          >
            1. Candidate Information
          </button>
          <button
            type="button"
            className={`auth-tab ${step === 2 ? 'active' : ''}`}
            onClick={handleGoToStep2}
          >
            2. Upload PDF Resume & Confirm
          </button>
        </div>

        <form ref={formRef} onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 12px', borderRadius: '6px', fontSize: '13px' }}>
                {error}
              </div>
            )}

            {step === 1 && (
              <>
                <div className="form-row">
                  <div className="form-group-clean">
                    <label>Full Name *</label>
                    <input
                      required
                      className="form-control"
                      value={formState.name}
                      onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                      placeholder="e.g. Alice Johnson"
                    />
                  </div>
                  <div className="form-group-clean">
                    <label>Email Address *</label>
                    <input
                      type="email"
                      required
                      className="form-control"
                      value={formState.email}
                      onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                      placeholder="candidate@example.com"
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group-clean">
                    <label>Phone Number *</label>
                    <input
                      type="tel"
                      required
                      className="form-control"
                      value={formState.phone}
                      onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                      placeholder="e.g. +91 98765 43210"
                    />
                  </div>
                  <div className="form-group-clean">
                    <label>Current Location *</label>
                    <input
                      required
                      className="form-control"
                      value={formState.location}
                      onChange={(e) => setFormState({ ...formState, location: e.target.value })}
                      placeholder="e.g. Bangalore, Remote"
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group-clean">
                    <label>Current Role / Designation</label>
                    <input
                      className="form-control"
                      value={formState.current_title}
                      onChange={(e) => setFormState({ ...formState, current_title: e.target.value })}
                      placeholder="e.g. Software Engineer"
                    />
                  </div>
                  <div className="form-group-clean">
                    <label>Current Company / University</label>
                    <input
                      className="form-control"
                      value={formState.current_company}
                      onChange={(e) => setFormState({ ...formState, current_company: e.target.value })}
                      placeholder="e.g. Acme Tech or IIT"
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group-clean">
                    <label>Total Experience (Years) *</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      required
                      className="form-control"
                      value={formState.years_of_experience}
                      onChange={(e) => setFormState({ ...formState, years_of_experience: e.target.value })}
                    />
                  </div>
                  <div className="form-group-clean">
                    <label>Notice Period / Availability</label>
                    <select
                      className="form-control"
                      value={formState.notice_period}
                      onChange={(e) => setFormState({ ...formState, notice_period: e.target.value })}
                    >
                      <option value="Immediate">Immediate</option>
                      <option value="15 Days">15 Days</option>
                      <option value="30 Days">30 Days</option>
                      <option value="60 Days">60 Days</option>
                      <option value="90 Days">90 Days</option>
                    </select>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group-clean">
                    <label>Expected Compensation</label>
                    <input
                      className="form-control"
                      value={formState.expected_salary}
                      onChange={(e) => setFormState({ ...formState, expected_salary: e.target.value })}
                      placeholder="e.g. $120,000 / yr or 18 LPA"
                    />
                  </div>
                  <div className="form-group-clean">
                    <label>Key Skills (Comma separated) *</label>
                    <input
                      required
                      className="form-control"
                      value={formState.skills}
                      onChange={(e) => setFormState({ ...formState, skills: e.target.value })}
                      placeholder="e.g. React, Node.js, PostgreSQL"
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group-clean">
                    <label>LinkedIn Profile URL</label>
                    <input
                      type="url"
                      className="form-control"
                      value={formState.linkedin_url}
                      onChange={(e) => setFormState({ ...formState, linkedin_url: e.target.value })}
                      placeholder="https://linkedin.com/in/..."
                    />
                  </div>
                  <div className="form-group-clean">
                    <label>Portfolio / GitHub URL</label>
                    <input
                      type="url"
                      className="form-control"
                      value={formState.portfolio_url}
                      onChange={(e) => setFormState({ ...formState, portfolio_url: e.target.value })}
                      placeholder="https://github.com/..."
                    />
                  </div>
                </div>

                <div className="form-group-clean">
                  <label>Cover Letter / Note to Recruiter</label>
                  <textarea
                    rows="3"
                    className="form-control"
                    value={formState.resume_note}
                    onChange={(e) => setFormState({ ...formState, resume_note: e.target.value })}
                    placeholder="Briefly highlight why you're a strong fit for this role..."
                  />
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div className="form-group-clean">
                  <label style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a' }}>
                    Upload Resume (PDF File Only, Max 5 MB) *
                  </label>
                  <div
                    style={{
                      border: `2px dashed ${resumeFile ? '#16a34a' : '#0a66c2'}`,
                      borderRadius: '8px',
                      padding: '24px 18px',
                      background: resumeFile ? '#f0fdf4' : '#f0f7ff',
                      textAlign: 'center'
                    }}
                  >
                    <div style={{ fontSize: '13px', fontWeight: '600', color: resumeFile ? '#16a34a' : '#0a66c2', marginBottom: '6px' }}>
                      {resumeFile ? 'PDF Selected' : 'Upload PDF Resume'}
                    </div>
                    <p style={{ fontSize: '13px', color: '#334155', marginBottom: '12px' }}>
                      {resumeFile
                        ? `Ready to submit: ${resumeFile.name} (${formatBytes(resumeFile.size)})`
                        : 'Select your resume PDF file from your computer to attach to this application.'}
                    </p>
                    <input
                      id="resume-pdf-input"
                      type="file"
                      accept="application/pdf,.pdf"
                      required
                      onChange={handleFileChange}
                      style={{ fontSize: '13px' }}
                    />
                  </div>
                </div>

                <div>
                  <span className="detail-section-heading">Review Your Application Summary</span>
                  <div className="detail-grid">
                    <div className="detail-grid-item">
                      <span className="detail-grid-label">Applicant</span>
                      <span className="detail-grid-val">{formState.name}</span>
                    </div>
                    <div className="detail-grid-item">
                      <span className="detail-grid-label">Contact</span>
                      <span className="detail-grid-val">{formState.email} | {formState.phone}</span>
                    </div>
                    <div className="detail-grid-item">
                      <span className="detail-grid-label">Location & Experience</span>
                      <span className="detail-grid-val">{formState.location} | {formState.years_of_experience} yrs</span>
                    </div>
                    <div className="detail-grid-item">
                      <span className="detail-grid-label">Notice & Expected</span>
                      <span className="detail-grid-val">{formState.notice_period} | {formState.expected_salary || 'Negotiable'}</span>
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: '12px', color: '#475569', background: '#f8fafc', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                  <strong>Skills:</strong> {formState.skills}
                </div>
              </>
            )}
          </div>

          <div className="modal-footer">
            {step === 1 ? (
              <>
                <button type="button" className="btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button type="button" className="btn-primary" onClick={handleGoToStep2}>
                  Next: Upload PDF Resume
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => { setError(''); setStep(1); }}
                  disabled={submitting}
                >
                  Back to Edit Details
                </button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? 'Uploading PDF & Submitting...' : 'Confirm & Submit Application'}
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
