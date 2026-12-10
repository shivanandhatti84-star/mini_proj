/**
 * Candidate Pool Generator & Ingestor
 * Generates and seeds 200+ realistic candidate resumes and profiles into Neon PostgreSQL
 */

require('dotenv').config();
const { pool, query } = require('../config/db');

const FIRST_NAMES = [
  'Aarav', 'Ananya', 'Rahul', 'Priya', 'Vikram', 'Sneha', 'Rohan', 'Neha',
  'Aditya', 'Pooja', 'Siddharth', 'Divya', 'Karan', 'Meera', 'Arjun', 'Isha',
  'David', 'Elena', 'Michael', 'Sarah', 'Alex', 'Emily', 'Daniel', 'Chloe',
  'Amit', 'Tanvi', 'Varun', 'Shreya', 'Manish', 'Kavya', 'Nikhil', 'Rhea'
];

const LAST_NAMES = [
  'Sharma', 'Patel', 'Iyer', 'Verma', 'Gupta', 'Nair', 'Malhotra', 'Kulkarni',
  'Reddy', 'Choudhury', 'Deshmukh', 'Menon', 'Bose', 'Rao', 'Joshi', 'Mehta',
  'Chen', 'Miller', 'Johnson', 'Smith', 'Williams', 'Brown', 'Davis', 'Wilson'
];

const PROFILES = [
  {
    role: 'Senior Full Stack Software Engineer',
    skills: ['React', 'Node.js', 'TypeScript', 'PostgreSQL', 'Docker'],
    minExp: 5.0,
    headlineTpl: 'Senior Full Stack Engineer (React, Node.js, PostgreSQL)',
    resumeTpl: (name, exp) => `Passionate full stack developer with ${exp} years of hands-on experience designing and scaling web microservices in Node.js, Express, and PostgreSQL. Proven track record leading modern frontend architecture in React, Redux Toolkit, TypeScript, and Docker containerized deployments.`
  },
  {
    role: 'Backend Distributed Systems Engineer',
    skills: ['Go', 'PostgreSQL', 'Redis', 'Docker', 'Kubernetes'],
    minExp: 6.0,
    headlineTpl: 'Staff Backend & Distributed Systems Engineer (Go, PostgreSQL, Redis)',
    resumeTpl: (name, exp) => `Backend engineer with ${exp} years building low-latency, distributed transaction pipelines in Go and PostgreSQL. Expert in connection pooling, cache tiering with Redis, gRPC microservices, and Kubernetes workload orchestration.`
  },
  {
    role: 'Backend Developer (Python & FastAPI)',
    skills: ['Python', 'FastAPI', 'PostgreSQL', 'REST API', 'Docker'],
    minExp: 3.5,
    headlineTpl: 'Python Backend Specialist (FastAPI, PostgreSQL, Microservices)',
    resumeTpl: (name, exp) => `Backend software developer with ${exp} years designing high-throughput asynchronous APIs using Python, FastAPI, and PostgreSQL. Experienced in database indexing strategies, asynchronous worker queues, and RESTful service design.`
  },
  {
    role: 'Lead Cloud & DevOps Infrastructure Architect',
    skills: ['AWS', 'Kubernetes', 'Docker', 'Terraform', 'CI/CD', 'Git'],
    minExp: 7.5,
    headlineTpl: 'Principal Cloud & DevOps Architect (AWS, Kubernetes, Terraform)',
    resumeTpl: (name, exp) => `DevOps lead with ${exp} years orchestrating multi-region cloud infrastructure on AWS. Strong expertise in Kubernetes cluster management, automated GitOps CI/CD delivery pipelines, and Terraform infrastructure-as-code.`
  },
  {
    role: 'Frontend UI/UX Engineer (React & Next.js)',
    skills: ['React', 'Next.js', 'JavaScript', 'TypeScript', 'HTML5', 'CSS3'],
    minExp: 3.0,
    headlineTpl: 'Frontend UI Engineer (React, Next.js, Modern CSS)',
    resumeTpl: (name, exp) => `Frontend specialist with ${exp} years building responsive, highly accessible web applications using React, Next.js, and TypeScript. Focused on core web vitals, state management, and modern component design systems.`
  },
  {
    role: 'Machine Learning & AI Platform Engineer',
    skills: ['Python', 'PyTorch', 'Machine Learning', 'Artificial Intelligence', 'Docker'],
    minExp: 4.5,
    headlineTpl: 'Machine Learning Engineer (PyTorch, LLMs, Vector Search)',
    resumeTpl: (name, exp) => `AI/ML engineer with ${exp} years deploying production deep learning inference services. Experienced in fine-tuning neural models with PyTorch, vector embeddings, high-dimensional similarity search, and scalable Python services.`
  },
  {
    role: 'Java & Spring Boot Enterprise Developer',
    skills: ['Java', 'Spring Boot', 'PostgreSQL', 'REST API', 'Docker'],
    minExp: 5.5,
    headlineTpl: 'Senior Java Backend Engineer (Spring Boot, Microservices)',
    resumeTpl: (name, exp) => `Enterprise backend engineer with ${exp} years architecting resilient banking and ecommerce microservices using Java, Spring Boot, and PostgreSQL. Strong expertise in Kafka streaming, transaction isolation, and secure REST APIs.`
  },
  {
    role: 'Mobile Application Engineer (React Native)',
    skills: ['React', 'JavaScript', 'TypeScript', 'REST API', 'Git'],
    minExp: 4.0,
    headlineTpl: 'Mobile Engineer (React Native, iOS, Android)',
    resumeTpl: (name, exp) => `Mobile app developer with ${exp} years shipping high-performance cross-platform apps using React Native and TypeScript. Experienced in offline-first data sync, native performance profiling, and app store deployments.`
  },
  {
    role: 'Site Reliability Engineer (SRE)',
    skills: ['Kubernetes', 'Docker', 'Linux', 'Go', 'AWS', 'CI/CD'],
    minExp: 4.5,
    headlineTpl: 'Site Reliability Engineer (Kubernetes, Linux, Prometheus)',
    resumeTpl: (name, exp) => `Reliability engineer with ${exp} years maintaining 99.99% service availability across hybrid cloud environments. Proficient in Linux system internals, Prometheus monitoring, automated failover, and Docker containers.`
  },
  {
    role: 'Data Platform Engineer',
    skills: ['Python', 'PostgreSQL', 'AWS', 'Docker', 'REST API'],
    minExp: 4.0,
    headlineTpl: 'Data Engineer (Python, PostgreSQL, Cloud Warehousing)',
    resumeTpl: (name, exp) => `Data platform engineer with ${exp} years developing reliable data transformation pipelines, ETL ingestion flows in Python, and optimized query modeling on PostgreSQL and AWS data lakes.`
  }
];

