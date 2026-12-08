export interface User {
  id: string;
  email: string;
  tier: 'free' | 'pro' | 'business';
  videosUsedThisMonth: number;
  createdAt: string;
}

const STORAGE_KEY = 'narrator-user';

export function getCurrentUser(): User | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

export function createUser(email: string, tier: 'free' | 'pro' | 'business' = 'free'): User {
  const user: User = {
    id: 'user_' + Math.random().toString(36).slice(2, 9),
    email,
    tier,
    videosUsedThisMonth: 0,
    createdAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  }
  return user;
}

export function loginUser(email: string): User {
  // MVP: Simple email login (no password for now)
  const existing = getCurrentUser();
  if (existing && existing.email === email) {
    return existing;
  }
  return createUser(email, 'free');
}

export function logoutUser(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export function incrementVideoCount(): void {
  const user = getCurrentUser();
  if (user) {
    user.videosUsedThisMonth += 1;
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    }
  }
}

export function canGenerateVideo(user: User | null): boolean {
  if (!user) return false;
  if (user.tier === 'pro' || user.tier === 'business') return true;
  return user.videosUsedThisMonth < 5;
}

export function upgradeUser(tier: 'pro' | 'business'): void {
  const user = getCurrentUser();
  if (user) {
    user.tier = tier;
    user.videosUsedThisMonth = 0; // Reset on upgrade
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    }
  }
}
