// src/routes/fileRoutes.js
const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const fileController = require('../controllers/fileController');

// Main Endpoints Mapping Strategy
router.post('/upload', upload.single('file'), fileController.uploadFile); // [cite: 79]
router.get('/files', fileController.getAllFiles);                        // [cite: 89]
router.get('/files/:id', fileController.getFileById);                    // [cite: 91]
router.delete('/files/:id', fileController.deleteFile);                  // [cite: 93]

// Image stream database parsing route 
router.get('/image/:id', fileController.getImageBuffer);                 // [cite: 87]

module.exports = router; 