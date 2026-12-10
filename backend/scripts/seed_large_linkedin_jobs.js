/**
 * High-Scale LinkedIn Job Postings Generator & Ingestor
 * Simulates 250+ diverse, high-quality job postings matching Kaggle arshkon/linkedin-job-postings
 */

require('dotenv').config();
const { pool, query } = require('../config/db');

const COMPANIES = [
  // Tech Giants
  'Google', 'Microsoft', 'Amazon Web Services', 'Apple', 'Meta', 'Netflix',
  // Cloud, SaaS & Fintech
  'Stripe', 'Salesforce', 'Snowflake', 'Databricks', 'Uber', 'Airbnb',
  'Atlassian', 'Adobe', 'Shopify', 'PayPal', 'Twilio', 'Spotify', 'GitHub',
  // AI & Hardware
  'NVIDIA', 'OpenAI Ecosystem', 'Qualcomm', 'Intel', 'AMD',
  // Enterprise & Infrastructure
  'Cisco', 'Oracle', 'IBM', 'VMware', 'Palo Alto Networks', 'Cloudflare',
  // Top Startups & Fintech Unicorns
  'Razorpay', 'CRED', 'Zerodha', 'Swiggy', 'Zomato', 'Postman',
  'PhonePe', 'Flipkart', 'Zepto', 'Meesho', 'Coinbase', 'Datadog'
];

const ROLES = [
  {
    title: 'Senior Full Stack Software Engineer',
    skills: ['React', 'Node.js', 'TypeScript', 'PostgreSQL', 'Docker'],
    minExp: 4.5,
    category: 'Full Stack',
    desc: 'Lead the architecture and implementation of scalable customer-facing applications and high-throughput microservices using React, Node.js, TypeScript, and PostgreSQL.'
  },
  {
    title: 'Staff Distributed Systems Engineer',
    skills: ['Go', 'Distributed Systems', 'Kubernetes', 'Redis', 'PostgreSQL'],
    minExp: 6.5,
    category: 'Backend',
    desc: 'Design, build, and operate planet-scale distributed storage engines and fault-tolerant event streams with sub-millisecond tail latencies.'
  },
  {
    title: 'Backend Software Engineer (Python & Django)',
    skills: ['Python', 'Django', 'PostgreSQL', 'REST API', 'Redis'],
    minExp: 3.0,
    category: 'Backend',
    desc: 'Develop high-performance RESTful APIs, data ingestion pipelines, and database optimization strategies using Python, Django, and PostgreSQL.'
  },
  {
    title: 'Lead Cloud & DevOps Infrastructure Architect',
    skills: ['Kubernetes', 'Docker', 'Terraform', 'AWS', 'CI/CD', 'Linux'],
    minExp: 7.0,
    category: 'DevOps',
    desc: 'Architect multi-region Kubernetes clusters, automated GitOps CI/CD delivery pipelines, and infrastructure-as-code with Terraform across AWS fleets.'
  },
  {
    title: 'Frontend Engineer (React & Modern UI)',
    skills: ['React', 'JavaScript', 'HTML5', 'CSS3', 'TypeScript', 'Next.js'],
    minExp: 2.0,
    category: 'Frontend',
    desc: 'Craft intuitive, accessible, and high-performance user interfaces using modern React component hierarchies, TypeScript, and state management.'
  },
  {
    title: 'Machine Learning & AI Platform Engineer',
    skills: ['Machine Learning', 'Artificial Intelligence', 'Python', 'PyTorch', 'Docker'],
    minExp: 4.0,
    category: 'AI/ML',
    desc: 'Build scalable model inference pipelines, vector retrieval indexing, and distributed GPU training workloads for cutting-edge generative AI models.'
  },
  {
    title: 'Senior Site Reliability Engineer (SRE)',
    skills: ['Linux', 'Kubernetes', 'Docker', 'Go', 'Python', 'CI/CD'],
    minExp: 5.0,
    category: 'DevOps',
    desc: 'Drive 99.99% availability, automated fault recovery, metrics observability (Prometheus/Grafana), and chaos engineering across microservice architectures.'
  },
  {
    title: 'Principal Database Architect (PostgreSQL)',
    skills: ['PostgreSQL', 'Database Architecture', 'Go', 'Linux', 'Redis'],
    minExp: 8.0,
    category: 'Database',
    desc: 'Own mission-critical relational data modeling, query planner optimization, connection pooling, multi-tenant sharding, and zero-downtime schema migrations.'
  },
  {
    title: 'Cybersecurity & Cloud Defense Engineer',
    skills: ['AWS', 'Linux', 'Python', 'Docker', 'CI/CD'],
    minExp: 4.0,
    category: 'Security',
    desc: 'Implement zero-trust network boundaries, continuous compliance scanning, identity federation, and automated vulnerability remediation.'
  },
  {
    title: 'Mobile Applications Lead (React Native)',
    skills: ['React', 'JavaScript', 'TypeScript', 'REST API', 'Git'],
    minExp: 5.0,
    category: 'Mobile',
    desc: 'Deliver smooth cross-platform mobile experiences for millions of active users with offline synchronization and native bridge performance.'
  },
  {
    title: 'Data Platform & Analytics Engineer',
    skills: ['Python', 'PostgreSQL', 'AWS', 'Docker', 'REST API'],
    minExp: 3.5,
    category: 'Data',
    desc: 'Construct reliable ETL data pipelines, real-time analytics aggregation layers, and columnar data warehousing solutions.'
  },
  {
    title: 'API Platform & Microservices Architect',
    skills: ['Node.js', 'Go', 'GraphQL', 'REST API', 'PostgreSQL', 'Docker'],
    minExp: 6.0,
    category: 'Backend',
    desc: 'Design federated GraphQL and RESTful gateway layers connecting distributed autonomous service domains with strict rate limiting and caching.'
  }
];

