const express = require('express');
const router = express.Router();
const { runParallelIndexing } = require('../engine/parallel/supervisor');
const { query } = require('../config/db');

// POST /api/index/rebuild - Trigger parallel sharded indexing engine
router.post('/rebuild', async (req, res) => {
  try {
    const shards = req.body.shards || 4;
    const result = await runParallelIndexing(shards);
    res.json(result);
  } catch (error) {
    console.error('Index rebuild error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/index/status - View current active version and historical manifests
router.get('/status', async (req, res) => {
  try {
    const { rows: versions } = await query(
      'SELECT * FROM index_versions ORDER BY version_number DESC LIMIT 10'
    );
    const activeVersion = versions.find(v => v.status === 'active') || versions[0] || null;

    res.json({
      success: true,
      activeVersion,
      history: versions
    });
  } catch (error) {
    console.error('Index status error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
