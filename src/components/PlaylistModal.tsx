'use client';

import { useState, useEffect } from 'react';
import { X, Plus, ListMusic, Lock, Globe, EyeOff, Check, Loader2 } from 'lucide-react';
import { safeGetSession } from '@/lib/supabase';
import { API_URL } from '@/lib/config';

interface Playlist {
  id: string;
  title: string;
  privacy: string;
  has_video?: boolean;
}

interface PlaylistModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoId: string;
  videoTitle?: string;
}

export default function PlaylistModal({ isOpen, onClose, videoId, videoTitle }: PlaylistModalProps) {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [addedTo, setAddedTo] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPrivacy, setNewPrivacy] = useState('public');
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    fetchPlaylists();
  }, [isOpen]);

  const fetchPlaylists = async () => {
    setLoading(true);
    try {
      const session = await safeGetSession();
      if (!session) return;
      const res = await fetch(`${API_URL}/api/playlists/mine?videoId=${videoId}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setPlaylists(data);
        const alreadyAdded = data.filter((p: any) => p.has_video).map((p: any) => p.id);
        setAddedTo(new Set(alreadyAdded));
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const handleAddTo = async (playlistId: string) => {
    setAddingTo(playlistId);
    try {
      const session = await safeGetSession();
      if (!session) return;
      const res = await fetch(`${API_URL}/api/playlists/${playlistId}/videos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ videoId }),
      });
      if (res.ok) {
        setAddedTo((prev) => new Set([...prev, playlistId]));
      }
    } catch {
      // silent
    } finally {
      setAddingTo(null);
    }
  };

  const handleRemoveFrom = async (playlistId: string) => {
    setAddingTo(playlistId);
    try {
      const session = await safeGetSession();
      if (!session) return;
      const res = await fetch(`${API_URL}/api/playlists/${playlistId}/videos/by-video/${videoId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        setAddedTo((prev) => {
          const next = new Set(prev);
          next.delete(playlistId);
          return next;
        });
      }
    } catch {
      // silent
    } finally {
      setAddingTo(null);
    }
  };

  const handleCreate = async () => {
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const session = await safeGetSession();
      if (!session) return;
      const res = await fetch(`${API_URL}/api/playlists`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ title: newTitle.trim(), privacy: newPrivacy }),
      });
      if (res.ok) {
        const newPl = await res.json();
        setPlaylists((prev) => [newPl, ...prev]);
        setNewTitle('');
        setShowCreate(false);
        // Also add video to it
        await handleAddTo(newPl.id);
      }
    } catch {
      // silent
    } finally {
      setCreating(false);
    }
  };

  if (!isOpen) return null;

  const PRIVACY_ICONS: Record<string, React.ReactNode> = {
    public: <Globe className="w-3.5 h-3.5 text-green-400" />,
    unlisted: <EyeOff className="w-3.5 h-3.5 text-yellow-400" />,
    private: <Lock className="w-3.5 h-3.5 text-red-400" />,
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div
        className="relative w-full max-w-md glass border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/8">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/25 flex items-center justify-center">
              <ListMusic className="w-4.5 h-4.5 text-violet-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">Guardar en playlist</h2>
              {videoTitle && <p className="text-xs text-gray-500 truncate max-w-[220px]">{videoTitle}</p>}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Playlists list */}
        <div className="max-h-72 overflow-y-auto divide-y divide-white/5">
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : playlists.length === 0 ? (
            <div className="py-10 text-center text-gray-500 text-sm">No tienes playlists todavía</div>
          ) : (
            playlists.map((pl) => {
              const added = addedTo.has(pl.id);
              return (
                <button
                  key={pl.id}
                  onClick={() => added ? handleRemoveFrom(pl.id) : handleAddTo(pl.id)}
                  disabled={addingTo === pl.id}
                  className={`w-full flex items-center gap-3 px-5 py-3.5 text-left transition-colors ${
                    added ? 'bg-primary/5 hover:bg-red-500/10' : 'hover:bg-white/4 cursor-pointer'
                  } group/plbtn`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                    added ? 'bg-primary/20 border border-primary/30 text-primary group-hover/plbtn:bg-red-500/20 group-hover/plbtn:border-red-500/30 group-hover/plbtn:text-red-400' : 'bg-white/5 border border-white/8'
                  }`}>
                    {added ? (
                      <>
                        <Check className="w-3.5 h-3.5 group-hover/plbtn:hidden" />
                        <X className="w-3.5 h-3.5 hidden group-hover/plbtn:block" />
                      </>
                    ) : (
                      PRIVACY_ICONS[pl.privacy] ?? <Globe className="w-3.5 h-3.5 text-gray-500" />
                    )}
                  </div>
                  <span className={`flex-1 text-sm font-medium truncate transition-colors ${
                    added ? 'text-primary group-hover/plbtn:text-red-400' : 'text-foreground'
                  }`}>
                    {pl.title}
                  </span>
                  <span className="flex-shrink-0">
                    {addingTo === pl.id ? (
                      <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    ) : added ? (
                      <span className="text-xs font-semibold text-primary group-hover/plbtn:text-red-400 group-hover/plbtn:opacity-100 opacity-0 transition-opacity">
                        Eliminar
                      </span>
                    ) : (
                      <Plus className="w-4 h-4 text-gray-500 group-hover/plbtn:text-white transition-colors" />
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Create new playlist */}
        <div className="border-t border-white/8 p-4">
          {!showCreate ? (
            <button
              onClick={() => setShowCreate(true)}
              className="w-full flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-white/15 text-sm text-gray-400 hover:text-white hover:border-primary/40 hover:bg-primary/5 transition-all"
            >
              <Plus className="w-4 h-4" />
              Crear nueva playlist
            </button>
          ) : (
            <div className="space-y-3">
              <input
                autoFocus
                type="text"
                placeholder="Nombre de la playlist..."
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-foreground text-sm placeholder:text-gray-600 focus:outline-none focus:border-primary/40 focus:bg-white/8 transition-all"
              />
              <div className="flex gap-2">
                {(['public', 'unlisted', 'private'] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setNewPrivacy(p)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                      newPrivacy === p
                        ? 'bg-primary/15 border-primary/30 text-primary'
                        : 'bg-white/3 border-white/8 text-gray-500 hover:text-gray-300'
                    }`}
                  >
                    {PRIVACY_ICONS[p]} {p === 'public' ? 'Pública' : p === 'unlisted' ? 'Oculta' : 'Privada'}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowCreate(false)}
                  className="flex-1 py-2 rounded-xl bg-white/5 text-sm text-gray-400 hover:text-white transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCreate}
                  disabled={creating || !newTitle.trim()}
                  className="flex-1 py-2 rounded-xl bg-primary text-white text-sm font-semibold disabled:opacity-50 hover:bg-primary/80 transition-colors flex items-center justify-center gap-2"
                >
                  {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Crear y añadir
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
