// src/controllers/fileController.js
const File = require('../models/File');
const cloudinary = require('cloudinary').v2;
const fs = require('fs-extra');
const path = require('path');

// Initialize Cloudinary SDK
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

// POST /api/upload
exports.uploadFile = async (req, res, next) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file resource dropped into payload stream.' });

        const { storageType } = req.body;
        const { originalname, mimetype, size, buffer } = req.file;

        // --- BACKEND SIZE VALIDATIONS ---
        if (mimetype.startsWith('image/') && size > 5 * 1024 * 1024) { // [cite: 96]
            return res.status(400).json({ error: 'Validation rule boundary broken: Images cannot exceed 5MB.' });
        }
        if (mimetype.startsWith('video/') && size > 50 * 1024 * 1024) { // [cite: 97]
            return res.status(400).json({ error: 'Validation rule boundary broken: Videos cannot exceed 50MB.' });
        }

        let fileMetadata = { originalName: originalname, mimetype, size, storageType };

        // --- STORAGE ROUTER ENGINES ---
        if (storageType === 'local') { // [cite: 81]
            let categoryFolder = 'documents';
            if (mimetype.startsWith('image/')) categoryFolder = 'images';
            if (mimetype.startsWith('video/')) categoryFolder = 'videos';

            const targetDirectory = path.join(__dirname, `../../uploads/${categoryFolder}`); // [cite: 82]
            await fs.ensureDir(targetDirectory); // Generates directories safely if absent

            const localizedUniqueName = `${Date.now()}-${originalname}`;
            const diskWritePath = path.join(targetDirectory, localizedUniqueName);

            await fs.outputFile(diskWritePath, buffer); // Commit memory stream to disk storage
            fileMetadata.url = `http://localhost:5000/uploads/${categoryFolder}/${localizedUniqueName}`;

        } else if (storageType === 'cloudinary') { // [cite: 83]
            if (!mimetype.startsWith('image/') && !mimetype.startsWith('video/')) {
                return res.status(400).json({ error: 'Cloudinary storage rules restrict uploads strictly to images and videos.' }); // [cite: 84]
            }

            const resourceType = mimetype.startsWith('video/') ? 'video' : 'image';
            
            // Push buffer stream payload to Cloudinary gateway
            const cloudAsset = await new Promise((resolve, reject) => {
                const uploadStream = cloudinary.uploader.upload_stream(
                    { resource_type: resourceType, folder: 'media_management_hub' },
                    (err, result) => result ? resolve(result) : reject(err)
                );
                uploadStream.end(buffer);
            });

            fileMetadata.url = cloudAsset.secure_url;
            fileMetadata.cloudinaryId = cloudAsset.public_id;

        } else if (storageType === 'db') { // [cite: 85]
            if (!mimetype.startsWith('image/')) {
                return res.status(400).json({ error: 'Database binary storage matrix operates images exclusively.' }); // [cite: 86]
            }
            fileMetadata.bufferData = buffer; // Assign buffer payload directly to Mongo document [cite: 86]
            fileMetadata.url = `http://localhost:5000/api/image/placeholder`;
        }

        const databaseRecord = await File.create(fileMetadata); // [cite: 82, 84, 86]

        // Update database url pathway placeholder to real ID reference matching route requirements
        if (storageType === 'db') {
            databaseRecord.url = `http://localhost:5000/api/image/${databaseRecord._id}`; // [cite: 87]
            await databaseRecord.save();
        }

        res.status(201).json(databaseRecord);
    } catch (error) {
        next(error);
    }
};

// GET /api/files
exports.getAllFiles = async (req, res, next) => {
    try {
        // Exclude large binary content fields from index read inquiries to guarantee lightning-fast response cycles
        const collectionRegistry = await File.find().select('-bufferData').sort({ createdAt: -1 }); // [cite: 89, 90]
        res.status(200).json(collectionRegistry);
    } catch (error) {
        next(error);
    }
};

// GET /api/files/:id
exports.getFileById = async (req, res, next) => {
    try {
        const targetFile = await File.findById(req.params.id).select('-bufferData'); // [cite: 91]
        if (!targetFile) return res.status(404).json({ error: 'File entity metadata entry not found.' });
        res.status(200).json(targetFile); // [cite: 92]
    } catch (error) {
        next(error);
    }
};

// GET /api/image/:id (Approach 3 Image Display Engine)
exports.getImageBuffer = async (req, res) => {
    try {
        const storedImageDoc = await File.findById(req.params.id); // [cite: 87]
        if (!storedImageDoc || !storedImageDoc.bufferData) {
            return res.status(404).send('Target binary picture buffer data absent.');
        }
        
        res.set('Content-Type', storedImageDoc.mimetype);
        res.send(storedImageDoc.bufferData); // Stream raw asset directly to browser window layout [cite: 87]
    } catch (error) {
        res.status(500).send('Database storage data pipeline readout interruption.');
    }
};

// DELETE /api/files/:id
exports.deleteFile = async (req, res, next) => {
    try {
        const targetedFile = await File.findById(req.params.id); // [cite: 93]
        if (!targetedFile) return res.status(404).json({ error: 'Specified file record no longer present on active system arrays.' });

        if (targetedFile.storageType === 'local') { // [cite: 94]
            const segmentPath = targetedFile.url.replace('http://localhost:5000/', '');
            const absoluteDiskLocation = path.join(__dirname, '../../', segmentPath);
            if (await fs.pathExists(absoluteDiskLocation)) {
                await fs.remove(absoluteDiskLocation); // Clear item off server drive layout [cite: 94]
            }
        } 
        else if (targetedFile.storageType === 'cloudinary') { // [cite: 94]
            const assetType = targetedFile.mimetype.startsWith('video/') ? 'video' : 'image';
            await cloudinary.uploader.destroy(targetedFile.cloudinaryId, { resource_type: assetType }); // Purge from cloud network arrays [cite: 94]
        }

        await targetedFile.deleteOne(); // Drop MongoDB registration document [cite: 94]
        res.status(200).json({ success: true, message: 'Asset entry successfully purged across structural target levels.' });
    } catch (error) {
        next(error);
    }
};