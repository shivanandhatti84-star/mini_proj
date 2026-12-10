const { query } = require('../config/db');

// GET /api/jobs - List and search jobs (compatible with LinkedIn dataset)
exports.getAllJobs = async (req, res) => {
  try {
    const { q, location, min_exp, work_type, skill } = req.query;
    let sql = 'SELECT * FROM jobs WHERE 1=1';
    const params = [];

    if (q) {
      params.push(`%${q}%`);
      sql += ` AND (title ILIKE $${params.length} OR company ILIKE $${params.length} OR description ILIKE $${params.length})`;
    }

    if (location) {
      params.push(`%${location}%`);
      sql += ` AND location ILIKE $${params.length}`;
    }

    if (work_type) {
      params.push(`%${work_type}%`);
      sql += ` AND work_type ILIKE $${params.length}`;
    }

    if (min_exp) {
      params.push(parseFloat(min_exp));
      sql += ` AND min_experience <= $${params.length}`;
    }

    if (skill) {
      params.push(skill);
      sql += ` AND $${params.length} = ANY(required_skills)`;
    }

    sql += ' ORDER BY created_at DESC';

    const { rows } = await query(sql, params);
    res.json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error('Error fetching jobs:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/jobs/:id - Single job detail
exports.getJobById = async (req, res) => {
  try {
    const { id } = req.params;
    const { rows } = await query('SELECT * FROM jobs WHERE id = $1 OR job_id = $1', [id]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Job not found.' });
    }

    res.json({ success: true, data: rows[0] });
  } catch (error) {
    console.error('Error fetching job:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/jobs - Create a job posting (Recruiter or Admin)
exports.createJob = async (req, res) => {
  try {
    const {
      title,
      company,
      location,
      work_type,
      min_experience,
      salary_info,
      description,
      required_skills
    } = req.body;

    if (!title || !company || !description) {
      return res.status(400).json({
        success: false,
        message: 'Title, company, and description are required.'
      });
    }

    const generatedJobId = 'job_' + Date.now();

    const { rows } = await query(
      `INSERT INTO jobs (job_id, title, company, location, work_type, min_experience, salary_info, description, required_skills, source)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        generatedJobId,
        title,
        company,
        location || 'Remote',
        work_type || 'Full-time',
        min_experience || 0,
        salary_info || 'Competitive',
        description,
        Array.isArray(required_skills) ? required_skills : [],
        'recruiter_portal'
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Job posting created successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error creating job:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
