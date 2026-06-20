'use client';

import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';

export default function AuthCallbackPage() {
  useEffect(() => {
    const handleAuth = async () => {
      // Supabase-js recoge el código de la URL y lo intercambia por una sesión
      const searchParams = window.location.search;
      await supabase.auth.exchangeCodeForSession(searchParams);

      // Si estamos en un popup, cerrarlo y la ventana padre detectará el cambio
      if (window.opener && !window.opener.closed) {
        window.close();
      } else {
        // Si no es popup (login normal), redirigir al inicio
        window.location.href = '/';
      }
    };

    handleAuth();
  }, []);

  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-foreground text-lg font-medium">Iniciando sesión...</p>
        <p className="text-gray-500 text-sm mt-1">Esta ventana se cerrará sola</p>
      </div>
    </div>
  );
}
