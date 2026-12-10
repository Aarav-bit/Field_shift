import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { FarmerLang, LANGUAGE_OPTIONS } from '../i18n/farmerTranslations';

interface LanguageMenuProps {
  lang: FarmerLang;
  onChangeLang: (lang: FarmerLang) => void;
  variant?: 'light' | 'dark';
  className?: string;
}

export const LanguageMenu: React.FC<LanguageMenuProps> = ({
  lang,
  onChangeLang,
  variant = 'light',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const current = LANGUAGE_OPTIONS.find((opt) => opt.code === lang) ?? LANGUAGE_OPTIONS[0];
  const isDark = variant === 'dark';

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && event.target instanceof Node && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        aria-label={`Select language (${current.englishName})`}
        title={`Language: ${current.nativeName}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-full border transition-colors cursor-pointer focus-visible:outline-2 ${
          isDark
            ? 'bg-white/[0.08] hover:bg-white/[0.15] border-white/15 text-[#D3E0C7] focus-visible:outline-[#9DBB86]'
            : 'bg-neutral-100 hover:bg-[#EEF4EC] border-neutral-200/80 text-[#2A5622] focus-visible:outline-[#356B2B]'
        }`}
      >
        <Globe className={`w-4 h-4 ${isDark ? 'text-[#B6CE9F]' : 'text-[#356B2B]'}`} />
        <ChevronDown
          className={`w-3 h-3 transition-transform duration-200 ${
            isDark ? 'text-white/65' : 'text-[#2A5622]/70'
          } ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select Language"
          className={`absolute right-0 mt-2 w-48 rounded-2xl border p-1.5 z-50 ${
            isDark
              ? 'bg-[#172618] border-white/15 shadow-[0_18px_40px_rgba(0,0,0,0.45)]'
              : 'bg-white border-neutral-200/90 shadow-[0_14px_34px_rgba(16,32,20,0.14)]'
          }`}
        >
          {LANGUAGE_OPTIONS.map((opt) => {
            const active = opt.code === lang;
            return (
              <button
                key={opt.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChangeLang(opt.code);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                  isDark
                    ? active
                      ? 'bg-white/[0.12] text-white font-semibold'
                      : 'text-white/75 hover:bg-white/[0.06] font-medium'
                    : active
                      ? 'bg-[#EEF4EC] text-[#132518] font-semibold'
                      : 'text-neutral-700 hover:bg-neutral-50 font-medium'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className={`text-[13px] font-semibold ${
                      isDark ? 'text-white' : 'text-neutral-950'
                    }`}
                  >
                    {opt.nativeName}
                  </span>
                  <span
                    className={`text-[10.5px] ${
                      isDark ? 'text-white/50' : 'text-neutral-500'
                    }`}
                  >
                    {opt.englishName}
                  </span>
                </span>
                {active && (
                  <Check
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isDark ? 'text-[#B6CE9F]' : 'text-[#356B2B]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
