const fs = require('fs');
const path = require('path');
const multer = require('multer');

const RESUME_UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'resumes');
fs.mkdirSync(RESUME_UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, RESUME_UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const userId = req.user?.id || 'guest';
    const baseName = path.basename(file.originalname, '.pdf')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 50) || 'resume';
    cb(null, `resume_${userId}_${Date.now()}_${baseName}.pdf`);
  }
});

const pdfFileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const isPdfMime = file.mimetype === 'application/pdf' || file.mimetype === 'application/x-pdf';
  if (ext !== '.pdf' || !isPdfMime) {
    return cb(new Error('Only PDF (.pdf) resume files are allowed.'));
  }
  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter: pdfFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5 MB max
  }
});

const uploadResumePdf = (req, res, next) => {
  upload.single('resume_pdf')(req, res, (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? 'Resume PDF must be 5 MB or smaller.'
        : err.message;
      return res.status(400).json({ success: false, message });
    }
    next();
  });
};

module.exports = {
  uploadResumePdf,
  RESUME_UPLOAD_DIR
};
