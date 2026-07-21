'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { safeGetSession } from '@/lib/supabase';
import { API_URL, getThumbnailUrl } from '@/lib/config';
import {
  ChevronLeft, ListMusic, Globe, EyeOff, Lock, Play, Shuffle,
  GripVertical, Ban, Unlock, Trash2, Loader2, Edit2, Check, X,
  Clock, Eye, Music2, Heart,
} from 'lucide-react';

interface PlaylistVideo {
  playlist_video_id: string;
  position: number;
  is_blocked: boolean;
  is_locally_blocked?: boolean;
  added_at: string;
  id: string; // video id
  title: string;
  author: string;
  duration_sec?: number;
  thumbnail_key?: string;
  category_type?: string;
  views: number;
}

interface Playlist {
  id: string;
  owner_id: string;
  title: string;
  privacy: string;
  owner_name: string;
  created_at: string;
  videos: PlaylistVideo[];
}

function formatDuration(sec?: number) {
  if (!sec) return '0:00';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatViews(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

const PRIVACY_META: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  public: { label: 'Pública', icon: <Globe className="w-3.5 h-3.5" />, color: 'text-green-400 bg-green-400/10 border-green-400/20' },
  unlisted: { label: 'Oculta', icon: <EyeOff className="w-3.5 h-3.5" />, color: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20' },
  private: { label: 'Privada', icon: <Lock className="w-3.5 h-3.5" />, color: 'text-red-400 bg-red-400/10 border-red-400/20' },
};

export default function PlaylistPage() {
  const params = useParams();
  const router = useRouter();
  const playlistId = params?.id as string;

  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [savingTitle, setSavingTitle] = useState(false);
  const [togglingBlock, setTogglingBlock] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [isFavorited, setIsFavorited] = useState(false);
  const [togglingFavorite, setTogglingFavorite] = useState(false);

  useEffect(() => {
    if (!playlistId) return;
    fetchPlaylist();
  }, [playlistId]);

  const fetchPlaylist = async () => {
    setLoading(true);
    setError(null);
    try {
      const session = await safeGetSession();
      const headers: Record<string, string> = {};
      if (session?.access_token) headers['Authorization'] = `Bearer ${session.access_token}`;

      const res = await fetch(`${API_URL}/api/playlists/${playlistId}`, { headers });
      if (!res.ok) throw new Error(res.status === 404 ? 'Playlist no encontrada' : 'Error al cargar la playlist');
      const data: Playlist = await res.json();
      setPlaylist(data);

      if (session) {
        const userRes = await fetch(`${API_URL}/api/users/me`, { headers });
        if (userRes.ok) {
          const me = await userRes.json();
          setIsOwner(me.id === data.owner_id);
        }
        // Check if it's favorited by checking the favorites list
        const favRes = await fetch(`${API_URL}/api/playlists/favorites/mine`, { headers });
        if (favRes.ok) {
          const favList = await favRes.json();
          setIsFavorited(favList.some((pl: any) => pl.id === data.id));
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleBlock = async (pvId: string, currentBlocked: boolean) => {
    setTogglingBlock(pvId);
    try {
      const session = await safeGetSession();
      if (!session) return;
      
      if (isOwner) {
        const res = await fetch(`${API_URL}/api/playlists/${playlistId}/videos/${pvId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ is_blocked: !currentBlocked }),
        });
        if (res.ok) {
          setPlaylist((prev) => prev ? {
            ...prev,
            videos: prev.videos.map((v) => v.playlist_video_id === pvId ? { ...v, is_blocked: !currentBlocked } : v),
          } : prev);
        }
      } else {
        const res = await fetch(`${API_URL}/api/playlists/${playlistId}/videos/${pvId}/toggle-local-block`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setPlaylist((prev) => prev ? {
            ...prev,
            videos: prev.videos.map((v) => v.playlist_video_id === pvId ? { ...v, is_locally_blocked: data.is_locally_blocked } : v),
          } : prev);
        }
      }
    } catch { /* silent */ }
    finally { setTogglingBlock(null); }
  };

  const handleRemove = async (pvId: string) => {
    setDeletingId(pvId);
    try {
      const session = await safeGetSession();
      if (!session) return;
      const res = await fetch(`${API_URL}/api/playlists/${playlistId}/videos/${pvId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        setPlaylist((prev) => prev ? {
          ...prev,
          videos: prev.videos.filter((v) => v.playlist_video_id !== pvId).map((v, i) => ({ ...v, position: i })),
        } : prev);
      }
    } catch { /* silent */ }
    finally { setDeletingId(null); }
  };

  const handleSaveTitle = async () => {
    if (!newTitle.trim() || !playlist) return;
    setSavingTitle(true);
    try {
      const session = await safeGetSession();
      if (!session) return;
      const res = await fetch(`${API_URL}/api/playlists/${playlistId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ title: newTitle.trim() }),
      });
      if (res.ok) {
        const updated = await res.json();
        setPlaylist((prev) => prev ? { ...prev, title: updated.title } : prev);
        setEditingTitle(false);
      }
    } catch { /* silent */ }
    finally { setSavingTitle(false); }
  };

  const handleChangePrivacy = async (privacy: string) => {
    if (!playlist) return;
    try {
      const session = await safeGetSession();
      if (!session) return;
      const res = await fetch(`${API_URL}/api/playlists/${playlistId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ privacy }),
      });
      if (res.ok) {
        setPlaylist((prev) => prev ? { ...prev, privacy } : prev);
      }
    } catch { /* silent */ }
  };

  // Drag and drop reorder
  const handleDrop = async (targetPvId: string) => {
    if (!dragging || dragging === targetPvId || !playlist) return;
    const videos = [...playlist.videos];
    const fromIdx = videos.findIndex((v) => v.playlist_video_id === dragging);
    const toIdx = videos.findIndex((v) => v.playlist_video_id === targetPvId);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = videos.splice(fromIdx, 1);
    videos.splice(toIdx, 0, moved);
    const reordered = videos.map((v, i) => ({ ...v, position: i }));
    setPlaylist((prev) => prev ? { ...prev, videos: reordered } : prev);
    setDragging(null);
    setDragOver(null);

    // Persist
    try {
      const session = await safeGetSession();
      if (!session) return;
      for (const v of reordered) {
        await fetch(`${API_URL}/api/playlists/${playlistId}/videos/${v.playlist_video_id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ position: v.position }),
        });
      }
    } catch { /* silent */ }
  };

  const handleToggleFavorite = async () => {
    setTogglingFavorite(true);
    try {
      const session = await safeGetSession();
      if (!session) return;
      const res = await fetch(`${API_URL}/api/playlists/${playlistId}/favorite`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setIsFavorited(data.isFavorite);
      }
    } catch { /* silent */ }
    finally { setTogglingFavorite(false); }
  };

  // Play all (non-blocked) in order
  const handlePlayAll = (shuffle = false) => {
    const nonBlocked = playlist?.videos.filter((v) => !v.is_blocked && !v.is_locally_blocked) ?? [];
    if (!nonBlocked.length) return;
    const first = shuffle
      ? nonBlocked[Math.floor(Math.random() * nonBlocked.length)]
      : nonBlocked[0];
    router.push(`/watch/${first.id}?list=${playlistId}&shuffle=${shuffle}`);
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-32">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !playlist) {
    return (
      <div className="flex-1 flex items-center justify-center py-32">
        <div className="text-center">
          <ListMusic className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <p className="text-gray-400">{error ?? 'Playlist no encontrada'}</p>
          <button onClick={() => router.back()} className="mt-4 px-5 py-2 rounded-full bg-primary text-white text-sm font-semibold">
            Volver
          </button>
        </div>
      </div>
    );
  }

  const privacyInfo = PRIVACY_META[playlist.privacy] ?? PRIVACY_META.public;
  const totalDuration = playlist.videos.reduce((acc, v) => acc + (v.duration_sec ?? 0), 0);
  const activeVideos = playlist.videos.filter((v) => !v.is_blocked && !v.is_locally_blocked);

  return (
    <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      {/* Back */}
      <button
        onClick={() => router.back()}
        className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-sm font-medium mb-6 group"
      >
        <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
        Volver
      </button>

      {/* Playlist Header */}
      <div className="flex flex-col md:flex-row gap-6 mb-8">
        {/* Cover */}
        <div className="w-full md:w-52 h-40 md:h-40 rounded-2xl overflow-hidden bg-gradient-to-br from-violet-600/30 to-pink-600/30 border border-white/10 flex items-center justify-center flex-shrink-0 relative">
          {playlist.videos[0]?.thumbnail_key ? (
            <Image
              src={getThumbnailUrl(playlist.videos[0].thumbnail_key)}
              alt="Playlist cover"
              fill
              className="object-cover"
              sizes="208px"
            />
          ) : (
            <Music2 className="w-16 h-16 text-violet-400/50" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute bottom-3 left-3 text-white text-xs font-bold opacity-80">
            {playlist.videos.length} vídeos
          </div>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          <div>
            {/* Title */}
            <div className="flex items-center gap-2 mb-2">
              {editingTitle ? (
                <div className="flex items-center gap-2 flex-1">
                  <input
                    autoFocus
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSaveTitle()}
                    className="flex-1 bg-white/5 border border-white/15 rounded-lg px-3 py-1.5 text-xl font-bold text-foreground focus:outline-none focus:border-primary/40"
                  />
                  <button onClick={handleSaveTitle} disabled={savingTitle} className="p-1.5 rounded-lg bg-primary/20 text-primary hover:bg-primary/30">
                    {savingTitle ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  </button>
                  <button onClick={() => setEditingTitle(false)} className="p-1.5 rounded-lg hover:bg-white/5 text-gray-400">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <>
                  <h1 className="text-2xl md:text-3xl font-extrabold text-foreground leading-tight">{playlist.title}</h1>
                  {isOwner && (
                    <button
                      onClick={() => { setNewTitle(playlist.title); setEditingTitle(true); }}
                      className="p-1.5 rounded-lg hover:bg-white/5 text-gray-500 hover:text-white transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}
            </div>

            <p className="text-gray-400 text-sm">
              Por <span className="text-gray-300 font-medium">{playlist.owner_name ?? 'Usuario'}</span>
              {' · '}{activeVideos.length} vídeos activos
              {' · '}{formatDuration(totalDuration)}
            </p>

            {/* Privacy pill + selector */}
            <div className="flex items-center gap-2 mt-3">
              {isOwner ? (
                <div className="flex gap-1.5">
                  {(['public', 'unlisted', 'private'] as const).map((p) => {
                    const meta = PRIVACY_META[p];
                    return (
                      <button
                        key={p}
                        onClick={() => handleChangePrivacy(p)}
                        className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                          playlist.privacy === p
                            ? meta.color
                            : 'bg-white/4 border-white/8 text-gray-500 hover:text-gray-300'
                        }`}
                      >
                        {meta.icon} {meta.label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${privacyInfo.color}`}>
                  {privacyInfo.icon} {privacyInfo.label}
                </span>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 mt-4 flex-wrap">
            <button
              onClick={() => handlePlayAll(false)}
              disabled={activeVideos.length === 0}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-white font-semibold text-sm hover:bg-primary/80 transition-colors disabled:opacity-40"
            >
              <Play className="w-4 h-4" fill="currentColor" />
              Reproducir todo
            </button>
            <button
              onClick={() => handlePlayAll(true)}
              disabled={activeVideos.length === 0}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/8 border border-white/10 text-gray-300 font-semibold text-sm hover:bg-white/12 transition-colors disabled:opacity-40"
            >
              <Shuffle className="w-4 h-4" />
              Aleatorio
            </button>
            {/* Favorite playlist button */}
            {!isOwner && (
              <button
                onClick={handleToggleFavorite}
                disabled={togglingFavorite}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold text-sm transition-all hover:scale-105 active:scale-95 ${
                  isFavorited
                    ? 'bg-pink-500/20 text-pink-400 border border-pink-500/30 hover:bg-pink-500/30'
                    : 'bg-white/5 text-gray-300 border border-white/10 hover:bg-white/10 hover:text-white'
                }`}
              >
                {togglingFavorite
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : <Heart className="w-4 h-4" fill={isFavorited ? 'currentColor' : 'none'} />}
                {isFavorited ? 'Guardada' : 'Guardar playlist'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Video list */}
      <div className="space-y-2">
        {playlist.videos.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <ListMusic className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p>Esta playlist está vacía. Añade vídeos desde cualquier tarjeta.</p>
          </div>
        ) : (
          playlist.videos.map((v, idx) => (
            <div
              key={v.playlist_video_id}
              draggable={isOwner}
              onDragStart={() => setDragging(v.playlist_video_id)}
              onDragEnd={() => { setDragging(null); setDragOver(null); }}
              onDragOver={(e) => { e.preventDefault(); setDragOver(v.playlist_video_id); }}
              onDrop={() => handleDrop(v.playlist_video_id)}
              className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                (v.is_blocked || v.is_locally_blocked)
                  ? 'bg-white/2 border-white/5 opacity-60'
                  : 'bg-white/4 border-white/8 hover:bg-white/6'
              } ${dragOver === v.playlist_video_id ? 'border-primary/40 bg-primary/5' : ''} ${
                dragging === v.playlist_video_id ? 'opacity-40' : ''
              }`}
            >
              {/* Drag handle */}
              {isOwner && (
                <div className="cursor-grab active:cursor-grabbing text-gray-600 hover:text-gray-400 flex-shrink-0">
                  <GripVertical className="w-4 h-4" />
                </div>
              )}

              {/* Position */}
              <span className="w-6 text-center text-xs text-gray-600 font-mono flex-shrink-0">{idx + 1}</span>

              {/* Thumbnail */}
              <Link
                href={(v.is_blocked || v.is_locally_blocked) ? '#' : `/watch/${v.id}?list=${playlistId}`}
                className={`relative w-24 aspect-video rounded-lg overflow-hidden bg-black/30 flex-shrink-0 group ${(v.is_blocked || v.is_locally_blocked) ? 'pointer-events-none' : ''}`}
              >
                {v.thumbnail_key ? (
                  <Image
                    src={getThumbnailUrl(v.thumbnail_key)}
                    alt={v.title}
                    fill
                    className="object-cover"
                    sizes="96px"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-white/5">
                    <Music2 className="w-5 h-5 text-gray-600" />
                  </div>
                )}
                {!(v.is_blocked || v.is_locally_blocked) && (
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Play className="w-4 h-4 text-white" fill="currentColor" />
                  </div>
                )}
                {(v.is_blocked || v.is_locally_blocked) && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <Ban className="w-5 h-5 text-red-400" />
                  </div>
                )}
                <div className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/80 text-white text-[9px] font-medium">
                  {formatDuration(v.duration_sec)}
                </div>
              </Link>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <Link
                  href={(v.is_blocked || v.is_locally_blocked) ? '#' : `/watch/${v.id}?list=${playlistId}`}
                  className={`font-semibold text-sm leading-snug ${(v.is_blocked || v.is_locally_blocked) ? 'text-gray-600 pointer-events-none' : 'text-foreground hover:text-primary transition-colors'} line-clamp-2`}
                >
                  {v.title}
                </Link>
                <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                  <span>{v.author}</span>
                  <span>·</span>
                  <span className="flex items-center gap-0.5"><Eye className="w-3 h-3" /> {formatViews(v.views)}</span>
                  {(v.is_blocked || v.is_locally_blocked) && (
                    <span className="px-1.5 py-0.5 rounded bg-red-500/10 border border-red-500/20 text-red-400 text-[10px] font-semibold">BLOQUEADO</span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  onClick={() => handleToggleBlock(v.playlist_video_id, isOwner ? v.is_blocked : !!v.is_locally_blocked)}
                  disabled={togglingBlock === v.playlist_video_id || (!isOwner && v.is_blocked)}
                  title={(isOwner ? v.is_blocked : v.is_locally_blocked) ? 'Desbloquear' : 'Bloquear'}
                  className={`p-2 rounded-lg transition-all hover:scale-105 ${
                    (isOwner ? v.is_blocked : v.is_locally_blocked)
                      ? 'bg-green-500/10 border border-green-500/20 text-green-400 hover:bg-green-500/20'
                      : 'bg-white/5 border border-white/8 text-gray-500 hover:text-orange-400 hover:border-orange-400/20 hover:bg-orange-400/5'
                  }`}
                >
                  {togglingBlock === v.playlist_video_id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (isOwner ? v.is_blocked : v.is_locally_blocked) ? (
                    <Unlock className="w-3.5 h-3.5" />
                  ) : (
                    <Ban className="w-3.5 h-3.5" />
                  )}
                </button>
                {isOwner && (
                  <button
                    onClick={() => handleRemove(v.playlist_video_id)}
                    disabled={deletingId === v.playlist_video_id}
                    title="Eliminar de la playlist"
                    className="p-2 rounded-lg bg-white/5 border border-white/8 text-gray-500 hover:text-red-400 hover:border-red-400/20 hover:bg-red-400/5 transition-all hover:scale-105"
                  >
                    {deletingId === v.playlist_video_id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </main>
  );
}
