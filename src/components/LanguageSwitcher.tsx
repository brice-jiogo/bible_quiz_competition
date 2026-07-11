import React, { useEffect, useRef, useState } from 'react';
import { Globe2, ChevronDown, Check } from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Liste des langues proposées                                          */
/* ------------------------------------------------------------------ */
const LANGUAGES = [
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
  { code: 'en', label: 'English', flag: '🇺🇸' },
  { code: 'es', label: 'Español', flag: '🇪🇸' },
  { code: 'pt', label: 'Português', flag: '🇧🇷' },
  { code: 'de', label: 'Deutsch', flag: '🇩🇪' },
  { code: 'ar', label: 'العربية', flag: '🇸🇦' },
  { code: 'sw', label: 'Kiswahili', flag: '🇰🇪' },
  { code: 'ha', label: 'Hausa', flag: '🇳🇬' },
  { code: 'yo', label: 'Yorùbá', flag: '🇳🇬' },
  { code: 'ln', label: 'Lingala', flag: '🇨🇩' },
  { code: 'rw', label: 'Kinyarwanda', flag: '🇷🇼' },
  { code: 'zh-CN', label: '中文', flag: '🇨🇳' },
];

/* ------------------------------------------------------------------ */
/* Helpers pour lire/écrire le cookie googtrans                        */
/* ------------------------------------------------------------------ */
function getGoogTransCookie(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function setGoogTransCookie(langCode: string) {
  const val = langCode === 'fr' ? '/fr/fr' : `/fr/${langCode}`;
  // Écrire sur le domaine courant et sur la racine pour que Google Translate le lise
  document.cookie = `googtrans=${encodeURIComponent(val)};path=/`;
  document.cookie = `googtrans=${encodeURIComponent(val)};path=/;domain=${location.hostname}`;
}

function getCurrentLang(): string {
  const cookie = getGoogTransCookie();
  if (!cookie) return 'fr';
  // Cookie format: /fr/en  → on extrait le code cible
  const parts = cookie.split('/');
  return parts[2] || 'fr';
}

/* ------------------------------------------------------------------ */
/* Applique la traduction via l'API interne Google Translate            */
/* (évite le rechargement de page complet)                             */
/* ------------------------------------------------------------------ */
function applyTranslation(langCode: string) {
  setGoogTransCookie(langCode);

  // Tenter d'utiliser l'API du widget déjà chargé
  const tryChange = (attempts = 0) => {
    const select = document.querySelector<HTMLSelectElement>('.goog-te-combo');
    if (select) {
      select.value = langCode === 'fr' ? 'fr' : langCode;
      select.dispatchEvent(new Event('change'));
    } else if (attempts < 10) {
      setTimeout(() => tryChange(attempts + 1), 300);
    } else {
      // Fallback : rechargement
      location.reload();
    }
  };
  tryChange();
}

/* ------------------------------------------------------------------ */
/* Détecte automatiquement la langue du navigateur au premier visit    */
/* ------------------------------------------------------------------ */
function autoDetectOnFirstVisit() {
  const cookie = getGoogTransCookie();
  if (cookie) return; // déjà une préférence enregistrée

  const browserLang = (navigator.language || '').toLowerCase().split('-')[0];
  if (browserLang && browserLang !== 'fr') {
    const supported = LANGUAGES.find((l) => l.code.toLowerCase() === browserLang);
    if (supported) {
      applyTranslation(supported.code);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Composant                                                           */
/* ------------------------------------------------------------------ */
export function LanguageSwitcher() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<string>('fr');
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Lire la langue courante
    setCurrent(getCurrentLang());
    // Détection auto uniquement au premier chargement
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

  const selected = LANGUAGES.find((l) => l.code === current) || LANGUAGES[0];

  const handleSelect = (lang: typeof LANGUAGES[0]) => {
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
        className="flex items-center gap-1.5 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-lg px-2.5 py-1.5 text-xs font-bold text-gray-300 transition-all"
        aria-label="Changer de langue"
        title="Langue / Language"
      >
        <Globe2 className="w-3.5 h-3.5 text-violet-400 shrink-0" />
        <span className="hidden sm:inline">{selected.flag} {selected.code.toUpperCase()}</span>
        <span className="sm:hidden">{selected.flag}</span>
        <ChevronDown className={`w-3 h-3 text-gray-500 transition-transform shrink-0 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-44 bg-[#12142E] border border-white/10 rounded-2xl shadow-2xl z-[100] overflow-hidden">
          <div className="py-1.5">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleSelect(lang)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left transition-colors hover:bg-white/5 ${
                  lang.code === current ? 'text-violet-300 bg-violet-500/10' : 'text-gray-300'
                }`}
              >
                <span className="text-base leading-none shrink-0">{lang.flag}</span>
                <span className="flex-1 font-medium">{lang.label}</span>
                {lang.code === current && <Check className="w-3.5 h-3.5 text-violet-400 shrink-0" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
