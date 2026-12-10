import { beforeEach, describe, expect, it } from 'vitest';
import { readUrlFilterState, writeUrlFilterState } from './urlFilters';

describe('urlFilters', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('returns empty defaults when no filter params are present', () => {
    expect(readUrlFilterState()).toEqual({
      agents: [],
      channels: [],
      statuses: [],
      timeWindow: 'all',
      search: '',
      milestoneOnly: false,
      pinnedOnly: false,
      starredOnly: false,
      showArchived: false,
    });
  });

  it('parses valid filter params and ignores invalid statuses or windows', () => {
    window.history.replaceState(
      null,
      '',
      '/?f_agent=Claude,Cursor&f_channel=auth-flow&f_status=done,bogus,error&f_window=1h&f_q=token&f_milestone=1&f_pinned=1&f_starred=1&f_archived=1'
    );

    expect(readUrlFilterState()).toEqual({
      agents: ['Claude', 'Cursor'],
      channels: ['auth-flow'],
      statuses: ['done', 'error'],
      timeWindow: '1h',
      search: 'token',
      milestoneOnly: true,
      pinnedOnly: true,
      starredOnly: true,
      showArchived: true,
    });

    window.history.replaceState(null, '', '/?f_window=invalid');
    expect(readUrlFilterState().timeWindow).toBe('all');
  });

  it('writes filter params while preserving unrelated params and hash', () => {
    window.history.replaceState(null, '', '/?foo=bar#/runs');
    writeUrlFilterState({
      agents: ['Codex'],
      channels: ['ui'],
      statuses: ['working'],
      timeWindow: '15m',
      search: '  lint ',
      milestoneOnly: true,
      pinnedOnly: false,
      starredOnly: false,
      showArchived: false,
    });

    expect(window.location.search).toContain('foo=bar');
    expect(window.location.search).toContain('f_agent=Codex');
    expect(window.location.search).toContain('f_channel=ui');
    expect(window.location.search).toContain('f_status=working');
    expect(window.location.search).toContain('f_window=15m');
    expect(window.location.search).toContain('f_q=lint');
    expect(window.location.search).toContain('f_milestone=1');
    expect(window.location.search).not.toContain('f_pinned=');
    expect(window.location.hash).toBe('#/runs');
  });
});
