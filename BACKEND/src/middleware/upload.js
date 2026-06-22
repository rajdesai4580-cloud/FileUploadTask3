// src/middleware/upload.js
const multer = require('multer');
const path = require('path');

// Memory storage holds the temporary file buffer in 'req.file.buffer'
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
    const isImage = file.mimetype.startsWith('image/');
    const isVideo = file.mimetype.startsWith('video/');

    // Explicit validation boundaries from specification documentation
    const allowedImages = ['jpg', 'jpeg', 'png', 'webp']; // [cite: 98]
    const allowedVideos = ['mp4', 'mov'];                  // [cite: 99]
    const allowedDocs = ['pdf', 'docx', 'txt'];

    if (isImage) {
        if (allowedImages.includes(ext)) return cb(null, true);
        return cb(new Error('Unsupported image format structure. Use jpg, jpeg, png, or webp.'), false);
    }

    if (isVideo) {
        if (allowedVideos.includes(ext)) return cb(null, true);
        return cb(new Error('Unsupported video format structure. Use mp4 or mov.'), false);
    }

    if (allowedDocs.includes(ext)) {
        return cb(null, true);
    }

    cb(new Error('Rejected: Unsupported file type payload dropped.'), false); // [cite: 100]
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: 50 * 1024 * 1024 } // 50MB ceiling layer (Max Video Size) [cite: 97]
});

module.exports = upload;