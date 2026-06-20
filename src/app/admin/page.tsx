'use client';

import { useEffect, useState } from 'react';
import { supabase, safeGetSession } from '@/lib/supabase';
import { API_URL } from '@/lib/config';
import { useRouter } from 'next/navigation';
import {
  Shield, Search, Pencil, Trash2, Users, Film,
  ChevronRight, Loader2, X, Save, AlertTriangle
} from 'lucide-react';
import Link from 'next/link';

// ── Tipos ──────────────────────────────────────────────────────────
interface Video {
  id: string;
  title: string;
  author: string;
  category_type: string;
  privacy: string;
  views: number;
  created_at: string;
}

interface AppUser {
  id: string;
  email: string;
  username: string;
  role: 'user' | 'admin';
  created_at: string;
}

// ── Componente principal ───────────────────────────────────────────
export default function AdminPanel() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'videos' | 'users'>('videos');
  const router = useRouter();

  // Videos state
  const [videos, setVideos] = useState<Video[]>([]);
  const [videoSearch, setVideoSearch] = useState('');
  const [videosLoading, setVideosLoading] = useState(false);
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);
  const [deletingVideoId, setDeletingVideoId] = useState<string | null>(null);

  // Users state
  const [users, setUsers] = useState<AppUser[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [usersLoading, setUsersLoading] = useState(false);

  // ── Auth check ─────────────────────────────────────────────────
  useEffect(() => {
    safeGetSession().then((session) => {
      const u = session?.user;
      const isAdmin = u?.user_metadata?.role === 'admin' || u?.app_metadata?.role === 'admin';
      if (!u || !isAdmin) {
        router.push('/');
        return;
      }
      setUser(u);
      setLoading(false);
    });
  }, [router]);

  // ── Load videos ────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;
    setVideosLoading(true);

    safeGetSession().then((session) => {
      if (!session) return;
      fetch(`${API_URL}/api/admin/videos`, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      })
        .then(res => {
          if (!res.ok) throw new Error('Error al cargar vídeos');
          return res.json();
        })
        .then(data => {
          setVideos(data);
          setVideosLoading(false);
        })
        .catch(err => {
          console.error(err);
          setVideosLoading(false);
        });
    });
  }, [user]);

  // ── Load users ─────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;
    setUsersLoading(true);

    safeGetSession().then((session) => {
      if (!session) return;
      fetch(`${API_URL}/api/admin/users`, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      })
        .then(res => {
          if (!res.ok) throw new Error('Error al cargar usuarios');
          return res.json();
        })
        .then(data => {
          setUsers(data);
          setUsersLoading(false);
        })
        .catch(err => {
          console.error(err);
          setUsersLoading(false);
        });
    });
  }, [user]);

  // ── Toggle admin role ──────────────────────────────────────────
  const handleToggleRole = async (targetUser: AppUser) => {
    try {
      const session = await safeGetSession();
      if (!session) return;

      const newRole = targetUser.role === 'admin' ? 'user' : 'admin';

      const res = await fetch(`${API_URL}/api/admin/users/${targetUser.id}/role`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ role: newRole })
      });

      if (res.ok) {
        setUsers(prev => prev.map(u => u.id === targetUser.id ? { ...u, role: newRole } : u));
      } else {
        const errData = await res.json();
        alert(errData.error || 'Error al cambiar el rol');
      }
    } catch (err) {
      console.error(err);
      alert('Error de red al cambiar el rol');
    }
  };

  // ── Delete video ───────────────────────────────────────────────
  const handleDeleteVideo = async (videoId: string) => {
    try {
      const session = await safeGetSession();
      if (!session) throw new Error('No hay sesión activa');

      const res = await fetch(`${API_URL}/api/admin/videos/${videoId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });

      if (!res.ok) throw new Error('Error al eliminar vídeo');

      setVideos(prev => prev.filter(v => v.id !== videoId));
      setDeletingVideoId(null);
    } catch (err: any) {
      alert(err.message || 'Error al eliminar el vídeo');
    }
  };

  const filteredVideos = videos.filter(v =>
    v.title.toLowerCase().includes(videoSearch.toLowerCase()) ||
    v.author.toLowerCase().includes(videoSearch.toLowerCase())
  );

  const filteredUsers = users.filter(u =>
    u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.username?.toLowerCase().includes(userSearch.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">

      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center">
          <Shield className="w-6 h-6 text-yellow-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Panel de Administración</h1>
          <p className="text-gray-400 text-sm">Gestión de contenido y usuarios de Vodex</p>
        </div>
        <Link href="/profile" className="ml-auto text-sm text-gray-400 hover:text-white flex items-center gap-1 transition-colors">
          ← Volver al perfil
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total vídeos', value: videos.length.toString(), icon: Film, color: 'primary' },
          { label: 'Total usuarios', value: users.length.toString(), icon: Users, color: 'pink' },
          { label: 'Admins', value: users.filter(u => u.role === 'admin').length.toString(), icon: Shield, color: 'yellow' },
          { label: 'Vídeos públicos', value: videos.filter(v => v.privacy === 'public').length.toString(), icon: Film, color: 'green' },
        ].map((s) => (
          <div key={s.label} className="glass border border-white/10 rounded-2xl p-5">
            <p className="text-gray-400 text-sm mb-1">{s.label}</p>
            <p className="text-3xl font-bold text-foreground">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        {([['videos', Film, 'Vídeos'], ['users', Users, 'Usuarios']] as const).map(([tab, Icon, label]) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as any)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all ${
              activeTab === tab
                ? 'bg-primary text-white shadow-lg shadow-primary/20'
                : 'glass border border-white/10 text-gray-400 hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* ─── VIDEOS TAB ─────────────────────────────────────── */}
      {activeTab === 'videos' && (
        <div className="glass border border-white/10 rounded-2xl overflow-hidden">
          {/* Toolbar */}
          <div className="p-4 border-b border-white/5 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={videoSearch}
                onChange={(e) => setVideoSearch(e.target.value)}
                placeholder="Buscar por título o autor..."
                className="w-full pl-9 pr-3 py-2 bg-black/20 border border-white/10 rounded-xl text-foreground placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
              />
            </div>
          </div>

          {/* Table */}
          {videosLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : filteredVideos.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <Film className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No hay vídeos todavía</p>
              <p className="text-sm mt-1">Cuando los usuarios suban vídeos, aparecerán aquí</p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="text-xs text-gray-500 uppercase tracking-wider border-b border-white/5">
                  <th className="text-left p-4">Título</th>
                  <th className="text-left p-4 hidden md:table-cell">Autor</th>
                  <th className="text-left p-4 hidden lg:table-cell">Categoría</th>
                  <th className="text-left p-4 hidden sm:table-cell">Privacidad</th>
                  <th className="text-right p-4">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredVideos.map((video) => (
                  <tr key={video.id} className="hover:bg-white/5 transition-colors">
                    <td className="p-4 font-medium text-foreground text-sm">{video.title}</td>
                    <td className="p-4 text-gray-400 text-sm hidden md:table-cell">{video.author}</td>
                    <td className="p-4 text-sm hidden lg:table-cell">
                      <span className="px-2 py-1 rounded-md bg-primary/10 text-primary text-xs font-medium">
                        {video.category_type}
                      </span>
                    </td>
                    <td className="p-4 text-sm hidden sm:table-cell">
                      <span className={`px-2 py-1 rounded-md text-xs font-medium ${
                        video.privacy === 'public' ? 'bg-green-500/10 text-green-400' : 'bg-gray-500/10 text-gray-400'
                      }`}>
                        {video.privacy === 'public' ? 'Público' : 'Privado'}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setEditingVideo(video)}
                          className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-all"
                          title="Editar"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeletingVideoId(video.id)}
                          className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-all"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ─── USERS TAB ──────────────────────────────────────── */}
      {activeTab === 'users' && (
        <div className="glass border border-white/10 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-white/5">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Buscar por email o nombre..."
                className="w-full pl-9 pr-3 py-2 bg-black/20 border border-white/10 rounded-xl text-foreground placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
              />
            </div>
          </div>

          {usersLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No hay usuarios todavía</p>
              <p className="text-sm mt-1">Los usuarios aparecerán aquí cuando se registren</p>
              <div className="mt-6 p-4 bg-yellow-500/5 border border-yellow-500/20 rounded-xl max-w-sm mx-auto text-left">
                <p className="text-yellow-400 text-xs font-semibold mb-2 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" /> Para asignar el primer admin:
                </p>
                <p className="text-gray-400 text-xs">Ejecuta este SQL en Supabase → SQL Editor:</p>
                <code className="block mt-2 text-xs bg-black/40 p-2 rounded text-green-400 font-mono break-all">
                  UPDATE auth.users SET raw_app_meta_data = raw_app_meta_data || &apos;{'"role":"admin"'}&apos;::jsonb WHERE email = &apos;tu@email.com&apos;;
                </code>
              </div>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="text-xs text-gray-500 uppercase tracking-wider border-b border-white/5">
                  <th className="text-left p-4">Usuario</th>
                  <th className="text-left p-4 hidden md:table-cell">Email</th>
                  <th className="text-left p-4">Rol</th>
                  <th className="text-right p-4">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-white/5 transition-colors">
                    <td className="p-4 font-medium text-foreground text-sm">{u.username || '—'}</td>
                    <td className="p-4 text-gray-400 text-sm hidden md:table-cell">{u.email}</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded-md text-xs font-semibold ${
                        u.role === 'admin'
                          ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                          : 'bg-white/5 text-gray-400'
                      }`}>
                        {u.role === 'admin' ? '⭐ Admin' : 'Usuario'}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <button 
                        onClick={() => handleToggleRole(u)}
                        className="text-xs text-gray-400 hover:text-white border border-white/10 hover:border-white/20 px-3 py-1.5 rounded-lg transition-all"
                      >
                        {u.role === 'admin' ? 'Quitar admin' : 'Hacer admin'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ─── EDIT VIDEO MODAL ───────────────────────────────── */}
      {editingVideo && (
        <EditVideoModal
          video={editingVideo}
          onClose={() => setEditingVideo(null)}
          onSave={(updated) => {
            setVideos(prev => prev.map(v => v.id === updated.id ? updated : v));
            setEditingVideo(null);
          }}
        />
      )}

      {/* ─── DELETE CONFIRM MODAL ───────────────────────────── */}
      {deletingVideoId && (
        <DeleteConfirmModal
          onConfirm={() => handleDeleteVideo(deletingVideoId)}
          onCancel={() => setDeletingVideoId(null)}
        />
      )}
    </div>
  );
}

