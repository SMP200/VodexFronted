'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Play, Pause, Volume2, VolumeX, Maximize, Minimize,
  SkipBack, SkipForward, Settings, Loader2, Zap, Radio, Layers,
} from 'lucide-react';
import { safeGetSession } from '@/lib/supabase';
import { API_URL } from '@/lib/config';

interface VideoPart {
  part_number: number;
  duration_sec: number;
  size_mb: number;
}

interface VideoPlayerProps {
  videoId: string;
  title?: string;
  isCached?: boolean;
  onEnded?: () => void;
  autoPlay?: boolean;
}

function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function VideoPlayer({ videoId, title, isCached, onEnded, autoPlay = true }: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const controlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Dual Video Refs for Double Buffering
  const videoRefA = useRef<HTMLVideoElement>(null);
  const videoRefB = useRef<HTMLVideoElement>(null);

  // Stream state
  const [streamType, setStreamType] = useState<'redirect' | 'proxy' | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Multi-part state
  const [parts, setParts] = useState<VideoPart[]>([]);
  const isMultiPart = parts.length > 1;
  const switchingPartRef = useRef(false);
  const preloadedPartRef = useRef<number | null>(null); // Keeps track of what is preloaded

  // Dual Player State
  const [activePlayer, setActivePlayer] = useState<'A' | 'B'>('A');
  const [streamUrlA, setStreamUrlA] = useState<string | null>(null);
  const [streamUrlB, setStreamUrlB] = useState<string | null>(null);
  const [partIndexA, setPartIndexA] = useState(0);
  const [partIndexB, setPartIndexB] = useState(0);

  // Derived active state
  const currentPartIndex = activePlayer === 'A' ? partIndexA : partIndexB;

  const getActiveVideo = useCallback(() => {
    return activePlayer === 'A' ? videoRefA.current : videoRefB.current;
  }, [activePlayer]);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [partDuration, setPartDuration] = useState(0);
  
  const initialVolume = typeof window !== 'undefined' ? parseFloat(localStorage.getItem('user_volume') || '1') : 1;
  const [volume, setVolume] = useState(initialVolume);
  
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [buffered, setBuffered] = useState(0);
  const [isBuffering, setIsBuffering] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [showSettings, setShowSettings] = useState(false);
  const [qualityLabel, setQualityLabel] = useState<string | null>(null);

  // Total duration across all parts
  const totalDuration = isMultiPart
    ? parts.reduce((sum, p) => sum + (p.duration_sec || 0), 0)
    : partDuration;

  // Offset of previous parts
  const partOffset = isMultiPart
    ? parts.slice(0, currentPartIndex).reduce((sum, p) => sum + (p.duration_sec || 0), 0)
    : 0;

  const globalCurrentTime = partOffset + currentTime;
  const progress = totalDuration > 0 ? (globalCurrentTime / totalDuration) * 100 : 0;

  const buildStreamUrl = useCallback((partNumber?: number) => {
    if (partNumber !== undefined) {
      return `${API_URL}/api/videos/${videoId}/stream?part=${partNumber}`;
    }
    return `${API_URL}/api/videos/${videoId}/stream`;
  }, [videoId]);

  // ── Fetch play URL and parts info ──
  useEffect(() => {
    if (!videoId || videoId.startsWith('mock-')) {
      setError('Este vídeo es una demo. Sube un vídeo real para reproducirlo.');
      setIsLoading(false);
      return;
    }

    const fetchPlayUrl = async () => {
      setIsLoading(true);
      setError(null);
      setPartIndexA(0);
      try {
        const res = await fetch(`${API_URL}/api/videos/${videoId}/play`);
        if (!res.ok) throw new Error('No se pudo obtener la URL de reproducción');
        const data = await res.json();

        const fetchedParts: VideoPart[] = data.parts || [];
        setParts(fetchedParts);

        if (data.type === 'redirect') {
          setStreamUrlA(data.url);
          setStreamType('redirect');
          setQualityLabel('R2 Cache');
        } else {
          if (fetchedParts.length > 1) {
            setStreamUrlA(buildStreamUrl(fetchedParts[0].part_number));
          } else {
            setStreamUrlA(`${API_URL}${data.url}`);
          }
          setStreamType('proxy');
          setQualityLabel('Stream');
        }
        
        // Restore progress
        try {
          const session = await safeGetSession();
          if (session) {
            const pres = await fetch(`${API_URL}/api/progress/${videoId}`, {
              headers: { Authorization: `Bearer ${session.access_token}` }
            });
            if (pres.ok) {
              const pdata = await pres.json();
              if (pdata.progress_sec > 0) {
                if (fetchedParts.length > 1) {
                  let accumulated = 0;
                  for (let i = 0; i < fetchedParts.length; i++) {
                    const partDur = fetchedParts[i].duration_sec || 0;
                    if (accumulated + partDur > pdata.progress_sec) {
                      if (i > 0) {
                        setPartIndexA(i);
                        setStreamUrlA(buildStreamUrl(fetchedParts[i].part_number));
                      }
                      const seekWithin = pdata.progress_sec - accumulated;
                      const waitForLoad = () => {
                        const v = videoRefA.current;
                        if (v) v.currentTime = seekWithin;
                      };
                      setTimeout(waitForLoad, 500);
                      break;
                    }
                    accumulated += partDur;
                  }
                } else if (videoRefA.current) {
                  videoRefA.current.currentTime = pdata.progress_sec;
                }
              }
            }
          }
        } catch (err) {}
        
      } catch (err) {
        setError('Error al conectar con el servidor. ¿Está el backend corriendo?');
      } finally {
        setIsLoading(false);
      }
    };

    fetchPlayUrl();
  }, [videoId, buildStreamUrl]);

  const resetControlsTimer = useCallback(() => {
    setShowControls(true);
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    if (isPlaying) {
      controlsTimerRef.current = setTimeout(() => setShowControls(false), 3000);
    }
  }, [isPlaying]);

  useEffect(() => {
    return () => {
      if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    };
  }, []);

  // ── Progress saving ──
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(async () => {
      const v = getActiveVideo();
      if (!v) return;
      const progress_sec = partOffset + v.currentTime;
      if (progress_sec <= 0) return;
      
      try {
        const session = await safeGetSession();
        if (!session) return;
        await fetch(`${API_URL}/api/progress/${videoId}`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}` 
          },
          body: JSON.stringify({ progress_sec })
        });
      } catch (e) {}
    }, 5000);
    return () => clearInterval(interval);
  }, [isPlaying, videoId, partOffset, getActiveVideo]);

  // ── Sync volume ──
  useEffect(() => {
    [videoRefA.current, videoRefB.current].forEach(v => {
      if (v) {
        v.volume = volume;
        v.muted = volume === 0 || isMuted;
        v.playbackRate = playbackRate;
      }
    });
  }, [volume, isMuted, playbackRate, streamUrlA, streamUrlB]);

  // ── Keyboard shortcuts ──
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      switch (e.code) {
        case 'Space':
        case 'KeyK':
          e.preventDefault();
          togglePlay();
          break;
        case 'ArrowRight':
          e.preventDefault();
          skip(10);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          skip(-10);
          break;
        case 'ArrowUp':
          e.preventDefault();
          adjustVolume(0.1);
          break;
        case 'ArrowDown':
          e.preventDefault();
          adjustVolume(-0.1);
          break;
        case 'KeyM':
          e.preventDefault();
          toggleMute();
          break;
        case 'KeyF':
          e.preventDefault();
          toggleFullscreen();
          break;
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isPlaying, volume, isMuted, getActiveVideo]);

  // ── Fullscreen listener ──
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // ── PRELOADING LOGIC (Double Buffering) ──
  const checkPreload = (v: HTMLVideoElement) => {
    if (!isMultiPart) return;
    
    // Check if we are near the end of the current part (e.g., 8 seconds)
    if (v.duration - v.currentTime < 8) {
      const nextIndex = currentPartIndex + 1;
      if (nextIndex < parts.length && preloadedPartRef.current !== nextIndex) {
        preloadedPartRef.current = nextIndex;
        const nextUrl = buildStreamUrl(parts[nextIndex].part_number);
        console.log(`⏳ [Double Buffer] Preloading part ${nextIndex + 1}`);
        if (activePlayer === 'A') {
          setStreamUrlB(nextUrl);
          setPartIndexB(nextIndex);
        } else {
          setStreamUrlA(nextUrl);
          setPartIndexA(nextIndex);
        }
      }
    }
  };

  // ── Video event handlers ──
  const handleTimeUpdate = (player: 'A' | 'B') => {
    if (activePlayer !== player) return; // Ignore events from inactive player
    
    const v = player === 'A' ? videoRefA.current : videoRefB.current;
    if (!v) return;
    setCurrentTime(v.currentTime);

    checkPreload(v);

    if (v.buffered.length > 0) {
      const partBuffered = (v.buffered.end(v.buffered.length - 1) / v.duration) * 100;
      if (isMultiPart) {
        const currentPartDur = parts[currentPartIndex]?.duration_sec || v.duration;
        const partFraction = currentPartDur / totalDuration;
        const globalBufferOffset = (partOffset / totalDuration) * 100;
        setBuffered(globalBufferOffset + partBuffered * partFraction);
      } else {
        setBuffered(partBuffered);
      }
    }
  };

  const handleLoadedMetadata = (player: 'A' | 'B') => {
    if (activePlayer !== player) {
      // Inactive player just loaded metadata (preloaded)
      const inactiveV = player === 'A' ? videoRefA.current : videoRefB.current;
      if (inactiveV) inactiveV.pause(); // Ensure it doesn't play automatically
      return;
    }

    const v = player === 'A' ? videoRefA.current : videoRefB.current;
    if (!v) return;
    
    // Ensure volume is synced when metadata loads (browser might reset it)
    v.volume = volume;
    v.muted = volume === 0 || isMuted;
    v.playbackRate = playbackRate;
    
    setPartDuration(v.duration);
    setIsBuffering(false);

    if (switchingPartRef.current) {
      switchingPartRef.current = false;
      v.play().catch(() => {});
      setIsPlaying(true);
      return;
    }

    if (!isMultiPart && v.currentTime > 0 && v.duration > 0 && v.currentTime >= v.duration - 5) {
      v.currentTime = 0;
      setCurrentTime(0);
      safeGetSession().then(session => {
        if (session) {
          fetch(`${API_URL}/api/progress/${videoId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
            body: JSON.stringify({ progress_sec: 0 })
          }).catch(() => {});
        }
      });
    }
  };

  const handleVideoEnded = async (player: 'A' | 'B') => {
    if (activePlayer !== player) return; // Should not happen

    if (isMultiPart && currentPartIndex < parts.length - 1) {
      const nextIndex = currentPartIndex + 1;
      console.log(`▶️ [Double Buffer] Seamless switch to part ${nextIndex + 1}`);
      
      const nextPlayer = activePlayer === 'A' ? 'B' : 'A';
      const nextV = nextPlayer === 'A' ? videoRefA.current : videoRefB.current;
      
      // Instantly switch and play
      if (nextV) {
        nextV.currentTime = 0;
        nextV.play().catch(() => {});
      }
      
      setActivePlayer(nextPlayer);
      setCurrentTime(0);
      
      // Cleanup the old player
      if (player === 'A') {
        setStreamUrlA(null);
      } else {
        setStreamUrlB(null);
      }
      return;
    }

    setIsPlaying(false);
    setShowControls(true);
    
    try {
      const session = await safeGetSession();
      if (session) {
        await fetch(`${API_URL}/api/progress/${videoId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ progress_sec: 0 })
        });
      }
    } catch (e) {}

    onEnded?.();
  };

  const handleWaiting = (player: 'A' | 'B') => {
    if (activePlayer === player) setIsBuffering(true);
  };
  const handleCanPlay = (player: 'A' | 'B') => {
    if (activePlayer === player) setIsBuffering(false);
  };

  // ── Playback controls ──
  const togglePlay = () => {
    const v = getActiveVideo();
    if (!v) return;
    if (v.paused) {
      v.play();
      setIsPlaying(true);
    } else {
      v.pause();
      setIsPlaying(false);
    }
    resetControlsTimer();
  };

  const skip = (sec: number) => {
    const v = getActiveVideo();
    if (!v) return;

    if (!isMultiPart) {
      v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + sec));
      resetControlsTimer();
      return;
    }

    const globalTarget = globalCurrentTime + sec;
    seekToGlobalTime(globalTarget);
    resetControlsTimer();
  };

  const seekToGlobalTime = (globalTarget: number) => {
    const clampedTarget = Math.max(0, Math.min(totalDuration, globalTarget));

    if (!isMultiPart) {
      const v = getActiveVideo();
      if (v) v.currentTime = clampedTarget;
      return;
    }

    let accumulated = 0;
    for (let i = 0; i < parts.length; i++) {
      const partDur = parts[i].duration_sec || 0;
      if (accumulated + partDur > clampedTarget || i === parts.length - 1) {
        const seekWithin = clampedTarget - accumulated;
        
        if (i === currentPartIndex) {
          const v = getActiveVideo();
          if (v) v.currentTime = seekWithin;
        } else {
          // Hard seek to a different part (breaks preloading flow, normal buffering applies)
          switchingPartRef.current = true;
          preloadedPartRef.current = i; // Prevent auto-preloading immediately
          
          if (activePlayer === 'A') {
            setStreamUrlA(buildStreamUrl(parts[i].part_number));
            setPartIndexA(i);
            setStreamUrlB(null); // Clear preload
          } else {
            setStreamUrlB(buildStreamUrl(parts[i].part_number));
            setPartIndexB(i);
            setStreamUrlA(null);
          }
          setCurrentTime(0);
          
          const trySeek = () => {
            const v = getActiveVideo();
            if (v && v.readyState >= 1) {
              v.currentTime = seekWithin;
            } else {
              setTimeout(trySeek, 100);
            }
          };
          setTimeout(trySeek, 200);
        }
        break;
      }
      accumulated += partDur;
    }
  };

  const adjustVolume = useCallback((delta: number) => {
    setVolume((prev) => {
      const v = Math.max(0, Math.min(1, prev + delta));
      if (v > 0) setIsMuted(false);
      localStorage.setItem('user_volume', v.toString());
      if (videoRefA.current) videoRefA.current.volume = v;
      if (videoRefB.current) videoRefB.current.volume = v;
      return v;
    });
  }, []);

  const toggleMute = () => {
    const nextMuted = !isMuted;
    if (videoRefA.current) videoRefA.current.muted = nextMuted || volume === 0;
    if (videoRefB.current) videoRefB.current.muted = nextMuted || volume === 0;
    setIsMuted(nextMuted);
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = progressRef.current?.getBoundingClientRect();
    if (!rect) return;
    const fraction = (e.clientX - rect.left) / rect.width;
    const targetGlobalTime = fraction * totalDuration;
    
    seekToGlobalTime(targetGlobalTime);
    resetControlsTimer();
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    setVolume(v);
    if (v > 0) setIsMuted(false);
    localStorage.setItem('user_volume', v.toString());
    if (videoRefA.current) videoRefA.current.volume = v;
    if (videoRefB.current) videoRefB.current.volume = v;
  };

  const changePlaybackRate = (rate: number) => {
    setPlaybackRate(rate);
    if (videoRefA.current) videoRefA.current.playbackRate = rate;
    if (videoRefB.current) videoRefB.current.playbackRate = rate;
    setShowSettings(false);
  };

  const renderVideo = (player: 'A' | 'B', streamUrl: string | null) => {
    if (!streamUrl) return null;
    const isActive = activePlayer === player;
    const ref = player === 'A' ? videoRefA : videoRefB;
    
    return (
      <video
        ref={ref}
        src={streamUrl}
        className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-0 ${isActive ? 'opacity-100 relative z-10' : 'opacity-0 z-0'}`}
        onTimeUpdate={() => handleTimeUpdate(player)}
        onLoadedMetadata={() => handleLoadedMetadata(player)}
        onWaiting={() => handleWaiting(player)}
        onCanPlay={() => handleCanPlay(player)}
        onPlay={() => { if (isActive) { setIsPlaying(true); resetControlsTimer(); } }}
        onPause={() => { if (isActive) { setIsPlaying(false); setShowControls(true); } }}
        onEnded={() => handleVideoEnded(player)}
        playsInline
        autoPlay={isActive ? autoPlay : false}
        preload={isActive ? "metadata" : "auto"}
        muted={isMuted || volume === 0}
      />
    );
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full bg-black rounded-2xl overflow-hidden group select-none"
      style={{ aspectRatio: '16/9' }}
      onMouseMove={resetControlsTimer}
      onMouseLeave={() => isPlaying && setShowControls(false)}
    >
      {(streamUrlA || streamUrlB) && !error ? (
        <div className="w-full h-full relative">
          {renderVideo('A', streamUrlA)}
          {renderVideo('B', streamUrlB)}
        </div>
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0d0d0d] to-[#1a0a2e]">
          {isLoading ? (
            <>
              <Loader2 className="w-12 h-12 text-violet-400 animate-spin mb-4" />
              <p className="text-gray-400 text-sm font-medium">Cargando vídeo…</p>
            </>
          ) : error ? (
            <div className="text-center px-8">
              <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-4">
                <Radio className="w-8 h-8 text-red-400" />
              </div>
              <p className="text-gray-300 font-semibold mb-2">Sin señal</p>
              <p className="text-gray-500 text-sm max-w-sm">{error}</p>
            </div>
          ) : null}
        </div>
      )}

      {isBuffering && !isLoading && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
          <div className="w-16 h-16 rounded-full border-4 border-white/10 border-t-violet-500 animate-spin" />
        </div>
      )}

      {(streamUrlA || streamUrlB) && !error && (
        <div
          className="absolute inset-0 flex items-center justify-center cursor-pointer z-30"
          onClick={togglePlay}
        >
          {!isPlaying && !isBuffering && (
            <div className="w-20 h-20 rounded-full bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-2xl">
              <Play className="w-9 h-9 text-white ml-1" fill="currentColor" />
            </div>
          )}
        </div>
      )}

      {(streamUrlA || streamUrlB) && !error && (
        <div
          className={`absolute inset-0 flex flex-col justify-end transition-opacity duration-300 pointer-events-none z-40 ${
            showControls ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent pointer-events-none" />

          <div className="relative z-10 flex items-center justify-between px-4 pt-4 pb-2 pointer-events-auto">
            <div className="flex items-center gap-2 min-w-0">
              {title && (
                <p className="text-white font-semibold text-sm truncate max-w-[60%] drop-shadow-lg">{title}</p>
              )}
              {isMultiPart && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide flex items-center gap-1 bg-white/10 text-gray-300 border border-white/10 flex-shrink-0">
                  <Layers className="w-2.5 h-2.5" />
                  Parte {currentPartIndex + 1}/{parts.length}
                </span>
              )}
            </div>
            {qualityLabel && (
              <span className={`px-2.5 py-1 rounded-full text-xs font-bold tracking-wide flex items-center gap-1.5 flex-shrink-0 ${
                streamType === 'redirect'
                  ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                  : 'bg-violet-500/20 text-violet-300 border border-violet-500/30'
              }`}>
                {streamType === 'redirect' ? <Zap className="w-3 h-3" /> : <Radio className="w-3 h-3" />}
                {qualityLabel}
              </span>
            )}
          </div>

          <div className="relative z-10 px-4 pb-4 pointer-events-auto">
            <div
              ref={progressRef}
              className="relative w-full h-1.5 bg-white/20 rounded-full cursor-pointer mb-3 group/progress"
              onClick={handleProgressClick}
              style={{ height: '5px' }}
            >
              <div
                className="absolute top-0 left-0 h-full bg-white/30 rounded-full"
                style={{ width: `${buffered}%` }}
              />
              <div
                className="absolute top-0 left-0 h-full bg-gradient-to-r from-violet-500 to-pink-500 rounded-full transition-all duration-75"
                style={{ width: `${progress}%` }}
              />
              {isMultiPart && parts.length > 1 && (() => {
                let acc = 0;
                return parts.slice(0, -1).map((p, i) => {
                  acc += p.duration_sec || 0;
                  const pos = (acc / totalDuration) * 100;
                  return (
                    <div
                      key={i}
                      className="absolute top-0 h-full w-[2px] bg-white/30"
                      style={{ left: `${pos}%` }}
                    />
                  );
                });
              })()}
              <div
                className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-white rounded-full shadow-lg opacity-0 group-hover/progress:opacity-100 transition-opacity"
                style={{ left: `calc(${progress}% - 7px)` }}
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => skip(-10)}
                className="text-white/80 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/10"
                title="Atrás 10s (←)"
              >
                <SkipBack className="w-5 h-5" fill="currentColor" />
              </button>

              <button
                onClick={togglePlay}
                className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition-transform shadow-lg"
                title={isPlaying ? 'Pausar (K)' : 'Reproducir (K)'}
              >
                {isPlaying
                  ? <Pause className="w-5 h-5" fill="currentColor" />
                  : <Play className="w-5 h-5 ml-0.5" fill="currentColor" />
                }
              </button>

              <button
                onClick={() => skip(10)}
                className="text-white/80 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/10"
                title="Adelante 10s (→)"
              >
                <SkipForward className="w-5 h-5" fill="currentColor" />
              </button>

              <div className="flex items-center gap-2 group/vol">
                <button
                  onClick={toggleMute}
                  className="text-white/80 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/10"
                  title="Silenciar (M)"
                >
                  {isMuted || volume === 0
                    ? <VolumeX className="w-5 h-5" />
                    : <Volume2 className="w-5 h-5" />
                  }
                </button>
                <div className="w-0 overflow-hidden group-hover/vol:w-20 transition-all duration-300 ease-in-out">
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={handleVolumeChange}
                    className="w-20 h-1 accent-violet-400 cursor-pointer"
                    title="Volumen (↑↓)"
                  />
                </div>
              </div>

              <span className="text-white/70 text-xs font-mono tabular-nums ml-1">
                {formatTime(globalCurrentTime)}
                <span className="text-white/40 mx-1">/</span>
                {formatTime(totalDuration)}
              </span>

              <div className="flex-1" />

              <div className="relative">
                <button
                  onClick={() => setShowSettings(v => !v)}
                  className="text-white/80 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/10 flex items-center gap-1"
                  title="Ajustes"
                >
                  <Settings className="w-4 h-4" />
                  {playbackRate !== 1 && (
                    <span className="text-xs font-bold text-violet-300">{playbackRate}x</span>
                  )}
                </button>

                {showSettings && (
                  <div className="absolute bottom-10 right-0 bg-[#111111]/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl py-2 min-w-[140px] z-50">
                    <p className="text-gray-500 text-[10px] font-semibold uppercase tracking-widest px-3 pb-1">
                      Velocidad
                    </p>
                    {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(rate => (
                      <button
                        key={rate}
                        onClick={() => changePlaybackRate(rate)}
                        className={`w-full text-left px-3 py-1.5 text-sm transition-colors hover:bg-white/5 ${
                          playbackRate === rate ? 'text-violet-400 font-bold' : 'text-gray-300'
                        }`}
                      >
                        {rate === 1 ? 'Normal' : `${rate}x`}
                        {playbackRate === rate && <span className="float-right text-violet-400">✓</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                onClick={toggleFullscreen}
                className="text-white/80 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/10"
                title="Pantalla completa (F)"
              >
                {isFullscreen
                  ? <Minimize className="w-5 h-5" />
                  : <Maximize className="w-5 h-5" />
                }
              </button>
            </div>
          </div>
        </div>
      )}

      {(streamUrlA || streamUrlB) && !error && !isPlaying && showControls && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 pointer-events-none z-50">
          <div className="flex gap-2 opacity-50">
            {[
              { key: 'K', label: 'Play' },
              { key: '←→', label: '10s' },
              { key: 'M', label: 'Mute' },
              { key: 'F', label: 'Full' },
            ].map(({ key, label }) => (
              <div key={key} className="flex flex-col items-center gap-0.5">
                <kbd className="px-2 py-0.5 bg-white/10 border border-white/20 rounded text-white text-[10px] font-mono">
                  {key}
                </kbd>
                <span className="text-white/40 text-[9px]">{label}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
