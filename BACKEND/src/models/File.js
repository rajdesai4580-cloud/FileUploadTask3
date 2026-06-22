// src/models/File.js
const mongoose = require('mongoose');

const FileSchema = new mongoose.Schema({
    originalName: { type: String, required: true },
    mimetype: { type: String, required: true },
    size: { type: Number, required: true },
    storageType: { type: String, enum: ['local', 'cloudinary', 'db'], required: true },
    url: { type: String },               // Direct path URL for local FS or Cloudinary asset CDN
    cloudinaryId: { type: String },      // Saved reference path to support Cloudinary DELETE requests
    bufferData: { type: Buffer }         // Holds raw binary buffers strictly for image data uploads
}, { timestamps: true });

module.exports = mongoose.model('File', FileSchema);