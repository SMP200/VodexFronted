export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export function getThumbnailUrl(key?: string | null): string {
  if (!key) return 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1280&auto=format&fit=crop';
  if (key.startsWith('data:image')) return key;
  return `${API_URL}/uploads/${key}`;
}
