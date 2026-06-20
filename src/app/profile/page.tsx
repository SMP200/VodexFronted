'use client';

import { useEffect, useState } from 'react';
import { supabase, safeGetSession } from '@/lib/supabase';
import { API_URL } from '@/lib/config';
import { User, Mail, Calendar, LogOut, Settings, Shield, Heart, Loader2, Play } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import EditProfileModal from '@/components/EditProfileModal';
import VideoCard from '@/components/VideoCard';
import PlaylistCard from '@/components/PlaylistCard';

export default function ProfilePage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [displayUsername, setDisplayUsername] = useState('');
  const [stats, setStats] = useState({ uploadedVideos: 0, favorites: 0, views: 0 });
  
  // States para pestañas y vídeos
  const [activeTab, setActiveTab] = useState<'my-videos' | 'my-playlists' | 'favorites' | 'playlist-favorites'>('my-videos');
  const [myVideos, setMyVideos] = useState<any[]>([]);
  const [myPlaylists, setMyPlaylists] = useState<any[]>([]);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [playlistFavorites, setPlaylistFavorites] = useState<any[]>([]);
  const [myVideosLoading, setMyVideosLoading] = useState(true);
  const [myPlaylistsLoading, setMyPlaylistsLoading] = useState(true);
  const [favoritesLoading, setFavoritesLoading] = useState(true);
  const [playlistFavoritesLoading, setPlaylistFavoritesLoading] = useState(true);
  
  const router = useRouter();

  const mapVideoData = (data: any[]) => {
    return data.map((v: any) => ({
      id: v.id,
      title: v.title,
      author: v.author || 'Creador Anónimo',
      views: v.views || 0,
      duration: v.duration_sec ? `${Math.floor(v.duration_sec / 60)}:${(v.duration_sec % 60).toString().padStart(2, '0')}` : '00:00',
      thumbnailUrl: v.thumbnail_key ? `${API_URL}/uploads/${v.thumbnail_key}` : 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1280&auto=format&fit=crop',
      category: v.category_type || 'other',
      isCached: v.cache_status === 'cached',
      isFavorite: v.is_favorite !== undefined ? v.is_favorite : true
    }));
  };

  const fetchProfileData = async (session: any) => {
    // 1. Fetch actual profile stats
    fetch(`${API_URL}/api/users/profile-stats`, {
      headers: {
        'Authorization': `Bearer ${session.access_token}`
      }
    })
      .then(res => res.json())
      .then(data => {
        if (data && !data.error) {
          setStats({
            uploadedVideos: data.uploadedVideos || 0,
            favorites: data.favorites || 0,
            views: data.views || 0
          });
        }
      })
      .catch(err => console.error('Error fetching profile stats:', err));

    // 2. Fetch my uploaded videos
    setMyVideosLoading(true);
    fetch(`${API_URL}/api/users/my-videos`, {
      headers: {
        'Authorization': `Bearer ${session.access_token}`
      }
    })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setMyVideos(mapVideoData(data));
        }
      })
      .catch(err => console.error('Error fetching my videos:', err))
      .finally(() => setMyVideosLoading(false));

    // 3. Fetch my playlists
    setMyPlaylistsLoading(true);
    fetch(`${API_URL}/api/playlists/mine`, {
      headers: {
        'Authorization': `Bearer ${session.access_token}`
      }
    })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setMyPlaylists(data);
        }
      })
      .catch(err => console.error('Error fetching my playlists:', err))
      .finally(() => setMyPlaylistsLoading(false));

    // 4. Fetch my favorite videos
    setFavoritesLoading(true);
    fetch(`${API_URL}/api/favorites`, {
      headers: {
        'Authorization': `Bearer ${session.access_token}`
      }
    })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setFavorites(mapVideoData(data));
        }
      })
      .catch(err => console.error('Error fetching favorites:', err))
      .finally(() => setFavoritesLoading(false));

    // 4. Fetch my favorite playlists
    setPlaylistFavoritesLoading(true);
    fetch(`${API_URL}/api/playlists/favorites/mine`, {
      headers: {
        'Authorization': `Bearer ${session.access_token}`
      }
    })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setPlaylistFavorites(data);
        }
      })
      .catch(err => console.error('Error fetching playlist favorites:', err))
      .finally(() => setPlaylistFavoritesLoading(false));
  };

  useEffect(() => {
    safeGetSession().then((session) => {
      if (!session) {
        router.push('/');
      } else {
        setUser(session.user);
        const name = session.user.user_metadata?.username
          || session.user.user_metadata?.full_name
          || session.user.email?.split('@')[0] || '';
        setDisplayUsername(name);

        fetchProfileData(session);
      }
      setLoading(false);
    });
  }, [router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  const isAdmin = user?.user_metadata?.role === 'admin' || user?.app_metadata?.role === 'admin';

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) return null;

  const avatarUrl = user.user_metadata?.avatar_url;
  const joinedDate = new Date(user.created_at).toLocaleDateString('es-ES', {
    year: 'numeric', month: 'long', day: 'numeric'
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-12">

      {/* Profile Header */}
      <div className="glass border border-white/10 rounded-3xl p-8 mb-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-pink-500/10 pointer-events-none" />

        <div className="relative flex flex-col sm:flex-row items-center sm:items-start gap-6">
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            {avatarUrl ? (
              <img src={avatarUrl} alt={displayUsername}
                className="w-24 h-24 rounded-2xl object-cover border-2 border-white/10 shadow-xl" />
            ) : (
              <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-primary to-pink-500 flex items-center justify-center text-white font-bold text-4xl shadow-xl shadow-primary/20">
                {displayUsername?.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="absolute -bottom-2 -right-2 w-6 h-6 bg-green-400 rounded-full border-2 border-background shadow-lg"></div>
          </div>

          {/* Info */}
          <div className="flex-1 text-center sm:text-left">
            <h1 className="text-3xl font-bold text-foreground">{displayUsername}</h1>
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-2 mt-2">
              <div className="flex items-center gap-1.5 text-gray-400 text-sm">
                <Mail className="w-4 h-4" />
                {user.email}
              </div>
              <span className="hidden sm:block text-gray-600">·</span>
              <div className="flex items-center gap-1.5 text-gray-400 text-sm">
                <Calendar className="w-4 h-4" />
                Se unió el {joinedDate}
              </div>
            </div>
            <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-3">
              {isAdmin ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 text-xs font-semibold uppercase tracking-widest">
                  <Shield className="w-3 h-3" /> Administrador
                </span>
              ) : (
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold uppercase tracking-widest">
                  Usuario
                </span>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 flex-wrap justify-center sm:justify-end">
            <button
              onClick={() => setIsEditModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 border border-white/10 rounded-xl text-gray-300 hover:text-white hover:border-white/20 transition-all text-sm font-medium"
            >
              <Settings className="w-4 h-4" />
              Editar perfil
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 border border-red-500/20 rounded-xl text-red-400 hover:bg-red-500/10 transition-all text-sm font-medium"
            >
              <LogOut className="w-4 h-4" />
              Salir
            </button>
          </div>
        </div>
      </div>

      {/* Admin Panel shortcut */}
      {isAdmin && (
        <Link href="/admin" className="group block mb-6">
          <div className="glass border border-yellow-500/20 rounded-2xl p-5 flex items-center gap-4 hover:border-yellow-500/40 transition-all">
            <div className="w-12 h-12 rounded-xl bg-yellow-500/10 flex items-center justify-center flex-shrink-0">
              <Shield className="w-6 h-6 text-yellow-400" />
            </div>
            <div>
              <p className="font-semibold text-yellow-400">Panel de Administración</p>
              <p className="text-gray-400 text-sm">Gestionar vídeos y usuarios de la plataforma</p>
            </div>
            <div className="ml-auto text-gray-500 group-hover:text-yellow-400 transition-colors text-xl">→</div>
          </div>
        </Link>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-10">
        {[
          { label: 'Vídeos subidos', value: stats.uploadedVideos.toString() },
          { label: 'Favoritos', value: stats.favorites.toString() },
          { label: 'Visualizaciones', value: stats.views.toString() },
        ].map((stat) => (
          <div key={stat.label} className="glass border border-white/10 rounded-2xl p-6 text-center">
            <div className="text-3xl font-bold text-foreground">{stat.value}</div>
            <div className="text-gray-400 text-sm mt-1">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs Bar */}
      <div className="flex gap-2 border-b border-white/10 mb-8 pb-3">
        <button
          onClick={() => setActiveTab('my-videos')}
          className={`px-5 py-2.5 rounded-xl text-sm font-bold tracking-wide transition-all cursor-pointer ${
            activeTab === 'my-videos'
              ? 'bg-primary text-white shadow-lg shadow-primary/20'
              : 'text-gray-400 hover:text-white hover:bg-white/5'
          }`}
        >
          Mis Vídeos Publicados ({stats.uploadedVideos})
        </button>
        <button
          onClick={() => setActiveTab('my-playlists')}
          className={`px-5 py-2.5 rounded-xl text-sm font-bold tracking-wide transition-all cursor-pointer ${
            activeTab === 'my-playlists'
              ? 'bg-blue-500/20 border border-blue-500/30 text-blue-400 shadow-lg shadow-blue-500/10'
              : 'text-gray-400 hover:text-white hover:bg-white/5'
          }`}
        >
          Mis Playlists ({myPlaylists.length})
        </button>
        <button
          onClick={() => setActiveTab('favorites')}
          className={`px-5 py-2.5 rounded-xl text-sm font-bold tracking-wide transition-all cursor-pointer ${
            activeTab === 'favorites'
              ? 'bg-pink-500/20 border border-pink-500/30 text-pink-400 shadow-lg shadow-pink-500/10'
              : 'text-gray-400 hover:text-white hover:bg-white/5'
          }`}
        >
          Mis Favoritos ({stats.favorites})
        </button>
        <button
          onClick={() => setActiveTab('playlist-favorites')}
          className={`px-5 py-2.5 rounded-xl text-sm font-bold tracking-wide transition-all cursor-pointer ${
            activeTab === 'playlist-favorites'
              ? 'bg-purple-500/20 border border-purple-500/30 text-purple-400 shadow-lg shadow-purple-500/10'
              : 'text-gray-400 hover:text-white hover:bg-white/5'
          }`}
        >
          Playlists Favoritas ({playlistFavorites.length})
        </button>
      </div>

      {/* Tab Contents */}
      {activeTab === 'my-videos' ? (
        myVideosLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
            <p className="text-gray-400 text-sm font-medium">Buscando tus vídeos...</p>
          </div>
        ) : myVideos.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {myVideos.map(video => (
              <VideoCard key={video.id} {...video} />
            ))}
          </div>
        ) : (
          <div className="glass border border-white/10 rounded-3xl p-16 text-center max-w-xl mx-auto">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/5 flex items-center justify-center">
              <User className="w-8 h-8 text-gray-500" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">Aún no has publicado vídeos</h3>
            <p className="text-gray-400 mb-6">Los vídeos que publiques aparecerán aquí.</p>
            <Link href="/upload" className="inline-flex items-center px-6 py-3 rounded-full bg-gradient-to-r from-primary to-pink-500 text-white font-semibold hover:scale-105 transition-transform">
              Publicar vídeo ahora
            </Link>
          </div>
        )
      ) : activeTab === 'my-playlists' ? (
        myPlaylistsLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-10 h-10 animate-spin text-blue-500 mb-4" />
            <p className="text-gray-400 text-sm font-medium">Buscando tus playlists...</p>
          </div>
        ) : myPlaylists.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {myPlaylists.map(playlist => (
              <PlaylistCard
                key={playlist.id}
                id={playlist.id}
                title={playlist.title}
                ownerName={playlist.owner_name || displayUsername}
                videoCount={playlist.video_count || 0}
                 coverThumbnail={playlist.cover_thumbnail ? `${API_URL}/uploads/${playlist.cover_thumbnail}` : undefined}
                isFavorite={false} // Since these are your own, maybe you don't care about favorite status here, or we can leave it false
                onToggleFavorite={async () => {}}
              />
            ))}
          </div>
        ) : (
          <div className="glass border border-white/10 rounded-3xl p-16 text-center max-w-xl mx-auto">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/5 flex items-center justify-center">
              <Play className="w-8 h-8 text-gray-500" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">Aún no tienes playlists</h3>
            <p className="text-gray-400 mb-6">Crea tu primera playlist desde cualquier vídeo.</p>
          </div>
        )
      ) : activeTab === 'favorites' ? (
        favoritesLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-10 h-10 animate-spin text-pink-500 mb-4" />
            <p className="text-gray-400 text-sm font-medium">Buscando favoritos...</p>
          </div>
        ) : favorites.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {favorites.map(video => (
              <VideoCard key={video.id} {...video} />
            ))}
          </div>
        ) : (
          <div className="glass border border-white/10 rounded-3xl p-16 text-center max-w-xl mx-auto">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/5 flex items-center justify-center">
              <Heart className="w-8 h-8 text-gray-500" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">Aún no tienes favoritos</h3>
            <p className="text-gray-400 mb-6">Haz clic en el corazón de los vídeos que te gusten para guardarlos aquí.</p>
            <Link href="/" className="inline-flex items-center px-6 py-3 rounded-full bg-gradient-to-r from-primary to-pink-500 text-white font-semibold hover:scale-105 transition-transform">
              Explorar vídeos
            </Link>
          </div>
        )
      ) : (
        playlistFavoritesLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-10 h-10 animate-spin text-purple-500 mb-4" />
            <p className="text-gray-400 text-sm font-medium">Buscando playlists...</p>
          </div>
        ) : playlistFavorites.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {playlistFavorites.map(playlist => (
              <PlaylistCard
                key={playlist.id}
                id={playlist.id}
                title={playlist.title}
                ownerName={playlist.owner_name}
                videoCount={playlist.video_count}
                 coverThumbnail={playlist.cover_thumbnail ? `${API_URL}/uploads/${playlist.cover_thumbnail}` : undefined}
                isFavorite={playlist.is_favorite}
                onToggleFavorite={async () => {
                  try {
                    const session = await safeGetSession();
                    if (!session) return;
                    const res = await fetch(`${API_URL}/api/playlists/${playlist.id}/favorite`, {
                      method: 'POST',
                      headers: {
                        'Authorization': `Bearer ${session.access_token}`
                      }
                    });
                    if (res.ok) {
                      const data = await res.json();
                      if (!data.isFavorite) {
                        setPlaylistFavorites(prev => prev.filter(p => p.id !== playlist.id));
                      }
                    }
                  } catch (err) {
                    console.error('Error toggling playlist favorite:', err);
                  }
                }}
              />
            ))}
          </div>
        ) : (
          <div className="glass border border-white/10 rounded-3xl p-16 text-center max-w-xl mx-auto">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/5 flex items-center justify-center">
              <Play className="w-8 h-8 text-gray-500" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">Aún no tienes playlists favoritas</h3>
            <p className="text-gray-400 mb-6">Guarda playlists públicas para tenerlas siempre a mano.</p>
            <Link href="/" className="inline-flex items-center px-6 py-3 rounded-full bg-gradient-to-r from-primary to-pink-500 text-white font-semibold hover:scale-105 transition-transform">
              Explorar playlists
            </Link>
          </div>
        )
      )}

      {/* Edit Profile Modal */}
      <EditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        currentUsername={displayUsername}
        currentAvatarUrl={user?.user_metadata?.avatar_url || ''}
        onSave={(newName, newAvatarUrl) => {
          setDisplayUsername(newName);
          if (user) {
            const updatedUser = {
              ...user,
              user_metadata: {
                ...user.user_metadata,
                username: newName,
                avatar_url: newAvatarUrl
              }
            };
            setUser(updatedUser);
          }
        }}
      />
    </div>
  );
}