const LOCATIONS = [
  'Bangalore', 'Hyderabad', 'Pune', 'Remote', 'Mumbai', 'Delhi NCR', 'Chennai'
];

const WORK_TYPES = ['Full-time', 'Hybrid', 'Remote'];

const SALARIES = [
  '$95,000 - $125,000 / yr',
  '$120,000 - $155,000 / yr',
  '$140,000 - $185,000 / yr',
  '$160,000 - $210,000 / yr',
  '$190,000 - $250,000 / yr',
  '$220,000 - $290,000 / yr'
];

async function seedLinkedInDataset(totalCount = 250) {
  console.log('================================================================');
  console.log(`🚀 INGESTING ${totalCount} REALISTIC LINKEDIN JOB POSTINGS INTO NEON DB`);
  console.log('   Dataset Specification: Kaggle (arshkon/linkedin-job-postings)');
  console.log('================================================================\n');

  const jobsToInsert = [];
  const baseJobId = 3757941000;

  for (let i = 0; i < totalCount; i++) {
    const company = COMPANIES[i % COMPANIES.length];
    const roleDef = ROLES[i % ROLES.length];
    const location = LOCATIONS[(i * 3) % LOCATIONS.length];
    const workType = location === 'Remote' ? 'Remote' : WORK_TYPES[i % WORK_TYPES.length];
    const salary = SALARIES[i % SALARIES.length];
    const jobId = String(baseJobId + i);

    // Random realistic variation
    const views = Math.floor(Math.random() * 3500) + 250;
    const applies = Math.floor(views * (Math.random() * 0.12 + 0.03));
    const expVariation = Math.max(1, roleDef.minExp + (i % 3 === 0 ? 1 : i % 3 === 1 ? -0.5 : 0));

    jobsToInsert.push({
      job_id: jobId,
      title: `${roleDef.title} - ${company}`,
      company,
      location,
      work_type: workType,
      min_experience: expVariation,
      salary_info: salary,
      description: `${company} is hiring a ${roleDef.title}. ${roleDef.desc} In this position, you will collaborate with cross-functional product and infrastructure teams to build resilient, planetary-scale software solutions. Key competencies include: ${roleDef.skills.join(', ')}.`,
      required_skills: roleDef.skills,
      source: 'linkedin',
      views_count: views,
      applies_count: applies
    });
  }

  // Insert in chunks of 50 to avoid query size limits while maximizing throughput
  const chunkSize = 50;
  let inserted = 0;

  for (let c = 0; c < jobsToInsert.length; c += chunkSize) {
    const chunk = jobsToInsert.slice(c, c + chunkSize);

    const values = [];
    const placeholders = [];

    chunk.forEach((j, idx) => {
      const offset = idx * 12;
      placeholders.push(
        `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8}, $${offset + 9}, $${offset + 10}, $${offset + 11}, $${offset + 12})`
      );
      values.push(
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
      );
    });

    const sql = `
      INSERT INTO jobs (job_id, title, company, location, work_type, min_experience, salary_info, description, required_skills, source, views_count, applies_count)
      VALUES ${placeholders.join(', ')}
      ON CONFLICT (job_id) DO NOTHING
    `;

    await query(sql, values);
    inserted += chunk.length;
    process.stdout.write(`⚡ Ingested batch ${Math.min(inserted, jobsToInsert.length)} / ${jobsToInsert.length} jobs...\r`);
  }

  console.log(`\n\n🎉 Successfully loaded ${totalCount} LinkedIn job postings into Neon PostgreSQL!`);

  const { rows } = await query('SELECT COUNT(*) as total_jobs, COUNT(DISTINCT company) as companies, COUNT(DISTINCT location) as locations FROM jobs');
  console.log(`📊 Neon Database Summary:`);
  console.log(`   • Total Jobs Live: ${rows[0].total_jobs}`);
  console.log(`   • Unique Companies: ${rows[0].companies}`);
  console.log(`   • Unique Locations: ${rows[0].locations}`);
  console.log('================================================================\n');
  process.exit(0);
}

seedLinkedInDataset(250).catch(err => {
  console.error('❌ Seeding error:', err);
  process.exit(1);
});
