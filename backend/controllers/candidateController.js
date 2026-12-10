const { query } = require('../config/db');
const { globalIndex } = require('../engine/invertedIndex');
const { warmSearchEngine, clearSearchCache } = require('./searchController');

// GET /api/candidates - List all candidates with optional filter
exports.getAllCandidates = async (req, res) => {
  try {
    const { location, min_exp, skill } = req.query;

    // Serve directly from warm in-memory candidate store when available
    if (globalIndex.isBuilt) {
      const lowerLoc = location ? location.trim().toLowerCase() : '';
      const minExpNum = min_exp ? parseFloat(min_exp) : null;
      const lowerSkill = skill ? skill.trim().toLowerCase() : '';

      const filtered = globalIndex
        .getCandidatesArray()
        .filter(c => {
          if (lowerLoc && !c._meta.lowerLocation.includes(lowerLoc)) return false;
          if (minExpNum !== null && !Number.isNaN(minExpNum) && Number(c.years_of_experience) < minExpNum) return false;
          if (lowerSkill && !c._meta.lowerSkillsSet.has(lowerSkill)) return false;
          return true;
        })
        .map(({ _meta, ...publicFields }) => publicFields);

      return res.json({
        success: true,
        count: filtered.length,
        data: filtered
      });
    }

    let sql = 'SELECT * FROM candidates WHERE 1=1';
    const params = [];

    if (location) {
      params.push(`%${location}%`);
      sql += ` AND location ILIKE $${params.length}`;
    }

    if (min_exp) {
      params.push(parseFloat(min_exp));
      sql += ` AND years_of_experience >= $${params.length}`;
    }

    if (skill) {
      params.push(skill);
      sql += ` AND $${params.length} = ANY(skills)`;
    }

    sql += ' ORDER BY created_at DESC';

    const { rows } = await query(sql, params);
    res.json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error('Error fetching candidates:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/candidates/:id - Get single candidate by ID
exports.getCandidateById = async (req, res) => {
  try {
    const { id } = req.params;
    const { rows } = await query('SELECT * FROM candidates WHERE id = $1', [id]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Candidate not found' });
    }

    res.json({ success: true, data: rows[0] });
  } catch (error) {
    console.error('Error fetching candidate:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/candidates - Create a new candidate / resume
exports.createCandidate = async (req, res) => {
  try {
    const { name, email, location, years_of_experience, headline, skills, resume_text } = req.body;

    if (!name || !email || !resume_text) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and resume_text are required fields.'
      });
    }

    const { rows } = await query(
      `INSERT INTO candidates (name, email, location, years_of_experience, headline, skills, resume_text)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        name,
        email,
        location || 'Not Specified',
        years_of_experience || 0,
        headline || '',
        Array.isArray(skills) ? skills : [],
        resume_text
      ]
    );

    globalIndex.invalidate();
    clearSearchCache();
    warmSearchEngine(true).catch(err => console.error('Background index warm error:', err.message));

    res.status(201).json({
      success: true,
      message: 'Candidate created successfully',
      data: rows[0]
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ success: false, message: 'A candidate with this email already exists.' });
    }
    console.error('Error creating candidate:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/candidates/:id - Delete candidate
exports.deleteCandidate = async (req, res) => {
  try {
    const { id } = req.params;
    const { rowCount } = await query('DELETE FROM candidates WHERE id = $1', [id]);

    if (rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Candidate not found' });
    }

    globalIndex.invalidate();
    clearSearchCache();
    warmSearchEngine(true).catch(err => console.error('Background index warm error:', err.message));

    res.json({ success: true, message: 'Candidate deleted successfully' });
  } catch (error) {
    console.error('Error deleting candidate:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
