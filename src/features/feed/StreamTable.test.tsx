import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { FeedPost } from '../../types';
import { StreamTable } from './StreamTable';

const SAMPLE_POST: FeedPost = {
  id: 'p-1',
  schema: 2,
  task_id: 'feat-auth',
  agent: 'Claude Code',
  channel: 'auth',
  role: 'coder',
  step: 3,
  phase: 'finish',
  parent_step: null,
  status: 'done',
  milestone: false,
  closeout: false,
  text: '[Coder] Added rate limiter in src/auth/limiter.ts.',
  created_at: new Date().toISOString(),
  received_at: new Date().toISOString(),
  idempotency_key: 'feat-auth:3:finish',
};

describe('StreamTable', () => {
  it('renders post rows with color coding and fires row action callbacks', () => {
    const onToggleSelect = vi.fn();
    const onTogglePin = vi.fn();
    const onToggleMilestone = vi.fn();
    const onInspect = vi.fn();

    const { container } = render(
      <StreamTable
        posts={[SAMPLE_POST]}
        selectedIds={[]}
        focusedIndex={-1}
        density="normal"
        fontSize="sm"
        colorCoded
        onToggleSelect={onToggleSelect}
        onInspect={onInspect}
        onTogglePin={onTogglePin}
        onToggleStar={vi.fn()}
        onToggleMilestone={onToggleMilestone}
        onToggleArchive={vi.fn()}
        onFilterAgent={vi.fn()}
        onFilterChannel={vi.fn()}
      />
    );

    expect(screen.getByText('Claude Code')).toBeInTheDocument();
    expect(screen.getByText('#auth')).toBeInTheDocument();
    expect(screen.getByText('step 3 · finish')).toBeInTheDocument();
    expect(container.querySelector('tbody tr')).toHaveClass('border-l-emerald-500');

    fireEvent.click(screen.getByLabelText('Select step 3 by Claude Code'));
    expect(onToggleSelect).toHaveBeenCalledWith('p-1');

    fireEvent.click(screen.getByTitle('Pin'));
    expect(onTogglePin).toHaveBeenCalledWith(SAMPLE_POST);

    fireEvent.click(screen.getByTitle('Mark as milestone'));
    expect(onToggleMilestone).toHaveBeenCalledWith(SAMPLE_POST);

    fireEvent.click(screen.getByTitle('Inspect JSON & details'));
    expect(onInspect).toHaveBeenCalledWith(SAMPLE_POST);
  });
});
