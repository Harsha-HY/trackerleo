import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Palette, RotateCcw } from 'lucide-react';
import { usePlatformSettings } from '../../context/SettingsContext';
import { DASHBOARD_THEME_PRESETS, FONT_COLOR_SWATCHES } from '../../data/themePresets';

export function ThemeCustomizerMenu() {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { settings, activeThemePreset, customFontColor, updateSettingsSection } =
    usePlatformSettings();

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const selectTheme = (themeId: typeof activeThemePreset.id) => {
    updateSettingsSection('appearance', {
      ...settings.appearance,
      theme: themeId,
      fontColor: '',
    });
  };

  const selectFontColor = (hex: string) => {
    updateSettingsSection('appearance', {
      ...settings.appearance,
      fontColor: hex,
    });
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Customize dashboard theme and font color"
        title="Theme & Font Color"
        className="grid place-items-center h-9 w-9 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f7f8fa] text-[#575757] hover:text-[#0d0d0d] transition-colors cursor-pointer"
      >
        <Palette className="h-4 w-4" aria-hidden="true" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            role="dialog"
            aria-label="Theme and font color picker"
            className="absolute right-0 top-full mt-2 z-50 w-[320px] max-w-[92vw] rounded-2xl border border-[#e3e3e3] bg-white p-4 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.35)] space-y-4"
            style={{
              backgroundColor: activeThemePreset.surface,
              borderColor: activeThemePreset.border,
              color: customFontColor || activeThemePreset.text,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[13.5px] font-semibold">Theme &amp; Font Color</p>
                <p className="text-[11px]" style={{ color: activeThemePreset.muted }}>
                  Personalize your dashboard look
                </p>
              </div>
              <button
                type="button"
                onClick={() => selectTheme('ivory')}
                title="Reset to default light theme"
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium border cursor-pointer"
                style={{
                  borderColor: activeThemePreset.border,
                  color: activeThemePreset.muted,
                }}
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </div>

            {/* Theme Presets */}
            <div className="space-y-1.5">
              <p
                className="text-[10.5px] font-semibold uppercase tracking-[0.12em]"
                style={{ color: activeThemePreset.muted }}
              >
                Color Theme
              </p>
              <div className="grid grid-cols-2 gap-2">
                {DASHBOARD_THEME_PRESETS.map((preset) => {
                  const selected = activeThemePreset.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => selectTheme(preset.id)}
                      className="text-left rounded-xl p-2.5 border transition-all cursor-pointer"
                      style={{
                        backgroundColor: preset.bg,
                        borderColor: selected ? preset.accent : preset.border,
                        boxShadow: selected ? `0 0 0 1px ${preset.accent}` : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-white/20"
                            style={{ backgroundColor: preset.surface }}
                          />
                          <span
                            className="h-3.5 w-3.5 rounded-full"
                            style={{ backgroundColor: preset.accent }}
                          />
                        </div>
                        {selected && (
                          <Check
                            className="h-3.5 w-3.5"
                            style={{ color: preset.accent }}
                          />
                        )}
                      </div>
                      <p
                        className="mt-2 text-[11.5px] font-semibold leading-tight"
                        style={{ color: preset.text }}
                      >
                        {preset.name}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font Color Selector */}
            <div
              className="pt-3 border-t space-y-2"
              style={{ borderColor: activeThemePreset.border }}
            >
              <div className="flex items-center justify-between gap-2">
                <p
                  className="text-[10.5px] font-semibold uppercase tracking-[0.12em]"
                  style={{ color: activeThemePreset.muted }}
                >
                  Font Color
                </p>
                <span className="text-[11px] font-mono" style={{ color: activeThemePreset.muted }}>
                  {customFontColor || activeThemePreset.text}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {FONT_COLOR_SWATCHES.map((swatch) => {
                  const isActive = customFontColor.toLowerCase() === swatch.value.toLowerCase();
                  const bg = swatch.value || activeThemePreset.text;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      title={swatch.label}
                      aria-label={`Set font color to ${swatch.label}`}
                      onClick={() => selectFontColor(swatch.value)}
                      className="grid place-items-center h-6 w-6 rounded-full border transition-transform hover:scale-110 cursor-pointer"
                      style={{
                        backgroundColor: bg,
                        borderColor: isActive ? activeThemePreset.accent : activeThemePreset.border,
                        boxShadow: isActive ? `0 0 0 2px ${activeThemePreset.surface}, 0 0 0 3px ${activeThemePreset.accent}` : 'none',
                      }}
                    >
                      {swatch.id === 'auto' && (
                        <span
                          className="text-[8px] font-bold"
                          style={{ color: activeThemePreset.surface }}
                        >
                          A
                        </span>
                      )}
                    </button>
                  );
                })}

                <label
                  title="Pick any custom font color"
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium cursor-pointer"
                  style={{ borderColor: activeThemePreset.border }}
                >
                  <input
                    type="color"
                    aria-label="Custom font color"
                    value={customFontColor || activeThemePreset.text}
                    onChange={(e) => selectFontColor(e.target.value)}
                    className="h-4 w-4 rounded-full cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span>Custom</span>
                </label>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
