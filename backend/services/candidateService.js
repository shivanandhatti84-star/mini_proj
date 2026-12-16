const candidateRepository = require('../repositories/candidateRepository');
const { globalIndex } = require('../engine/invertedIndex');
const searchService = require('./searchService');
const AppError = require('../utils/AppError');

exports.listCandidates = async ({ location, min_exp, skill } = {}) => {
  if (globalIndex.isBuilt) {
    const lowerLoc = location ? location.trim().toLowerCase() : '';
    const minExpNum = min_exp ? parseFloat(min_exp) : null;
    const lowerSkill = skill ? skill.trim().toLowerCase() : '';

    return globalIndex
      .getCandidatesArray()
      .filter(c => {
        if (lowerLoc && !c._meta.lowerLocation.includes(lowerLoc)) return false;
        if (minExpNum !== null && !Number.isNaN(minExpNum) && Number(c.years_of_experience) < minExpNum) return false;
        if (lowerSkill && !c._meta.lowerSkillsSet.has(lowerSkill)) return false;
        return true;
      })
      .map(({ _meta, ...publicFields }) => publicFields);
  }

  return candidateRepository.findAll({
    location,
    minExp: min_exp,
    skill
  });
};

exports.getCandidateById = async (id) => {
  const candidate = await candidateRepository.findById(id);
  if (!candidate) {
    throw new AppError('Candidate not found', 404);
  }
  return candidate;
};

exports.createCandidate = async ({ name, email, location, years_of_experience, headline, skills, resume_text }) => {
  if (!name || !email || !resume_text) {
    throw new AppError('Name, email, and resume_text are required fields.', 400);
  }

  try {
    const created = await candidateRepository.create({
      name,
      email,
      location,
      yearsOfExperience: years_of_experience,
      headline,
      skills,
      resumeText: resume_text
    });

    globalIndex.invalidate();
    searchService.clearSearchCache();
    searchService.warmSearchEngine(true).catch(err =>
      console.error('Background index warm error:', err.message)
    );

    return created;
  } catch (error) {
    if (error.code === '23505') {
      throw new AppError('A candidate with this email already exists.', 409);
    }
    throw error;
  }
};

exports.deleteCandidate = async (id) => {
  const deleted = await candidateRepository.deleteById(id);
  if (!deleted) {
    throw new AppError('Candidate not found', 404);
  }

  globalIndex.invalidate();
  searchService.clearSearchCache();
  searchService.warmSearchEngine(true).catch(err =>
    console.error('Background index warm error:', err.message)
  );
};
