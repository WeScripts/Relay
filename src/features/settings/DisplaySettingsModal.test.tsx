import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DisplaySettingsModal } from './DisplaySettingsModal';

describe('DisplaySettingsModal', () => {
  it('allows switching theme, layout, font size, width, density, and resetting defaults', () => {
    const onChangeThemeMode = vi.fn();
    const onChangeStreamView = vi.fn();
    const onChangeFontSize = vi.fn();
    const onChangePageWidth = vi.fn();
    const onChangeDensity = vi.fn();
    const onChangeColorCodedCards = vi.fn();
    const onResetDefaults = vi.fn();

    render(
      <DisplaySettingsModal
        open
        onClose={vi.fn()}
        themeMode="dark"
        onChangeThemeMode={onChangeThemeMode}
        pageWidth="custom"
        onChangePageWidth={onChangePageWidth}
        customWidthPx={1440}
        onChangeCustomWidthPx={vi.fn()}
        density="normal"
        onChangeDensity={onChangeDensity}
        streamView="cards"
        onChangeStreamView={onChangeStreamView}
        fontSize="sm"
        onChangeFontSize={onChangeFontSize}
        colorCodedCards
        onChangeColorCodedCards={onChangeColorCodedCards}
        showVelocityStrip
        onChangeShowVelocityStrip={vi.fn()}
        onResetDefaults={onResetDefaults}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Light' }));
    expect(onChangeThemeMode).toHaveBeenCalledWith('light');

    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(onChangeStreamView).toHaveBeenCalledWith('table');

    fireEvent.click(screen.getByRole('button', { name: /LG/i }));
    expect(onChangeFontSize).toHaveBeenCalledWith('lg');

    fireEvent.click(screen.getByRole('button', { name: /Tight/i }));
    expect(onChangeDensity).toHaveBeenCalledWith('tight');

    expect(screen.getByLabelText('Max width (px):')).toHaveValue(1440);

    fireEvent.click(screen.getByLabelText(/Color-coded stream cards/i));
    expect(onChangeColorCodedCards).toHaveBeenCalledWith(false);

    fireEvent.click(screen.getByRole('button', { name: /Reset Defaults/i }));
    expect(onResetDefaults).toHaveBeenCalled();
  });
});
