'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import VideoCard from '@/components/VideoCard';
import { Loader2, Search, PlaySquare, ListMusic, Globe, EyeOff, Lock, Play } from 'lucide-react';
import { safeGetSession } from '@/lib/supabase';
import { API_URL } from '@/lib/config';
import Link from 'next/link';
import Image from 'next/image';

const PRIVACY_ICONS: Record<string, React.ReactNode> = {
  public: <Globe className="w-3 h-3 text-green-400" />,
  unlisted: <EyeOff className="w-3 h-3 text-yellow-400" />,
  private: <Lock className="w-3 h-3 text-red-400" />,
};

function formatDuration(sec?: number) {
  if (!sec) return '0:00';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function PlaylistCard({ pl }: { pl: any }) {
  const totalDuration = pl.videos?.reduce((acc: number, v: any) => acc + (v.duration_sec ?? 0), 0) ?? 0;
  const cover = pl.videos?.[0]?.thumbnail_key;

  return (
    <Link href={`/playlist/${pl.id}`} className="group flex flex-col gap-3 cursor-pointer">
      <div className="relative aspect-video rounded-xl overflow-hidden bg-card-border border border-white/5 shadow-lg group-hover:shadow-primary/20 transition-all duration-300">
        {cover ? (
          <Image
            src={`${API_URL}/uploads/${cover}`}
            alt={pl.title}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(max-width: 768px) 100vw, 25vw"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-violet-600/20 to-pink-600/20">
            <ListMusic className="w-10 h-10 text-violet-400/50" />
          </div>
        )}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <div className="w-12 h-12 rounded-full bg-primary/90 flex items-center justify-center">
            <Play className="w-5 h-5 text-white ml-0.5" fill="currentColor" />
          </div>
        </div>
        {/* Video count badge */}
        <div className="absolute bottom-2 right-2 flex items-center gap-1 px-2 py-1 rounded bg-black/80 backdrop-blur text-white text-xs font-medium">
          <ListMusic className="w-3 h-3" />
          {pl.videos?.length ?? 0} vídeos
        </div>
      </div>
      <div className="px-1">
        <h3 className="font-semibold text-foreground text-base leading-tight group-hover:text-primary transition-colors line-clamp-2">
          {pl.title}
        </h3>
        <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
          <span className="flex items-center gap-1">
            {PRIVACY_ICONS[pl.privacy] ?? <Globe className="w-3 h-3" />}
            {pl.privacy === 'public' ? 'Pública' : pl.privacy === 'unlisted' ? 'Oculta' : 'Privada'}
          </span>
          <span>·</span>
          <span>{pl.owner_name ?? 'Usuario'}</span>
          <span>·</span>
          <span>{formatDuration(totalDuration)}</span>
        </div>
      </div>
    </Link>
  );
}

function SearchContent() {
  const searchParams = useSearchParams();
  const q = searchParams?.get('q') || '';

  const [videos, setVideos] = useState<any[]>([]);
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'videos' | 'playlists'>('videos');

  useEffect(() => {
    if (!q) {
      setVideos([]);
      setPlaylists([]);
      setLoading(false);
      return;
    }

    const fetch_all = async () => {
      setLoading(true);
      try {
        const session = await safeGetSession();
        const headers: Record<string, string> = {};
        if (session?.access_token) headers['Authorization'] = `Bearer ${session.access_token}`;

        // Videos
        const vRes = await fetch(`${API_URL}/api/videos/search?q=${encodeURIComponent(q)}`, { headers });
        if (vRes.ok) {
          const data = await vRes.json();
          setVideos(data.map((v: any) => ({
            id: v.id,
            title: v.title,
            author: v.author || 'Creador Anónimo',
            views: v.views || 0,
            duration: v.duration_sec ? `${Math.floor(v.duration_sec / 60)}:${(v.duration_sec % 60).toString().padStart(2, '0')}` : '00:00',
             thumbnailUrl: v.thumbnail_key ? `${API_URL}/uploads/${v.thumbnail_key}` : 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1280&auto=format&fit=crop',
            category: v.category_type || 'other',
            isCached: v.cache_status === 'cached',
            isFavorite: v.is_favorite,
          })));
        }

        // Playlists search
        const pRes = await fetch(`${API_URL}/api/playlists/search?q=${encodeURIComponent(q)}`, { headers });
        if (pRes.ok) {
          setPlaylists(await pRes.json());
        }
      } catch (err) {
        console.error('Error fetching search results:', err);
      } finally {
        setLoading(false);
      }
    };

    fetch_all();
  }, [q]);

  const tabs = [
    { id: 'videos' as const, label: 'Vídeos', count: videos.length, icon: <PlaySquare className="w-4 h-4" /> },
    { id: 'playlists' as const, label: 'Playlists', count: playlists.length, icon: <ListMusic className="w-4 h-4" /> },
  ];

  return (
    <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full mt-16">
      {/* Header */}
      <div className="mb-6 border-b border-white/10 pb-5">
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
          <Search className="w-8 h-8 text-primary" />
          Resultados para &quot;{q}&quot;
        </h1>
        <p className="text-gray-500 mt-1 text-sm">
          {loading ? 'Buscando...' : `${videos.length} vídeos · ${playlists.length} playlists`}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-8 bg-white/4 border border-white/8 rounded-xl p-1 w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === tab.id
                ? 'bg-primary text-white shadow-lg shadow-primary/20'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
          >
            {tab.icon}
            {tab.label}
            {!loading && (
              <span className={`px-1.5 py-0.5 rounded-md text-xs ${activeTab === tab.id ? 'bg-white/20' : 'bg-white/8'}`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
        </div>
      ) : activeTab === 'videos' ? (
        videos.length > 0 ? (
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
            <p className="text-gray-400">No encontramos vídeos que coincidan con &quot;{q}&quot;.</p>
          </div>
        )
      ) : (
        playlists.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10">
            {playlists.map((pl: any) => (
              <PlaylistCard key={pl.id} pl={pl} />
            ))}
          </div>
        ) : (
          <div className="glass border border-white/10 rounded-3xl p-16 text-center max-w-xl mx-auto mt-10">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/5 flex items-center justify-center">
              <ListMusic className="w-8 h-8 text-gray-500" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">Sin playlists</h3>
            <p className="text-gray-400">No encontramos playlists que coincidan con &quot;{q}&quot;.</p>
          </div>
        )
      )}
    </main>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full mt-16 flex items-center justify-center py-20">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </main>
    }>
      <SearchContent />
    </Suspense>
  );
}
