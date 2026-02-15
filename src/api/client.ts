const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

const CHANNELS_KEY = 'taskal_channels';
const SELECTED_CHANNEL_KEY = 'taskal_selected_channel';

export interface Channel {
  id: string;
  label: string;
}

export function getChannels(): Channel[] {
  const stored = localStorage.getItem(CHANNELS_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return [];
    }
  }
  return [];
}

export function setChannels(channels: Channel[]): void {
  localStorage.setItem(CHANNELS_KEY, JSON.stringify(channels));
}

export function getSelectedChannelId(): string | null {
  return localStorage.getItem(SELECTED_CHANNEL_KEY);
}

export function setSelectedChannelId(id: string | null): void {
  if (id) {
    localStorage.setItem(SELECTED_CHANNEL_KEY, id);
  } else {
    localStorage.removeItem(SELECTED_CHANNEL_KEY);
  }
}

export function getChannelId(): string {
  const selected = getSelectedChannelId();
  if (selected) return selected;
  const channels = getChannels();
  if (channels.length > 0) {
    setSelectedChannelId(channels[0].id);
    return channels[0].id;
  }
  return 'default_channel';
}

export function getAllChannelIds(): string[] {
  const channels = getChannels();
  if (channels.length > 0) {
    return channels.map(ch => ch.id);
  }
  return ['default_channel'];
}

export function setChannelId(id: string): void {
  setSelectedChannelId(id);
}

export async function apiGet<T>(path: string, params?: Record<string, string>): Promise<T> {
  const url = new URL(`${API_BASE}${path}`, window.location.origin);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
  }
  const res = await fetch(url.toString());
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `API error: ${res.status}`);
  }
  return res.json();
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `API error: ${res.status}`);
  }
  return res.json();
}

export async function apiPut<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `API error: ${res.status}`);
  }
  return res.json();
}

export async function apiDelete<T>(path: string, params?: Record<string, string>): Promise<T> {
  const url = new URL(`${API_BASE}${path}`, window.location.origin);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
  }
  const res = await fetch(url.toString(), { method: 'DELETE' });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `API error: ${res.status}`);
  }
  return res.json();
}
