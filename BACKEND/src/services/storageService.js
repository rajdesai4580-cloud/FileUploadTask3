const cloudinary = require('../config/cloudinary');
const fs = require('fs');
const path = require('path');

// Upload buffer directly to Cloudinary
const uploadToCloudinary = (fileBuffer, fileType) => {
    return new Promise((resolve, reject) => {
        const resourceType = fileType === 'video' ? 'video' : 'image';
        const stream = cloudinary.uploader.upload_stream(
            { resource_type: resourceType, folder: 'media_manager' },
            (error, result) => {
                if (error) reject(error);
                else resolve(result);
            }
        );
        stream.end(fileBuffer);
    });
};

// Delete from Cloudinary
const deleteFromCloudinary = async (publicId, fileType) => {
    const resourceType = fileType === 'video' ? 'video' : 'image';
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
};

// Manual saving to local directory since memory storage middleware is utilized
const saveToLocalDisk = (file, fileType) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const filename = uniqueSuffix + path.extname(file.originalname);
    let typeDir = 'documents';
    
    if (fileType === 'image') typeDir = 'images';
    if (fileType === 'video') typeDir = 'videos';

    const targetDir = path.join(__dirname, `../uploads/${typeDir}`);
    const finalPath = path.join(targetDir, filename);

    fs.writeFileSync(finalPath, file.buffer);
    return { filename, fileUrl: `/uploads/${typeDir}/${filename}` };
};

module.exports = { uploadToCloudinary, deleteFromCloudinary, saveToLocalDisk };