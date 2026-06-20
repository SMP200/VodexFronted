'use client';

import { Play, Clock, Eye, Heart, ListPlus } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, safeGetSession } from '@/lib/supabase';
import { API_URL } from '@/lib/config';
import AuthModal from './AuthModal';
import PlaylistModal from './PlaylistModal';

interface VideoCardProps {
  id: string;
  title: string;
  author: string;
  views: string | number;
  duration: string;
  thumbnailUrl: string;
  category: string;
  isCached?: boolean;
  isFavorite?: boolean;
  compact?: boolean;
}

export default function VideoCard({
  id,
  title,
  author,
  views,
  duration,
  thumbnailUrl,
  category,
  isCached,
  isFavorite = false,
  compact = false,
}: VideoCardProps) {
  const router = useRouter();
  const [isFavorited, setIsFavorited] = useState(isFavorite);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isPlaylistModalOpen, setIsPlaylistModalOpen] = useState(false);

  const displayTitle = title.length > 20 ? title.substring(0, 20) + '...' : title;

  useEffect(() => {
    setIsFavorited(isFavorite);
  }, [isFavorite]);

  const handleCardClick = () => {
    router.push(`/watch/${id}`);
  };

  const handleFavoriteToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();

    try {
      const session = await safeGetSession();

      if (!session) {
        setIsAuthModalOpen(true);
        return;
      }

      const response = await fetch(`${API_URL}/api/favorites/toggle`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ videoId: id }),
      });

      if (response.ok) {
        const data = await response.json();
        setIsFavorited(data.isFavorite);
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
    }
  };

  // ── COMPACT MODE (related sidebar) ──────────────────────────────────────
  if (compact) {
    return (
      <>
        <div
          className="flex gap-3 group cursor-pointer hover:bg-white/3 p-2 rounded-xl transition-colors"
          onClick={handleCardClick}
        >
          <div className="relative w-40 flex-shrink-0 aspect-video rounded-lg overflow-hidden bg-card-border">
            <Image
              src={thumbnailUrl}
              alt={title}
              fill
              className="object-cover transition-transform duration-300 group-hover:scale-105"
              sizes="160px"
            />
            {/* Duration */}
            <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-medium flex items-center gap-0.5">
              <Clock className="w-2.5 h-2.5" />
              {duration}
            </div>
            {isCached && (
              <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-blue-500/80 text-white text-[9px] font-bold">
                FAST
              </div>
            )}
            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <div className="w-8 h-8 rounded-full bg-white/90 flex items-center justify-center">
                <Play className="w-3.5 h-3.5 text-black ml-0.5" fill="currentColor" />
              </div>
            </div>
          </div>

          <div className="flex-1 min-w-0 py-1">
            <h3 className="text-sm font-semibold text-foreground leading-snug group-hover:text-primary transition-colors break-words">
              {displayTitle}
            </h3>
            <Link 
              href={`/author/${encodeURIComponent(author)}`}
              onClick={(e) => e.stopPropagation()}
              className="text-xs text-gray-500 mt-1 truncate hover:text-primary transition-colors block"
            >
              {author}
            </Link>
            <p className="text-xs text-gray-600 mt-0.5 flex items-center gap-1">
              <Eye className="w-3 h-3" /> {views}
            </p>
          </div>
        </div>

        <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      </>
    );
  }

  return (
    <>
      <div
        className="group flex flex-col gap-3 cursor-pointer"
        onClick={handleCardClick}
      >
        {/* Thumbnail Container */}
        <div className="relative aspect-video rounded-xl overflow-hidden bg-card-border border border-white/5 shadow-lg group-hover:shadow-primary/20 transition-all duration-300">
          <Image
            src={thumbnailUrl}
            alt={title}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
          />

          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-primary/90 flex items-center justify-center transform scale-75 group-hover:scale-100 transition-all duration-300 ease-out shadow-lg shadow-primary/50">
              <Play className="w-5 h-5 text-white ml-1" fill="currentColor" />
            </div>
          </div>

          <div className="absolute top-2 right-2 flex gap-2">
            {isCached && (
              <span className="px-2 py-1 text-xs font-semibold tracking-wide bg-blue-500/80 text-white rounded-md backdrop-blur-md shadow-sm">
                FAST
              </span>
            )}
          </div>

          <button
            onClick={handleFavoriteToggle}
            className={`absolute top-2 left-2 p-2 rounded-full backdrop-blur-md border shadow-sm transition-all duration-300 hover:scale-110 active:scale-95 z-10 ${
              isFavorited
                ? 'bg-pink-500/20 border-pink-500/30 text-pink-500'
                : 'bg-black/40 border-white/10 text-gray-300 hover:text-white hover:bg-black/60'
            }`}
            title={isFavorited ? 'Quitar de favoritos' : 'Añadir a favoritos'}
          >
            <Heart className="w-4 h-4" fill={isFavorited ? 'currentColor' : 'none'} />
          </button>

          <div className="absolute bottom-2 right-2 px-2 py-1 rounded bg-black/80 backdrop-blur text-white text-xs font-medium flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {duration}
          </div>

          <button
            onClick={(e) => { e.stopPropagation(); setIsPlaylistModalOpen(true); }}
            className="absolute bottom-2 left-2 p-1.5 rounded-lg bg-black/60 backdrop-blur border border-white/10 text-gray-300 hover:text-white hover:bg-black/80 opacity-0 group-hover:opacity-100 transition-all duration-300 z-10"
            title="Añadir a playlist"
          >
            <ListPlus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex gap-3 px-1">
          <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-primary/40 to-pink-500/40 border border-white/10 flex-shrink-0" />

          <div className="flex flex-col overflow-hidden">
            <h3 className="font-semibold text-foreground text-base leading-tight group-hover:text-primary transition-colors break-words">
              {displayTitle}
            </h3>
            <Link 
              href={`/author/${encodeURIComponent(author)}`}
              onClick={(e) => e.stopPropagation()}
              className="text-sm text-gray-400 mt-1 hover:text-primary transition-colors inline-block w-fit"
            >
              {author}
            </Link>

            {category && (
              <div className="flex flex-wrap gap-1 mt-1">
                {category.split(',').map((cat) => (
                  <span
                    key={cat}
                    className="px-1.5 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] text-gray-400 font-semibold uppercase tracking-wider"
                  >
                    {cat.trim().replace('_', ' ')}
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-gray-500 mt-1.5">
              <span className="flex items-center gap-1">
                <Eye className="w-3 h-3" /> {views}
              </span>
              <span className="w-1 h-1 rounded-full bg-gray-600" />
              <span>Hace 2 días</span>
            </div>
          </div>
        </div>
      </div>

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <PlaylistModal
        isOpen={isPlaylistModalOpen}
        onClose={() => setIsPlaylistModalOpen(false)}
        videoId={id}
        videoTitle={title}
      />
    </>
  );
}
