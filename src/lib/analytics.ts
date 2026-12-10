import type { AgentVelocityStat, ChannelRun, FeedPost, TimeWindow } from '../types';
import { TIME_WINDOW_MS } from './status';

/** Filters feed posts to those created within the selected relative `TimeWindow`. */
export function filterPostsByWindow(posts: FeedPost[], window: TimeWindow, nowMs = Date.now()): FeedPost[] {
  const span = TIME_WINDOW_MS[window];
  if (!span) return posts;
  const cutoff = nowMs - span;
  return posts.filter((p) => {
    const ts = Date.parse(p.created_at);
    return Number.isNaN(ts) || ts >= cutoff;
  });
}

/** Groups non-archived posts by channel and summarizes step counts, retries, and duration. */
export function computeChannelRuns(posts: FeedPost[]): ChannelRun[] {
  const byChannel = new Map<string, FeedPost[]>();
  for (const post of posts) {
    if (post.archived) continue;
    const key = post.channel || 'general';
    const list = byChannel.get(key) || [];
    list.push(post);
    byChannel.set(key, list);
  }

  const runs: ChannelRun[] = [];
  for (const [channel, channelPosts] of byChannel.entries()) {
    const sorted = [...channelPosts].sort(
      (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)
    );
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const agents = Array.from(new Set(sorted.map((p) => p.agent)));
    const startMs = Date.parse(first.created_at);
    const endMs = Date.parse(last.created_at);

    runs.push({
      channel,
      taskId: last.task_id || channel,
      agents,
      latestStatus: last.status,
      totalSteps: sorted.length,
      doneSteps: sorted.filter((p) => p.status === 'done').length,
      errorSteps: sorted.filter((p) => p.status === 'error').length,
      retrySteps: sorted.filter((p) => p.parent_step !== null && p.parent_step !== undefined).length,
      milestones: sorted.filter((p) => p.milestone).length,
      startedAt: first.created_at,
      updatedAt: last.created_at,
      durationMs: Math.max(0, endMs - startMs),
      posts: [...sorted].reverse(),
    });
  }

  return runs.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

/** Computes per-agent throughput, error counts, token totals, and activity sparklines. */
export function computeAgentVelocity(posts: FeedPost[], bucketCount = 12): AgentVelocityStat[] {
  const byAgent = new Map<string, FeedPost[]>();
  for (const post of posts) {
    if (post.archived) continue;
    const list = byAgent.get(post.agent) || [];
    list.push(post);
    byAgent.set(post.agent, list);
  }

  const stats: AgentVelocityStat[] = [];
  for (const [agent, agentPosts] of byAgent.entries()) {
    const sorted = [...agentPosts].sort(
      (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)
    );
    const firstMs = Date.parse(sorted[0].created_at);
    const lastMs = Date.parse(sorted[sorted.length - 1].created_at);
    const activeMinutes = Math.max(1, (lastMs - firstMs) / 60000);
    const doneCount = sorted.filter((p) => p.status === 'done').length;
    const errorCount = sorted.filter((p) => p.status === 'error').length;

    const durations = sorted
      .map((p) => p.metrics?.duration_ms)
      .filter((d): d is number => typeof d === 'number' && Number.isFinite(d));
    const avgDurationMs =
      durations.length > 0 ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0;

    const totalTokens = sorted.reduce((sum, p) => sum + (p.metrics?.tokens || 0), 0);

    const sparkline = Array.from({ length: bucketCount }, () => 0);
    const span = Math.max(1, lastMs - firstMs);
    for (const p of sorted) {
      const ts = Date.parse(p.created_at);
      const ratio = (ts - firstMs) / span;
      const idx = Math.min(bucketCount - 1, Math.max(0, Math.floor(ratio * bucketCount)));
      sparkline[idx] += 1;
    }

    stats.push({
      agent,
      totalPosts: sorted.length,
      doneCount,
      errorCount,
      activeMinutes: Number(activeMinutes.toFixed(1)),
      stepsPerMinute: Number((sorted.length / activeMinutes).toFixed(2)),
      avgDurationMs,
      totalTokens,
      channels: Array.from(new Set(sorted.map((p) => p.channel))),
      sparkline,
      latestStatus: sorted[sorted.length - 1].status,
      lastActiveAt: sorted[sorted.length - 1].created_at,
    });
  }

  return stats.sort((a, b) => b.totalPosts - a.totalPosts);
}
