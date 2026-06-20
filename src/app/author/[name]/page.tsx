'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import VideoCard from '@/components/VideoCard';
import { Loader2, User, PlaySquare } from 'lucide-react';
import { safeGetSession } from '@/lib/supabase';
import { API_URL } from '@/lib/config';

export default function AuthorPage() {
  const params = useParams();
  const authorName = decodeURIComponent((params?.name as string) || '');
  
  const [videos, setVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchVideos = async () => {
      if (!authorName) return;

      setLoading(true);
      try {
        const session = await safeGetSession();
        const headers: Record<string, string> = {};
        if (session?.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        }

        const res = await fetch(`${API_URL}/api/videos/author/${encodeURIComponent(authorName)}`, { headers });
        if (res.ok) {
          const data = await res.json();
          const mappedVideos = data.map((v: any) => ({
            id: v.id,
            title: v.title,
            author: v.author || 'Creador Anónimo',
            views: v.views || 0,
            duration: v.duration_sec ? `${Math.floor(v.duration_sec / 60)}:${(v.duration_sec % 60).toString().padStart(2, '0')}` : '00:00',
            thumbnailUrl: v.thumbnail_key ? `${API_URL}/uploads/${v.thumbnail_key}` : 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1280&auto=format&fit=crop',
            category: v.category_type || 'other',
            isCached: v.cache_status === 'cached',
            isFavorite: v.is_favorite
          }));
          setVideos(mappedVideos);
        } else {
          setVideos([]);
        }
      } catch (error) {
        console.error('Error fetching author videos:', error);
        setVideos([]);
      } finally {
        setLoading(false);
      }
    };

    fetchVideos();
  }, [authorName]);

  return (
    <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full mt-16">
      {/* Perfil Header */}
      <div className="relative mb-12 rounded-3xl overflow-hidden glass border border-white/10 p-8 shadow-xl flex items-center gap-6">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-pink-500/10 z-0" />
        
        <div className="relative z-10 w-24 h-24 rounded-full bg-gradient-to-tr from-primary to-pink-500 flex items-center justify-center shadow-lg shadow-primary/20 flex-shrink-0 border-4 border-card">
          <span className="text-4xl font-bold text-white">
            {authorName.charAt(0).toUpperCase()}
          </span>
        </div>
        
        <div className="relative z-10 flex-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-semibold text-gray-300 mb-2">
            <User className="w-3.5 h-3.5" />
            Creador
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground truncate">
            {authorName}
          </h1>
          <p className="text-gray-400 mt-2 flex items-center gap-2">
            <PlaySquare className="w-4 h-4" />
            {videos.length} {videos.length === 1 ? 'vídeo público' : 'vídeos públicos'}
          </p>
        </div>
      </div>

      {/* Videos List */}
      <div className="mb-6 flex items-center justify-between border-b border-white/10 pb-4">
        <h2 className="text-xl font-bold text-foreground">Subidas recientes</h2>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
        </div>
      ) : videos.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10">
          {videos.map((video) => (
            <VideoCard key={video.id} {...video} />
          ))}
        </div>
      ) : (
        <div className="glass border border-white/10 rounded-3xl p-16 text-center max-w-xl mx-auto mt-10">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/5 flex items-center justify-center">
            <PlaySquare className="w-8 h-8 text-gray-500" />
          </div>
          <h3 className="text-xl font-semibold text-foreground mb-2">Sin vídeos</h3>
          <p className="text-gray-400 mb-6">Este creador aún no tiene vídeos públicos disponibles.</p>
        </div>
      )}
    </main>
  );
}
