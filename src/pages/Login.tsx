import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail,
  GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
} from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import {
  Trophy, Lock, Mail, Chrome, Eye, EyeOff, ArrowLeft, CheckCircle2,
  AlertCircle, User as UserIcon, Sparkles, Gamepad2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

type Mode = 'login' | 'signup' | 'forgot';

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function Login() {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    if (location.state?.error) {
      setError(location.state.error);
    } else {
      const urlErr = searchParams.get('error');
      if (urlErr) {
        setError(urlErr);
      }
    }
  }, [location.state, searchParams]);

  useEffect(() => {
    getRedirectResult(auth)
      .then(async (result) => {
        if (result && result.user) {
          setLoading(true);
          try {
            await setDoc(doc(db, 'newquiz', 'newuser', 'newprofil', result.user.uid), {
              name: result.user.displayName || 'Joueur',
              avatar: result.user.photoURL || '',
            }, { merge: true });
            navigate('/');
          } catch (err: any) {
            setError(mapAuthError(err));
          } finally {
            setLoading(false);
          }
        }
      })
      .catch((err) => {
        console.error("Error from redirect result:", err);
        setError(mapAuthError(err));
      });
  }, [navigate]);

  const resetMessages = () => { setError(''); setMsg(''); };

  const switchMode = (next: Mode) => {
    resetMessages();
    setResetSent(false);
    setMode(next);
  };

  const handleGoogleSignIn = async () => {
    resetMessages();
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      try {
        const result = await signInWithPopup(auth, provider);
        await setDoc(doc(db, 'newquiz', 'newuser', 'newprofil', result.user.uid), {
          name: result.user.displayName || 'Joueur',
          avatar: result.user.photoURL || '',
        }, { merge: true });
        navigate('/');
      } catch (popupErr: any) {
        if (popupErr.code === 'auth/popup-blocked' || popupErr.code === 'auth/cancelled-popup-request') {
          await signInWithRedirect(auth, provider);
        } else {
          throw popupErr;
        }
      }
    } catch (err: any) {
      setError(mapAuthError(err));
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!email.trim()) {
      setError('Entrez votre adresse email pour recevoir le lien de réinitialisation.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Cette adresse email ne semble pas valide.');
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setResetSent(true);
      setMsg(`Un email a été envoyé à ${email.trim()}. Suivez le lien pour choisir un nouveau mot de passe.`);
    } catch (err: any) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!isValidEmail(email)) {
      setError('Entrez une adresse email valide.');
      return;
    }
    if (password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (mode === 'signup' && !name.trim()) {
      setError('Choisissez un nom de joueur.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const userCred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await setDoc(doc(db, 'newquiz', 'newuser', 'newprofil', userCred.user.uid), {
          name: name.trim() || 'Joueur',
          avatar: '',
          country: '',
          countryCode: '',
          eglise: '',
          appelMinisteriel: '',
          coins: 0,
          premium: 0,
          manyDaysPremium: 0,
        });
      }
      navigate('/');
    } catch (err: any) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-violet-600/15 rounded-full blur-[110px] -z-10" />

      <motion.div
        key={mode}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="w-full max-w-md bg-[#0D0B1F] border border-white/10 rounded-3xl p-8 shadow-2xl relative overflow-hidden"
      >
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-violet-600 to-indigo-500" />

        <div className="flex justify-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-tr from-violet-600 to-indigo-500 rounded-2xl flex items-center justify-center shadow-lg shadow-violet-500/20 border border-violet-500/50">
            <Trophy className="w-8 h-8 text-white" />
          </div>
        </div>

        {/* =========================== MOT DE PASSE OUBLIÉ =========================== */}
        {mode === 'forgot' ? (
          <>
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-white mb-6 transition"
            >
              <ArrowLeft className="w-4 h-4" /> Retour à la connexion
            </button>

            <h2 className="text-2xl font-bold text-center mb-2">Mot de passe oublié</h2>
            <p className="text-center text-gray-400 text-sm mb-8">
              Entrez l'adresse email de votre compte. Nous vous enverrons un lien pour choisir un nouveau mot de passe.
            </p>

            <AnimatePresence mode="wait">
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-start gap-2 bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-xl mb-6 text-sm overflow-hidden"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> <span>{error}</span>
                </motion.div>
              )}
              {msg && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-start gap-2 bg-green-500/10 border border-green-500/20 text-green-400 p-3 rounded-xl mb-6 text-sm overflow-hidden"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> <span>{msg}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {!resetSent ? (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-1.5">Email</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Mail className="h-5 w-5 text-gray-500" />
                    </div>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-[#0A0910] border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition"
                      placeholder="champion@biblequiz.com"
                      autoFocus
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-violet-600 hover:bg-violet-500 text-white font-bold py-3 px-4 rounded-xl shadow-lg shadow-violet-500/20 mt-2 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Envoi en cours...' : 'Envoyer le lien de réinitialisation'}
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold py-3 px-4 rounded-xl transition"
              >
                Retour à la connexion
              </button>
            )}
          </>
        ) : (
          <>
            {/* =========================== CONNEXION / INSCRIPTION =========================== */}
            <h2 className="text-2xl font-bold text-center mb-2">
              {mode === 'login' ? 'Bon retour Champion' : "Rejoindre l'Arène"}
            </h2>
            <p className="text-center text-gray-400 text-sm mb-8">
              Connectez-vous pour synchroniser votre progression avec l'application mobile.
            </p>

            <AnimatePresence mode="wait">
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-start gap-2 bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-xl mb-6 text-sm overflow-hidden"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> <span>{error}</span>
                </motion.div>
              )}
              {msg && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-start gap-2 bg-green-500/10 border border-green-500/20 text-green-400 p-3 rounded-xl mb-6 text-sm overflow-hidden"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> <span>{msg}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Méthode 1 : Google */}
            <div className="space-y-4 mb-6">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full bg-white text-gray-900 font-bold py-3 px-4 rounded-xl shadow-lg transition flex items-center justify-center gap-2 hover:bg-gray-100 disabled:opacity-50 active:scale-[0.99]"
              >
                <Chrome className="w-5 h-5" />
                Continuer avec Google
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-white/10" />
                <span className="flex-shrink-0 mx-4 text-gray-500 text-sm">Ou avec votre email</span>
                <div className="flex-grow border-t border-white/10" />
              </div>
            </div>

            {/* Méthode 2 : Email + mot de passe */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <AnimatePresence initial={false}>
                {mode === 'signup' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <label className="block text-sm font-medium text-white/70 mb-1.5">Nom de joueur</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <UserIcon className="h-5 w-5 text-gray-500" />
                      </div>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full bg-[#0A0910] border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition"
                        placeholder="Votre pseudo"
                        required={mode === 'signup'}
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div>
                <label className="block text-sm font-medium text-white/70 mb-1.5">Email</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-gray-500" />
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[#0A0910] border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition"
                    placeholder="champion@biblequiz.com"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-sm font-medium text-white/70">Mot de passe</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs text-violet-400 hover:text-violet-300"
                    >
                      Mot de passe oublié ?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-gray-500" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[#0A0910] border border-white/10 rounded-xl py-3 pl-10 pr-10 text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition"
                    placeholder="••••••••"
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-white transition"
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                {mode === 'signup' && (
                  <p className="text-[11px] text-gray-500 mt-1.5">Minimum 6 caractères.</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-violet-600 hover:bg-violet-500 text-white font-bold py-3 px-4 rounded-xl shadow-lg shadow-violet-500/20 mt-2 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  'Chargement...'
                ) : (
                  <>
                    {mode === 'login' ? <Sparkles className="w-4 h-4" /> : <Trophy className="w-4 h-4" />}
                    {mode === 'login' ? 'Se connecter' : 'Créer un compte'}
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
                className="text-sm text-violet-400 hover:text-violet-300 transition"
              >
                {mode === 'login' ? "Pas encore de compte ? S'inscrire" : 'Déjà un compte ? Se connecter'}
              </button>
            </div>
          </>
        )}

        {/* =========================== LIEN APPLICATION MOBILE =========================== */}
        <div className="mt-8 pt-6 border-t border-white/10 text-center">
          <p className="text-sm text-gray-400 mb-4">Vous préférez jouer sur mobile ?</p>
          <a
            href="https://play.google.com/store/apps/details?id=com.resurrection.biblequiz"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 bg-emerald-600/10 hover:bg-emerald-600/20 border border-emerald-500/30 text-emerald-400 font-bold py-3 px-6 rounded-xl transition w-full shadow-lg"
          >
            <Gamepad2 className="w-5 h-5" />
            Télécharger sur le Play Store
          </a>
        </div>
      </motion.div>
    </div>
  );
}

function mapAuthError(err: any): string {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return "Cette adresse email n'est pas valide.";
    case 'auth/user-disabled':
      return 'Ce compte a été désactivé.';
    case 'auth/user-not-found':
      return 'Aucun compte ne correspond à cette adresse email.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email ou mot de passe incorrect.';
    case 'auth/email-already-in-use':
      return 'Un compte existe déjà avec cette adresse email. Connectez-vous plutôt.';
    case 'auth/weak-password':
      return 'Le mot de passe est trop faible (minimum 6 caractères).';
    case 'auth/too-many-requests':
      return 'Trop de tentatives. Réessayez dans quelques minutes.';
    case 'auth/popup-closed-by-user':
      return 'La fenêtre Google a été fermée avant la fin de la connexion.';
    case 'auth/popup-blocked':
      return 'La fenêtre de connexion a été bloquée par votre navigateur. Autorisez les popups pour ce site ou réessayez.';
    case 'auth/unauthorized-domain':
      return 'Ce domaine n\'est pas autorisé pour la connexion Google. Contactez l\'administrateur du site.';
    case 'auth/network-request-failed':
      return 'Problème de connexion réseau. Vérifiez votre connexion internet.';
    default:
      return err?.message || 'Une erreur est survenue. Réessayez.';
  }
}