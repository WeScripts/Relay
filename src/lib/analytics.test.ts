import { describe, expect, it } from 'vitest';
import { computeAgentVelocity, computeChannelRuns } from './analytics';
import { buildCsvExport, buildMarkdownExport, buildRelayZipBundle } from './export';
import type { FeedPost } from '../types';

const samplePosts: FeedPost[] = [
  {
    id: '1',
    schema: 1,
    task_id: 'auth',
    agent: 'Claude Code',
    channel: 'auth',
    role: 'planner',
    step: 1,
    phase: 'start',
    parent_step: null,
    status: 'working',
    milestone: false,
    closeout: false,
    text: '[Planner] Starting auth refactor',
    metrics: { duration_ms: 1200, tokens: 400 },
    created_at: '2026-12-10T04:00:00.000Z',
    received_at: '2026-12-10T04:00:00.000Z',
    idempotency_key: 'auth:1:start',
  },
  {
    id: '2',
    schema: 1,
    task_id: 'auth',
    agent: 'Claude Code',
    channel: 'auth',
    role: 'coder',
    step: 2,
    phase: 'finish',
    parent_step: null,
    status: 'done',
    milestone: true,
    closeout: true,
    text: '[Coder] Auth tests passed',
    metrics: { duration_ms: 2400, tokens: 800 },
    created_at: '2026-12-10T04:02:00.000Z',
    received_at: '2026-12-10T04:02:00.000Z',
    idempotency_key: 'auth:2:finish',
  },
];

describe('analytics & export', () => {
  it('computes channel runs and agent velocity metrics', () => {
    const runs = computeChannelRuns(samplePosts);
    expect(runs).toHaveLength(1);
    expect(runs[0].channel).toBe('auth');
    expect(runs[0].doneSteps).toBe(1);
    expect(runs[0].milestones).toBe(1);
    expect(runs[0].durationMs).toBe(120000);

    const velocity = computeAgentVelocity(samplePosts);
    expect(velocity).toHaveLength(1);
    expect(velocity[0].agent).toBe('Claude Code');
    expect(velocity[0].totalTokens).toBe(1200);
    expect(velocity[0].avgDurationMs).toBe(1800);
  });

  it('builds Markdown, CSV, and PKZIP bundles', () => {
    const md = buildMarkdownExport(samplePosts);
    expect(md).toContain('# Relay Step Journal Export');
    expect(md).toContain('## #auth (2)');

    const csv = buildCsvExport(samplePosts);
    expect(csv).toContain('id,created_at,agent');

    const zip = buildRelayZipBundle(samplePosts);
    // PKZIP local file header signature: 0x50 0x4b 0x03 0x04
    expect(zip[0]).toBe(0x50);
    expect(zip[1]).toBe(0x4b);
    expect(zip[2]).toBe(0x03);
    expect(zip[3]).toBe(0x04);
  });
});
