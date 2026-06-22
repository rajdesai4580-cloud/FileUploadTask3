require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const mongoose = require('mongoose');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const fs = require('fs-extra');

const app = express();

// ==========================================
// 1. DATABASE CONNECTION
// ==========================================
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/media_management_db')
    .then(() => console.log('🌐 MongoDB Connected Successfully'))
    .catch(err => console.error('❌ Database connection failure:', err.message));

// ==========================================
// 2. MIDDLEWARE & STATIC DIRECTORIES
// ==========================================
// Explicitly map cross-origin allowances to support your frontend dashboard port
app.use(cors({
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST', 'DELETE'],
    credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve local static upload folders so the dashboard can render file previews natively [cite: 10]
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ==========================================
// 3. CLOUDINARY CONFIGURATION [cite: 12]
// ==========================================
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

// ==========================================
// 4. DATABASE METADATA SCHEMA MODEL [cite: 10, 12, 14]
// ==========================================
const FileSchema = new mongoose.Schema({
    originalName: { type: String, required: true },
    mimetype: { type: String, required: true },
    size: { type: Number, required: true },
    storageType: { type: String, enum: ['local', 'cloudinary', 'db'], required: true },
    url: { type: String },               
    cloudinaryId: { type: String },      
    bufferData: { type: Buffer }         // Holds raw binary chunk buffers strictly for image data uploads [cite: 14]
}, { timestamps: true });

const File = mongoose.model('File', FileSchema);

// ==========================================
// 5. MULTER VALIDATION LAYER [cite: 8, 23-28]
// ==========================================
const storage = multer.memoryStorage(); // Stream file directly into volatile RAM allocations for strategy routing

const fileFilter = (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
    const isImage = file.mimetype.startsWith('image/');
    const isVideo = file.mimetype.startsWith('video/');

    // Format validation matrices from specification rules [cite: 26-27]
    const allowedImages = ['jpg', 'jpeg', 'png', 'webp']; // [cite: 26]
    const allowedVideos = ['mp4', 'mov'];                  // [cite: 27]
    const allowedDocs = ['pdf', 'docx', 'txt'];

    if (isImage) {
        if (allowedImages.includes(ext)) return cb(null, true);
        return cb(new Error('Unsupported image layout format. Use jpg, jpeg, png, or webp.'), false); // [cite: 28]
    }
    if (isVideo) {
        if (allowedVideos.includes(ext)) return cb(null, true);
        return cb(new Error('Unsupported video layout format. Use mp4 or mov.'), false); // [cite: 28]
    }
    if (allowedDocs.includes(ext)) {
        return cb(null, true);
    }
    cb(new Error('Rejected: Unsupported file type payload dropped.'), false); // [cite: 28]
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: 50 * 1024 * 1024 } // Absolute safety cap (Max Video boundary) [cite: 25]
});

// ==========================================
// 6. REST API ROUTING MATRIX [cite: 6-22]
// ==========================================

// --- POST /api/upload (Core Strategy Processing Pipeline) [cite: 7] ---
app.post('/api/upload', upload.single('file'), async (req, res, next) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file resource dropped into payload stream.' });

        const { storageType } = req.body;
        const { originalname, mimetype, size, buffer } = req.file;

        // Size Threshold Verification Layers [cite: 24-25]
        if (mimetype.startsWith('image/') && size > 5 * 1024 * 1024) { // [cite: 24]
            return res.status(400).json({ error: 'Validation rule boundary broken: Images cannot exceed 5MB.' });
        }
        if (mimetype.startsWith('video/') && size > 50 * 1024 * 1024) { // [cite: 25]
            return res.status(400).json({ error: 'Validation rule boundary broken: Videos cannot exceed 50MB.' });
        }

        let fileMetadata = { originalName: originalname, mimetype, size, storageType };

        // APPROACH 1: Local Filesystem Segregation 
        if (storageType === 'local') { 
            let categoryFolder = 'documents';
            if (mimetype.startsWith('image/')) categoryFolder = 'images';
            if (mimetype.startsWith('video/')) categoryFolder = 'videos';

            const targetDirectory = path.join(__dirname, `uploads/${categoryFolder}`); // [cite: 10]
            await fs.ensureDir(targetDirectory); // Spawns directories cleanly if missing

            const localizedUniqueName = `${Date.now()}-${originalname}`;
            const diskWritePath = path.join(targetDirectory, localizedUniqueName);

            await fs.outputFile(diskWritePath, buffer); // Commit chunk array directly to local storage block
            fileMetadata.url = `http://localhost:5000/uploads/${categoryFolder}/${localizedUniqueName}`;

        // APPROACH 2: Cloudinary Media CDN Service 
        } else if (storageType === 'cloudinary') { 
            if (!mimetype.startsWith('image/')) {
                return res.status(400).json({ error: 'Cloudinary storage rules restrict uploads strictly to images and videos.' }); // [cite: 12]
            }

            const resourceType = mimetype.startsWith('video/') ? 'video' : 'image';
            
            const cloudAsset = await new Promise((resolve, reject) => {
                const uploadStream = cloudinary.uploader.upload_stream(
                    { resource_type: resourceType, folder: 'media_management_hub' },
                    (err, result) => result ? resolve(result) : reject(err)
                );
                uploadStream.end(buffer);
            });

            fileMetadata.url = cloudAsset.secure_url;
            fileMetadata.cloudinaryId = cloudAsset.public_id;

        // APPROACH 3: Database BLOB Storage Matrix (Strictly Images) [cite: 13-14]
        } else if (storageType === 'db') { 
            if (!mimetype.startsWith('image/')) {
                return res.status(400).json({ error: 'Database binary storage matrix operates images exclusively.' }); // [cite: 13]
            }
            fileMetadata.bufferData = buffer; // Map bytes array straight into your database document payload [cite: 14]
            fileMetadata.url = `http://localhost:5000/api/image/placeholder`;
        }

        const databaseRecord = await File.create(fileMetadata); // [cite: 10, 12, 14]

        // Fix placeholder url with standard reference ID targeting direct image stream fetches [cite: 15]
        if (storageType === 'db') {
            databaseRecord.url = `http://localhost:5000/api/image/${databaseRecord._id}`; // [cite: 15]
            await databaseRecord.save();
        }

        res.status(201).json(databaseRecord);
    } catch (error) {
        next(error);
    }
});

