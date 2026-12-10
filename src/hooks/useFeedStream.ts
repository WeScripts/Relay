import { useCallback, useEffect, useRef, useState } from 'react';
import type { CreatePostInput, FeedPost } from '../types';
import {
  bulkUpdatePosts,
  clearAllPosts,
  createPost,
  deletePost,
  fetchPosts,
  flushPendingSync,
  UnauthorizedError,
  updatePost,
} from '../lib/feedClient';

/** Inserts or replaces a post while keeping the feed sorted newest-first by `created_at`. */
function insertPostChronologically(list: FeedPost[], post: FeedPost): FeedPost[] {
  const filtered = list.filter((p) => p.id !== post.id);
  return [post, ...filtered].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
  );
}

/**
 * React hook managing the live Relay feed, SSE connection (`/api/stream`),
 * auto-refresh pause/queueing, offline cache fallback, and post mutations.
 */
export function useFeedStream() {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [connected, setConnected] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [queuedCount, setQueuedCount] = useState(0);
  const [authRequired, setAuthRequired] = useState(false);

  const autoRefreshRef = useRef(autoRefresh);
  autoRefreshRef.current = autoRefresh;
  const queuedPostsRef = useRef<FeedPost[]>([]);
  const loadRef = useRef<() => Promise<void>>(async () => {});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchPosts();
      setPosts(result.posts);
      setOffline(result.offline);
      setAuthRequired(false);
      if (!result.offline) {
        const synced = await flushPendingSync();
        if (synced > 0) {
          const refreshed = await fetchPosts();
          setPosts(refreshed.posts);
        }
      }
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        setAuthRequired(true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const es = new EventSource('/api/stream');
    let hadError = false;

    es.onopen = () => {
      setConnected(true);
      setOffline(false);
      if (hadError) {
        hadError = false;
        void loadRef.current();
      }
    };

    es.onerror = () => {
      hadError = true;
      setConnected(false);
    };

    es.addEventListener('post:created', (evt) => {
      try {
        const post = JSON.parse((evt as MessageEvent).data) as FeedPost;
        if (!autoRefreshRef.current) {
          queuedPostsRef.current = insertPostChronologically(queuedPostsRef.current, post);
          setQueuedCount(queuedPostsRef.current.length);
          return;
        }
        setPosts((prev) => insertPostChronologically(prev, post));
      } catch {
        // ignore malformed SSE event
      }
    });

    es.addEventListener('post:updated', (evt) => {
      try {
        const updated = JSON.parse((evt as MessageEvent).data) as FeedPost;
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      } catch {
        // ignore
      }
    });

    es.addEventListener('posts:updated', (evt) => {
      try {
        const updatedList = JSON.parse((evt as MessageEvent).data) as FeedPost[];
        const byId = new Map(updatedList.map((p) => [p.id, p]));
        setPosts((prev) => prev.map((p) => byId.get(p.id) ?? p));
      } catch {
        // ignore
      }
    });

    es.addEventListener('post:deleted', (evt) => {
      try {
        const { id } = JSON.parse((evt as MessageEvent).data) as { id: string };
        setPosts((prev) => prev.filter((p) => p.id !== id));
      } catch {
        // ignore
      }
    });

    es.addEventListener('feed:cleared', () => {
      setPosts([]);
      queuedPostsRef.current = [];
      setQueuedCount(0);
    });

    return () => {
      es.close();
    };
  }, []);

  const toggleAutoRefresh = useCallback(() => {
    setAutoRefresh((prev) => {
      const next = !prev;
      if (next && queuedPostsRef.current.length > 0) {
        const pending = queuedPostsRef.current;
        queuedPostsRef.current = [];
        setQueuedCount(0);
        setPosts((curr) => {
          let merged = curr;
          for (const item of pending) {
            merged = insertPostChronologically(merged, item);
          }
          return merged;
        });
      }
      return next;
    });
  }, []);

  const addPost = useCallback(async (input: CreatePostInput) => {
    try {
      const { post, offline: isOffline } = await createPost(input);
      setOffline(isOffline);
      setPosts((prev) => insertPostChronologically(prev, post));
      return post;
    } catch (err) {
      if (err instanceof UnauthorizedError) setAuthRequired(true);
      throw err;
    }
  }, []);

  const patchPost = useCallback(
    async (
      id: string,
      patch: Partial<Pick<FeedPost, 'pinned' | 'starred' | 'archived' | 'milestone' | 'text' | 'status'>>
    ) => {
      try {
        const { post, offline: isOffline } = await updatePost(id, patch);
        setOffline(isOffline);
        if (post) {
          setPosts((prev) => prev.map((p) => (p.id === post.id ? post : p)));
        }
      } catch (err) {
        if (err instanceof UnauthorizedError) setAuthRequired(true);
        throw err;
      }
    },
    []
  );

  const batchPatchPosts = useCallback(
    async (
      ids: string[],
      patch: Partial<Pick<FeedPost, 'pinned' | 'starred' | 'archived' | 'milestone'>>
    ) => {
      try {
        const { posts: updated, offline: isOffline } = await bulkUpdatePosts(ids, patch);
        setOffline(isOffline);
        const byId = new Map(updated.map((p) => [p.id, p]));
        setPosts((prev) => prev.map((p) => byId.get(p.id) ?? p));
      } catch (err) {
        if (err instanceof UnauthorizedError) setAuthRequired(true);
        throw err;
      }
    },
    []
  );

  const removePost = useCallback(async (id: string) => {
    try {
      const { offline: isOffline } = await deletePost(id);
      setOffline(isOffline);
      setPosts((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      if (err instanceof UnauthorizedError) setAuthRequired(true);
      throw err;
    }
  }, []);

  const clearFeed = useCallback(async () => {
    try {
      const { offline: isOffline } = await clearAllPosts();
      setOffline(isOffline);
      setPosts([]);
    } catch (err) {
      if (err instanceof UnauthorizedError) setAuthRequired(true);
      throw err;
    }
  }, []);

  return {
    posts,
    loading,
    offline,
    connected,
    autoRefresh,
    queuedCount,
    authRequired,
    setAuthRequired,
    reload: load,
    toggleAutoRefresh,
    addPost,
    patchPost,
    batchPatchPosts,
    removePost,
    clearFeed,
  };
}
