import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { 
  UploadCloud, ShieldAlert, Image, Video, FileText, 
  Trash2, Database, Cloud, HardDrive, Eye, Layers, CheckCircle2 
} from 'lucide-react';
import confetti from 'canvas-confetti';

const API_BASE_URL = 'http://localhost:5000/api'; 

export default function App() {
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [storageType, setStorageType] = useState('local'); 
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  const LIMITS = {
    image: { max: 5 * 1024 * 1024, formats: ['jpg', 'jpeg', 'png', 'webp'] }, 
    video: { max: 50 * 1024 * 1024, formats: ['mp4', 'mov'] },              
    document: { max: 10 * 1024 * 1024, formats: ['pdf', 'docx', 'txt'] } 
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  const fetchFiles = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/files`);
      setFiles(response.data);
    } catch (err) {
      console.error("Error connecting to file registry API:", err);
    }
  };

  const validateFile = (file) => {
    const extension = file.name.split('.').pop().toLowerCase();
    let type = 'document';

    if (file.type.startsWith('image/')) type = 'image';
    if (file.type.startsWith('video/')) type = 'video';

    if (storageType === 'db' && type !== 'image') {
      return "Database storage approach strictly supports images only!";
    }

    const rules = LIMITS[type];
    if (!rules.formats.includes(extension)) {
      return `Unsupported file format. Allowed types: ${rules.formats.join(', ')}`;
    }
    if (file.size > rules.max) {
      return `File size boundary exceeded for ${type}.`;
    }
    return null;
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      setSelectedFile(null);
    } else {
      setError(null);
      setSelectedFile(file);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('storageType', storageType);

    setLoading(true);
    setError(null);

    try {
      await axios.post(`${API_BASE_URL}/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(percentCompleted);
        }
      });

      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      setSelectedFile(null);
      setUploadProgress(0);
      fetchFiles();
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong during backend processing.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Trigger API DELETE routing execution?")) return;
    try {
      await axios.delete(`${API_BASE_URL}/files/${id}`);
      setFiles(files.filter(file => file._id !== id));
    } catch (err) {
      alert("Failed to delete entry from server storage.");
    }
  };

  const getFileIcon = (type) => {
    if (type?.includes('image')) return <Image className="w-6 h-6 text-emerald-400" />;
    if (type?.includes('video')) return <Video className="w-6 h-6 text-blue-400" />;
    return <FileText className="w-6 h-6 text-amber-400" />;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6 md:p-12">
      <div className="max-w-7xl mx-auto space-y-10">
        
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-500 bg-clip-text text-transparent">
              Media Hub & Storage Engine
            </h1>
            <p className="text-slate-400 mt-1">Multi-Strategy File Management Dashboard UI</p>
          </div>
          <div className="flex gap-3 bg-slate-800/50 p-1.5 rounded-xl border border-slate-700/60 text-sm">
            <span className="flex items-center gap-1.5 px-3 py-1.5 text-emerald-400 bg-emerald-500/10 rounded-lg font-medium">
              <Layers className="w-4 h-4" /> Multi-Approach Engines Online
            </span>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 shadow-xl backdrop-blur-md">
              <h2 className="text-lg font-bold text-slate-200 mb-4 flex items-center gap-2">
                <Database className="w-5 h-5 text-indigo-400" /> 1. Storage Strategy Target
              </h2>
              <div className="space-y-3">
                {[
                  { id: 'local', label: 'Local File System Storage', desc: 'Saves to partitioned local uploads directory', icon: <HardDrive className="w-5 h-5" /> },
                  { id: 'cloudinary', label: 'Cloudinary CDN Infrastructure', desc: 'Secure asset optimization cloud stream', icon: <Cloud className="w-5 h-5" /> },
                  { id: 'db', label: 'Database Blob/Buffer Matrix', desc: 'Binary conversion layer (Strictly Images)', icon: <Database className="w-5 h-5" /> },
                ].map((strat) => (
                  <label 
                    key={strat.id} 
                    className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                      storageType === strat.id 
                        ? 'bg-indigo-600/10 border-indigo-500 text-indigo-200 shadow-md shadow-indigo-500/5' 
                        : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                    onClick={() => { setStorageType(strat.id); setSelectedFile(null); setError(null); }}
                  >
                    <input type="radio" name="strategy" checked={storageType === strat.id} onChange={() => {}} className="sr-only" />
                    <div className={`mt-0.5 ${storageType === strat.id ? 'text-indigo-400' : 'text-slate-500'}`}>{strat.icon}</div>
                    <div>
                      <p className="font-semibold text-sm leading-tight text-slate-200">{strat.label}</p>
                      <p className="text-xs text-slate-500 mt-1">{strat.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 shadow-xl backdrop-blur-md">
              <h2 className="text-lg font-bold text-slate-200 mb-4 flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-blue-400" /> 2. Payload Dropper
              </h2>
              
              <form onSubmit={handleUpload} className="space-y-4">
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center min-h-[180px] ${
                    selectedFile 
                      ? 'border-emerald-500/50 bg-emerald-500/5' 
                      : 'border-slate-700 bg-slate-950/30 hover:border-slate-600'
                  }`}
                >
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleFileChange} 
                    className="hidden" 
                    accept={storageType === 'db' ? 'image/*' : 'image/*,video/*,.pdf,.docx,.txt'}
                  />
                  
                  {selectedFile ? (
                    <>
                      <CheckCircle2 className="w-10 h-10 text-emerald-400 mb-2 animate-pulse" />
                      <p className="text-sm font-medium text-slate-200 max-w-[200px] truncate">{selectedFile.name}</p>
                      <p className="text-xs text-slate-500 mt-1">({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)</p>
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-10 h-10 text-slate-500 mb-2" />
                      <p className="text-sm font-medium text-slate-300">Click workspace or drop asset file</p>
                      <p className="text-xs text-slate-500 mt-2">
                        {storageType === 'db' ? 'Images only (Max 5MB)' : 'Images (5MB), Videos (50MB)'}
                      </p>
                    </>
                  )}
                </div>

                {error && (
                  <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 flex items-start gap-2.5 text-xs text-rose-300">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                    <span>{error}</span>
                  </div>
                )}

                {loading && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-slate-400 font-medium">
                      <span>Uploading Active Payload...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-500 transition-all duration-300" style={{ width: `${uploadProgress}%` }}></div>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!selectedFile || loading}
                  className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:from-slate-800 disabled:to-slate-800 text-slate-100 disabled:text-slate-500 font-semibold py-3 px-4 rounded-xl shadow-lg transition-all text-sm flex items-center justify-center gap-2"
                >
                  {loading ? 'Processing Upload Endpoint...' : 'Fire API Target Handler'}
                </button>
              </form>
            </div>
          </div>

          <div className="lg:col-span-2 bg-slate-900/80 border border-slate-800 rounded-2xl p-6 shadow-xl backdrop-blur-md min-h-[400px]">
            <div className="flex items-center justify-between mb-6 border-b border-slate-800/80 pb-4">
              <h2 className="text-xl font-bold text-slate-200">System Storage Output Registry</h2>
              <span className="text-xs bg-slate-800 px-2.5 py-1 rounded-full text-slate-400 font-semibold">
                {files.length} Live Record{files.length !== 1 && 's'} Detected
              </span>
            </div>

            {files.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-slate-500 border border-dashed border-slate-800 rounded-xl bg-slate-950/20">
                <Database className="w-12 h-12 stroke-[1.5] mb-2 text-slate-600" />
                <p className="text-sm">Database registry pipeline returned empty dataset.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {files.map((file) => (
                  <div key={file._id} className="bg-slate-950/60 border border-slate-800/80 rounded-xl overflow-hidden hover:border-slate-700 transition-all flex flex-col justify-between group">
                    
                    <div className="p-4 flex gap-3 items-start">
                      <div className="p-2.5 bg-slate-900 rounded-xl border border-slate-800 shrink-0">
                        {getFileIcon(file.mimetype)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm text-slate-200 truncate" title={file.originalName}>
                          {file.originalName || "Unnamed Asset File"}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 uppercase tracking-wider font-mono">
                          Engine Target: {file.storageType || 'Local FS'}
                        </p>
                      </div>
                    </div>

                    <div className="bg-slate-900/40 px-4 py-2.5 border-t border-slate-900 flex items-center justify-between text-xs text-slate-400">
                      <span>{(file.size / (1024 * 1024)).toFixed(2)} MB</span>
                      <div className="flex items-center gap-1 opacity-90 lg:opacity-0 group-hover:opacity-100 transition-opacity">
                        {file.url && (
                          <a 
                            href={file.url} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="p-1.5 hover:bg-slate-800 hover:text-slate-200 rounded-lg transition-colors"
                            title="Inspect Target Link"
                          >
                            <Eye className="w-4 h-4" />
                          </a>
                        )}
                        <button 
                          onClick={() => handleDelete(file._id)}
                          className="p-1.5 hover:bg-rose-950/50 hover:text-rose-400 rounded-lg transition-colors"
                          title="Execute DELETE Target"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}