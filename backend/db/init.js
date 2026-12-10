const fs = require('fs');
const path = require('path');
const { pool, query } = require('../config/db');

const initDatabase = async () => {
  try {
    console.log('🔄 Initializing database tables...');
    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
    
    // Execute schema statements
    await pool.query(schemaSql);
    console.log('✅ Tables created or verified successfully!');

    // Seed basic skill aliases if table is empty
    const { rows: aliasRows } = await query('SELECT COUNT(*) FROM skill_aliases');
    if (parseInt(aliasRows[0].count, 10) === 0) {
      console.log('🌱 Seeding initial skill aliases...');
      const seedAliases = [
        ['js', 'JavaScript'],
        ['javascript', 'JavaScript'],
        ['react.js', 'React'],
        ['reactjs', 'React'],
        ['ts', 'TypeScript'],
        ['typescript', 'TypeScript'],
        ['py', 'Python'],
        ['python', 'Python'],
        ['node', 'Node.js'],
        ['nodejs', 'Node.js'],
        ['postgres', 'PostgreSQL'],
        ['postgresql', 'PostgreSQL'],
        ['mongo', 'MongoDB'],
        ['mongodb', 'MongoDB'],
        ['k8s', 'Kubernetes'],
        ['aws', 'Amazon Web Services'],
        ['ml', 'Machine Learning'],
        ['ai', 'Artificial Intelligence']
      ];

      for (const [alias, canonical] of seedAliases) {
        await query(
          'INSERT INTO skill_aliases (alias, canonical_skill) VALUES ($1, $2) ON CONFLICT (alias) DO NOTHING',
          [alias.toLowerCase(), canonical]
        );
      }
      console.log(`✅ Seeded ${seedAliases.length} skill aliases.`);
    }

    // Seed canonical skills master list if empty
    const { rows: skillRows } = await query('SELECT COUNT(*) FROM skills');
    if (parseInt(skillRows[0].count, 10) === 0) {
      console.log('🌱 Seeding canonical skills master list...');
      const seedSkills = [
        // Frontend
        { name: 'JavaScript',   category: 'Frontend' },
        { name: 'TypeScript',   category: 'Frontend' },
        { name: 'React',        category: 'Frontend' },
        { name: 'Vue.js',       category: 'Frontend' },
        { name: 'Angular',      category: 'Frontend' },
        { name: 'HTML5',        category: 'Frontend' },
        { name: 'CSS3',         category: 'Frontend' },
        { name: 'Next.js',      category: 'Frontend' },
        // Backend
        { name: 'Node.js',      category: 'Backend' },
        { name: 'Python',       category: 'Backend' },
        { name: 'Django',       category: 'Backend' },
        { name: 'FastAPI',      category: 'Backend' },
        { name: 'Go',           category: 'Backend' },
        { name: 'Java',         category: 'Backend' },
        { name: 'Spring Boot',  category: 'Backend' },
        { name: 'REST API',     category: 'Backend' },
        { name: 'GraphQL',      category: 'Backend' },
        // Databases
        { name: 'PostgreSQL',   category: 'Database' },
        { name: 'MongoDB',      category: 'Database' },
        { name: 'MySQL',        category: 'Database' },
        { name: 'Redis',        category: 'Database' },
        { name: 'Elasticsearch',category: 'Database' },
        // DevOps & Cloud
        { name: 'Docker',       category: 'DevOps' },
        { name: 'Kubernetes',   category: 'DevOps' },
        { name: 'Terraform',    category: 'DevOps' },
        { name: 'CI/CD',        category: 'DevOps' },
        { name: 'Git',          category: 'DevOps' },
        { name: 'Amazon Web Services', category: 'Cloud' },
        { name: 'Google Cloud', category: 'Cloud' },
        { name: 'Azure',        category: 'Cloud' },
        // AI/ML
        { name: 'Machine Learning',      category: 'AI/ML' },
        { name: 'Artificial Intelligence', category: 'AI/ML' },
        { name: 'TensorFlow',   category: 'AI/ML' },
        { name: 'PyTorch',      category: 'AI/ML' },
      ];

      for (const skill of seedSkills) {
        await query(
          'INSERT INTO skills (name, category) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING',
          [skill.name, skill.category]
        );
      }
      console.log(`✅ Seeded ${seedSkills.length} canonical skills.`);
    }

    // Seed sample candidates if empty
    const { rows: candRows } = await query('SELECT COUNT(*) FROM candidates');
    if (parseInt(candRows[0].count, 10) === 0) {
      console.log('🌱 Seeding sample candidates...');
      const sampleCandidates = [
        {
          name: 'Alice Johnson',
          email: 'alice.johnson@example.com',
          location: 'Bangalore',
          years_of_experience: 5.5,
          headline: 'Senior Full Stack Engineer (React, Node.js, PostgreSQL)',
          skills: ['React', 'Node.js', 'JavaScript', 'TypeScript', 'PostgreSQL', 'Docker'],
          resume_text: 'Experienced full stack developer with 5+ years building scalable microservices in Node.js, Express, and PostgreSQL. Proficient in frontend architecture using React, Redux, and modern CSS frameworks.'
        },
        {
          name: 'Bob Smith',
          email: 'bob.smith@example.com',
          location: 'Hyderabad',
          years_of_experience: 3.0,
          headline: 'Backend Developer (Python, Django, PostgreSQL)',
          skills: ['Python', 'Django', 'PostgreSQL', 'REST API', 'Redis'],
          resume_text: 'Backend software engineer with 3 years hands-on experience designing RESTful APIs with Python and Django. Skilled in database query optimization and PostgreSQL indexing.'
        },
        {
          name: 'Charlie Davis',
          email: 'charlie.davis@example.com',
          location: 'Remote',
          years_of_experience: 7.0,
          headline: 'Lead Cloud & DevOps Architect (AWS, Kubernetes, Go)',
          skills: ['AWS', 'Kubernetes', 'Docker', 'Go', 'Terraform', 'CI/CD'],
          resume_text: 'DevOps lead specialized in cloud infrastructure automation, Kubernetes cluster orchestration, CI/CD pipelines, and high availability systems on AWS.'
        },
        {
          name: 'Diana Prince',
          email: 'diana.prince@example.com',
          location: 'Pune',
          years_of_experience: 2.0,
          headline: 'Junior Frontend Developer (React, JavaScript, HTML, CSS)',
          skills: ['React', 'JavaScript', 'HTML5', 'CSS3', 'Git'],
          resume_text: 'Enthusiastic frontend engineer with 2 years experience building responsive, user-friendly single-page web applications using React and JavaScript.'
        }
      ];

      for (const cand of sampleCandidates) {
        await query(
          `INSERT INTO candidates (name, email, location, years_of_experience, headline, skills, resume_text)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (email) DO NOTHING`,
          [cand.name, cand.email, cand.location, cand.years_of_experience, cand.headline, cand.skills, cand.resume_text]
        );
      }
      console.log(`✅ Seeded ${sampleCandidates.length} sample candidates.`);
    }

    // Seed default users for all 3 roles (Candidate, Recruiter, System Administrator)
    const bcrypt = require('bcryptjs');
    const { rows: userRows } = await query('SELECT COUNT(*) FROM users');
    if (parseInt(userRows[0].count, 10) === 0) {
      console.log('🌱 Seeding initial user accounts for all 3 roles...');
      const defaultPasswordHash = bcrypt.hashSync('Password123!', 10);
      const seedUsers = [
        {
          name: 'Alice Johnson',
          email: 'candidate@example.com',
          password_hash: defaultPasswordHash,
          role: 'candidate',
          company: null
        },
        {
          name: 'Marcus Vance',
          email: 'recruiter@example.com',
          password_hash: defaultPasswordHash,
          role: 'recruiter',
          company: 'TechCorp Global Staffing'
        },
        {
          name: 'Sarah Connor',
          email: 'admin@example.com',
          password_hash: defaultPasswordHash,
          role: 'system_administrator',
          company: 'Platform Operations'
        }
      ];

      for (const u of seedUsers) {
        await query(
          `INSERT INTO users (name, email, password_hash, role, company)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (email) DO NOTHING`,
          [u.name, u.email, u.password_hash, u.role, u.company]
        );
      }
      console.log('✅ Seeded 3 default users (candidate, recruiter, system_administrator).');
    }

    // Seed sample LinkedIn job postings (from Kaggle arshkon/linkedin-job-postings format)
    const { rows: jobRows } = await query('SELECT COUNT(*) FROM jobs');
    if (parseInt(jobRows[0].count, 10) === 0) {
      console.log('🌱 Seeding initial LinkedIn job postings...');
      const linkedInJobs = [
        {
          job_id: '3757940104',
          title: 'Senior Full Stack Software Engineer',
          company: 'Google',
          location: 'Bangalore',
          work_type: 'Hybrid',
          min_experience: 5,
          salary_info: '$140,000 - $185,000 / yr',
          description: 'Design, develop, and maintain high-concurrency cloud services. Strong proficiency in React, Node.js, TypeScript, PostgreSQL, and Docker containerization. Collaborate across global engineering teams to deliver planetary-scale web applications.',
          required_skills: ['React', 'Node.js', 'TypeScript', 'PostgreSQL', 'Docker'],
          source: 'linkedin',
          views_count: 1420,
          applies_count: 84
        },
        {
          job_id: '3757940105',
          title: 'Backend Engineer - Distributed Systems',
          company: 'Amazon Web Services (AWS)',
          location: 'Hyderabad',
          work_type: 'Full-time',
          min_experience: 3,
          salary_info: '$120,000 - $150,000 / yr',
          description: 'Build mission-critical, low-latency microservices with Python, Django, PostgreSQL, and Redis caching. Work on fault-tolerant storage, distributed queues, and horizontal autoscaling architectures.',
          required_skills: ['Python', 'Django', 'PostgreSQL', 'Redis', 'AWS'],
          source: 'linkedin',
          views_count: 980,
          applies_count: 52
        },
        {
          job_id: '3757940106',
          title: 'Lead Cloud & DevOps Infrastructure Architect',
          company: 'Microsoft',
          location: 'Remote',
          work_type: 'Remote',
          min_experience: 7,
          salary_info: '$160,000 - $210,000 / yr',
          description: 'Architect multi-region Kubernetes clusters, automated GitOps CI/CD delivery pipelines, and infrastructure-as-code using Terraform. Ensure 99.99% system availability and resilient disaster recovery.',
          required_skills: ['Kubernetes', 'Docker', 'Terraform', 'CI/CD', 'AWS', 'Go'],
          source: 'linkedin',
          views_count: 2150,
          applies_count: 110
        },
        {
          job_id: '3757940107',
          title: 'Frontend Engineer (React / Next.js)',
          company: 'Meta',
          location: 'Pune',
          work_type: 'Hybrid',
          min_experience: 2,
          salary_info: '$90,000 - $120,000 / yr',
          description: 'Build responsive and accessible user-facing features using modern React, JavaScript ES6+, HTML5, CSS3, and component design systems with high fidelity and performance optimization.',
          required_skills: ['React', 'JavaScript', 'HTML5', 'CSS3', 'Git'],
          source: 'linkedin',
          views_count: 1680,
          applies_count: 140
        },
        {
          job_id: '3757940108',
          title: 'Machine Learning Platform Engineer',
          company: 'NVIDIA',
          location: 'Bangalore',
          work_type: 'Full-time',
          min_experience: 4,
          salary_info: '$150,000 - $190,000 / yr',
          description: 'Build distributed training and high-throughput inference services for large neural network models. Requires hands-on experience in Python, PyTorch, Docker, and distributed GPU cluster scaling.',
          required_skills: ['Machine Learning', 'Artificial Intelligence', 'Python', 'PyTorch', 'Docker'],
          source: 'linkedin',
          views_count: 3200,
          applies_count: 195
        }
      ];

      for (const j of linkedInJobs) {
        await query(
          `INSERT INTO jobs (job_id, title, company, location, work_type, min_experience, salary_info, description, required_skills, source, views_count, applies_count)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
           ON CONFLICT (job_id) DO NOTHING`,
          [
            j.job_id,
            j.title,
            j.company,
            j.location,
            j.work_type,
            j.min_experience,
            j.salary_info,
            j.description,
            j.required_skills,
            j.source,
            j.views_count,
            j.applies_count
          ]
        );
      }
      console.log(`✅ Seeded ${linkedInJobs.length} LinkedIn job postings.`);
    }


  } catch (error) {
    console.error('❌ Database initialization error:', error.message);
    throw error;
  }
};

module.exports = initDatabase;

// Run directly if called from command line
if (require.main === module) {
  require('dotenv').config();
  initDatabase()
    .then(() => {
      console.log('🎉 Database initialization complete!');
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
