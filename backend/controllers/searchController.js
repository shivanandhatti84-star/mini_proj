const searchService = require('../services/searchService');
const { handleControllerError } = require('../utils/controllerHelper');

exports.searchCandidates = async (req, res) => {
  try {
    const { q, location, min_exp, limit } = req.query;
    const role = req.user?.role || 'public';
    const result = await searchService.searchCandidates({ q, location, min_exp, limit, role });
    res.json(result);
  } catch (error) {
    handleControllerError(res, error, 'Search error');
  }
};

exports.getSearchLogs = async (req, res) => {
  try {
    const logs = await searchService.getSearchLogs();
    res.json({ success: true, count: logs.length, data: logs });
  } catch (error) {
    handleControllerError(res, error, 'Error fetching search logs');
  }
};
