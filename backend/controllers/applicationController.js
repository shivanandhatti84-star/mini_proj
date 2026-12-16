const applicationService = require('../services/applicationService');
const { handleControllerError } = require('../utils/controllerHelper');

// POST /api/applications
exports.applyToJob = async (req, res) => {
  try {
    const result = await applicationService.applyToJob({
      user: req.user,
      body: req.body,
      file: req.file
    });
    res.status(201).json({
      success: true,
      message: result.message,
      data: result.application
    });
  } catch (error) {
    handleControllerError(res, error, 'Apply to job error');
  }
};

// GET /api/applications/my
exports.getMyApplications = async (req, res) => {
  try {
    const rows = await applicationService.getMyApplications(req.user.id);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    handleControllerError(res, error, 'Get my applications error');
  }
};

// GET /api/applications/recent
exports.getRecentApplications = async (req, res) => {
  try {
    const rows = await applicationService.getRecentApplications();
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    handleControllerError(res, error, 'Get recent applications error');
  }
};

// GET /api/applications/:id/resume
exports.downloadResume = async (req, res) => {
  try {
    const { filePath, filename, mimeType } = await applicationService.getResumeFile({
      applicationId: req.params.id,
      user: req.user
    });
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${filename.replace(/"/g, '')}"`);
    res.sendFile(filePath);
  } catch (error) {
    handleControllerError(res, error, 'Download resume error');
  }
};
