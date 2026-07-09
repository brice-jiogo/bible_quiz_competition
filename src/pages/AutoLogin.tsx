import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { signInWithCustomToken } from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { Loader2, AlertCircle, Trophy } from 'lucide-react';

export function AutoLogin() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState('');
  const [statusText, setStatusText] = useState('Vérification du lien de connexion...');

  useEffect(() => {
    const token = searchParams.get('token');

    if (!token) {
      const errMsg = 'Jeton de connexion automatique manquant dans le lien.';
      setErrorMsg(errMsg);
      // Redirige vers /login après un court délai avec le message d'erreur
      const timer = setTimeout(() => {
        navigate('/login', { state: { error: errMsg } });
      }, 2000);
      return () => clearTimeout(timer);
    }

    const performAutoLogin = async () => {
      try {
        setStatusText('Connexion sécurisée en cours...');
        const userCred = await signInWithCustomToken(auth, token);
        
        setStatusText('Synchronisation de votre profil...');
        // S'assurer que le profil Firestore existe
        await setDoc(
          doc(db, 'newquiz', 'newuser', 'newprofil', userCred.user.uid),
          {
            name: userCred.user.displayName || 'Joueur',
            avatar: userCred.user.photoURL || '',
          },
          { merge: true }
        );

        setStatusText('Connexion réussie ! Redirection...');
        
        // Redirection vers l'accueil
        const timer = setTimeout(() => {
          navigate('/');
        }, 1000);
        return () => clearTimeout(timer);

      } catch (err: any) {
        console.error('Auto login failed:', err);
        const errMsg = mapAuthError(err);
        setErrorMsg(errMsg);
        
        const timer = setTimeout(() => {
          navigate('/login', { state: { error: errMsg } });
        }, 3000);
        return () => clearTimeout(timer);
      }
    };

    performAutoLogin();
  }, [searchParams, navigate]);

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-4 relative overflow-hidden min-h-screen bg-[#060714]">
      {/* Background radial glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-violet-600/10 rounded-full blur-[120px] -z-10" />

      <div className="w-full max-w-md bg-[#0D0B1F] border border-white/10 rounded-3xl p-8 shadow-2xl relative text-center overflow-hidden">
        {/* Top gradient highlight */}
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-violet-600 to-indigo-500" />

        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 bg-gradient-to-tr from-violet-600 to-indigo-500 rounded-2xl flex items-center justify-center shadow-lg border border-violet-500/30">
            <Trophy className="w-8 h-8 text-white" />
          </div>
        </div>

        <h2 className="text-xl font-bold text-white mb-2">Arène de Connexion</h2>
        
        {errorMsg ? (
          <div className="space-y-4 py-4 animate-in fade-in duration-300">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 text-red-400">
              <AlertCircle className="w-6 h-6" />
            </div>
            <p className="text-sm text-red-300 px-2">{errorMsg}</p>
            <p className="text-xs text-gray-500">Redirection vers la page de connexion...</p>
          </div>
        ) : (
          <div className="space-y-6 py-4">
            <div className="flex justify-center">
              <Loader2 className="w-10 h-10 animate-spin text-violet-500" />
            </div>
            <div className="space-y-1">
              <p className="text-sm text-gray-300 font-medium">{statusText}</p>
              <p className="text-xs text-gray-500">Veuillez ne pas fermer cette fenêtre.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function mapAuthError(err: any): string {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-custom-token':
      return 'Le jeton de connexion automatique est invalide ou a expiré.';
    case 'auth/custom-token-mismatch':
      return 'Le jeton de connexion ne correspond pas à la configuration de cette application.';
    case 'auth/network-request-failed':
      return 'Erreur de connexion réseau. Veuillez vérifier votre connexion Internet.';
    default:
      return 'Impossible de vous connecter automatiquement. Redirection en cours...';
  }
}
