'use client';

import Link from 'next/link';
import { Search, PlaySquare, User, Menu, LogOut, UploadCloud } from 'lucide-react';
import { useState, useEffect } from 'react';
import { supabase, safeGetSession } from '@/lib/supabase';
import AuthModal from './AuthModal';

export default function Navbar() {
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    safeGetSession().then((session) => {
      setUser(session?.user || null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <nav className="fixed top-0 w-full z-50 glass border-b border-white/5 transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          
          {/* Logo */}
          <div className="flex-shrink-0 flex items-center gap-2 cursor-pointer">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-pink-500 flex items-center justify-center shadow-lg shadow-primary/20">
              <PlaySquare className="text-white w-5 h-5" />
            </div>
            <Link href="/" className="font-bold text-xl tracking-tight text-foreground">
              Vod<span className="text-gradient">ex</span>
            </Link>
          </div>

          {/* Search Bar (Desktop) */}
          <div className="hidden md:flex flex-1 max-w-xl mx-8">
            <form 
              className="relative w-full group"
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const q = formData.get('q');
                if (q) {
                  window.location.href = `/search?q=${encodeURIComponent(q.toString())}`;
                }
              }}
            >
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400 group-focus-within:text-primary transition-colors" />
              </div>
              <input
                type="text"
                name="q"
                className="block w-full pl-10 pr-3 py-2 border border-card-border rounded-full leading-5 bg-card/50 text-foreground placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 focus:bg-card transition-all duration-300 sm:text-sm"
                placeholder="Buscar vídeos, creadores..."
              />
            </form>
          </div>

          {/* Right side navigation */}
          <div className="flex items-center gap-4">
            <button className="md:hidden text-gray-400 hover:text-white transition-colors">
              <Search className="h-5 w-5" />
            </button>
            
            <button className="hidden sm:block text-sm font-medium text-gray-300 hover:text-white transition-colors">
              Explorar
            </button>

            <div className="h-6 w-px bg-white/10 hidden sm:block mx-2"></div>

            {user ? (
              <div className="flex items-center gap-3">
                <Link
                  href="/upload"
                  className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-full border border-white/10 text-gray-300 hover:text-white hover:border-white/20 text-sm font-medium transition-all hover:scale-105"
                >
                  <UploadCloud className="w-4 h-4" />
                  Subir
                </Link>
                <Link href="/profile" className="group relative">
                  {user.user_metadata?.avatar_url ? (
                    <img
                      src={user.user_metadata.avatar_url}
                      alt="Avatar"
                      className="w-8 h-8 rounded-full object-cover border-2 border-transparent group-hover:border-primary transition-all shadow-lg"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-primary to-pink-500 flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-primary/20 group-hover:scale-110 transition-transform">
                      {user.user_metadata?.username?.charAt(0).toUpperCase() || user.email?.charAt(0).toUpperCase()}
                    </div>
                  )}
                </Link>
                <button 
                  onClick={handleLogout}
                  className="p-2 text-gray-400 hover:text-red-400 transition-colors"
                  title="Cerrar sesión"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <button 
                onClick={() => setIsAuthModalOpen(true)}
                className="flex items-center gap-2 bg-primary/10 hover:bg-primary/20 border border-primary/20 text-primary-hover px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 hover:scale-105 active:scale-95"
              >
                <User className="w-4 h-4" />
                <span>Iniciar sesión</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <AuthModal 
        isOpen={isAuthModalOpen} 
        onClose={() => setIsAuthModalOpen(false)} 
      />
    </nav>
  );
}
