const { query } = require('../config/db');

// POST /api/applications - Candidate applies to a job
exports.applyToJob = async (req, res) => {
  try {
    const { job_id, resume_note, years_of_experience, location } = req.body;
    const userId = req.user ? req.user.id : null;

    let applicantName = req.user?.name || req.body.name;
    let applicantEmail = req.user?.email || req.body.email;

    // Look up applicant profile from DB when JWT holds minimal { id, role } payload
    if (userId && (!applicantName || !applicantEmail)) {
      const { rows: userRows } = await query(
        'SELECT name, email FROM users WHERE id = $1',
        [userId]
      );
      if (userRows.length === 0) {
        return res.status(401).json({
          success: false,
          message: 'Authenticated user account no longer exists.'
        });
      }
      applicantName = applicantName || userRows[0].name;
      applicantEmail = applicantEmail || userRows[0].email;
    }

    if (!job_id || !applicantName || !applicantEmail) {
      return res.status(400).json({
        success: false,
        message: 'job_id, applicant name, and email are required.'
      });
    }

    // Check if job exists
    const { rows: jobRows } = await query('SELECT id, title, company FROM jobs WHERE id = $1', [job_id]);
    if (jobRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Job not found.' });
    }

    // Prevent duplicate applications for the same job by the same user
    if (userId) {
      const { rows: existingApps } = await query(
        'SELECT id FROM applications WHERE job_id = $1 AND user_id = $2',
        [job_id, userId]
      );
      if (existingApps.length > 0) {
        return res.status(409).json({
          success: false,
          message: `You have already applied to ${jobRows[0].title} at ${jobRows[0].company}.`
        });
      }
    }

    // Insert application
    const { rows } = await query(
      `INSERT INTO applications (job_id, user_id, applicant_name, applicant_email, applicant_location, years_of_experience, resume_note)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        job_id,
        userId,
        applicantName,
        applicantEmail,
        location || 'Not Specified',
        years_of_experience || 0,
        resume_note || 'Application submitted via TalentPulse portal'
      ]
    );

    // Increment applies_count on the job
    await query('UPDATE jobs SET applies_count = COALESCE(applies_count, 0) + 1 WHERE id = $1', [job_id]);

    res.status(201).json({
      success: true,
      message: `Successfully applied to ${jobRows[0].title} at ${jobRows[0].company}!`,
      data: rows[0]
    });
  } catch (error) {
    console.error('Apply to job error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/applications/my - Current candidate's submitted applications
exports.getMyApplications = async (req, res) => {
  try {
    const userId = req.user.id;
    const { rows } = await query(
      `SELECT a.*, j.title as job_title, j.company as job_company, j.location as job_location, j.work_type, j.salary_info
       FROM applications a
       JOIN jobs j ON a.job_id = j.id
       WHERE a.user_id = $1
       ORDER BY a.created_at DESC`,
      [userId]
    );

    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    console.error('Get my applications error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/applications/recent - Recruiter / Admin gets recent applicant submissions
exports.getRecentApplications = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT a.*, j.title as job_title, j.company as job_company
       FROM applications a
       JOIN jobs j ON a.job_id = j.id
       ORDER BY a.created_at DESC
       LIMIT 50`
    );

    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    console.error('Get recent applications error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
