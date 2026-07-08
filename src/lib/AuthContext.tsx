import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';
import { Player } from '../types';

interface AuthContextType {
  user: User | null;
  player: Player | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({ user: null, player: null, loading: true });

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [player, setPlayer] = useState<Player | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeAuth: () => void;
    try {
      unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
        setUser(firebaseUser);
        if (!firebaseUser) {
          setPlayer(null);
          setLoading(false);
        }
      });
    } catch (e) {
      console.error("Firebase Auth initialization error:", e);
      setLoading(false);
    }

    return () => {
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, []);

  useEffect(() => {
    if (!user) return;

    let unsubscribePlayer: () => void;
    try {
      // Listening to player profile in newquiz/newuser/newprofil/{uid}
      const playerRef = doc(db, 'newquiz', 'newuser', 'newprofil', user.uid);
      unsubscribePlayer = onSnapshot(playerRef, (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          setPlayer({
            id: docSnap.id,
            name: data.name || user.displayName || 'Joueur',
            avatar: data.avatar || user.photoURL || '',
            country: data.country || '',
            countryCode: data.countryCode || '',
            eglise: data.eglise || '',
            appelMinisteriel: data.appelMinisteriel || '',
            coins: data.coins || 0,
            premium: data.premium || 0,
            manyDaysPremium: data.manyDaysPremium || 0,
            birthDate: data.birthDate ? new Date(data.birthDate) : null,
          });
        } else {
          setPlayer(null);
        }
        setLoading(false);
      }, (error) => {
        console.error('Error fetching player profile:', error);
        setLoading(false);
      });
    } catch (e) {
      console.error("Firestore initialization error:", e);
      setLoading(false);
    }

    return () => {
      if (unsubscribePlayer) unsubscribePlayer();
    };
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, player, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
