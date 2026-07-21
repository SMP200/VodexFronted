'use client';

import { useEffect, useState, useRef } from 'react';
import { safeGetSession } from '@/lib/supabase';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';
import Link from 'next/link';

interface PendingVideo {
  id: string;
  title: string;
  telegram_file_id: string;
}

interface Toast {
  id: string;
  title: string;
  type: 'success' | 'error';
  videoId?: string;
}

export default function UploadNotifier() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const pendingIdsRef = useRef<Set<string>>(new Set());
  const errorIdsRef = useRef<Set<string>>(new Set());
  const titlesRef = useRef<Record<string, string>>({});
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    safeGetSession().then((session) => setUser(session?.user || null));
  }, []);

  useEffect(() => {
    if (!user) return;

    const checkPending = async () => {
      try {
        const session = await safeGetSession();
        if (!session) return;

        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/videos/my-pending`, {
          headers: {
            'Authorization': `Bearer ${session.access_token}`
          }
        });

        if (!res.ok) return;

        const data: PendingVideo[] = await res.json();
        
        const currentPendingIds = new Set<string>();
        const currentErrorIds = new Set<string>();

        data.forEach(video => {
          titlesRef.current[video.id] = video.title; // Store title
          
          if (video.telegram_file_id === 'error') {
            currentErrorIds.add(video.id);
            // If it just became error
            if (!errorIdsRef.current.has(video.id)) {
              addToast(`Error procesando: ${video.title}`, 'error');
            }
          } else {
            currentPendingIds.add(video.id);
          }
        });

        // Check for completed videos (was pending, now missing, and not in error)
        pendingIdsRef.current.forEach(id => {
          if (!currentPendingIds.has(id) && !currentErrorIds.has(id)) {
            const title = titlesRef.current[id] || 'Un vídeo';
            addToast(`¡'${title}' ya está disponible!`, 'success', id);
            delete titlesRef.current[id]; // Cleanup
          }
        });

        pendingIdsRef.current = currentPendingIds;
        errorIdsRef.current = currentErrorIds;

      } catch (err) {
        // Silent fail for polling
      }
    };

    checkPending(); // Check immediately
    const interval = setInterval(checkPending, 10000); // Check every 10 seconds

    return () => clearInterval(interval);
  }, [user]);

  const addToast = (title: string, type: 'success' | 'error', videoId?: string) => {
    const id = crypto.randomUUID();
    setToasts(prev => [...prev, { id, title, type, videoId }]);
    
    // Auto remove after 6 seconds
    setTimeout(() => {
      removeToast(id);
    }, 6000);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2">
      {toasts.map(toast => (
        <div 
          key={toast.id} 
          className={`flex items-center gap-3 p-4 rounded-xl shadow-2xl border animate-in slide-in-from-right-8 fade-in duration-300 ${
            toast.type === 'success' 
              ? 'bg-green-500/20 border-green-500/40 text-green-400' 
              : 'bg-red-500/20 border-red-500/40 text-red-400'
          } backdrop-blur-md`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-6 h-6 flex-shrink-0" />
          ) : (
            <AlertTriangle className="w-6 h-6 flex-shrink-0" />
          )}
          
          <div className="flex-1 mr-2">
            <p className="text-sm font-semibold">{toast.title}</p>
            {toast.type === 'success' && toast.videoId && (
              <Link href={`/watch?v=${toast.videoId}`} className="text-xs text-white underline mt-1 block">
                Ver vídeo ahora
              </Link>
            )}
          </div>

          <button onClick={() => removeToast(toast.id)} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors flex-shrink-0">
            <X className="w-4 h-4 text-white" />
          </button>
        </div>
      ))}
    </div>
  );
}
