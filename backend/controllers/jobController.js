const jobService = require('../services/jobService');
const { handleControllerError } = require('../utils/controllerHelper');

exports.getAllJobs = async (req, res) => {
  try {
    const jobs = await jobService.listJobs(req.query);
    res.json({
      success: true,
      count: jobs.length,
      data: jobs
    });
  } catch (error) {
    handleControllerError(res, error, 'Error fetching jobs');
  }
};

exports.getJobById = async (req, res) => {
  try {
    const job = await jobService.getJobById(req.params.id);
    res.json({ success: true, data: job });
  } catch (error) {
    handleControllerError(res, error, 'Error fetching job');
  }
};

exports.createJob = async (req, res) => {
  try {
    const created = await jobService.createJob(req.body);
    res.status(201).json({
      success: true,
      message: 'Job posting created successfully',
      data: created
    });
  } catch (error) {
    handleControllerError(res, error, 'Error creating job');
  }
};