const LOCATIONS = [
  'Bangalore', 'Hyderabad', 'Pune', 'Remote', 'Mumbai', 'Delhi NCR', 'Chennai'
];

async function seedLargeCandidatePool(count = 200) {
  console.log('================================================================');
  console.log(`👥 INGESTING ${count} DIVERSE CANDIDATE DOSSIERS INTO NEON DB`);
  console.log('================================================================\n');

  const candidatesToInsert = [];

  for (let i = 0; i < count; i++) {
    const fName = FIRST_NAMES[i % FIRST_NAMES.length];
    const lName = LAST_NAMES[(i * 3 + Math.floor(i / FIRST_NAMES.length)) % LAST_NAMES.length];
    const fullName = `${fName} ${lName}`;
    const email = `${fName.toLowerCase()}.${lName.toLowerCase()}.${i + 1}@example.com`;
    const loc = LOCATIONS[i % LOCATIONS.length];
    const profile = PROFILES[i % PROFILES.length];

    // Experience with realistic variations (1 to 11 years)
    const exp = Math.max(1.0, +(profile.minExp + ((i % 5) - 2) * 0.8).toFixed(1));
    const headline = profile.headlineTpl;
    const resumeText = profile.resumeTpl(fullName, exp);

    candidatesToInsert.push({
      name: fullName,
      email,
      location: loc,
      years_of_experience: exp,
      headline,
      skills: profile.skills,
      resume_text: resumeText
    });
  }

  // Insert in batches of 50
  const chunkSize = 50;
  let inserted = 0;

  for (let c = 0; c < candidatesToInsert.length; c += chunkSize) {
    const chunk = candidatesToInsert.slice(c, c + chunkSize);
    const placeholders = [];
    const values = [];

    chunk.forEach((cand, idx) => {
      const offset = idx * 7;
      placeholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7})`);
      values.push(
        cand.name,
        cand.email,
        cand.location,
        cand.years_of_experience,
        cand.headline,
        cand.skills,
        cand.resume_text
      );
    });

    const sql = `
      INSERT INTO candidates (name, email, location, years_of_experience, headline, skills, resume_text)
      VALUES ${placeholders.join(', ')}
      ON CONFLICT (email) DO NOTHING
    `;

    await query(sql, values);
    inserted += chunk.length;
    process.stdout.write(`⚡ Ingested batch ${Math.min(inserted, candidatesToInsert.length)} / ${candidatesToInsert.length} candidates...\r`);
  }

  console.log(`\n\n🎉 Successfully loaded ${count} candidate profiles into Neon PostgreSQL!`);

  const { rows } = await query('SELECT COUNT(*) as total, COUNT(DISTINCT location) as locations FROM candidates');
  console.log(`📊 Neon Database Summary:`);
  console.log(`   • Total Candidates in Talent Pool: ${rows[0].total}`);
  console.log(`   • Unique Locations: ${rows[0].locations}`);
  console.log('================================================================\n');
  process.exit(0);
}

seedLargeCandidatePool(200).catch(err => {
  console.error('❌ Error seeding candidates:', err);
  process.exit(1);
});
