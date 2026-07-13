import React, { useEffect, useRef, useState } from 'react';
import { Globe2, ChevronDown, Check } from 'lucide-react';

type LanguageOption = {
  code: string;
  label: string;
  flag: string;
};

const LANGUAGE_GROUPS: Array<{ title: string; options: LanguageOption[] }> = [
  {
    title: 'Amériques',
    options: [
      { code: 'en', label: 'Anglais', flag: '🇺🇸' },
      { code: 'es-419', label: 'Espagnol (Amérique latine)', flag: '🌎' },
      { code: 'pt-BR', label: 'Portugais (Brésil)', flag: '🇧🇷' },
      { code: 'fr-CA', label: 'Français (Canada)', flag: '🇨🇦' },
    ],
  },
  {
    title: 'Europe',
    options: [
      { code: 'de', label: 'Allemand', flag: '🇩🇪' },
      { code: 'fr', label: 'Français (France)', flag: '🇫🇷' },
      { code: 'it', label: 'Italien', flag: '🇮🇹' },
      { code: 'es', label: 'Espagnol (Espagne)', flag: '🇪🇸' },
      { code: 'pt-PT', label: 'Portugais (Portugal)', flag: '🇵🇹' },
      { code: 'ru', label: 'Russe', flag: '🇷🇺' },
      { code: 'tr', label: 'Turc', flag: '🇹🇷' },
      { code: 'pl', label: 'Polonais', flag: '🇵🇱' },
      { code: 'nl', label: 'Néerlandais', flag: '🇳🇱' },
      { code: 'sv', label: 'Suédois', flag: '🇸🇪' },
      { code: 'da', label: 'Danois', flag: '🇩🇰' },
      { code: 'fi', label: 'Finnois', flag: '🇫🇮' },
      { code: 'no', label: 'Norvégien', flag: '🇳🇴' },
      { code: 'cs', label: 'Tchèque', flag: '🇨🇿' },
      { code: 'el', label: 'Grec', flag: '🇬🇷' },
      { code: 'hu', label: 'Hongrois', flag: '🇭🇺' },
      { code: 'ro', label: 'Roumain', flag: '🇷🇴' },
      { code: 'sk', label: 'Slovaque', flag: '🇸🇰' },
      { code: 'uk', label: 'Ukrainien', flag: '🇺🇦' },
    ],
  },
  {
    title: 'Asie & Pacifique',
    options: [
      { code: 'ja', label: 'Japonais', flag: '🇯🇵' },
      { code: 'ko', label: 'Coréen', flag: '🇰🇷' },
      { code: 'zh-CN', label: 'Chinois (simplifié)', flag: '🇨🇳' },
      { code: 'zh-TW', label: 'Chinois (traditionnel)', flag: '🇹🇼' },
      { code: 'hi', label: 'Hindi', flag: '🇮🇳' },
      { code: 'id', label: 'Indonésien', flag: '🇮🇩' },
      { code: 'th', label: 'Thaï', flag: '🇹🇭' },
      { code: 'vi', label: 'Vietnamien', flag: '🇻🇳' },
      { code: 'ms', label: 'Malais', flag: '🇲🇾' },
      { code: 'bn', label: 'Bengali', flag: '🇧🇩' },
    ],
  },
  {
    title: 'Moyen-Orient & Afrique',
    options: [
      { code: 'ar', label: 'Arabe', flag: '🇸🇦' },
      { code: 'he', label: 'Hébreu', flag: '🇮🇱' },
      { code: 'fa', label: 'Persan (Farsi)', flag: '🇮🇷' },
      { code: 'sw', label: 'Swahili', flag: '🇰🇪' },
    ],
  },
];

const LANGUAGES = LANGUAGE_GROUPS.flatMap((group) => group.options);
const DEFAULT_LANGUAGE = 'fr';

