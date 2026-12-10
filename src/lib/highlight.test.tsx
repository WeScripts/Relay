import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { highlightStepText, normalizeEscapedNewlines } from './highlight';

describe('highlightStepText & normalizeEscapedNewlines', () => {
  it('highlights role tags, API routes, HTTP codes, short SHAs, and semantic keywords', () => {
    const sample =
      '[Tester] Verified POST /api/posts (200) and commit a1b2c3d; 0 errors, failed once then passed.';
    const { container } = render(<div>{highlightStepText(sample)}</div>);

    expect(screen.getByText('[Tester]')).toBeInTheDocument();
    expect(screen.getByText('/api/posts')).toBeInTheDocument();
    expect(screen.getByText('200')).toBeInTheDocument();
    expect(screen.getByText('a1b2c3d')).toBeInTheDocument();
    expect(screen.getByText('0 errors')).toBeInTheDocument();
    expect(screen.getByText('failed')).toHaveClass('text-rose-700');
    expect(screen.getByText('passed')).toHaveClass('text-emerald-700');
    expect(container.querySelectorAll('code').length).toBeGreaterThanOrEqual(2);
  });

  it('renders clickable links without trailing punctuation', () => {
    render(<div>{highlightStepText('See https://github.com/WeScripts/Relay.')}</div>);
    const link = screen.getByRole('link', { name: 'https://github.com/WeScripts/Relay' });
    expect(link).toHaveAttribute('href', 'https://github.com/WeScripts/Relay');
  });

  it('normalizes escaped newlines before bullets while preserving Windows paths', () => {
    const raw = 'C:\\new\\file.ts\\n- First bullet\\n- Second bullet';
    const normalized = normalizeEscapedNewlines(raw);
    expect(normalized).toContain('C:\\new\\file.ts\n- First bullet\n- Second bullet');
  });
});
