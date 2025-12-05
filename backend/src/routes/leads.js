const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { authMiddleware, forbidSuperAdmin, requireRole } = require('../middleware/auth');
const leadsController = require('../controllers/leadsController');

const router = express.Router();

router.use(authMiddleware);
router.use(forbidSuperAdmin);

// CSV upload storage for lead imports
const csvUploadDir = path.join(__dirname, '..', '..', 'uploads', 'csv');
if (!fs.existsSync(csvUploadDir)) {
  fs.mkdirSync(csvUploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, csvUploadDir);
  },
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/\s+/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

const upload = multer({ storage });

router.get('/', leadsController.listLeads);
router.get('/my', requireRole(['AGENT']), leadsController.listMyLeads);

// Bulk actions (ADMIN, MANAGER)
router.post(
  '/bulk/update-status',
  requireRole(['ADMIN', 'MANAGER']),
  leadsController.bulkUpdateLeadStatus,
);

router.post(
  '/bulk/assign-agent',
  requireRole(['ADMIN', 'MANAGER']),
  leadsController.bulkAssignAgent,
);

router.post(
  '/bulk/unassign-agent',
  requireRole(['ADMIN', 'MANAGER']),
  leadsController.bulkUnassignAgent,
);

router.post(
  '/bulk/delete',
  requireRole(['ADMIN', 'MANAGER']),
  leadsController.bulkDeleteLeads,
);

// CSV import (ADMIN, MANAGER only)
router.post(
  '/import',
  requireRole(['ADMIN', 'MANAGER']),
  upload.single('file'),
  leadsController.importLeadsCsv,
);

// Lead tags
router.get('/:id/tags', leadsController.getLeadTags);
router.post('/:id/tags', leadsController.addLeadTag);
router.delete('/:id/tags/:tagId', leadsController.removeLeadTag);

// Lead notes
router.get('/:id/notes', leadsController.getLeadNotes);
router.post('/:id/notes', leadsController.addLeadNote);

router.get('/:id', leadsController.getLeadById);

router.post('/', leadsController.createLead);

router.patch('/:id/status', leadsController.updateLeadStatus);

router.patch('/:id/assign-agent', leadsController.assignLeadAgent);

router.post('/:id/activities', leadsController.createLeadActivity);

router.get('/:id/activities', leadsController.listLeadActivities);

module.exports = router;
