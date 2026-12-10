import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import App from './App';

describe('Relay App', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ posts: [] }),
      })
    );
  });

  it('renders Relay header, navigation tabs, and empty state', async () => {
    render(<App />);
    expect(screen.getByText('Relay')).toBeInTheDocument();
    expect(screen.getByText('Stream')).toBeInTheDocument();
    expect(screen.getByText('Runs')).toBeInTheDocument();
    expect(screen.getByText('Velocity')).toBeInTheDocument();
    expect(screen.getByText('AI Prompt')).toBeInTheDocument();
    expect(await screen.findByText('No step updates yet')).toBeInTheDocument();
  });
});
