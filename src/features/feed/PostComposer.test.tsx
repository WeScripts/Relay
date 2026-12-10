import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PostComposer } from './PostComposer';

describe('PostComposer', () => {
  it('submits a manual post and clears the textarea on success', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<PostComposer agents={['Claude Code']} channels={['general']} onSubmit={onSubmit} />);

    const textarea = screen.getByPlaceholderText(/Post a manual step update/i);
    fireEvent.change(textarea, { target: { value: 'Verified auth middleware' } });

    const submitBtn = screen.getByRole('button', { name: /Post Update/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          agent: 'Relay User',
          channel: 'general',
          role: 'coder',
          status: 'note',
          phase: 'meta',
          milestone: false,
          text: 'Verified auth middleware',
        })
      );
    });

    await waitFor(() => {
      expect((textarea as HTMLTextAreaElement).value).toBe('');
    });
  });

  it('displays an error alert when submission rejects', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('Network error'));
    render(<PostComposer agents={[]} channels={[]} onSubmit={onSubmit} />);

    const textarea = screen.getByPlaceholderText(/Post a manual step update/i);
    fireEvent.change(textarea, { target: { value: 'Failing update' } });
    fireEvent.click(screen.getByRole('button', { name: /Post Update/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Network error');
    expect((textarea as HTMLTextAreaElement).value).toBe('Failing update');
  });
});
