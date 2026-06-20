'use client';

import { useEffect, useState } from 'react';
import VideoCard from '@/components/VideoCard';
import { Sparkles, Loader2, PlaySquare } from 'lucide-react';
import { supabase, safeGetSession } from '@/lib/supabase';
import { API_URL } from '@/lib/config';

// Mock fallback data to keep the UI beautiful if database is empty
const MOCK_FALLBACK_VIDEOS = [
  {
    id: 'mock-1',
    title: 'Cómo crear un MVP coste 0 con Next.js y Telegram',
    author: 'Sergi Dev',
    views: '12K',
    duration: '14:20',
    thumbnailUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?q=80&w=1280&auto=format&fit=crop',
    category: 'podcast',
    isCached: true,
  },
  {
    id: 'mock-2',
    title: 'Review del Setup Definitivo 2026',
    author: 'Tech Reviews',
    views: '8.5K',
    duration: '08:45',
    thumbnailUrl: 'https://images.unsplash.com/photo-1593640408182-31c70c8268f5?q=80&w=1280&auto=format&fit=crop',
    category: 'other',
  },
  {
    id: 'mock-3',
    title: 'Viaje a las Montañas - Cinematic 4K',
    author: 'Travel World',
    views: '45K',
    duration: '22:10',
    thumbnailUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=1280&auto=format&fit=crop',
    category: 'other',
    isCached: true,
  },
  {
    id: 'mock-4',
    title: 'Música para programar - LoFi Mix',
    author: 'Chill Beats',
    views: '1M',
    duration: '2:00:00',
    thumbnailUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=1280&auto=format&fit=crop',
    category: 'other',
  },
  {
    id: 'mock-5',
    title: 'Diseño UI/UX Avanzado con Figma',
    author: 'Design Pro',
    views: '3.2K',
    duration: '45:00',
    thumbnailUrl: 'https://images.unsplash.com/photo-1561070791-2526d30994b5?q=80&w=1280&auto=format&fit=crop',
    category: 'other',
    isCached: true,
  },
  {
    id: 'mock-6',
    title: 'Gameplay Valorant - Rank Immortal',
    author: 'GamerX',
    views: '22K',
    duration: '35:15',
    thumbnailUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=1280&auto=format&fit=crop',
    category: 'gaming',
  }
];

const CATEGORIES = [
  { id: 'all', name: 'Todos' },
  { id: 'music', name: 'Música' },
  { id: 'podcast', name: 'Podcasts' },
  { id: 'just_chatting', name: 'Just Chatting' },
  { id: 'gaming', name: 'Gaming' },
  { id: 'clips', name: 'Clips' },
  { id: 'other', name: 'Otros' },
];

export default function Home() {
  const [videos, setVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  const [isUsingMock, setIsUsingMock] = useState(false);

  const fetchVideos = async () => {
    setLoading(true);
    try {
      // Intentar coger token de sesión si el usuario está logueado
      const session = await safeGetSession();
      const headers: Record<string, string> = {};
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }

      const res = await fetch(`${API_URL}/api/videos`, { headers });
      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0) {
          // Mapear los datos de la base de datos a los campos esperados por VideoCard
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
          setIsUsingMock(false);
        } else {
          // Si la base de datos está vacía, usar mock
          setVideos(MOCK_FALLBACK_VIDEOS);
          setIsUsingMock(true);
        }
      } else {
        setVideos(MOCK_FALLBACK_VIDEOS);
        setIsUsingMock(true);
      }
    } catch (error) {
      console.error('Error fetching videos from backend:', error);
      setVideos(MOCK_FALLBACK_VIDEOS);
      setIsUsingMock(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVideos();

    // Escuchar cambios de login/logout para refrescar favoritos en tiempo real
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      fetchVideos();
    });

    return () => subscription.unsubscribe();
  }, []);

  // Filtrar videos por categoría seleccionada
  const filteredVideos = videos.filter(video => {
    if (activeCategory === 'all') return true;
    return video.category === activeCategory;
  });

  return (
    <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      
      {/* Hero Section */}
      <section className="relative w-full h-[300px] md:h-[400px] rounded-3xl overflow-hidden mb-12 flex items-center p-8 md:p-16 border border-white/10 shadow-2xl">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/80 to-transparent z-10" />
        <div className="absolute inset-0 bg-black/40 z-10" />
        <img 
          src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2000&auto=format&fit=crop" 
          alt="Hero background" 
          className="absolute inset-0 w-full h-full object-cover"
        />
        
        <div className="relative z-20 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-sm font-medium text-white mb-4 shadow-lg">
            <Sparkles className="w-4 h-4 text-pink-400" />
            <span>Nueva Plataforma VOD</span>
          </div>
          <h1 className="text-4xl md:text-6xl font-extrabold text-white tracking-tight mb-4 drop-shadow-lg">
            Descubre vídeos <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-purple-400">
              sin límites.
            </span>
          </h1>
          <p className="text-lg text-gray-200 mb-8 max-w-lg drop-shadow">
            Sube, comparte y visualiza contenido en máxima calidad con nuestra arquitectura distribuida de Telegram y Cloudflare R2.
          </p>
          <button 
            onClick={() => {
              const element = document.getElementById('explore-videos');
              element?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="bg-white text-black font-semibold px-6 py-3 rounded-full hover:scale-105 transition-transform duration-300 shadow-xl shadow-white/10 cursor-pointer"
          >
            Explorar ahora
          </button>
        </div>
      </section>

      {/* Recommended Section */}
      <section id="explore-videos">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Recomendados para ti</h2>
            {isUsingMock && (
              <p className="text-xs text-gray-500 mt-1">
                💡 Mostrando demos de prueba. Las subidas reales aparecerán aquí automáticamente.
              </p>
            )}
          </div>
          
          {/* Categorías */}
          <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-thin">
            {CATEGORIES.map(cat => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                  activeCategory === cat.id
                    ? 'bg-primary text-white shadow-lg shadow-primary/20'
                    : 'bg-card border border-card-border text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
            <p className="text-gray-400 text-sm font-medium">Buscando vídeos...</p>
          </div>
        ) : filteredVideos.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10">
            {filteredVideos.map((video) => (
              <VideoCard key={video.id} {...video} />
            ))}
          </div>
        ) : (
          <div className="glass border border-white/10 rounded-3xl p-16 text-center max-w-xl mx-auto">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/5 flex items-center justify-center">
              <PlaySquare className="w-8 h-8 text-gray-500" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">No se encontraron vídeos</h3>
            <p className="text-gray-400 mb-6">Prueba a explorar otra categoría o sube tu primer contenido.</p>
          </div>
        )}
      </section>

    </main>
  );
}
