const { query } = require('../config/db');

exports.findById = async (id) => {
  const { rows } = await query('SELECT * FROM applications WHERE id = $1', [id]);
  return rows[0] || null;
};

exports.findExistingByJobAndUser = async (jobId, userId) => {
  const { rows } = await query(
    'SELECT id FROM applications WHERE job_id = $1 AND user_id = $2',
    [jobId, userId]
  );
  return rows[0] || null;
};

exports.create = async ({
  jobId,
  userId,
  applicantName,
  applicantEmail,
  applicantPhone,
  applicantLocation,
  currentCompany,
  currentTitle,
  yearsOfExperience,
  skills,
  linkedinUrl,
  portfolioUrl,
  noticePeriod,
  expectedSalary,
  resumeNote,
  resumeFilename,
  resumeFilePath,
  resumeMimeType,
  resumeSizeBytes
}) => {
  const { rows } = await query(
    `INSERT INTO applications (
       job_id, user_id, applicant_name, applicant_email, applicant_phone,
       applicant_location, current_company, current_title, years_of_experience,
       skills, linkedin_url, portfolio_url, notice_period, expected_salary,
       resume_note, resume_filename, resume_file_path, resume_mime_type, resume_size_bytes
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
     RETURNING *`,
    [
      jobId,
      userId,
      applicantName,
      applicantEmail,
      applicantPhone || null,
      applicantLocation || 'Not Specified',
      currentCompany || null,
      currentTitle || null,
      yearsOfExperience || 0,
      Array.isArray(skills) ? skills : [],
      linkedinUrl || null,
      portfolioUrl || null,
      noticePeriod || null,
      expectedSalary || null,
      resumeNote || 'Application submitted via TalentPulse portal',
      resumeFilename || null,
      resumeFilePath || null,
      resumeMimeType || null,
      resumeSizeBytes || null
    ]
  );
  return rows[0];
};

exports.findByUserId = async (userId) => {
  const { rows } = await query(
    `SELECT a.*, j.title as job_title, j.company as job_company, j.location as job_location, j.work_type, j.salary_info
     FROM applications a
     JOIN jobs j ON a.job_id = j.id
     WHERE a.user_id = $1
     ORDER BY a.created_at DESC`,
    [userId]
  );
  return rows;
};

exports.findRecent = async (limit = 50) => {
  const { rows } = await query(
    `SELECT a.*, j.title as job_title, j.company as job_company
     FROM applications a
     JOIN jobs j ON a.job_id = j.id
     ORDER BY a.created_at DESC
     LIMIT $1`,
    [limit]
  );
  return rows;
};
