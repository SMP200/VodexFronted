'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { safeGetSession } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import {
  Upload, Film, X, CheckCircle2, AlertTriangle,
  CloudUpload, Loader2, Lock, Globe, EyeOff, FolderUp, Play, Check
} from 'lucide-react';

interface BulkVideo {
  id: string;
  file: File;
  title: string;
  description: string;
  selectedCategories: string[];
  privacy: string;
  status: 'pending' | 'uploading' | 'processing' | 'done' | 'error';
  progress: number;
  error?: string;
}

const CATEGORIES = [
  { value: 'music', label: '🎵 Música', crf: 24 },
  { value: 'gaming', label: '🎮 Gaming', crf: 23 },
  { value: 'just_chatting', label: '💬 Just Chatting', crf: 28 },
  { value: 'podcast', label: '🎙️ Podcast', crf: 30 },
  { value: 'clips', label: '✂️ Clips', crf: 26 },
  { value: 'other', label: '📁 Otro', crf: 26 },
];

const PRIVACY_OPTIONS = [
  { value: 'public', label: 'Público', desc: 'Visible para todos', icon: Globe, color: 'text-green-400' },
  { value: 'private', label: 'Privado', desc: 'Solo tú', icon: Lock, color: 'text-red-400' },
  { value: 'hidden', label: 'Oculto', desc: 'Solo con enlace', icon: EyeOff, color: 'text-yellow-400' },
];

const MAX_SIZE_GB = 4;
const MAX_SIZE_BYTES = MAX_SIZE_GB * 1024 * 1024 * 1024;

