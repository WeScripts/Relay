import { LayoutGrid, Maximize2, Monitor, Moon, RotateCcw, Sun, Table2 } from 'lucide-react';
import { Button, Modal } from '../../components/ui';
import type {
  PageWidthMode,
  StreamDensity,
  StreamFontSize,
  StreamViewMode,
  ThemeMode,
} from '../../types';

interface DisplaySettingsModalProps {
  open: boolean;
  onClose: () => void;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  pageWidth: PageWidthMode;
  onChangePageWidth: (mode: PageWidthMode) => void;
  customWidthPx: number;
  onChangeCustomWidthPx: (px: number) => void;
  density: StreamDensity;
  onChangeDensity: (density: StreamDensity) => void;
  streamView: StreamViewMode;
  onChangeStreamView: (view: StreamViewMode) => void;
  fontSize: StreamFontSize;
  onChangeFontSize: (size: StreamFontSize) => void;
  colorCodedCards: boolean;
  onChangeColorCodedCards: (enabled: boolean) => void;
  showVelocityStrip: boolean;
  onChangeShowVelocityStrip: (show: boolean) => void;
  onResetDefaults: () => void;
}

const WIDTH_OPTIONS: { value: PageWidthMode; label: string; hint: string }[] = [
  { value: 'standard', label: 'Standard', hint: '1280px centered' },
  { value: 'wide', label: 'Wide', hint: '1600px centered' },
  { value: 'full', label: 'Full Width', hint: '100% with padding' },
  { value: 'unlimited', label: 'Full (No Limit)', hint: 'Edge-to-edge' },
  { value: 'custom', label: 'Custom', hint: 'Exact px width' },
];

const DENSITY_OPTIONS: { value: StreamDensity; label: string; hint: string }[] = [
  { value: 'tight', label: 'Tight', hint: 'Max items' },
  { value: 'cozy', label: 'Cozy', hint: 'Compact' },
  { value: 'normal', label: 'Normal', hint: 'Default' },
  { value: 'relaxed', label: 'Relaxed', hint: 'Spacious' },
];

const FONT_SIZE_OPTIONS: { value: StreamFontSize; label: string; hint: string }[] = [
  { value: 'xs', label: 'XS', hint: '11.5px' },
  { value: 'sm', label: 'SM', hint: '13px (Default)' },
  { value: 'base', label: 'MD', hint: '14.5px' },
  { value: 'lg', label: 'LG', hint: '16px' },
];

/**
 * Modal for configuring Relay's theme (dark default, light, system),
 * page width, stream layout (cards/table), density, font size, and card color coding.
 */
export function DisplaySettingsModal({
  open,
  onClose,
  themeMode,
  onChangeThemeMode,
  pageWidth,
  onChangePageWidth,
  customWidthPx,
  onChangeCustomWidthPx,
  density,
  onChangeDensity,
  streamView,
  onChangeStreamView,
  fontSize,
  onChangeFontSize,
  colorCodedCards,
  onChangeColorCodedCards,
  showVelocityStrip,
  onChangeShowVelocityStrip,
  onResetDefaults,
}: DisplaySettingsModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="Display & Stream Settings">
      <div className="space-y-4">
        {/* Theme */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Appearance
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['dark', 'Dark (Default)', Moon],
                ['light', 'Light', Sun],
                ['system', 'System', Monitor],
              ] as const
            ).map(([mode, label, Icon]) => {
              const active = themeMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeThemeMode(mode)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Stream View & Font Size */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Stream Layout
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['cards', 'Cards', LayoutGrid],
                  ['table', 'Table', Table2],
                ] as const
              ).map(([view, label, Icon]) => {
                const active = streamView === view;
                return (
                  <button
                    key={view}
                    type="button"
                    onClick={() => onChangeStreamView(view)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Stream Font Size
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {FONT_SIZE_OPTIONS.map((opt) => {
                const active = fontSize === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeFontSize(opt.value)}
                    title={opt.hint}
                    className={`flex flex-col items-center rounded-lg border px-1.5 py-1.5 text-center transition-colors cursor-pointer ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="text-xs font-semibold">{opt.label}</span>
                    <span className="text-[10px] opacity-75">{opt.hint.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Page Width */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Page Display Width
            </label>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <Maximize2 className="h-3 w-3" />
              {pageWidth === 'custom' ? `${customWidthPx}px` : pageWidth}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {WIDTH_OPTIONS.map((opt) => {
              const active = pageWidth === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangePageWidth(opt.value)}
                  className={`flex flex-col items-start rounded-lg border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="text-xs font-semibold">{opt.label}</span>
                  <span className="text-[10px] opacity-75">{opt.hint}</span>
                </button>
              );
            })}
          </div>

          {pageWidth === 'custom' && (
            <div className="mt-2 flex items-center gap-2">
              <label
                htmlFor="custom-width-px"
                className="text-xs text-slate-600 dark:text-slate-300"
              >
                Max width (px):
              </label>
              <input
                id="custom-width-px"
                type="number"
                min={640}
                max={3840}
                step={40}
                value={customWidthPx}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) {
                    onChangeCustomWidthPx(Math.max(640, Math.min(3840, val)));
                  }
                }}
                className="h-8 w-28 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          )}
        </div>

        {/* Stream Density */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Stream Density
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DENSITY_OPTIONS.map((opt) => {
              const active = density === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeDensity(opt.value)}
                  className={`flex flex-col items-start rounded-lg border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="text-xs font-semibold">{opt.label}</span>
                  <span className="text-[10px] opacity-75">{opt.hint}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
            <span>Color-coded stream cards &amp; rows by status</span>
            <input
              type="checkbox"
              checked={colorCodedCards}
              onChange={(e) => onChangeColorCodedCards(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
          </label>
          <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
            <span>Show compact velocity strip above stream</span>
            <input
              type="checkbox"
              checked={showVelocityStrip}
              onChange={(e) => onChangeShowVelocityStrip(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
          </label>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
          <Button variant="ghost" onClick={onResetDefaults}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </Button>
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
}
