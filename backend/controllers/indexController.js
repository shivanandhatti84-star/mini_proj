const indexService = require('../services/indexService');
const { handleControllerError } = require('../utils/controllerHelper');

// POST /api/index/rebuild
exports.rebuildIndex = async (req, res) => {
  try {
    const shards = req.body.shards || 4;
    const result = await indexService.rebuildIndex(shards);
    res.json(result);
  } catch (error) {
    handleControllerError(res, error, 'Index rebuild error');
  }
};

// GET /api/index/status
exports.getIndexStatus = async (req, res) => {
  try {
    const status = await indexService.getIndexStatus();
    res.json({
      success: true,
      ...status
    });
  } catch (error) {
    handleControllerError(res, error, 'Index status error');
  }
};