export default function UploadPage() {
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const router = useRouter();

  // File state (Single Mode)
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Bulk Mode state
  const [uploadMode, setUploadMode] = useState<'single' | 'bulk'>('single');
  const [bulkVideos, setBulkVideos] = useState<BulkVideo[]>([]);
  const [activeBulkIndex, setActiveBulkIndex] = useState<number>(0);
  const [isBulkUploading, setIsBulkUploading] = useState(false);
  const bulkInputRef = useRef<HTMLInputElement>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [author, setAuthor] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(['other']);
  const [privacy, setPrivacy] = useState('public');

  // Custom Thumbnail state
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const thumbnailInputRef = useRef<HTMLInputElement>(null);

  // Upload state
  const [uploadState, setUploadState] = useState<'idle' | 'uploading' | 'processing' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Auth check
  useEffect(() => {
    safeGetSession().then((session) => {
      if (!session) {
        router.push('/');
      } else {
        setUser(session.user);
        const name = session.user.user_metadata?.username
          || session.user.user_metadata?.full_name
          || session.user.email?.split('@')[0] || '';
        setAuthor(name);
      }
      setAuthLoading(false);
    });
  }, [router]);

  // ── File handlers ───────────────────────────────────────────────
  const validateFile = (f: File): string | null => {
    if (!f.type.startsWith('video/')) return 'El archivo debe ser un vídeo (MP4, MKV, MOV...)';
    if (f.size > MAX_SIZE_BYTES) return `El archivo supera el límite de ${MAX_SIZE_GB} GB`;
    return null;
  };

  const handleFileSelect = (f: File) => {
    const err = validateFile(f);
    setFileError(err);
    if (!err) {
      setFile(f);
      if (!title) setTitle(f.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFileSelect(f);
  }, [title]);

  const onDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const onDragLeave = () => setIsDragging(false);

  const handleCategoryToggle = (value: string) => {
    if (uploadMode === 'bulk' && bulkVideos.length > 0) {
      setBulkVideos(prev => {
        const copy = [...prev];
        const currentCats = copy[activeBulkIndex].selectedCategories;
        if (currentCats.includes(value)) {
          copy[activeBulkIndex].selectedCategories = currentCats.length === 1 ? currentCats : currentCats.filter(c => c !== value);
        } else {
          copy[activeBulkIndex].selectedCategories = value === 'other' ? ['other'] : [...currentCats.filter(c => c !== 'other'), value];
        }
        return copy;
      });
      return;
    }

    setSelectedCategories(prev => {
      if (prev.includes(value)) {
        if (prev.length === 1) return prev; // Mantener al menos una
        return prev.filter(c => c !== value);
      } else {
        if (value === 'other') {
          return ['other'];
        } else {
          return [...prev.filter(c => c !== 'other'), value];
        }
      }
    });
  };

  // ── Bulk Upload Handlers ─────────────────────────────────────────
  const handleBulkFolderSelect = (files: FileList) => {
    const videoFiles = Array.from(files).filter(f => f.type.startsWith('video/') && f.size <= MAX_SIZE_BYTES);
    if (videoFiles.length === 0) {
      setFileError('No se encontraron vídeos válidos en la carpeta seleccionada.');
      return;
    }
    setFileError(null);
    
    const newBulkVideos: BulkVideo[] = videoFiles.map((f) => ({
      id: crypto.randomUUID(),
      file: f,
      title: f.name.replace(/\.[^/.]+$/, ''),
      description: '',
      selectedCategories: ['other'],
      privacy: 'public',
      status: 'pending',
      progress: 0
    }));

    setBulkVideos(newBulkVideos);
    setActiveBulkIndex(0);
  };

  const updateBulkStatus = (index: number, status: any, progress: number, error?: string) => {
    setBulkVideos(prev => {
      const copy = [...prev];
      copy[index].status = status;
      copy[index].progress = progress;
      if (error) copy[index].error = error;
      return copy;
    });
  };

  const uploadSingleBulkVideo = (video: BulkVideo, index: number): Promise<void> => {
    return new Promise(async (resolve) => {
      const session = await safeGetSession();
      if (!session) {
        updateBulkStatus(index, 'error', 0, 'No hay sesión activa');
        return resolve();
      }

      const formData = new FormData();
      formData.append('video', video.file);
      formData.append('title', video.title.trim());
      formData.append('description', video.description.trim());
      formData.append('author', author.trim());
      formData.append('category', video.selectedCategories.join(','));
      formData.append('privacy', video.privacy);

      const xhr = new XMLHttpRequest();
      let processingInterval: any = null;
      let pollInterval: any = null;

      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          const pct = Math.round((e.loaded / e.total) * 85);
          updateBulkStatus(index, 'uploading', pct);
        }
      });

      xhr.upload.addEventListener('load', () => {
        updateBulkStatus(index, 'processing', 85);
      });

      xhr.addEventListener('load', async () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const resData = JSON.parse(xhr.responseText);
            const videoId = resData.videoId;
            
            // Simular progreso de procesamiento de fondo
            processingInterval = setInterval(() => {
              setBulkVideos(prev => {
                const copy = [...prev];
                const p = copy[index].progress;
                if (p >= 99) return copy;
                const diff = 99.5 - p;
                copy[index].progress = parseFloat((p + Math.max(0.05, diff * 0.08)).toFixed(1));
                return copy;
              });
            }, 800);

            // Iniciar Polling
            pollInterval = setInterval(async () => {
              try {
                const checkRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/videos/${videoId}`, {
                  headers: { 'Authorization': `Bearer ${session.access_token}` }
                });
                if (checkRes.ok) {
                  const checkData = await checkRes.json();
                  if (checkData.telegram_file_id && checkData.telegram_file_id !== 'uploading') {
                    clearInterval(pollInterval);
                    if (processingInterval) clearInterval(processingInterval);
                    
                    if (checkData.telegram_file_id === 'error') {
                      updateBulkStatus(index, 'error', 0, 'Error interno al procesar');
                    } else {
                      updateBulkStatus(index, 'done', 100);
                    }
                    resolve();
                  }
                }
              } catch (e) {}
            }, 3000);

          } catch (e) {
            updateBulkStatus(index, 'error', 0, 'Respuesta inválida del servidor');
            resolve();
          }
        } else {
          let msg = 'Error al subir el vídeo';
          try { msg = JSON.parse(xhr.responseText)?.error || msg; } catch { }
          updateBulkStatus(index, 'error', 0, msg);
          resolve(); 
        }
      });

      xhr.addEventListener('error', () => {
        updateBulkStatus(index, 'error', 0, 'No se pudo conectar con el servidor.');
        resolve(); 
      });

      xhr.open('POST', `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/upload`);
      xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
      xhr.send(formData);
    });
  };

  const startBulkUpload = async () => {
    setIsBulkUploading(true);

    for (let i = 0; i < bulkVideos.length; i++) {
      if (bulkVideos[i].status !== 'pending') continue;

      setActiveBulkIndex(i); 
      updateBulkStatus(i, 'uploading', 0);
      
      await uploadSingleBulkVideo(bulkVideos[i], i);
    }
    
    setIsBulkUploading(false);
  };

  const updateActiveBulkVideo = (field: keyof BulkVideo, value: any) => {
    setBulkVideos(prev => {
      const copy = [...prev];
      copy[activeBulkIndex] = { ...copy[activeBulkIndex], [field]: value };
      return copy;
    });
  };

  // ── Upload handler (Single) ─────────────────────────────────────
  const handleUpload = async () => {
    if (!file || !title.trim()) return;

    setUploadState('uploading');
    setProgress(0);
    setUploadError(null);

    try {
      const session = await safeGetSession();
      if (!session) throw new Error('No hay sesión activa');

      const formData = new FormData();
      formData.append('video', file);
      formData.append('title', title.trim());
      formData.append('description', description.trim());
      formData.append('author', author.trim());
      formData.append('category', selectedCategories.join(','));
      formData.append('privacy', privacy);

      if (thumbnailFile) {
        formData.append('thumbnail', thumbnailFile);
      }

      const xhr = new XMLHttpRequest();
      let processingInterval: any = null;
      let pollInterval: any = null;

      // 1. Progreso de subida física (0% a 85%)
      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          const pct = Math.round((e.loaded / e.total) * 85);
          setProgress(pct);
        }
      });

      // 2. Cuando termina de subirse el archivo al servidor
      xhr.upload.addEventListener('load', () => {
        setUploadState('processing');
        setProgress(85.0);
      });

      // 3. Cuando el servidor responde (HTTP 202 Inmediato)
      xhr.addEventListener('load', async () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const resData = JSON.parse(xhr.responseText);
            const videoId = resData.videoId;
            setUploadState('processing');
            
            // Simular progreso de procesamiento
            processingInterval = setInterval(() => {
              setProgress(prev => {
                if (prev >= 99) return 99;
                const diff = 99.5 - prev;
                const step = Math.max(0.05, diff * 0.08);
                return parseFloat((prev + step).toFixed(1));
              });
            }, 800);

            // Iniciar Polling
            pollInterval = setInterval(async () => {
              try {
                const checkRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/videos/${videoId}`, {
                  headers: { 'Authorization': `Bearer ${session.access_token}` }
                });
                if (checkRes.ok) {
                  const checkData = await checkRes.json();
                  if (checkData.telegram_file_id && checkData.telegram_file_id !== 'uploading') {
                    clearInterval(pollInterval);
                    if (processingInterval) clearInterval(processingInterval);

                    if (checkData.telegram_file_id === 'error') {
                      setUploadError('Ocurrió un error en el servidor al subir a Telegram.');
                      setUploadState('error');
                    } else {
                      setProgress(100);
                      setUploadState('done');
                    }
                  }
                }
              } catch (e) {}
            }, 3000);

          } catch (e) {
            setUploadError('Respuesta inválida del servidor');
            setUploadState('error');
          }
        } else {
          let msg = 'Error al subir el vídeo';
          try { msg = JSON.parse(xhr.responseText)?.error || msg; } catch { }
          setUploadError(msg);
          setUploadState('error');
        }
      });

      // 4. En caso de error de red
      xhr.addEventListener('error', () => {
        setUploadError('No se pudo conectar con el servidor. ¿Está el backend corriendo?');
        setUploadState('error');
      });

      xhr.open('POST', `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/upload`);
      xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
      xhr.send(formData);

    } catch (err: any) {
      setUploadError(err.message || 'Error inesperado');
      setUploadState('error');
    }
  };

  const resetForm = () => {
    setFile(null);
    setTitle('');
    setDescription('');
    setSelectedCategories(['other']);
    setPrivacy('public');
    setThumbnailFile(null);
    setThumbnailPreview(null);
    setUploadState('idle');
    setProgress(0);
    setUploadError(null);
    setFileError(null);
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // ── DONE STATE ──────────────────────────────────────────────────
  if (uploadState === 'done') {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <div className="w-20 h-20 mx-auto mb-6 rounded-3xl bg-green-500/10 border border-green-500/20 flex items-center justify-center">
          <CheckCircle2 className="w-10 h-10 text-green-400" />
        </div>
        <h1 className="text-3xl font-bold text-foreground mb-2">¡Vídeo subido!</h1>
        <p className="text-gray-400 mb-8">Tu vídeo se ha procesado y ya está disponible en la plataforma.</p>
        <div className="flex gap-3 justify-center">
          <button onClick={resetForm} className="px-6 py-3 border border-white/10 rounded-full text-gray-300 hover:text-white transition-colors text-sm font-medium">
            Subir otro
          </button>
          <button onClick={() => router.push('/')} className="px-6 py-3 bg-gradient-to-r from-primary to-pink-500 rounded-full text-white text-sm font-semibold hover:scale-105 transition-transform">
            Ver catálogo →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`max-w-${uploadMode === 'bulk' && bulkVideos.length > 0 ? '5xl' : '3xl'} mx-auto px-4 py-10 transition-all duration-300`}>
      <div className="mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Subir vídeo</h1>
          <p className="text-gray-400 mt-1">Sube tu contenido a la plataforma. Máximo {MAX_SIZE_GB} GB por archivo.</p>
        </div>
        
        {/* Toggle Mode */}
        <div className="flex bg-black/40 border border-white/10 rounded-xl p-1">
          <button
            onClick={() => setUploadMode('single')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${uploadMode === 'single' ? 'bg-primary/20 text-primary' : 'text-gray-400 hover:text-white'}`}
          >
            Individual
          </button>
          <button
            onClick={() => setUploadMode('bulk')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${uploadMode === 'bulk' ? 'bg-primary/20 text-primary' : 'text-gray-400 hover:text-white'}`}
          >
            Carpeta (Múltiple)
          </button>
        </div>
      </div>

      {uploadMode === 'single' && (
        <div className="grid gap-6">
          {/* ── Drop Zone ─────────────────────────────────────────── */}
        {!file ? (
          <div
            onDrop={onDrop}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onClick={() => fileInputRef.current?.click()}
            className={`relative border-2 border-dashed rounded-3xl p-12 text-center transition-all duration-300 cursor-pointer group
              ${isDragging
                ? 'border-primary bg-primary/10 scale-[1.01]'
                : 'border-white/20 hover:border-primary/50 hover:bg-primary/5'
              }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
            />
            <div className={`w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center transition-colors ${isDragging ? 'bg-primary/20' : 'bg-white/5 group-hover:bg-primary/10'
              }`}>
              <CloudUpload className={`w-8 h-8 transition-colors ${isDragging ? 'text-primary' : 'text-gray-400 group-hover:text-primary'}`} />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">
              {isDragging ? 'Suelta el archivo aquí' : 'Arrastra y suelta tu vídeo'}
            </h3>
            <p className="text-gray-400 text-sm mb-4">o haz clic para explorar archivos</p>
            <div className="inline-flex items-center gap-2 px-4 py-2 border border-white/10 rounded-full text-xs text-gray-400">
              <Film className="w-3.5 h-3.5" />
              MP4, MKV, MOV, AVI · Máx. {MAX_SIZE_GB} GB
            </div>
            {fileError && (
              <div className="mt-4 flex items-center justify-center gap-2 text-red-400 text-sm">
                <AlertTriangle className="w-4 h-4" />
                {fileError}
              </div>
            )}
          </div>
        ) : (
          /* ── File Preview ───────────────────────────────────── */
          <div className="glass border border-white/10 rounded-2xl p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Film className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-foreground truncate">{file.name}</p>
              <p className="text-sm text-gray-400">{formatBytes(file.size)}</p>
            </div>
            {uploadState === 'idle' && (
              <button onClick={() => { setFile(null); setFileError(null); }} className="p-2 text-gray-400 hover:text-red-400 transition-colors flex-shrink-0">
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        )}

        {/* ── Upload Progress ──────────────────────────────────── */}
        {(uploadState === 'uploading' || uploadState === 'processing') && (
          <div className="glass border border-white/10 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                <span className="text-sm font-medium text-foreground">
                  {uploadState === 'uploading' ? 'Subiendo a Telegram...' : 'Procesando con FFmpeg...'}
                </span>
              </div>
              <span className="text-sm font-bold text-primary">
                {progress % 1 === 0 ? progress : progress.toFixed(1)}%
              </span>
            </div>
            <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary to-pink-500 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-gray-500 mt-2">
              {uploadState === 'uploading'
                ? 'No cierres esta ventana mientras se sube el archivo'
                : 'FFmpeg está comprimiendo y optimizando el vídeo a velocidad máxima...'}
            </p>
          </div>
        )}

        {/* ── Error ───────────────────────────────────────────── */}
        {uploadState === 'error' && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-red-400 font-medium text-sm">Error al subir</p>
              <p className="text-gray-400 text-sm mt-0.5">{uploadError}</p>
              <button onClick={() => setUploadState('idle')} className="text-red-400 hover:text-red-300 text-xs mt-2 underline">
                Intentar de nuevo
              </button>
            </div>
          </div>
        )}

        {/* ── Form Fields ─────────────────────────────────────── */}
        {file && uploadState === 'idle' && (
          <div className="glass border border-white/10 rounded-2xl p-6 space-y-5">
            <h2 className="font-semibold text-foreground text-lg mb-4">Información del vídeo</h2>

            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Título <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={100}
                placeholder="Dale un título atractivo a tu vídeo"
                className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl text-foreground placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>

            {/* Author */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Autor / Canal</label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Nombre del creador"
                className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl text-foreground placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Descripción</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                maxLength={500}
                placeholder="Describe de qué trata el vídeo..."
                className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl text-foreground placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all resize-none"
              />
              <p className="text-xs text-gray-500 mt-1 text-right">{description.length}/500</p>
            </div>

            {/* Custom Thumbnail Selector */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center justify-between">
                <span>Miniatura personalizada <span className="text-gray-500 text-xs">(Opcional)</span></span>
                <span className="text-gray-500 text-xs">Si se deja vacío, se generará de forma automática</span>
              </label>

              <input
                ref={thumbnailInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setThumbnailFile(f);
                    setThumbnailPreview(URL.createObjectURL(f));
                  }
                }}
              />

              {thumbnailPreview ? (
                <div className="relative rounded-2xl overflow-hidden border border-white/10 aspect-video max-w-sm group shadow-lg">
                  <img src={thumbnailPreview} alt="Miniatura" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        setThumbnailFile(null);
                        setThumbnailPreview(null);
                        if (thumbnailInputRef.current) thumbnailInputRef.current.value = '';
                      }}
                      className="p-3 bg-red-500 hover:bg-red-600 rounded-full text-white shadow-xl hover:scale-110 active:scale-95 transition-all cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => thumbnailInputRef.current?.click()}
                  className="border-2 border-dashed border-white/15 hover:border-primary/40 hover:bg-primary/5 rounded-2xl p-6 text-center cursor-pointer transition-all max-w-sm"
                >
                  <Upload className="w-6 h-6 text-gray-500 mx-auto mb-2 group-hover:text-primary transition-colors" />
                  <p className="text-sm font-semibold text-foreground">Sube una imagen de miniatura</p>
                  <p className="text-xs text-gray-500 mt-1">Soporta JPG, PNG de alta calidad</p>
                </div>
              )}
            </div>

            {/* Category */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Categorías <span className="text-gray-500 text-xs">(Selección múltiple. Afecta a la calidad de compresión)</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => handleCategoryToggle(cat.value)}
                    className={`px-3 py-2.5 rounded-xl text-sm font-semibold transition-all border ${selectedCategories.includes(cat.value)
                        ? 'bg-primary/20 border-primary/60 text-primary shadow-lg shadow-primary/10'
                        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white hover:border-white/20'
                      }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Privacy */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Privacidad</label>
              <div className="grid grid-cols-3 gap-2">
                {PRIVACY_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPrivacy(opt.value)}
                      className={`flex flex-col items-center gap-1.5 px-3 py-3 rounded-xl text-sm font-medium transition-all border ${privacy === opt.value
                          ? 'bg-primary/20 border-primary/50'
                          : 'bg-white/5 border-white/10 hover:border-white/20'
                        }`}
                    >
                      <Icon className={`w-5 h-5 ${privacy === opt.value ? 'text-primary' : opt.color}`} />
                      <span className={privacy === opt.value ? 'text-primary' : 'text-gray-300'}>{opt.label}</span>
                      <span className="text-xs text-gray-500">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Submit */}
            <button
              onClick={handleUpload}
              disabled={!title.trim()}
              className="w-full flex items-center justify-center gap-2 py-4 bg-gradient-to-r from-primary to-pink-500 rounded-2xl text-white font-semibold text-base disabled:opacity-40 hover:scale-[1.01] active:scale-[0.99] transition-all shadow-lg shadow-primary/20"
            >
              <Upload className="w-5 h-5" />
              Subir vídeo
            </button>
          </div>
        )}
      </div>
      )}

      {/* ── BULK UPLOAD MODE ────────────────────────────────────────── */}
      {uploadMode === 'bulk' && (
        <div className="grid gap-6">
          {!bulkVideos.length ? (
            <div
              onClick={() => bulkInputRef.current?.click()}
              className="relative border-2 border-dashed border-white/20 hover:border-primary/50 rounded-3xl p-12 text-center transition-all duration-300 cursor-pointer group hover:bg-primary/5"
            >
              <input
                ref={bulkInputRef}
                type="file"
                // @ts-ignore - webkitdirectory no está en TS pero es necesario para folders
                webkitdirectory=""
                directory=""
                multiple
                className="hidden"
                onChange={(e) => e.target.files && handleBulkFolderSelect(e.target.files)}
              />
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center transition-colors bg-white/5 group-hover:bg-primary/10">
                <FolderUp className="w-8 h-8 text-gray-400 group-hover:text-primary transition-colors" />
              </div>
              <h3 className="text-xl font-semibold text-foreground mb-2">Selecciona una carpeta</h3>
              <p className="text-gray-400 text-sm mb-4">Se extraerán todos los vídeos de la carpeta seleccionada</p>
              {fileError && (
                <div className="mt-4 flex items-center justify-center gap-2 text-red-400 text-sm">
                  <AlertTriangle className="w-4 h-4" />
                  {fileError}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col lg:flex-row gap-6">
              {/* Left Side: Queue */}
              <div className="w-full lg:w-1/3 glass border border-white/10 rounded-2xl p-4 flex flex-col max-h-[600px]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-foreground">Cola de subida</h3>
                  <span className="text-xs font-bold px-2 py-1 bg-white/10 rounded-full">{bulkVideos.length} vídeos</span>
                </div>
                <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                  {bulkVideos.map((v, i) => (
                    <button
                      key={v.id}
                      onClick={() => !isBulkUploading && setActiveBulkIndex(i)}
                      disabled={isBulkUploading}
                      className={`w-full text-left p-3 rounded-xl border transition-all ${activeBulkIndex === i ? 'bg-primary/20 border-primary/50' : 'bg-white/5 border-white/10 hover:border-white/20'}`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <p className={`font-medium text-sm truncate flex-1 ${activeBulkIndex === i ? 'text-primary' : 'text-foreground'}`}>
                          {v.title}
                        </p>
                        {v.status === 'done' && <Check className="w-4 h-4 text-green-400 flex-shrink-0" />}
                        {v.status === 'error' && <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />}
                        {(v.status === 'uploading' || v.status === 'processing') && <Loader2 className="w-4 h-4 text-primary animate-spin flex-shrink-0" />}
                      </div>
                      <div className="flex items-center gap-2">
                        {v.status !== 'pending' && v.status !== 'error' && (
                           <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                             <div className={`h-full transition-all ${v.status === 'done' ? 'bg-green-400' : 'bg-primary'}`} style={{ width: `${v.progress}%` }} />
                           </div>
                        )}
                        <span className="text-xs text-gray-500 truncate">{formatBytes(v.file.size)}</span>
                      </div>
                      {v.error && <p className="text-[10px] text-red-400 mt-1 truncate">{v.error}</p>}
                    </button>
                  ))}
                </div>
                
                {!isBulkUploading && bulkVideos.some(v => v.status === 'pending') && (
                  <button
                    onClick={startBulkUpload}
                    className="mt-4 w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-primary to-pink-500 rounded-xl text-white font-semibold text-sm hover:scale-[1.02] transition-all shadow-lg shadow-primary/20"
                  >
                    <Play className="w-4 h-4" /> Empezar subida
                  </button>
                )}
                {isBulkUploading && (
                  <div className="mt-4 text-center text-xs text-gray-400 animate-pulse bg-white/5 p-3 rounded-xl border border-white/10">
                    Subiendo secuencialmente... No cierres esta ventana.
                  </div>
                )}
                {!bulkVideos.some(v => v.status === 'pending' || v.status === 'uploading' || v.status === 'processing') && (
                  <button
                    onClick={() => { setBulkVideos([]); setUploadMode('single'); }}
                    className="mt-4 w-full flex items-center justify-center py-3 bg-white/10 hover:bg-white/20 rounded-xl text-white font-semibold text-sm transition-all"
                  >
                    Volver a subir
                  </button>
                )}
              </div>

              {/* Right Side: Active Form */}
              <div className="w-full lg:w-2/3 glass border border-white/10 rounded-2xl p-6 space-y-5">
                <div className="flex items-center gap-3 pb-4 border-b border-white/10">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Film className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-foreground truncate">{bulkVideos[activeBulkIndex]?.file.name}</h2>
                    <p className="text-xs text-gray-400">{formatBytes(bulkVideos[activeBulkIndex]?.file.size || 0)}</p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Título <span className="text-red-400">*</span></label>
                  <input
                    type="text"
                    value={bulkVideos[activeBulkIndex]?.title || ''}
                    onChange={(e) => updateActiveBulkVideo('title', e.target.value)}
                    disabled={isBulkUploading}
                    className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Descripción</label>
                  <textarea
                    value={bulkVideos[activeBulkIndex]?.description || ''}
                    onChange={(e) => updateActiveBulkVideo('description', e.target.value)}
                    disabled={isBulkUploading}
                    rows={3}
                    className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Categorías</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => handleCategoryToggle(cat.value)}
                        disabled={isBulkUploading}
                        className={`px-3 py-2.5 rounded-xl text-sm font-semibold transition-all border ${bulkVideos[activeBulkIndex]?.selectedCategories.includes(cat.value)
                            ? 'bg-primary/20 border-primary/60 text-primary'
                            : 'bg-white/5 border-white/10 text-gray-400'
                          } disabled:opacity-50`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Privacidad</label>
                  <div className="grid grid-cols-3 gap-2">
                    {PRIVACY_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const isActive = bulkVideos[activeBulkIndex]?.privacy === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updateActiveBulkVideo('privacy', opt.value)}
                          disabled={isBulkUploading}
                          className={`flex flex-col items-center gap-1.5 px-3 py-3 rounded-xl text-sm font-medium transition-all border ${isActive
                              ? 'bg-primary/20 border-primary/50'
                              : 'bg-white/5 border-white/10'
                            } disabled:opacity-50`}
                        >
                          <Icon className={`w-5 h-5 ${isActive ? 'text-primary' : opt.color}`} />
                          <span className={isActive ? 'text-primary' : 'text-gray-300'}>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
