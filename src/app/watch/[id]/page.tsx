'use client';

import { useEffect, useState, useRef, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import VideoPlayer from '@/components/VideoPlayer';
import VideoCard from '@/components/VideoCard';
import PlaylistModal from '@/components/PlaylistModal';
import { safeGetSession } from '@/lib/supabase';
import { API_URL, getThumbnailUrl } from '@/lib/config';
import {
  Heart, Eye, Clock, Share2, ChevronLeft, Loader2, Tag, User, Calendar,
  Zap, Radio, ListMusic, ChevronRight, Shuffle, ListOrdered, SkipForward,
  SkipBack, Lock, EyeOff, Globe, ListPlus, Ban,
} from 'lucide-react';
import Image from 'next/image';

interface VideoData {
  id: string;
  title: string;
  description?: string;
  author?: string;
  views: number;
  duration_sec?: number;
  category_type?: string;
  thumbnail_key?: string;
  privacy: string;
  created_at: string;
  cache_status?: string;
  is_favorite?: boolean;
  resolution?: string;
  codec?: string;
  size_mb?: number;
}

interface RelatedVideo {
  id: string;
  title: string;
  author: string;
  views: number;
  duration_sec?: number;
  thumbnail_key?: string;
  category_type?: string;
  cache_status?: string;
  is_favorite?: boolean;
}

interface PlaylistVideo {
  playlist_video_id: string;
  position: number;
  is_blocked: boolean;
  is_locally_blocked?: boolean;
  id: string; // video id
  title: string;
  author: string;
  duration_sec?: number;
  thumbnail_key?: string;
}

interface PlaylistData {
  id: string;
  title: string;
  privacy: string;
  owner_name: string;
  videos: PlaylistVideo[];
}

const CATEGORY_LABELS: Record<string, string> = {
  music: 'Música',
  podcast: 'Podcast',
  just_chatting: 'Just Chatting',
  gaming: 'Gaming',
  clips: 'Clips',
  other: 'Otros',
};

function formatDuration(sec?: number): string {
  if (!sec) return '0:00';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' });
}

/** Fisher-Yates shuffle */
function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const PRIVACY_ICONS: Record<string, React.ReactNode> = {
  public: <Globe className="w-3 h-3 text-green-400" />,
  unlisted: <EyeOff className="w-3 h-3 text-yellow-400" />,
  private: <Lock className="w-3 h-3 text-red-400" />,
};

function WatchContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const videoId = params?.id as string;
  const listId = searchParams?.get('list');
  const isShuffle = searchParams?.get('shuffle') === 'true';

  const [video, setVideo] = useState<VideoData | null>(null);
  const [related, setRelated] = useState<RelatedVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFavorited, setIsFavorited] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isPlaylistModalOpen, setIsPlaylistModalOpen] = useState(false);

  const [playlist, setPlaylist] = useState<PlaylistData | null>(null);
  const [playlistLoading, setPlaylistLoading] = useState(false);
  const playbackOrderRef = useRef<string[]>([]);
  const [isShuffleMode, setIsShuffleMode] = useState(isShuffle);

  useEffect(() => {
    if (!playlist) return;
    const nonBlocked = playlist.videos.filter((v) => !v.is_blocked && !v.is_locally_blocked);
    const seen = new Set<string>();
    const unique = nonBlocked.filter((v) => {
      if (seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    });
    if (isShuffleMode) {
      const others = unique.filter((v) => v.id !== videoId);
      playbackOrderRef.current = [videoId, ...shuffleArray(others).map((v) => v.id)];
    } else {
      playbackOrderRef.current = unique.map((v) => v.id);
    }
  }, [playlist, isShuffleMode]);

  const currentIndexInOrder = playbackOrderRef.current.indexOf(videoId);

  const goToVideo = (id: string) => {
    let url = `/watch/${id}`;
    if (listId && listId !== 'null') {
      url += `?list=${listId}&shuffle=${isShuffleMode}`;
    }
    router.push(url);
  };

  const handlePrev = () => {
    const idx = currentIndexInOrder;
    if (idx > 0) goToVideo(playbackOrderRef.current[idx - 1]);
  };

  const handleNext = () => {
    const idx = currentIndexInOrder;
    if (idx !== -1 && idx < playbackOrderRef.current.length - 1) {
      goToVideo(playbackOrderRef.current[idx + 1]);
    }
  };

  const toggleShuffle = () => {
    const newShuffle = !isShuffleMode;
    setIsShuffleMode(newShuffle);
    if (playlist) {
      const nonBlocked = playlist.videos.filter((v) => !v.is_blocked && !v.is_locally_blocked);
      if (newShuffle) {
        const others = nonBlocked.filter((v) => v.id !== videoId);
        playbackOrderRef.current = [videoId, ...shuffleArray(others).map((v) => v.id)];
      } else {
        playbackOrderRef.current = nonBlocked.map((v) => v.id);
      }
    }
    let url = `/watch/${videoId}`;
    if (listId && listId !== 'null') {
      url += `?list=${listId}&shuffle=${newShuffle}`;
    } else {
      url += `?shuffle=${newShuffle}`;
    }
    router.replace(url, { scroll: false });
  };

  const handleVideoEnd = () => {
    if (playlist) {
      if (hasNext) {
        handleNext();
      } else if (playbackOrderRef.current.length > 0) {
        goToVideo(playbackOrderRef.current[0]);
      }
    }
  };

  useEffect(() => {
    if (!videoId) return;

    const fetchVideo = async () => {
      setLoading(true);
      setError(null);
      try {
        const session = await safeGetSession();
        const headers: Record<string, string> = {};
        if (session?.access_token) headers['Authorization'] = `Bearer ${session.access_token}`;

        const res = await fetch(`${API_URL}/api/videos/${videoId}`, { headers });
        if (!res.ok) {
          if (res.status === 404) throw new Error('Vídeo no encontrado');
          throw new Error('Error al cargar el vídeo');
        }
        const data: VideoData = await res.json();
        setVideo(data);
        setIsFavorited(!!data.is_favorite);

        if (!listId) {
          const relRes = await fetch(`${API_URL}/api/videos`, { headers });
          if (relRes.ok) {
            const allVideos: RelatedVideo[] = await relRes.json();
            setRelated(allVideos.filter((v) => v.id !== videoId).slice(0, 8));
          }
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Error desconocido');
      } finally {
        setLoading(false);
      }
    };

    fetchVideo();
  }, [videoId, listId]);

  useEffect(() => {
    if (!listId) return;
    const fetchPlaylist = async () => {
      setPlaylistLoading(true);
      try {
        const session = await safeGetSession();
        const headers: Record<string, string> = {};
        if (session?.access_token) headers['Authorization'] = `Bearer ${session.access_token}`;
        const res = await fetch(`${API_URL}/api/playlists/${listId}`, { headers });
        if (res.ok) setPlaylist(await res.json());
      } catch { /* silent */ }
      finally { setPlaylistLoading(false); }
    };
    fetchPlaylist();
  }, [listId]);

  const handleFavoriteToggle = async () => {
    const session = await safeGetSession();
    if (!session) return;
    try {
      const res = await fetch(`${API_URL}/api/favorites/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
        body: JSON.stringify({ videoId }),
      });
      if (res.ok) {
        const data = await res.json();
        setIsFavorited(data.isFavorite);
      }
    } catch { /* silent */ }
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* fallback */ }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-32">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full border-4 border-violet-500/20 border-t-violet-500 animate-spin mx-auto mb-4" />
          <p className="text-gray-400 text-sm font-medium">Cargando reproducción…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center py-32">
        <div className="text-center max-w-md px-8">
          <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-4">
            <Radio className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">Sin señal</h2>
          <p className="text-gray-400 text-sm mb-6">{error}</p>
          <button onClick={() => router.back()} className="px-6 py-2.5 bg-primary text-white rounded-full font-semibold hover:bg-primary/80 transition-colors">
            Volver atrás
          </button>
        </div>
      </div>
    );
  }

  const thumbnailUrl = getThumbnailUrl(video?.thumbnail_key);

  const hasPrev = currentIndexInOrder > 0;
  const hasNext = currentIndexInOrder !== -1 && currentIndexInOrder < playbackOrderRef.current.length - 1;

  return (
    <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <div className="flex flex-col xl:flex-row gap-8">

        {/* ── LEFT / MAIN COLUMN ── */}
        <div className="flex-1 min-w-0">

          {/* Back button */}
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-sm font-medium mb-4 group"
          >
            <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            Volver
          </button>

          {/* Playlist context bar */}
          {playlist && (
            <div className="mb-4 flex items-center gap-3 p-3 rounded-xl bg-white/4 border border-white/8">
              <ListMusic className="w-4 h-4 text-violet-400 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <Link href={`/playlist/${playlist.id}`} className="text-sm font-semibold text-foreground hover:text-primary transition-colors truncate block">
                  {playlist.title}
                </Link>
                <p className="text-xs text-gray-500">
                  {currentIndexInOrder + 1} / {playbackOrderRef.current.length} · {isShuffleMode ? 'Aleatorio' : 'En orden'}
                </p>
              </div>
              {/* Prev / Shuffle / Next */}
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  onClick={handlePrev}
                  disabled={!hasPrev}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white disabled:opacity-30 transition-all"
                  title="Anterior"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={toggleShuffle}
                  className={`p-2 rounded-lg border transition-all ${
                    isShuffleMode
                      ? 'bg-violet-500/15 border-violet-500/25 text-violet-400'
                      : 'bg-white/5 border-white/8 text-gray-500 hover:text-gray-300'
                  }`}
                  title={isShuffleMode ? 'Desactivar aleatorio' : 'Activar aleatorio'}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setIsShuffleMode(false)}
                  className={`p-2 rounded-lg border transition-all ${
                    !isShuffleMode
                      ? 'bg-violet-500/15 border-violet-500/25 text-violet-400'
                      : 'bg-white/5 border-white/8 text-gray-500 hover:text-gray-300'
                  }`}
                  title="Reproducción en orden"
                >
                  <ListOrdered className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleNext}
                  disabled={!hasNext}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white disabled:opacity-30 transition-all"
                  title="Siguiente"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* ── VIDEO PLAYER ── */}
          <div className="rounded-2xl overflow-hidden shadow-2xl shadow-black/50 ring-1 ring-white/5">
            <VideoPlayer 
              videoId={videoId} 
              title={video?.title} 
              isCached={video?.cache_status === 'cached'} 
              onEnded={handleVideoEnd}
            />
          </div>

          {/* ── VIDEO INFO ── */}
          {video && (
            <div className="mt-6 space-y-4">

              {/* Title + badges */}
              <div className="flex flex-wrap items-start gap-3">
                <div className="flex-1 min-w-0">
                  <h1 className="text-2xl font-extrabold text-foreground leading-tight tracking-tight break-words">
                    {video.title}
                  </h1>
                </div>
                {video.cache_status && (
                  <span className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide ${
                    video.cache_status === 'cached'
                      ? 'bg-blue-500/15 text-blue-300 border border-blue-500/25'
                      : video.cache_status === 'caching'
                      ? 'bg-yellow-500/15 text-yellow-300 border border-yellow-500/25'
                      : 'bg-white/5 text-gray-500 border border-white/10'
                  }`}>
                    {video.cache_status === 'cached' ? (
                      <><Zap className="w-3 h-3" /> R2 Cacheado</>
                    ) : video.cache_status === 'caching' ? (
                      <><Loader2 className="w-3 h-3 animate-spin" /> Cacheando…</>
                    ) : (
                      <><Radio className="w-3 h-3" /> Stream directo</>
                    )}
                  </span>
                )}
              </div>

              {/* Meta row */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-gray-400">
                {video.author && (
                  <span className="flex items-center gap-1.5">
                    <User className="w-4 h-4 text-gray-500" />
                    <Link href={`/author/${encodeURIComponent(video.author)}`} className="font-medium text-gray-300 hover:text-primary transition-colors">
                      {video.author}
                    </Link>
                  </span>
                )}
                <span className="flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-gray-500" />
                  {formatViews(video.views)} visualizaciones
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-gray-500" />
                  {formatDuration(video.duration_sec)}
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-gray-500" />
                  {formatDate(video.created_at)}
                </span>
                {video.category_type && (
                  <span className="flex items-center gap-1.5">
                    <Tag className="w-4 h-4 text-gray-500" />
                    <span className="px-2 py-0.5 rounded-md bg-violet-500/10 border border-violet-500/20 text-violet-300 text-xs font-semibold uppercase tracking-wider">
                      {CATEGORY_LABELS[video.category_type] ?? video.category_type}
                    </span>
                  </span>
                )}
              </div>

              {/* Divider */}
              <div className="border-t border-white/5" />

              {/* Action buttons */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={handleFavoriteToggle}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold text-sm transition-all hover:scale-105 active:scale-95 ${
                    isFavorited
                      ? 'bg-pink-500/20 text-pink-400 border border-pink-500/30 hover:bg-pink-500/30'
                      : 'bg-white/5 text-gray-300 border border-white/10 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Heart className="w-4 h-4" fill={isFavorited ? 'currentColor' : 'none'} />
                  {isFavorited ? 'Guardado' : 'Guardar'}
                </button>

                <button
                  onClick={handleShare}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/5 text-gray-300 border border-white/10 font-semibold text-sm hover:bg-white/10 hover:text-white transition-all hover:scale-105 active:scale-95"
                >
                  <Share2 className="w-4 h-4" />
                  {copied ? '¡Copiado!' : 'Compartir'}
                </button>

                <button
                  onClick={() => setIsPlaylistModalOpen(true)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/5 text-gray-300 border border-white/10 font-semibold text-sm hover:bg-white/10 hover:text-violet-400 hover:border-violet-500/20 transition-all hover:scale-105 active:scale-95"
                >
                  <ListPlus className="w-4 h-4" />
                  Playlist
                </button>

                {video.resolution && (
                  <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-gray-500 text-xs font-mono">{video.resolution}</span>
                )}
                {video.codec && (
                  <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-gray-500 text-xs font-mono">{video.codec.toUpperCase()}</span>
                )}
                {video.size_mb && (
                  <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-gray-500 text-xs font-mono">{video.size_mb} MB</span>
                )}
              </div>

              {/* Description */}
              {video.description && (
                <>
                  <div className="border-t border-white/5" />
                  <div className="bg-white/3 border border-white/5 rounded-xl p-4">
                    <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap break-words">{video.description}</p>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* ── RIGHT COLUMN: Playlist queue or Related videos ── */}
        <aside className="xl:w-[380px] flex-shrink-0">
          {playlist ? (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <span className="w-1 h-4 rounded-full bg-gradient-to-b from-violet-500 to-pink-500 inline-block" />
                  Cola de reproducción
                </h2>
                <Link href={`/playlist/${playlist.id}`} className="text-xs text-gray-500 hover:text-primary transition-colors">
                  Ver playlist →
                </Link>
              </div>
              <div className="flex flex-col gap-1.5 max-h-[600px] overflow-y-auto pr-1">
                {playlistLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  </div>
                ) : (
                  playbackOrderRef.current.map((vid, idx) => {
                    const pv = playlist.videos.find((v) => v.id === vid);
                    if (!pv) return null;
                    const isCurrent = vid === videoId;
                    return (
                      <button
                        key={`${pv.playlist_video_id}-${idx}`}
                        onClick={() => !(pv.is_blocked || pv.is_locally_blocked) && goToVideo(vid)}
                        disabled={pv.is_blocked || pv.is_locally_blocked}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl text-left transition-all w-full ${
                          isCurrent
                            ? 'bg-primary/10 border border-primary/25'
                            : (pv.is_blocked || pv.is_locally_blocked)
                            ? 'opacity-50 cursor-not-allowed bg-white/2 border border-white/4'
                            : 'hover:bg-white/4 border border-transparent hover:border-white/8 cursor-pointer'
                        }`}
                      >
                        <span className="w-5 text-center text-xs text-gray-600 font-mono flex-shrink-0">{idx + 1}</span>
                        <div className="relative w-16 aspect-video rounded-md overflow-hidden bg-black/30 flex-shrink-0">
                          {pv.thumbnail_key ? (
                            <Image
                              src={getThumbnailUrl(pv.thumbnail_key)}
                              alt={pv.title}
                              fill
                              className="object-cover"
                              sizes="64px"
                            />
                          ) : (
                            <div className="w-full h-full bg-white/5" />
                          )}
                          {(pv.is_blocked || pv.is_locally_blocked) && (
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                              <Ban className="w-3.5 h-3.5 text-red-400" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs font-semibold leading-snug line-clamp-2 ${isCurrent ? 'text-primary' : 'text-foreground'}`}>
                            {pv.title}
                          </p>
                          <p className="text-[10px] text-gray-600 mt-0.5">{pv.author} · {formatDuration(pv.duration_sec)}</p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : related.length > 0 && (
            <div>
              <h2 className="text-base font-bold text-foreground mb-4 flex items-center gap-2">
                <span className="w-1 h-4 rounded-full bg-gradient-to-b from-violet-500 to-pink-500 inline-block" />
                Más vídeos
              </h2>
              <div className="flex flex-col gap-4">
                {related.map((v) => (
                  <VideoCard
                    key={v.id}
                    id={v.id}
                    title={v.title}
                    author={v.author ?? 'Creador anónimo'}
                    views={formatViews(v.views ?? 0)}
                    duration={formatDuration(v.duration_sec)}
                    thumbnailUrl={
                      v.thumbnail_key
                        ? getThumbnailUrl(v.thumbnail_key)
                        : 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=640&auto=format&fit=crop'
                    }
                    category={v.category_type ?? 'other'}
                    isCached={v.cache_status === 'cached'}
                    isFavorite={!!v.is_favorite}
                    compact
                  />
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Playlist Modal */}
      <PlaylistModal
        isOpen={isPlaylistModalOpen}
        onClose={() => setIsPlaylistModalOpen(false)}
        videoId={videoId}
        videoTitle={video?.title}
      />
    </main>
  );
}

export default function WatchPage() {
  return (
    <Suspense fallback={
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full mt-16 flex items-center justify-center py-20">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </main>
    }>
      <WatchContent />
    </Suspense>
  );
}
