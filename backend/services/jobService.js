const jobRepository = require('../repositories/jobRepository');
const AppError = require('../utils/AppError');

let cachedJobs = null;
let jobsWarmPromise = null;

function prepareJobRecord(job) {
  return {
    ...job,
    _meta: {
      lowerTitle: (job.title || '').toLowerCase(),
      lowerCompany: (job.company || '').toLowerCase(),
      lowerDesc: (job.description || '').toLowerCase(),
      lowerLocation: (job.location || '').toLowerCase(),
      lowerWorkType: (job.work_type || '').toLowerCase(),
      skillsSet: new Set(job.required_skills || [])
    }
  };
}

function stripMeta(job) {
  if (!job || !job._meta) return job;
  const { _meta, ...publicFields } = job;
  return publicFields;
}

async function warmJobsCache(force = false) {
  if (!force && cachedJobs !== null) {
    return;
  }
  if (jobsWarmPromise) {
    return jobsWarmPromise;
  }
  jobsWarmPromise = (async () => {
    try {
      const rows = await jobRepository.findAll({});
      cachedJobs = rows.map(prepareJobRecord);
    } finally {
      jobsWarmPromise = null;
    }
  })();
  return jobsWarmPromise;
}

exports.warmJobsCache = warmJobsCache;

exports.incrementCachedAppliesCount = (jobId) => {
  if (!cachedJobs) return;
  const target = cachedJobs.find(j => j.id === Number(jobId));
  if (target) {
    target.applies_count = (target.applies_count || 0) + 1;
  }
};

exports.listJobs = async ({ q, location, min_exp, work_type, skill } = {}) => {
  await warmJobsCache();

  const lowerQ = q ? q.trim().toLowerCase() : '';
  const lowerLoc = location ? location.trim().toLowerCase() : '';
  const lowerWorkType = work_type ? work_type.trim().toLowerCase() : '';
  const maxExp = min_exp ? parseFloat(min_exp) : null;

  return cachedJobs
    .filter(job => {
      const m = job._meta;
      if (lowerQ && !m.lowerTitle.includes(lowerQ) && !m.lowerCompany.includes(lowerQ) && !m.lowerDesc.includes(lowerQ)) {
        return false;
      }
      if (lowerLoc && !m.lowerLocation.includes(lowerLoc)) {
        return false;
      }
      if (lowerWorkType && !m.lowerWorkType.includes(lowerWorkType)) {
        return false;
      }
      if (maxExp !== null && !Number.isNaN(maxExp) && Number(job.min_experience) > maxExp) {
        return false;
      }
      if (skill && !m.skillsSet.has(skill)) {
        return false;
      }
      return true;
    })
    .map(stripMeta);
};

exports.getJobById = async (id) => {
  if (cachedJobs) {
    const numId = Number(id);
    const match = cachedJobs.find(j => j.id === numId || j.job_id === String(id));
    if (match) return stripMeta(match);
  }

  const job = await jobRepository.findByIdOrJobId(id);
  if (!job) {
    throw new AppError('Job not found.', 404);
  }
  return job;
};

exports.createJob = async ({
  title,
  company,
  location,
  work_type,
  min_experience,
  salary_info,
  description,
  required_skills
}) => {
  if (!title || !company || !description) {
    throw new AppError('Title, company, and description are required.', 400);
  }

  const created = await jobRepository.create({
    jobId: 'job_' + Date.now(),
    title,
    company,
    location,
    workType: work_type,
    minExperience: min_experience,
    salaryInfo: salary_info,
    description,
    requiredSkills: required_skills,
    source: 'recruiter_portal'
  });

  if (cachedJobs) {
    cachedJobs.unshift(prepareJobRecord(created));
  }

  return created;
};
