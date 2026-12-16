const fs = require('fs');
const path = require('path');
const applicationRepository = require('../repositories/applicationRepository');
const jobRepository = require('../repositories/jobRepository');
const userRepository = require('../repositories/userRepository');
const jobService = require('./jobService');
const AppError = require('../utils/AppError');

function removeUploadedFile(file) {
  if (file?.path && fs.existsSync(file.path)) {
    fs.unlink(file.path, () => {});
  }
}

function isValidPdfSignature(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(5);
    const bytesRead = fs.readSync(fd, buf, 0, 5, 0);
    return bytesRead === 5 && buf.toString('ascii') === '%PDF-';
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch {}
    }
  }
}

function parseSkillsInput(skillsInput) {
  if (!skillsInput) return [];
  if (Array.isArray(skillsInput)) {
    return skillsInput.map(s => String(s).trim()).filter(Boolean);
  }
  if (typeof skillsInput === 'string') {
    try {
      const parsed = JSON.parse(skillsInput);
      if (Array.isArray(parsed)) {
        return parsed.map(s => String(s).trim()).filter(Boolean);
      }
    } catch {
      // Fallback to comma-separated string
    }
    return skillsInput.split(',').map(s => s.trim()).filter(Boolean);
  }
  return [];
}

exports.applyToJob = async ({ user, body, file }) => {
  const jobId = parseInt(body.job_id, 10);
  const userId = user ? user.id : null;

  try {
    let applicantName = (body.name || user?.name || '').trim();
    let applicantEmail = (body.email || user?.email || '').trim();

    if (userId && (!applicantName || !applicantEmail)) {
      const dbUser = await userRepository.findById(userId);
      if (!dbUser) {
        throw new AppError('Authenticated user account no longer exists.', 401);
      }
      applicantName = applicantName || dbUser.name;
      applicantEmail = applicantEmail || dbUser.email;
    }

    if (!jobId || Number.isNaN(jobId) || !applicantName || !applicantEmail) {
      throw new AppError('job_id, applicant name, and email are required.', 400);
    }

    if (!file) {
      throw new AppError('Please upload your resume as a PDF (.pdf) file.', 400);
    }

    if (!isValidPdfSignature(file.path)) {
      throw new AppError('Uploaded file is not a valid PDF document.', 400);
    }

    const job = await jobRepository.findById(jobId);
    if (!job) {
      throw new AppError('Job not found.', 404);
    }

    if (userId) {
      const existing = await applicationRepository.findExistingByJobAndUser(jobId, userId);
      if (existing) {
        throw new AppError(`You have already applied to ${job.title} at ${job.company}.`, 409);
      }
    }

    const parsedExp = parseFloat(body.years_of_experience);
    const application = await applicationRepository.create({
      jobId,
      userId,
      applicantName,
      applicantEmail,
      applicantPhone: body.phone?.trim(),
      applicantLocation: body.location?.trim(),
      currentCompany: body.current_company?.trim(),
      currentTitle: body.current_title?.trim(),
      yearsOfExperience: Number.isNaN(parsedExp) ? 0 : parsedExp,
      skills: parseSkillsInput(body.skills),
      linkedinUrl: body.linkedin_url?.trim(),
      portfolioUrl: body.portfolio_url?.trim(),
      noticePeriod: body.notice_period?.trim(),
      expectedSalary: body.expected_salary?.trim(),
      resumeNote: body.resume_note?.trim(),
      resumeFilename: path.basename(file.originalname),
      resumeFilePath: file.path,
      resumeMimeType: file.mimetype,
      resumeSizeBytes: file.size
    });

    await jobRepository.incrementAppliesCount(jobId);
    jobService.incrementCachedAppliesCount(jobId);

    return {
      message: `Successfully applied to ${job.title} at ${job.company}!`,
      application
    };
  } catch (error) {
    removeUploadedFile(file);
    throw error;
  }
};

exports.getMyApplications = async (userId) => {
  return applicationRepository.findByUserId(userId);
};

exports.getRecentApplications = async () => {
  return applicationRepository.findRecent(50);
};

exports.getResumeFile = async ({ applicationId, user }) => {
  const application = await applicationRepository.findById(applicationId);
  if (!application) {
    throw new AppError('Application not found.', 404);
  }

  const isOwner = application.user_id === user.id;
  const isPrivileged = user.role === 'recruiter' || user.role === 'system_administrator';
  if (!isOwner && !isPrivileged) {
    throw new AppError('Forbidden: You are not authorized to access this resume.', 403);
  }

  if (!application.resume_file_path || !fs.existsSync(application.resume_file_path)) {
    throw new AppError('Resume PDF file was not found for this application.', 404);
  }

  return {
    filePath: path.resolve(application.resume_file_path),
    filename: application.resume_filename || `resume_${application.id}.pdf`,
    mimeType: application.resume_mime_type || 'application/pdf'
  };
};
