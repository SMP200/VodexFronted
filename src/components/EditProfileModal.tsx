'use client';

import { useState, useEffect } from 'react';
import { supabase, safeGetSession } from '@/lib/supabase';
import { API_URL } from '@/lib/config';
import { X, Loader2, User, Save, Camera } from 'lucide-react';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUsername: string;
  currentAvatarUrl: string;
  onSave: (newUsername: string, newAvatarUrl: string) => void;
}

export default function EditProfileModal({ 
  isOpen, 
  onClose, 
  currentUsername, 
  currentAvatarUrl, 
  onSave 
}: EditProfileModalProps) {
  const [username, setUsername] = useState(currentUsername);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setUsername(currentUsername);
      setAvatarFile(null);
      setAvatarPreview(null);
      setError(null);
      setSuccess(false);
    }
  }, [isOpen, currentUsername]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!['image/jpeg', 'image/png'].includes(file.type)) {
        setError('Solo se permiten imágenes en formato PNG o JPG');
        return;
      }
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
      setError(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      setError('El nombre de usuario no puede estar vacío');
      return;
    }
    if (username.trim().length < 3) {
      setError('El nombre de usuario debe tener al menos 3 caracteres');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('username', username.trim());
      if (avatarFile) {
        formData.append('avatar', avatarFile);
      }

      const session = await safeGetSession();
      if (!session) {
        throw new Error('Usuario no autenticado en el cliente.');
      }

      const res = await fetch(`${API_URL}/api/users/update-profile`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        },
        body: formData
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Error al actualizar el perfil.');
      }

      const data = await res.json();

      await supabase.auth.updateUser({
        data: { 
          username: username.trim(),
          avatar_url: data.avatarUrl
        }
      });

      setSuccess(true);
      onSave(username.trim(), data.avatarUrl);
      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Error al guardar los cambios');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-card border border-white/10 rounded-2xl shadow-2xl p-8">
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors">
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-2xl font-bold text-foreground mb-1">Editar perfil</h2>
        <p className="text-gray-400 text-sm mb-6">Actualiza tu información pública</p>

        {error && (
          <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg text-sm mb-4">
            {error}
          </div>
        )}
        {success && (
          <div className="bg-green-500/10 border border-green-500/50 text-green-400 p-3 rounded-lg text-sm mb-4 text-center">
            Perfil actualizado correctamente
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          
          <div className="flex flex-col items-center justify-center mb-6">
            <div 
              onClick={() => document.getElementById('avatar-input')?.click()}
              className="relative w-24 h-24 rounded-2xl overflow-hidden cursor-pointer group border-2 border-white/10 shadow-lg hover:border-primary/50 transition-all"
            >
              {avatarPreview ? (
                <img src={avatarPreview} alt="Preview" className="w-full h-full object-cover" />
              ) : currentAvatarUrl ? (
                <img src={currentAvatarUrl} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-primary to-pink-500 flex items-center justify-center text-white font-bold text-3xl">
                  {username?.charAt(0).toUpperCase() || 'U'}
                </div>
              )}
              
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Camera className="w-6 h-6 text-white" />
              </div>
            </div>
            
            <input 
              id="avatar-input" 
              type="file" 
              accept="image/png, image/jpeg" 
              onChange={handleFileChange} 
              className="hidden" 
            />
            
            <button 
              type="button"
              onClick={() => document.getElementById('avatar-input')?.click()}
              className="text-xs text-gray-400 hover:text-primary mt-2 transition-colors font-semibold"
            >
              Cambiar foto de perfil
            </button>
            <p className="text-[10px] text-gray-500 mt-1">Solo PNG o JPG</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Nombre de usuario</label>
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <User className="h-5 w-5 text-gray-400 group-focus-within:text-primary transition-colors" />
              </div>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="block w-full pl-10 pr-3 py-3 border border-white/10 rounded-xl bg-black/20 text-foreground placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                placeholder="Tu nombre de usuario"
                maxLength={30}
              />
            </div>
            <p className="text-xs text-gray-500 mt-1">{username.length}/30 caracteres</p>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 border border-white/10 rounded-xl text-gray-300 hover:text-white hover:border-white/20 transition-all text-sm font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || (username === currentUsername && !avatarFile)}
              className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-primary to-pink-500 text-white font-semibold text-sm disabled:opacity-50 hover:scale-[1.02] active:scale-[0.98] transition-all"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Guardar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
