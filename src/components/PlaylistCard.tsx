import React from 'react';
import Link from 'next/link';
import { Heart, Play } from 'lucide-react';

interface PlaylistCardProps {
  id: string | number;
  title: string;
  ownerName?: string;
  videoCount?: number;
  coverThumbnail?: string;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
}

export const PlaylistCard: React.FC<PlaylistCardProps> = ({
  id,
  title,
  ownerName,
  videoCount,
  coverThumbnail,
  isFavorite,
  onToggleFavorite,
}) => {
  return (
    <div className="glass border border-white/10 rounded-2xl overflow-hidden shadow-sm">
      <Link href={`/playlist/${id}`}>
        <div className="relative">
          {coverThumbnail ? (
            <img
              src={coverThumbnail}
              alt={title}
              className="w-full h-48 object-cover"
            />
          ) : (
            <div className="w-full h-48 bg-gray-800 flex items-center justify-center text-gray-400">
              <Play className="w-8 h-8" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        </div>
      </Link>
      <div className="p-4">
        <h3 className="text-lg font-semibold text-foreground truncate">
          {title}
        </h3>
        {ownerName && (
          <p className="text-sm text-gray-400">by {ownerName}</p>
        )}
        {videoCount !== undefined && (
          <p className="text-sm text-gray-400 mt-1">{videoCount} videos</p>
        )}
        {onToggleFavorite && (
          <button
            onClick={onToggleFavorite}
            className={`mt-2 flex items-center gap-1 text-sm ${
              isFavorite ? 'text-pink-400' : 'text-gray-400'
            }`}
          >
            <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
            {isFavorite ? 'Guardada' : 'Guardar'}
          </button>
        )}
      </div>
    </div>
  );
};

export default PlaylistCard;