function getGoogTransCookie(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function setGoogTransCookie(langCode: string) {
  const val = langCode === DEFAULT_LANGUAGE ? `/${DEFAULT_LANGUAGE}/${DEFAULT_LANGUAGE}` : `/${DEFAULT_LANGUAGE}/${langCode}`;
  document.cookie = `googtrans=${encodeURIComponent(val)};path=/`;
  document.cookie = `googtrans=${encodeURIComponent(val)};path=/;domain=${location.hostname}`;
}

function getCurrentLang(): string {
  const cookie = getGoogTransCookie();
  if (!cookie) return DEFAULT_LANGUAGE;
  const parts = cookie.split('/');
  return parts[2] || DEFAULT_LANGUAGE;
}

function applyTranslation(langCode: string) {
  setGoogTransCookie(langCode);

  const tryChange = (attempts = 0) => {
    const select = document.querySelector<HTMLSelectElement>('.goog-te-combo');
    if (select) {
      select.value = langCode === DEFAULT_LANGUAGE ? DEFAULT_LANGUAGE : langCode;
      select.dispatchEvent(new Event('change'));
    } else if (attempts < 10) {
      setTimeout(() => tryChange(attempts + 1), 300);
    } else {
      location.reload();
    }
  };

  tryChange();
}

function autoDetectOnFirstVisit() {
  if (getGoogTransCookie()) return;

  const browserLang = (navigator.language || '').trim();
  const normalized = browserLang.toLowerCase();
  const short = normalized.split('-')[0];
  const candidates = [browserLang, normalized, short].filter(Boolean);
  const supported = candidates
    .map((candidate) => LANGUAGES.find((language) => language.code.toLowerCase() === candidate.toLowerCase()))
    .find(Boolean);

  if (supported && supported.code !== DEFAULT_LANGUAGE) {
    applyTranslation(supported.code);
  }
}

export function LanguageSwitcher() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<string>(DEFAULT_LANGUAGE);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCurrent(getCurrentLang());
    autoDetectOnFirstVisit();
  }, []);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const selected = LANGUAGES.find((language) => language.code === current) || LANGUAGES.find((language) => language.code === DEFAULT_LANGUAGE) || LANGUAGES[0];

  const handleSelect = (lang: LanguageOption) => {
    setOpen(false);
    if (lang.code === current) return;
    setCurrent(lang.code);
    applyTranslation(lang.code);
  };

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="group flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-xl px-3 py-2 text-xs font-bold text-gray-200 transition-all shadow-sm shadow-black/10"
        aria-label="Changer de langue"
        title="Langue / Language"
      >
        <Globe2 className="w-3.5 h-3.5 text-violet-400 shrink-0 group-hover:text-violet-300 transition-colors" />
        <span className="hidden sm:inline flex items-center gap-2">
          <span className="text-sm">{selected.flag}</span>
          <span className="tracking-[0.16em]">{selected.code.toUpperCase()}</span>
        </span>
        <span className="sm:hidden text-sm">{selected.flag}</span>
        <ChevronDown className={`w-3 h-3 text-gray-500 transition-transform shrink-0 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-[min(24rem,calc(100vw-1rem))] max-h-[72vh] overflow-hidden bg-[#12142E]/98 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl z-[100]">
          <div className="p-2">
            <button
              type="button"
              onClick={() => handleSelect({ code: DEFAULT_LANGUAGE, label: 'Français (France)', flag: '🇫🇷' })}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-left transition-colors hover:bg-white/5 rounded-2xl ${
                current === DEFAULT_LANGUAGE ? 'text-violet-300 bg-violet-500/10 ring-1 ring-violet-400/20' : 'text-gray-300'
              }`}
            >
              <span className="text-base leading-none shrink-0">🇫🇷</span>
              <span className="flex-1 font-medium">Français (France)</span>
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-[0.18em]">fr</span>
              {current === DEFAULT_LANGUAGE && <Check className="w-3.5 h-3.5 text-violet-400 shrink-0" />}
            </button>

            <div className="mt-1 max-h-[calc(72vh-5rem)] overflow-y-auto pr-1">
              {LANGUAGE_GROUPS.map((group) => (
                <div key={group.title} className="mt-2 first:mt-0">
                  <div className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.22em] text-gray-500">
                    {group.title}
                  </div>
                  <div className="space-y-1">
                    {group.options.map((lang) => (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => handleSelect(lang)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-left transition-colors hover:bg-white/5 rounded-2xl ${
                          lang.code === current ? 'text-violet-300 bg-violet-500/10 ring-1 ring-violet-400/20' : 'text-gray-300'
                        }`}
                      >
                        <span className="text-base leading-none shrink-0">{lang.flag}</span>
                        <span className="flex-1 font-medium">{lang.label}</span>
                        <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-[0.18em]">{lang.code}</span>
                        {lang.code === current && <Check className="w-3.5 h-3.5 text-violet-400 shrink-0" />}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
