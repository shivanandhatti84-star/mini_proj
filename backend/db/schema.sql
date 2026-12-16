-- Candidates / Resumes table
CREATE TABLE IF NOT EXISTS candidates (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    location VARCHAR(100),
    years_of_experience NUMERIC(4, 1) DEFAULT 0,
    headline VARCHAR(255),
    resume_text TEXT NOT NULL,
    skills TEXT[] DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Users table for JWT Authentication & RBAC (candidate, recruiter, system_administrator)
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('candidate', 'recruiter', 'system_administrator')),
    company VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- Jobs table (Compatible with Kaggle arshkon/linkedin-job-postings dataset)
CREATE TABLE IF NOT EXISTS jobs (
    id SERIAL PRIMARY KEY,
    job_id VARCHAR(100) UNIQUE,              -- Kaggle LinkedIn job_id (e.g. 3757940104)
    title VARCHAR(255) NOT NULL,
    company VARCHAR(255) NOT NULL,
    location VARCHAR(150),
    work_type VARCHAR(100) DEFAULT 'Full-time', -- Remote, Hybrid, Full-time, Contract
    min_experience NUMERIC(4, 1) DEFAULT 0,
    salary_info VARCHAR(150),                -- e.g. "$130,000 - $160,000 / yr"
    description TEXT NOT NULL,
    required_skills TEXT[] DEFAULT '{}',
    source VARCHAR(50) DEFAULT 'direct',     -- 'linkedin' or 'direct'
    views_count INTEGER DEFAULT 0,
    applies_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);


-- Ensure columns exist if table was already created
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS job_id VARCHAR(100) UNIQUE;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS work_type VARCHAR(100) DEFAULT 'Full-time';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS salary_info VARCHAR(150);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS source VARCHAR(50) DEFAULT 'direct';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS views_count INTEGER DEFAULT 0;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS applies_count INTEGER DEFAULT 0;

-- Applications table (Candidates applying to Job Postings)
CREATE TABLE IF NOT EXISTS applications (
    id SERIAL PRIMARY KEY,
    job_id INTEGER REFERENCES jobs(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    applicant_name VARCHAR(255) NOT NULL,
    applicant_email VARCHAR(255) NOT NULL,
    applicant_phone VARCHAR(40),
    applicant_location VARCHAR(100),
    current_company VARCHAR(255),
    current_title VARCHAR(255),
    years_of_experience NUMERIC(4, 1) DEFAULT 0,
    skills TEXT[] DEFAULT '{}',
    linkedin_url VARCHAR(500),
    portfolio_url VARCHAR(500),
    notice_period VARCHAR(100),
    expected_salary VARCHAR(100),
    resume_note TEXT,
    resume_filename VARCHAR(255),
    resume_file_path VARCHAR(500),
    resume_mime_type VARCHAR(100),
    resume_size_bytes INTEGER,
    status VARCHAR(50) DEFAULT 'applied' CHECK (status IN ('applied', 'reviewing', 'shortlisted', 'rejected')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE applications ADD COLUMN IF NOT EXISTS applicant_phone VARCHAR(40);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS current_company VARCHAR(255);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS current_title VARCHAR(255);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS skills TEXT[] DEFAULT '{}';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS linkedin_url VARCHAR(500);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS portfolio_url VARCHAR(500);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS notice_period VARCHAR(100);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS expected_salary VARCHAR(100);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS resume_filename VARCHAR(255);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS resume_file_path VARCHAR(500);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS resume_mime_type VARCHAR(100);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS resume_size_bytes INTEGER;

CREATE INDEX IF NOT EXISTS idx_applications_job ON applications(job_id);
CREATE INDEX IF NOT EXISTS idx_applications_user ON applications(user_id);


-- Skill aliases table (for normalizing terms, e.g. "JS" -> "JavaScript", "React.js" -> "React")
CREATE TABLE IF NOT EXISTS skill_aliases (
    id SERIAL PRIMARY KEY,
    alias VARCHAR(100) UNIQUE NOT NULL,
    canonical_skill VARCHAR(100) NOT NULL
);

-- Search query logs for latency/caching benchmarks
CREATE TABLE IF NOT EXISTS search_logs (
    id SERIAL PRIMARY KEY,
    query_text TEXT NOT NULL,
    filters JSONB,
    execution_time_ms NUMERIC(8, 2),
    results_count INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for fast lookup
CREATE INDEX IF NOT EXISTS idx_candidates_location ON candidates(location);
CREATE INDEX IF NOT EXISTS idx_candidates_exp ON candidates(years_of_experience);
CREATE INDEX IF NOT EXISTS idx_jobs_location ON jobs(location);

-- Skills master table (normalized canonical skill list)
-- Each skill is a unique, canonical name (e.g. "JavaScript", "Python", "Docker")
-- skill_aliases.canonical_skill references the name column here
CREATE TABLE IF NOT EXISTS skills (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,       -- Canonical name e.g. "JavaScript"
    category VARCHAR(100),                   -- e.g. "Frontend", "Backend", "DevOps", "AI/ML"
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_skills_name ON skills(name);
CREATE INDEX IF NOT EXISTS idx_skills_category ON skills(category);

-- Index versions table (tracks each rebuild/update of the inverted search index)
-- Used to implement atomic version swaps, delta tracking, and reader snapshot isolation
CREATE TABLE IF NOT EXISTS index_versions (
    id SERIAL PRIMARY KEY,
    version_number INTEGER UNIQUE NOT NULL,  -- Monotonically increasing version
    status VARCHAR(20) DEFAULT 'building'    -- building | active | superseded | failed
        CHECK (status IN ('building', 'active', 'superseded', 'failed')),
    shard_count INTEGER DEFAULT 4,           -- Number of shards in this version
    total_documents INTEGER DEFAULT 0,       -- Total docs indexed in this version
    total_terms INTEGER DEFAULT 0,           -- Total unique terms
    avg_doc_length NUMERIC(10, 2) DEFAULT 0, -- Global BM25 avg document length
    manifest_path VARCHAR(500),              -- Path/key to manifest file
    notes TEXT,                              -- e.g. "Full rebuild", "Delta merge of 4 deltas"
    built_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    activated_at TIMESTAMP WITH TIME ZONE,   -- When this became the live version
    superseded_at TIMESTAMP WITH TIME ZONE   -- When a newer version replaced it
);

CREATE INDEX IF NOT EXISTS idx_index_versions_status ON index_versions(status);
CREATE INDEX IF NOT EXISTS idx_index_versions_number ON index_versions(version_number DESC);

