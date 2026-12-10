import type { CreatePostInput, FeedPost, StepStatus } from '../types';

const OFFLINE_FEED_KEY = 'relay_offline_feed_v1';
const PENDING_SYNC_KEY = 'relay_pending_sync_v1';
const API_TOKEN_KEY = 'relay_api_token';

/** Thrown when the Relay API rejects a request due to missing or invalid `RELAY_API_KEY`. */
export class UnauthorizedError extends Error {
  constructor(message = 'Unauthorized') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

/** Reads the persisted API token from `localStorage`, if available. */
export function getStoredApiToken(): string {
  try {
    return localStorage.getItem(API_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

/** Saves or clears the API token in `localStorage`. */
export function setStoredApiToken(token: string) {
  try {
    if (token.trim()) {
      localStorage.setItem(API_TOKEN_KEY, token.trim());
    } else {
      localStorage.removeItem(API_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

/** Reads cached feed posts from `localStorage` for offline fallback. */
export function readOfflinePosts(): FeedPost[] {
  try {
    const raw = localStorage.getItem(OFFLINE_FEED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Persists feed posts to `localStorage`, trimming if storage quota is exceeded. */
export function writeOfflinePosts(posts: FeedPost[]) {
  try {
    localStorage.setItem(OFFLINE_FEED_KEY, JSON.stringify(posts.slice(0, 500)));
  } catch {
    try {
      localStorage.setItem(OFFLINE_FEED_KEY, JSON.stringify(posts.slice(0, 100)));
    } catch {
      // ignore if still over quota
    }
  }
}

export function readPendingSyncIds(): string[] {
  try {
    const raw = localStorage.getItem(PENDING_SYNC_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePendingSyncIds(ids: string[]) {
  try {
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

function normalizeOfflineSlug(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

function authHeaders(): Record<string, string> {
  const token = getStoredApiToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (res.status === 401) {
    throw new UnauthorizedError();
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchPosts(): Promise<{ posts: FeedPost[]; offline: boolean }> {
  try {
    const res = await fetch('/api/posts', { headers: authHeaders() });
    const data = await handleResponse<{ posts: FeedPost[] }>(res);
    writeOfflinePosts(data.posts);
    return { posts: data.posts, offline: false };
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err;
    return { posts: readOfflinePosts(), offline: true };
  }
}

export async function createPost(
  input: CreatePostInput
): Promise<{ post: FeedPost; offline: boolean }> {
  try {
    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(input),
    });
    const data = await handleResponse<{ post: FeedPost }>(res);
    const cached = readOfflinePosts();
    writeOfflinePosts([data.post, ...cached.filter((p) => p.id !== data.post.id)]);
    return { post: data.post, offline: false };
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err;
    const now = new Date().toISOString();
    const channel = normalizeOfflineSlug(input.channel, 'general');
    const localPost: FeedPost = {
      id: `local-${crypto.randomUUID()}`,
      schema: input.schema ?? 1,
      task_id: normalizeOfflineSlug(input.task_id, channel),
      agent: input.agent || 'Relay User',
      channel,
      role: input.role || 'coder',
      step: input.step ?? 1,
      phase: input.phase ?? 'finish',
      parent_step: input.parent_step ?? null,
      status: input.status ?? 'note',
      milestone: Boolean(input.milestone),
      closeout: Boolean(input.closeout),
      text: input.text,
      metrics: input.metrics,
      pinned: false,
      starred: false,
      archived: false,
      created_at: input.created_at || now,
      received_at: now,
      idempotency_key: input.idempotency_key || `local:${crypto.randomUUID()}`,
    };
    const cached = readOfflinePosts();
    writeOfflinePosts([localPost, ...cached]);
    writePendingSyncIds([...readPendingSyncIds(), localPost.id]);
    return { post: localPost, offline: true };
  }
}

export async function updatePost(
  id: string,
  patch: Partial<Pick<FeedPost, 'pinned' | 'starred' | 'archived' | 'milestone' | 'text' | 'status'>>
): Promise<{ post: FeedPost | null; offline: boolean }> {
  try {
    const res = await fetch(`/api/posts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(patch),
    });
    const data = await handleResponse<{ post: FeedPost }>(res);
    return { post: data.post, offline: false };
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err;
    const cached = readOfflinePosts();
    let updated: FeedPost | null = null;
    const next = cached.map((p) => {
      if (p.id !== id) return p;
      updated = { ...p, ...patch } as FeedPost;
      return updated;
    });
    writeOfflinePosts(next);
    return { post: updated, offline: true };
  }
}

export async function bulkUpdatePosts(
  ids: string[],
  patch: Partial<Pick<FeedPost, 'pinned' | 'starred' | 'archived' | 'milestone'>>
): Promise<{ posts: FeedPost[]; offline: boolean }> {
  try {
    const res = await fetch('/api/posts/bulk', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ ids, patch }),
    });
    const data = await handleResponse<{ posts: FeedPost[] }>(res);
    return { posts: data.posts, offline: false };
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err;
    const idSet = new Set(ids);
    const updated: FeedPost[] = [];
    const next = readOfflinePosts().map((p) => {
      if (!idSet.has(p.id)) return p;
      const merged = { ...p, ...patch };
      updated.push(merged);
      return merged;
    });
    writeOfflinePosts(next);
    return { posts: updated, offline: true };
  }
}

export async function deletePost(id: string): Promise<{ offline: boolean }> {
  try {
    const res = await fetch(`/api/posts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    await handleResponse<{ ok: boolean }>(res);
    return { offline: false };
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err;
    writeOfflinePosts(readOfflinePosts().filter((p) => p.id !== id));
    return { offline: true };
  }
}

export async function clearAllPosts(): Promise<{ offline: boolean }> {
  try {
    const res = await fetch('/api/posts', {
      method: 'DELETE',
      headers: authHeaders(),
    });
    await handleResponse<{ ok: boolean }>(res);
    writeOfflinePosts([]);
    return { offline: false };
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err;
    writeOfflinePosts([]);
    return { offline: true };
  }
}

export async function flushPendingSync(): Promise<number> {
  const pendingIds = readPendingSyncIds();
  if (pendingIds.length === 0) return 0;
  const cached = readOfflinePosts();
  const remaining: string[] = [];
  let synced = 0;

  for (const id of pendingIds) {
    const post = cached.find((p) => p.id === id);
    if (!post) continue;
    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          schema: post.schema,
          task_id: post.task_id,
          agent: post.agent,
          channel: post.channel,
          role: post.role,
          step: post.step,
          phase: post.phase,
          parent_step: post.parent_step,
          status: post.status as StepStatus,
          milestone: post.milestone,
          closeout: post.closeout,
          text: post.text,
          metrics: post.metrics,
          created_at: post.created_at,
        }),
      });
      if (res.ok) {
        synced += 1;
      } else {
        remaining.push(id);
      }
    } catch {
      remaining.push(id);
    }
  }

  writePendingSyncIds(remaining);
  return synced;
}
