const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { connectDB, query } = require('./config/db');
const initDatabase = require('./db/init');
const { warmSearchEngine } = require('./services/searchService');
const { warmJobsCache } = require('./services/jobService');
const { warmIndexVersion } = require('./services/indexService');
const { warmWorkerPool } = require('./engine/parallel/supervisor');

const candidateRoutes = require('./routes/candidateRoutes');
const jobRoutes = require('./routes/jobRoutes');
const searchRoutes = require('./routes/searchRoutes');
const authRoutes = require('./routes/authRoutes');
const applicationRoutes = require('./routes/applicationRoutes');
const indexRoutes = require('./routes/indexRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Recruiter Search Engine API is running with PostgreSQL',
    endpoints: {
      candidates: '/api/candidates',
      jobs: '/api/jobs',
      search: '/api/search?q=react&location=Bangalore&min_exp=3',
      searchLogs: '/api/search/logs',
      dbHealth: '/api/db-test'
    },
    timestamp: new Date().toISOString()
  });
});

app.get('/api/db-test', async (req, res) => {
  try {
    const result = await query('SELECT NOW() as current_time, version() as pg_version');
    res.json({
      status: 'connected',
      time: result.rows[0].current_time,
      version: result.rows[0].pg_version
    });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/candidates', candidateRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/index', indexRoutes);

const startServer = async () => {
  try {
    await connectDB();

    await initDatabase();

    const warmStart = Date.now();
    await Promise.all([
      warmSearchEngine(true),
      warmJobsCache(true),
      warmIndexVersion()
    ]);
    warmWorkerPool(4);
    console.log(`Search engine, jobs cache, and 4 worker threads pre-warmed in ${Date.now() - warmStart}ms`);

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
      console.log(`Search API: http://localhost:${PORT}/api/search?q=react`);
      console.log(`Candidates API: http://localhost:${PORT}/api/candidates`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
  }
};

startServer();
