import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmModal } from './ConfirmModal';

describe('ConfirmModal', () => {
  it('renders title, description, and invokes onConfirm and onClose', () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <ConfirmModal
        open
        onClose={onClose}
        onConfirm={onConfirm}
        title="Clear Relay Feed"
        description="This will permanently remove all posts."
        confirmLabel="Clear Feed"
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Clear Relay Feed')).toBeInTheDocument();
    expect(screen.getByText('This will permanently remove all posts.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Clear Feed' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
