const candidateService = require('../services/candidateService');
const { handleControllerError } = require('../utils/controllerHelper');

exports.getAllCandidates = async (req, res) => {
  try {
    const candidates = await candidateService.listCandidates(req.query);
    res.json({
      success: true,
      count: candidates.length,
      data: candidates
    });
  } catch (error) {
    handleControllerError(res, error, 'Error fetching candidates');
  }
};

exports.getCandidateById = async (req, res) => {
  try {
    const candidate = await candidateService.getCandidateById(req.params.id);
    res.json({ success: true, data: candidate });
  } catch (error) {
    handleControllerError(res, error, 'Error fetching candidate');
  }
};

exports.createCandidate = async (req, res) => {
  try {
    const created = await candidateService.createCandidate(req.body);
    res.status(201).json({
      success: true,
      message: 'Candidate created successfully',
      data: created
    });
  } catch (error) {
    handleControllerError(res, error, 'Error creating candidate');
  }
};

exports.deleteCandidate = async (req, res) => {
  try {
    await candidateService.deleteCandidate(req.params.id);
    res.json({ success: true, message: 'Candidate deleted successfully' });
  } catch (error) {
    handleControllerError(res, error, 'Error deleting candidate');
  }
};
