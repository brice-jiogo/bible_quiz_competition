import React, { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Player } from '../types';
import { X, User, Crown, Trophy, Loader2 } from 'lucide-react';

interface PlayerInfoModalProps {
  playerId: string;
  onClose: () => void;
}

export function PlayerInfoModal({ playerId, onClose }: PlayerInfoModalProps) {
  const [player, setPlayer] = useState<Player | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPlayer = async () => {
      try {
        const docRef = doc(db, 'newquiz', 'newuser', 'newprofil', playerId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setPlayer(docSnap.data() as Player);
        }
      } catch (err) {
        console.error("Error fetching player:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchPlayer();
  }, [playerId]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="relative w-full max-w-sm bg-[#0D0B1F] border border-white/10 rounded-3xl p-6 shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="absolute top-0 inset-x-0 h-24 bg-gradient-to-tr from-violet-600 to-indigo-500" />
        
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-8 h-8 flex items-center justify-center rounded-full bg-black/20 text-white/70 hover:text-white hover:bg-black/40 transition"
        >
          <X className="w-5 h-5" />
        </button>

        {loading ? (
          <div className="py-20 flex justify-center items-center">
            <Loader2 className="w-8 h-8 animate-spin text-violet-500" />
          </div>
        ) : !player ? (
          <div className="pt-24 pb-8 text-center text-gray-400">
            <p>Profil non trouvé</p>
          </div>
        ) : (
          <div className="relative z-10 pt-8">
            <div className="w-24 h-24 mx-auto rounded-full bg-[#0A0910] border-4 border-[#0D0B1F] flex items-center justify-center overflow-hidden mb-4 shadow-xl">
              {player.avatar ? (
                <img src={player.avatar} alt={player.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-indigo-900 flex items-center justify-center text-3xl font-bold text-white">
                  {player.name ? player.name.substring(0, 2).toUpperCase() : '??'}
                </div>
              )}
            </div>
            
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-white mb-1">{player.name}</h2>
              <p className="text-sm text-gray-400">{player.appelMinisteriel || 'Joueur'}</p>
            </div>

            <div className="flex flex-wrap justify-center gap-3 mb-6">
              {(player.premium === 1 || player.manyDaysPremium > 0) && (
                <div className="flex items-center gap-1.5 bg-violet-600 text-white px-3 py-1 rounded-lg text-xs font-bold shadow-lg shadow-violet-500/20">
                  <Crown className="w-3.5 h-3.5" />
                  <span>Premium</span>
                </div>
              )}
              <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1 rounded-lg text-xs font-bold">
                <span className="text-violet-400">{player.coins || 0}</span>
                <span className="text-gray-400">Coins</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between bg-[#0A0910] p-3 rounded-xl border border-white/5">
                <span className="text-xs text-gray-500 font-bold uppercase">Pays</span>
                <span className="text-sm font-bold text-white text-right">{player.country || 'Non renseigné'}</span>
              </div>
              <div className="flex items-center justify-between bg-[#0A0910] p-3 rounded-xl border border-white/5">
                <span className="text-xs text-gray-500 font-bold uppercase">Église</span>
                <span className="text-sm font-bold text-white text-right truncate max-w-[150px]">{player.eglise || 'Non renseignée'}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
