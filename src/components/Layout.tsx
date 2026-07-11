import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { Trophy, Home, User, PlusCircle, Medal, HeartHandshake, Crown, Gamepad2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { LanguageSwitcher } from './LanguageSwitcher';

export function Layout() {
  const { player } = useAuth();
  const location = useLocation();

  const navItems = [
    { name: 'Accueil', path: '/', icon: Home },
    { name: 'Compétitions', path: '/competitions', icon: Trophy },
    { name: 'Classement', path: '/ranking', icon: Medal },
    { name: 'Soutenir', path: '/contribute', icon: Crown },
    { name: 'Don Libre', path: '/donate', icon: HeartHandshake },
  ];

  if (player?.premium === 1 || player?.manyDaysPremium! > 0) {
    // maybe admin capabilities for create? Let's just allow it for demo
    navItems.push({ name: 'Créer', path: '/competitions/create', icon: PlusCircle });
  }

  return (
    <div className="min-h-screen bg-[#0A0910] text-gray-100 flex flex-col font-sans">
      <header className="sticky top-0 z-50 bg-[#0D0B1F] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl overflow-hidden shadow-lg shadow-violet-500/20 bg-violet-600/10 flex items-center justify-center shrink-0">
                <img src="/logo.png" alt="Bible Quiz Competition Logo" className="w-full h-full object-contain" />
              </div>
              <div className="hidden sm:flex flex-col leading-none">
                <span className="font-display font-black text-sm tracking-widest uppercase bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-300">
                  Bible Quiz
                </span>
                <span className="font-display font-bold text-xs tracking-widest uppercase text-violet-400">
                  Competition
                </span>
              </div>
            </Link>

            <nav className="hidden md:flex gap-6">
              <div className="flex gap-4 text-sm font-medium text-gray-400">
                {navItems.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={cn(
                      "transition-colors",
                      location.pathname === item.path
                        ? "text-white border-b-2 border-violet-500 pb-1"
                        : "hover:text-white pb-1"
                    )}
                  >
                    <span>{item.name}</span>
                  </Link>
                ))}
              </div>
            </nav>

            <div className="flex items-center gap-3 pl-6 border-l border-white/10">
              <LanguageSwitcher />
              <a href="https://play.google.com/store/apps/details?id=com.resurrection.biblequiz" target="_blank" rel="noopener noreferrer" className="hidden lg:flex bg-emerald-600 hover:bg-emerald-500 px-4 py-2 rounded-lg text-sm font-bold transition text-white items-center gap-2">
                <Gamepad2 className="w-4 h-4" />
                Télécharger l'App
              </a>
              {player ? (
                <Link to="/profile" className="flex items-center gap-3 group">
                  <div className="text-right hidden sm:block">
                    <p className="text-xs font-bold text-violet-400">{(player.premium === 1 || player.manyDaysPremium > 0) ? 'PREMIUM' : player.coins + ' 🪙'}</p>
                    <p className="text-sm font-medium group-hover:text-white text-gray-200 transition-colors">{player.name}</p>
                  </div>
                  <div className="w-10 h-10 rounded-full border-2 border-amber-400 bg-gray-800 flex items-center justify-center overflow-hidden">
                    {player.avatar ? (
                      <img src={player.avatar} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-indigo-900 flex items-center justify-center text-xs font-bold text-white">
                        {player.name.substring(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>
                </Link>
              ) : (
                <Link to="/login" className="bg-violet-600 hover:bg-violet-500 px-5 py-2 rounded-lg text-sm font-bold transition text-white">
                  Connexion
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-grow w-full max-w-7xl mx-auto flex flex-col relative pb-20 md:pb-0">
        <Outlet />
      </main>

      {/* Mobile nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-[#0D0B1F]/90 backdrop-blur-md border-t border-white/10 z-50">
        <div className="flex justify-around items-center h-16 px-1">
          {navItems.slice(0, 5).map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors",
                location.pathname === item.path ? "text-indigo-400" : "text-white/50 hover:text-white"
              )}
            >
              <item.icon className="w-5 h-5" />
              <span className="text-[10px] font-medium whitespace-nowrap">{item.name}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
