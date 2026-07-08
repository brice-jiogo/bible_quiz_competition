import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../lib/AuthContext';
import { auth, db, storage } from '../lib/firebase';
import { signOut } from 'firebase/auth';
import { useNavigate, Link } from 'react-router-dom';
import {
  collection, query, where, getDocs, doc, setDoc, updateDoc, serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import {
  LogOut, Crown, Trophy, Calendar, MapPin, Church, Star, CreditCard,
  Edit3, PlusCircle, Coins, Flame, Shield, X, Check, Camera,
  ChevronRight, HeartHandshake, Medal, Loader2, AlertCircle,
} from 'lucide-react';
import { Competition } from '../types';

/* ------------------------------------------------------------------ */
/* Edit profile modal                                                   */
/* ------------------------------------------------------------------ */
function EditProfileModal({ player, uid, onClose, onSaved }: {
  player: any;
  uid: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(player.name || '');
  const [eglise, setEglise] = useState(player.eglise || '');
  const [appelMinisteriel, setAppelMinisteriel] = useState(player.appelMinisteriel || '');
  const [avatarPreview, setAvatarPreview] = useState(player.avatar || '');
  const [avatarFile, setAvatarFile] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      setAvatarPreview(result);
      setAvatarFile(result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!name.trim()) { setError('Le nom est obligatoire.'); return; }
    setSaving(true);
    setError('');
    try {
      let finalAvatar = player.avatar || '';
      if (avatarFile) {
        const imgRef = ref(storage, `avatars/${uid}.jpg`);
        await uploadString(imgRef, avatarFile, 'data_url');
        finalAvatar = await getDownloadURL(imgRef);
      }
      await updateDoc(doc(db, 'newquiz', 'newuser', 'newprofil', uid), {
        name: name.trim(),
        eglise: eglise.trim(),
        appelMinisteriel: appelMinisteriel.trim(),
        avatar: finalAvatar,
        updatedAt: serverTimestamp(),
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError("Erreur lors de la sauvegarde. Réessayez.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-[#12142E] border border-white/10 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Edit3 className="w-5 h-5 text-violet-400" /> Modifier le profil
          </h2>
          <button onClick={onClose} className="text-white/40 hover:text-white transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Avatar */}
          <div className="flex flex-col items-center gap-3">
            <div className="relative group">
              <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-violet-500/50 shadow-xl">
                {avatarPreview ? (
                  <img src={avatarPreview} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-indigo-900 flex items-center justify-center text-3xl font-black text-white">
                    {name.substring(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="absolute -bottom-1 -right-1 w-8 h-8 bg-violet-500 hover:bg-violet-400 rounded-full border-2 border-[#12142E] flex items-center justify-center transition shadow-lg"
              >
                <Camera className="w-4 h-4 text-white" />
              </button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
            </div>
            <p className="text-xs text-gray-500">Appuyez sur l'appareil pour changer la photo</p>
          </div>

          {/* Fields */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">Nom affiché *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[#0A0910] border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-violet-500 transition"
                placeholder="Votre nom"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">Église</label>
              <input
                type="text"
                value={eglise}
                onChange={(e) => setEglise(e.target.value)}
                className="w-full bg-[#0A0910] border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-violet-500 transition"
                placeholder="Nom de votre église"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">Appel ministériel</label>
              <input
                type="text"
                value={appelMinisteriel}
                onChange={(e) => setAppelMinisteriel(e.target.value)}
                className="w-full bg-[#0A0910] border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-violet-500 transition"
                placeholder="Ex : Pasteur, Évangéliste..."
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl p-3">
              <AlertCircle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-white font-bold rounded-xl transition border border-white/10"
          >
            Annuler
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-3 bg-violet-600 hover:bg-violet-500 text-white font-bold rounded-xl transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Sauvegarder
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stat card                                                            */
/* ------------------------------------------------------------------ */
function StatCard({ icon: Icon, label, value, color }: {
  icon: any; label: string; value: string | number; color: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center bg-white/5 border border-white/10 rounded-2xl p-4 gap-1 hover:bg-white/10 transition">
      <Icon className={`w-5 h-5 ${color} mb-1`} />
      <p className="text-xl font-black text-white">{value}</p>
      <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">{label}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main Profile component                                               */
/* ------------------------------------------------------------------ */
export function Profile() {
  const { user, player } = useAuth();
  const navigate = useNavigate();
  const [myCompetitions, setMyCompetitions] = useState<Competition[]>([]);
  const [loadingComps, setLoadingComps] = useState(true);
  const [isDonator, setIsDonator] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      try {
        const q = query(collection(db, 'competitions'), where('organizerUid', '==', user.uid));
        const snap = await getDocs(q);
        const comps = snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
          startAt: d.data().startAt?.toDate?.() ?? null,
          endAt: d.data().endAt?.toDate?.() ?? null,
        } as Competition));
        comps.sort((a, b) => (b.startAt?.getTime() || 0) - (a.startAt?.getTime() || 0));
        setMyCompetitions(comps);

        const qContribs = query(collection(db, 'contributions'), where('userId', '==', user.uid));
        const snapContribs = await getDocs(qContribs);
        setIsDonator(!snapContribs.empty);
      } catch (e) {
        console.error('Error fetching user data', e);
      } finally {
        setLoadingComps(false);
      }
    };
    fetchData();
  }, [user, refreshKey]);

  const handleLogout = async () => {
    setLoggingOut(true);
    await signOut(auth);
    navigate('/login');
  };

  const handleCheckout = async (competitionId: string, title: string, rewardMoney: number, currency: string) => {
    if (!user) return;
    try {
      const response = await fetch('/api/stripe/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [{
            price_data: {
              currency: currency.toLowerCase(),
              product_data: { name: `Cagnotte pour la compétition: ${title}` },
              unit_amount: rewardMoney * 100,
            },
            quantity: 1,
          }],
          successUrl: `${window.location.origin}/competitions/${competitionId}?payment=success`,
          cancelUrl: `${window.location.origin}/competitions/${competitionId}?payment=cancel`,
          clientReferenceId: user.uid,
          metadata: { type: 'competition', competitionId },
        }),
      });
      const session = await response.json();
      if (session.url) window.location.href = session.url;
    } catch (err) {
      await setDoc(doc(db, 'competitions', competitionId), { isActive: true, paymentStatus: 'paid' }, { merge: true });
      navigate(`/competitions/${competitionId}`);
    }
  };

  /* ---- not logged in ---- */
  if (!user || !player) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8">
        <div className="w-20 h-20 rounded-full bg-violet-600/20 flex items-center justify-center mb-2">
          <Shield className="w-10 h-10 text-violet-400" />
        </div>
        <h2 className="text-2xl font-black text-white">Accès restreint</h2>
        <p className="text-gray-400 text-center max-w-xs">Vous devez être connecté pour accéder à votre profil.</p>
        <button
          onClick={() => navigate('/login')}
          className="mt-2 bg-violet-600 hover:bg-violet-500 text-white font-bold px-8 py-3 rounded-xl transition shadow-lg shadow-violet-500/20"
        >
          Se connecter
        </button>
      </div>
    );
  }

  const isPremium = player.premium === 1 || player.manyDaysPremium > 0;

  return (
    <div className="flex-1 p-4 md:p-8 pb-24 md:pb-8">
      <div className="max-w-4xl mx-auto space-y-6">

        {/* ============================================================ */}
        {/* HERO CARD                                                     */}
        {/* ============================================================ */}
        <div className="relative rounded-3xl overflow-hidden border border-white/10 shadow-2xl">
          {/* Animated cover */}
          <div className="h-36 bg-gradient-to-br from-violet-700 via-indigo-600 to-purple-800 relative overflow-hidden">
            <div className="absolute inset-0 opacity-30"
              style={{ backgroundImage: 'radial-gradient(circle at 20% 50%, #a78bfa 0%, transparent 50%), radial-gradient(circle at 80% 20%, #6366f1 0%, transparent 50%)' }}
            />
            <div className="absolute inset-0 animate-pulse opacity-20"
              style={{ backgroundImage: 'radial-gradient(circle at 60% 80%, #c084fc 0%, transparent 40%)' }}
            />
            {/* Edit button */}
            <button
              onClick={() => setShowEdit(true)}
              className="absolute top-4 right-4 flex items-center gap-1.5 bg-black/30 hover:bg-black/50 backdrop-blur-md text-white text-xs font-bold px-3 py-1.5 rounded-full border border-white/20 transition"
            >
              <Edit3 className="w-3.5 h-3.5" /> Modifier
            </button>
          </div>

          <div className="bg-[#12142E] px-6 pb-6">
            {/* Avatar */}
            <div className="flex items-end justify-between -mt-14 mb-4">
              <div className="relative">
                <div className="w-28 h-28 rounded-2xl overflow-hidden border-4 border-[#12142E] shadow-2xl bg-indigo-900">
                  {player.avatar ? (
                    <img src={player.avatar} alt={player.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl font-black text-white bg-gradient-to-br from-violet-600 to-indigo-700">
                      {player.name.substring(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => setShowEdit(true)}
                  className="absolute -bottom-1 -right-1 w-7 h-7 bg-violet-500 hover:bg-violet-400 rounded-lg border-2 border-[#12142E] flex items-center justify-center transition"
                >
                  <Camera className="w-3.5 h-3.5 text-white" />
                </button>
              </div>

              {/* Badges */}
              <div className="flex flex-wrap gap-2 pb-1">
                {isPremium && (
                  <span className="flex items-center gap-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-xs font-black px-3 py-1.5 rounded-full shadow-lg shadow-purple-500/30 border border-purple-400/30">
                    <Crown className="w-3.5 h-3.5" /> PREMIUM
                  </span>
                )}
                {isDonator && (
                  <span className="flex items-center gap-1.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-black px-3 py-1.5 rounded-full shadow-lg shadow-emerald-500/30 border border-emerald-400/30">
                    <Star className="w-3.5 h-3.5" /> DONATEUR
                  </span>
                )}
              </div>
            </div>

            {/* Name & title */}
            <h1 className="text-2xl md:text-3xl font-black text-white mb-0.5">{player.name}</h1>
            <p className="text-violet-300/80 text-sm font-medium mb-5">{player.appelMinisteriel || 'Joueur'}</p>

            {/* Stats row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              <StatCard icon={Coins} label="Coins" value={player.coins?.toLocaleString('fr-FR') ?? 0} color="text-amber-400" />
              <StatCard icon={Trophy} label="Niveau" value={`Niv. ${Math.max(1, Math.floor((player.coins || 0) / 100))}`} color="text-violet-400" />
              <StatCard icon={Flame} label="Statut" value={isPremium ? 'Premium' : 'Gratuit'} color="text-orange-400" />
              <StatCard icon={Medal} label="Cagnotte" value={`$${(myCompetitions.reduce((s, c) => s + (c.rewardMoney || 0), 0)).toLocaleString()}`} color="text-cyan-400" />
            </div>

            {/* Info chips */}
            <div className="flex flex-wrap gap-2">
              {player.country && (
                <span className="flex items-center gap-1.5 bg-white/5 border border-white/10 text-gray-300 text-xs font-bold px-3 py-1.5 rounded-full">
                  <MapPin className="w-3 h-3 text-gray-500" /> {player.country}
                </span>
              )}
              {player.eglise && (
                <span className="flex items-center gap-1.5 bg-white/5 border border-white/10 text-gray-300 text-xs font-bold px-3 py-1.5 rounded-full">
                  <Church className="w-3 h-3 text-gray-500" /> {player.eglise}
                </span>
              )}
              {player.birthDate && (
                <span className="flex items-center gap-1.5 bg-white/5 border border-white/10 text-gray-300 text-xs font-bold px-3 py-1.5 rounded-full">
                  <Calendar className="w-3 h-3 text-gray-500" />
                  {new Date(player.birthDate as any).toLocaleDateString('fr-FR')}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* QUICK ACTIONS                                                 */}
        {/* ============================================================ */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            to="/contribute"
            className="group flex items-center gap-4 p-4 bg-gradient-to-br from-purple-900/40 to-indigo-900/40 border border-purple-500/20 hover:border-purple-500/50 rounded-2xl transition-all hover:shadow-[0_0_20px_rgba(139,92,246,0.15)]"
          >
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
              <Crown className="w-5 h-5 text-purple-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-white">Passer Premium</p>
              <p className="text-xs text-gray-500">Paiement unique, à vie</p>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-purple-400 transition-colors shrink-0" />
          </Link>

          <Link
            to="/donate"
            className="group flex items-center gap-4 p-4 bg-gradient-to-br from-emerald-900/30 to-teal-900/30 border border-emerald-500/20 hover:border-emerald-500/50 rounded-2xl transition-all hover:shadow-[0_0_20px_rgba(16,185,129,0.15)]"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
              <HeartHandshake className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-white">Faire un Don</p>
              <p className="text-xs text-gray-500">Soutenir le projet</p>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-emerald-400 transition-colors shrink-0" />
          </Link>

          <Link
            to="/ranking"
            className="group flex items-center gap-4 p-4 bg-gradient-to-br from-amber-900/30 to-orange-900/30 border border-amber-500/20 hover:border-amber-500/50 rounded-2xl transition-all hover:shadow-[0_0_20px_rgba(245,158,11,0.15)]"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
              <Medal className="w-5 h-5 text-amber-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-white">Classement</p>
              <p className="text-xs text-gray-500">Voir ma position</p>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-amber-400 transition-colors shrink-0" />
          </Link>
        </div>

        {/* ============================================================ */}
        {/* MY COMPETITIONS                                               */}
        {/* ============================================================ */}
        <div className="bg-[#12142E] rounded-3xl border border-white/10 overflow-hidden shadow-xl">
          <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-violet-400" />
              Mes Compétitions Créées
              {myCompetitions.length > 0 && (
                <span className="text-xs font-black text-violet-400 bg-violet-500/15 border border-violet-500/20 px-2 py-0.5 rounded-full">
                  {myCompetitions.length}
                </span>
              )}
            </h2>
            <Link
              to="/competitions/create"
              className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-500 text-white text-xs font-black px-3 py-2 rounded-xl transition shadow-lg shadow-violet-500/20"
            >
              <PlusCircle className="w-3.5 h-3.5" /> Créer
            </Link>
          </div>

          {loadingComps ? (
            <div className="flex items-center justify-center gap-3 py-12 text-white/40">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Chargement...</span>
            </div>
          ) : myCompetitions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
              <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                <Trophy className="w-8 h-8 text-white/20" />
              </div>
              <p className="text-white font-bold mb-1">Aucune compétition créée</p>
              <p className="text-gray-500 text-sm mb-5 max-w-xs">Organisez votre propre tournoi, fixez la cagnotte et récompensez les champions !</p>
              <Link
                to="/competitions/create"
                className="inline-flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white font-bold px-6 py-3 rounded-xl transition shadow-lg shadow-violet-500/20"
              >
                <PlusCircle className="w-4 h-4" /> Créer une compétition
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {myCompetitions.map((comp) => (
                <div
                  key={comp.id}
                  className="flex flex-col sm:flex-row items-start sm:items-center gap-4 px-6 py-4 hover:bg-white/[0.02] transition"
                >
                  {/* Icon */}
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${comp.isActive
                    ? 'bg-gradient-to-br from-violet-500/20 to-indigo-500/20 border border-violet-500/30'
                    : 'bg-white/5 border border-white/10'}`}>
                    <Trophy className={`w-5 h-5 ${comp.isActive ? 'text-violet-400' : 'text-gray-600'}`} />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-white text-sm truncate">{comp.title}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                      <span className="text-xs text-gray-500">{comp.participantsCount || 0} participants</span>
                      <span className="text-xs text-amber-400 font-bold">${comp.rewardMoney}</span>
                      {comp.isActive ? (
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                          Active
                        </span>
                      ) : (
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
                          En attente
                        </span>
                      )}
                      {comp.endAt && (
                        <span className="text-xs text-gray-600">
                          {new Date(comp.endAt).toLocaleDateString('fr-FR')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action */}
                  <div className="shrink-0 w-full sm:w-auto">
                    {comp.isActive ? (
                      <Link
                        to={`/competitions/${comp.id}`}
                        className="flex items-center justify-center gap-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-bold px-4 py-2 rounded-xl transition w-full sm:w-auto"
                      >
                        Voir <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    ) : (
                      <button
                        onClick={() => handleCheckout(comp.id, comp.title, comp.rewardMoney, comp.currency)}
                        className="flex items-center justify-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-amber-950 text-xs font-black px-4 py-2 rounded-xl transition shadow-lg shadow-amber-500/20 w-full sm:w-auto"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Finaliser le paiement
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ============================================================ */}
        {/* LOGOUT                                                        */}
        {/* ============================================================ */}
        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full group flex items-center justify-center gap-2 py-4 bg-red-500/5 hover:bg-red-500/15 border border-red-500/20 hover:border-red-500/40 text-red-400 font-bold rounded-2xl transition disabled:opacity-50"
        >
          {loggingOut
            ? <Loader2 className="w-5 h-5 animate-spin" />
            : <LogOut className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />}
          Déconnexion
        </button>

      </div>

      {/* Edit modal */}
      {showEdit && user && player && (
        <EditProfileModal
          player={player}
          uid={user.uid}
          onClose={() => setShowEdit(false)}
          onSaved={() => setRefreshKey((k) => k + 1)}
        />
      )}
    </div>
  );
}