// ── Edit Video Modal ────────────────────────────────────────────────
function EditVideoModal({ video, onClose, onSave }: { video: Video; onClose: () => void; onSave: (v: Video) => void }) {
  const [title, setTitle] = useState(video.title);
  const [category, setCategory] = useState(video.category_type);
  const [privacy, setPrivacy] = useState(video.privacy);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const session = await safeGetSession();
      if (!session) throw new Error('No hay sesión activa');

      const res = await fetch(`${API_URL}/api/admin/videos/${video.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ title, category_type: category, privacy })
      });

      if (!res.ok) throw new Error('Error al guardar metadatos');

      onSave({ ...video, title, category_type: category, privacy });
    } catch (err: any) {
      alert(err.message || 'Error al actualizar el vídeo');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-card border border-white/10 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-bold text-foreground">Editar vídeo</h3>
          <button onClick={onClose}><X className="w-5 h-5 text-gray-400 hover:text-white" /></button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">Título</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2.5 bg-black/20 border border-white/10 rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">Categoría</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2.5 bg-black/20 border border-white/10 rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
            >
              {['podcast', 'just_chatting', 'gaming', 'clips', 'other'].map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">Privacidad</label>
            <select
              value={privacy}
              onChange={(e) => setPrivacy(e.target.value)}
              className="w-full px-3 py-2.5 bg-black/20 border border-white/10 rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
            >
              <option value="public">Público</option>
              <option value="private">Privado</option>
              <option value="hidden">Oculto</option>
            </select>
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 py-2.5 border border-white/10 rounded-xl text-gray-300 hover:text-white text-sm font-medium transition-all">Cancelar</button>
          <button onClick={handleSave} disabled={saving} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-primary to-pink-500 rounded-xl text-white text-sm font-semibold transition-all hover:scale-[1.02] disabled:opacity-50">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Delete Confirm Modal ────────────────────────────────────────────
function DeleteConfirmModal({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-card border border-red-500/20 rounded-2xl p-6 shadow-2xl text-center">
        <div className="w-14 h-14 rounded-2xl bg-red-500/10 flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-7 h-7 text-red-400" />
        </div>
        <h3 className="text-xl font-bold text-foreground mb-2">¿Eliminar vídeo?</h3>
        <p className="text-gray-400 text-sm mb-6">Esta acción es permanente y no se puede deshacer. El vídeo se eliminará de Telegram y de la base de datos.</p>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 py-2.5 border border-white/10 rounded-xl text-gray-300 hover:text-white text-sm font-medium transition-all">Cancelar</button>
          <button onClick={onConfirm} className="flex-1 py-2.5 bg-red-500 hover:bg-red-600 rounded-xl text-white text-sm font-semibold transition-all">Eliminar</button>
        </div>
      </div>
    </div>
  );
}