// --- GET /api/files (Index Database Query Engine) [cite: 17-18] ---
app.get('/api/files', async (req, res, next) => {
    try {
        // Exclude buffer fields during array retrieval requests to prevent interface slowdowns
        const collectionRegistry = await File.find().select('-bufferData').sort({ createdAt: -1 }); 
        res.status(200).json(collectionRegistry);
    } catch (error) {
        next(error);
    }
});

// --- GET /api/files/:id (Specific Entry Details Lookup) [cite: 19-20] ---
app.get('/api/files/:id', async (req, res, next) => {
    try {
        const targetFile = await File.findById(req.params.id).select('-bufferData'); 
        if (!targetFile) return res.status(404).json({ error: 'File entry metadata block not found.' });
        res.status(200).json(targetFile); 
    } catch (error) {
        next(error);
    }
});

// --- GET /api/image/:id (Approach 3 Image Delivery Stream) [cite: 15] ---
app.get('/api/image/:id', async (req, res) => {
    try {
        const storedImageDoc = await File.findById(req.params.id); 
        if (!storedImageDoc || !storedImageDoc.bufferData) {
            return res.status(404).send('Target binary picture buffer data absent.');
        }
        
        res.set('Content-Type', storedImageDoc.mimetype);
        res.send(storedImageDoc.bufferData); // Write the original byte arrays back to browser canvas windows natively
    } catch (error) {
        res.status(500).send('Database storage data pipeline readout interruption.');
    }
});

// --- DELETE /api/files/:id (Multi-Strategy Asset Purge Routine) [cite: 21-22] ---
app.delete('/api/files/:id', async (req, res, next) => {
    try {
        const targetedFile = await File.findById(req.params.id); 
        if (!targetedFile) return res.status(404).json({ error: 'Specified file record no longer present.' });

        if (targetedFile.storageType === 'local') { // [cite: 22]
            const segmentPath = targetedFile.url.replace('http://localhost:5000/', '');
            const absoluteDiskLocation = path.join(__dirname, segmentPath);
            if (await fs.pathExists(absoluteDiskLocation)) {
                await fs.remove(absoluteDiskLocation); 
            }
        } 
        else if (targetedFile.storageType === 'cloudinary') { // [cite: 22]
            const assetType = targetedFile.mimetype.startsWith('video/') ? 'video' : 'image';
            await cloudinary.uploader.destroy(targetedFile.cloudinaryId, { resource_type: assetType }); 
        }

        await targetedFile.deleteOne(); // Drop metadata registry log entry off MongoDB [cite: 22]
        res.status(200).json({ success: true, message: 'Asset entry successfully purged across structural target levels.' });
    } catch (error) {
        next(error);
    }
});

// ==========================================
// 7. GLOBAL ERROR CAPTURE INTERCEPTOR
// ==========================================
app.use((err, req, res, next) => {
    res.status(400).json({ error: err.message || 'Unknown internal file server handling exception' });
});

// ==========================================
// 8. ENGINE RUNTIME EXECUTION
// ==========================================
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Server up and operating efficiently on port ${PORT}`);
});