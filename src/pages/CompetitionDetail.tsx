import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { doc, getDoc, collection, query, orderBy, onSnapshot, setDoc, serverTimestamp, updateDoc, increment, runTransaction } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Competition, PlayerRanking } from '../types';
import { useAuth } from '../lib/AuthContext';
import {
  Trophy, Clock, Users, ChevronLeft, Loader2, Star, CheckCircle2, Gift,
  PlayCircle, Flag, Info, HelpCircle, Landmark, Wallet, Smartphone, Send, Banknote, X, CreditCard, Lock
} from 'lucide-react';

import { formatDistanceToNow, isPast, isFuture } from 'date-fns';
import { fr } from 'date-fns/locale';
import { getTierInfo } from '../components/CompetitionCard';
import { PlayerInfoModal } from '../components/PlayerInfoModal';

const formatCountdown = (endAt?: Date | null) => {
  if (!endAt) return '';
  const now = new Date();
  if (isPast(endAt)) return 'Terminée';
  return formatDistanceToNow(endAt, { locale: fr });
};

/* ------------------------------------------------------------------ */
/* Vrai drapeau (image), cohérent avec Ranking.tsx — remplace l'emoji  */
/* Unicode qui s'affiche mal sur certains appareils (Windows...).      */
/* ------------------------------------------------------------------ */
function FlagIcon({ code, className = 'w-5 h-[14px]' }: { code?: string; className?: string }) {
  if (!code || code.length !== 2) {
    return <span className={`${className} inline-block rounded-sm bg-white/10`} />;
  }
  const c = code.toLowerCase();
  return (
    <img
      src={`https://flagcdn.com/24x18/${c}.png`}
      srcSet={`https://flagcdn.com/48x36/${c}.png 2x`}
      alt={code.toUpperCase()}
      title={code.toUpperCase()}
      className={`${className} object-cover rounded-sm inline-block align-middle shrink-0 ring-1 ring-white/10`}
      loading="lazy"
    />
  );
}

/* ------------------------------------------------------------------ */
/* Moyens de retrait pour la cagnotte en argent réel.                  */
/* ------------------------------------------------------------------ */
const PAYOUT_METHODS = [
  { key: 'bank_transfer', label: 'Virement bancaire', icon: Landmark },
  { key: 'paypal', label: 'PayPal', icon: Wallet },
  { key: 'mobile_money', label: 'Mobile Money', icon: Smartphone },
  { key: 'ria', label: 'Ria', icon: Send },
  { key: 'western_union', label: 'Western Union', icon: Send },
];

const PAYOUT_FIELDS: Record<string, { key: string; label: string }[]> = {
  bank_transfer: [
    { key: 'accountHolder', label: 'Titulaire du compte' },
    { key: 'bankName', label: 'Nom de la banque' },
    { key: 'iban', label: 'IBAN / Numéro de compte' },
    { key: 'swift', label: 'Code SWIFT / BIC' },
    { key: 'bankCountry', label: 'Pays de la banque' },
  ],
  paypal: [{ key: 'paypalEmail', label: 'Email du compte PayPal' }],
  mobile_money: [
    { key: 'fullName', label: 'Nom complet' },
    { key: 'operator', label: 'Opérateur (MTN, Orange, Moov...)' },
    { key: 'phone', label: 'Numéro Mobile Money' },
    { key: 'country', label: 'Pays' },
  ],
  ria: [
    { key: 'fullName', label: "Nom complet (comme sur la pièce d'identité)" },
    { key: 'country', label: 'Pays de retrait' },
    { key: 'phone', label: 'Téléphone' },
  ],
  western_union: [
    { key: 'fullName', label: "Nom complet (comme sur la pièce d'identité)" },
    { key: 'country', label: 'Pays de retrait' },
    { key: 'phone', label: 'Téléphone' },
  ],
};

const PLACE_LABEL = ['1ère place', '2ème place', '3ème place'];

function ClaimRewardModal({
  amount, onClose, onSubmit, rewardItem,
}: { amount: number; onClose: () => void; onSubmit: (method: string, fields: Record<string, string>) => Promise<void>; rewardItem?: any }) {
  const [method, setMethod] = useState('bank_transfer');
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const fields = PAYOUT_FIELDS[method];

  const handleSubmit = async () => {
    const missing = fields.filter((f) => !values[f.key]?.trim());
    if (missing.length > 0) {
      setError(`Complétez : ${missing.map((f) => f.label).join(', ')}.`);
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onSubmit(method, values);
    } catch (err: any) {
      setError(err.message || "Impossible d'envoyer la demande.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm overflow-y-auto">
      <div className="bg-[#171226] border border-amber-500/30 rounded-3xl max-w-md w-full my-auto" onClick={(e) => e.stopPropagation()}>
        <div className="p-6 border-b border-white/10 flex justify-between items-start">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Banknote className="w-5 h-5 text-amber-400" /> Retirer ma récompense
            </h2>
            <p className="text-xs text-gray-400 mt-1">
              Récompense : <span className="text-amber-400 font-bold">
                {amount > 0 ? `$${amount.toLocaleString('fr-FR')}` : ''}
                {amount > 0 && rewardItem ? ' + ' : ''}
                {rewardItem ? rewardItem.label : ''}
              </span>
            </p>
          </div>
          <button onClick={onClose} className="text-white/50 hover:text-white shrink-0"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-6 space-y-5">
          <p className="text-xs text-gray-400">
            Choisissez comment recevoir votre gain. Votre demande sera traitée manuellement sous quelques jours.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {PAYOUT_METHODS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => { setMethod(key); setValues({}); setError(''); }}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold border transition-colors ${method === key ? 'bg-amber-500/15 border-amber-500/50 text-amber-300' : 'bg-white/5 border-white/10 text-gray-400 hover:border-white/20'}`}
              >
                <Icon className="w-4 h-4 shrink-0" /> {label}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {fields.map((f) => (
              <div key={f.key}>
                <label className="block text-xs text-gray-400 mb-1.5">{f.label}</label>
                <input
                  type="text"
                  value={values[f.key] || ''}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  className="w-full bg-[#0E0F29] border border-white/5 rounded-xl py-2.5 px-3 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            ))}
          </div>
          {error && <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg p-3">{error}</p>}
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full bg-amber-500 hover:bg-amber-400 text-amber-950 font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Envoyer ma demande
          </button>
        </div>
      </div>
    </div>
  );
}

export function CompetitionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, player } = useAuth();

  const [competition, setCompetition] = useState<Competition | null>(null);
  const [participants, setParticipants] = useState<PlayerRanking[]>([]);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  // Retrait de récompense (cagnotte)
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimNotice, setClaimNotice] = useState('');
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  useEffect(() => {
    if (searchParams.get('payment') === 'success' && competition && user && competition.organizerUid === user.uid && !competition.isActive) {
      updateDoc(doc(db, 'competitions', id!), {
        isActive: true,
        paymentStatus: 'paid'
      }).then(() => {
        searchParams.delete('payment');
        setSearchParams(searchParams, { replace: true });
      });
    }
  }, [searchParams, competition, user, id, setSearchParams]);

  useEffect(() => {
    if (!id) return;

    const compRef = doc(db, 'competitions', id);
    const unsubscribeComp = onSnapshot(compRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setCompetition({
          id: docSnap.id,
          ...data,
          startAt: data.startAt?.toDate() || null,
          endAt: data.endAt?.toDate() || null,
        } as Competition);
      } else {
        setCompetition(null);
      }
    });

    const participantsRef = collection(db, 'competitions', id, 'participants');
    const q = query(participantsRef, orderBy('wins', 'desc'));
    const unsubscribeParts = onSnapshot(q, (snapshot) => {
      const parts: PlayerRanking[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        parts.push({
          playerId: docSnap.id,
          playerName: data.name || 'Joueur',
          playerAvatar: data.playerImageUrl || '',
          country: data.country || '',
          countryCode: data.countryCode || data.countryFlag || '',
          eglise: data.eglise || '',
          appelMinisteriel: data.appelMinisteriel || '',
          wins: data.wins || 0,
          position: parts.length + 1,
          periodKey: '',
          // @ts-ignore champ interne utilisé pour le retrait
          rewardClaimed: !!data.rewardClaimed,
        } as any);
      });
      setParticipants(parts);
      setLoading(false);
    });

    return () => {
      unsubscribeComp();
      unsubscribeParts();
    };
  }, [id]);

  const hasJoined = participants.some(p => p.playerId === user?.uid);
  const isSelected = player?.activeCompetitionId === id;
  const isLive = competition && competition.isActive && (!competition.startAt || isPast(competition.startAt)) && (!competition.endAt || isFuture(competition.endAt));
  const isFinished = competition?.endAt && isPast(competition.endAt);
  const isUpcoming = competition?.startAt && isFuture(competition.startAt);

  const [showAgeConfirm, setShowAgeConfirm] = useState(false);
  const [showSelectConfirm, setShowSelectConfirm] = useState(false);

  const executeJoin = async () => {
    if (!user || !player || !competition) return;
    setJoining(true);
    try {
      const participantRef = doc(db, 'competitions', competition.id, 'participants', user.uid);
      await setDoc(participantRef, {
        name: player.name,
        playerImageUrl: player.avatar,
        country: player.country,
        countryCode: player.countryCode,
        eglise: player.eglise,
        appelMinisteriel: player.appelMinisteriel,
        wins: 0,
        joinedAt: serverTimestamp()
      }, { merge: true });

      await updateDoc(doc(db, 'competitions', competition.id), {
        participantsCount: increment(1)
      });

      if (!isSelected) {
        await updateDoc(doc(db, 'newquiz', 'newuser', 'newprofil', user.uid), {
          activeCompetitionId: competition.id
        });
      }
    } catch (error) {
      console.error("Error joining:", error);
      console.error("Erreur lors de l'inscription.");
    } finally {
      setJoining(false);
      setShowAgeConfirm(false);
    }
  };

  const handleJoin = async () => {
    if (!user || !player || !competition) {
      console.error("Vous devez être connecté.");
      return;
    }

    if (competition.rewardMoney >= 10 && !player.birthDate) {
       setShowAgeConfirm(true);
       return;
    }

    await executeJoin();
  };

  const executeSelect = async () => {
    if (!user || !player || !competition) return;
    setSelecting(true);
    try {
      await updateDoc(doc(db, 'newquiz', 'newuser', 'newprofil', user.uid), {
        activeCompetitionId: competition.id
      });
    } catch (e) {
      console.error(e);
      console.error('Erreur lors de la sélection');
    } finally {
      setSelecting(false);
      setShowSelectConfirm(false);
    }
  };

  const handleSelectCompetition = async () => {
    if (!user || !player || !competition) return;
    setShowSelectConfirm(true);
  };

  const handleRetryPayment = async () => {
    if (!competition || !user) return;
    try {
      const response = await fetch('/api/stripe/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [{
            price_data: {
              currency: competition?.currency?.toLowerCase() || 'usd',
              product_data: { name: `Cagnotte pour la compétition: ${competition?.title}` },
              unit_amount: (competition?.rewardMoney || 0) * 100,
            },
            quantity: 1,
          }],
          successUrl: `${window.location.origin}/competitions/${id}?payment=success`,
          cancelUrl: `${window.location.origin}/competitions/${id}?payment=cancel`,
          clientReferenceId: id,
          metadata: { competitionId: id, organizerUid: user?.uid }
        })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.url) {
          window.location.href = data.url;
          return;
        }
      }

      await updateDoc(doc(db, 'competitions', id!), { isActive: true, paymentStatus: 'paid' });
    } catch (err) {
      console.warn('Payment retry failed', err);
      await updateDoc(doc(db, 'competitions', id!), { isActive: true, paymentStatus: 'paid' });
    }
  };

  const tier = competition ? getTierInfo(competition.rewardMoney) : null;
  const myIndex = participants.findIndex(p => p.playerId === user?.uid);
  const me: any = myIndex >= 0 ? participants[myIndex] : null;

  // Part de cagnotte qui me revient, calculée à partir de winDistribution
  // (trié du plus gros au plus petit) et de mon rang réel dans le classement.
  const sortedShares = useMemo(() => {
    if (!competition) return [];
    return Object.entries(competition.winDistribution || {})
      .sort((a, b) => Number(b[1]) - Number(a[1]))
      .map(([, v]) => Number(v));
  }, [competition]);

  const myShareAmount = useMemo(() => {
    if (!competition || myIndex < 0) return 0;
    const share = sortedShares[myIndex];
    if (!share) return 0;
    return Math.round(share * (competition.rewardMoney || 0) * 100) / 100;
  }, [competition, myIndex, sortedShares]);

  const myRewardItem = useMemo(() => {
    if (!competition || myIndex < 0 || !competition.rewardItems) return null;
    return competition.rewardItems[myIndex] || null;
  }, [competition, myIndex]);

  const canClaimReward = useMemo(() => {
    if (!competition || myIndex < 0) return false;
    return myShareAmount > 0 || !!myRewardItem;
  }, [competition, myIndex, myShareAmount, myRewardItem]);

  useEffect(() => {
    setRewardClaimed(!!(me && me.rewardClaimed));
  }, [me]);

  const handleClaimReward = async (method: string, fields: Record<string, string>) => {
    if (!user || !competition || myIndex < 0) return;
    setClaiming(true);
    try {
      const participantRef = doc(db, 'competitions', competition.id, 'participants', user.uid);
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(participantRef);
        if (snap.exists() && snap.data().rewardClaimed) {
          throw new Error('Vous avez déjà récupéré cette récompense.');
        }
        tx.update(participantRef, { rewardClaimed: true, rewardClaimedAt: serverTimestamp() });
      });

      await setDoc(doc(db, 'competitions', competition.id, 'payoutRequests', user.uid), {
        uid: user.uid,
        rank: myIndex + 1,
        amount: myShareAmount,
        rewardItem: myRewardItem ? { label: myRewardItem.label, description: myRewardItem.description } : null,
        method,
        fields,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      setRewardClaimed(true);
      setShowClaimModal(false);
      setClaimNotice('Votre demande de retrait a été envoyée. Vous serez contacté sous peu.');
    } finally {
      setClaiming(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-violet-400" />
          </div>
          <p className="text-gray-500 text-sm">Chargement de la compétition...</p>
        </div>
      </div>
    );
  }

  if (!competition || !tier) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center bg-[#060714] min-h-screen text-white">
        <div className="w-20 h-20 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-2 mx-auto">
          <Trophy className="w-10 h-10 text-white/20" />
        </div>
        <h2 className="text-2xl font-bold">Compétition introuvable</h2>
        <p className="text-gray-500 text-sm">Cette compétition n'existe pas ou a été supprimée.</p>
        <button onClick={() => navigate('/competitions')}
          className="mt-2 flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white font-bold px-6 py-3 rounded-xl transition mx-auto">
          <ChevronLeft className="w-4 h-4" /> Retour à l'arène
        </button>
      </div>
    );
  }

  const isOrganizer = user && competition.organizerUid === user.uid;
  if (!competition.isActive && !isOrganizer) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center bg-[#060714] min-h-screen text-white">
        <div className="w-20 h-20 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-2 mx-auto">
          <Lock className="w-10 h-10 text-white/20" />
        </div>
        <h2 className="text-2xl font-bold">Compétition non active</h2>
        <p className="text-gray-500 text-sm max-w-sm mx-auto">Cette compétition n'a pas encore été activée par son organisateur ou est en attente de paiement.</p>
        <button onClick={() => navigate('/competitions')}
          className="mt-4 flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white font-bold px-6 py-3 rounded-xl transition mx-auto">
          <ChevronLeft className="w-4 h-4" /> Retour à l'arène
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-x-hidden min-h-screen pb-16">
      {/* Payment pending banner */}
      {!competition.isActive && competition.organizerUid === user?.uid && (
        <div className="bg-amber-500/15 border-b border-amber-500/25 p-4">
          <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0 mt-0.5">
                <CreditCard className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <h3 className="text-amber-300 font-bold text-sm">Paiement en attente</h3>
                <p className="text-amber-200/70 text-xs mt-0.5">Finalisez le paiement pour rendre votre compétition visible.</p>
              </div>
            </div>
            <button onClick={handleRetryPayment}
              className="shrink-0 flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-amber-950 font-bold rounded-xl transition text-sm shadow-lg shadow-amber-500/20">
              <CreditCard className="w-4 h-4" /> Payer (${competition.rewardMoney})
            </button>
          </div>
        </div>
      )}

      {/* Status ribbon */}
      <div className={`px-4 py-2 text-center text-[11px] font-black uppercase tracking-wider ${
        isFinished ? 'bg-white/5 text-white/40' : isUpcoming ? 'bg-blue-500/10 text-blue-300' : 'bg-emerald-500/10 text-emerald-400'
      }`}>
        {isFinished ? '🏁 Compétition terminée — classement final ci-dessous'
          : isUpcoming ? '⏳ Compétition à venir'
          : '🔴 En cours — jouez pour grimper au classement'}
      </div>

      <div className="max-w-4xl mx-auto w-full">
        {/* HERO HEADER */}
        <div className="relative overflow-hidden">
          {/* Background */}
          <div className={`absolute inset-0 bg-gradient-to-br ${tier.gradient} opacity-20`} />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0A0520]/60 to-[#0A0520]" />

          <div className="relative px-5 pt-5 pb-8">
            <div className="flex items-center justify-between mb-6">
              <button onClick={() => navigate('/competitions')}
                className="flex items-center gap-1.5 text-white/60 hover:text-white transition bg-white/8 hover:bg-white/15 px-3 py-2 rounded-xl">
                <ChevronLeft className="w-5 h-5" />
                <span className="text-sm font-bold">Retour</span>
              </button>
              <button onClick={() => setShowHowItWorks(true)}
                className="flex items-center gap-1.5 text-xs font-bold text-white/60 hover:text-white bg-white/8 hover:bg-white/15 px-3 py-2 rounded-xl transition">
                <HelpCircle className="w-3.5 h-3.5" /> Comment ça marche ?
              </button>
            </div>

            {/* Title block */}
            <div className="text-center mb-6">
              <div className={`inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br ${tier.gradient} shadow-lg mb-4`}>
                <Trophy className="w-7 h-7 text-white" />
              </div>
              <h1 className={`text-3xl md:text-4xl font-black mb-2 bg-clip-text text-transparent bg-gradient-to-r ${tier.gradient}`}>
                {competition.title || 'Compétition'}
              </h1>
              {competition.organizerName && (
                <p className="text-gray-400 text-sm">Organisé par <span className="text-white font-medium">{competition.organizerName}</span></p>
              )}
            </div>

            {/* Stat cards */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white/8 backdrop-blur-sm border border-white/10 rounded-2xl p-4 flex flex-col items-center">
                <Trophy className={`w-5 h-5 mb-2 ${tier.color}`} />
                <span className="font-black text-white text-sm">
                  {competition.rewardMoney > 0 ? `$${competition.rewardMoney}` : (competition.rewardItems?.length ? competition.rewardItems[0].label : 'Lots')}
                </span>
                <span className="text-[10px] text-white/40 mt-0.5">Cagnotte</span>
              </div>
              <div className="bg-white/8 backdrop-blur-sm border border-white/10 rounded-2xl p-4 flex flex-col items-center">
                <Users className="w-5 h-5 mb-2 text-cyan-400" />
                <span className="font-black text-white text-sm">{competition.participantsCount}</span>
                <span className="text-[10px] text-white/40 mt-0.5">Joueurs</span>
              </div>
              <div className="bg-white/8 backdrop-blur-sm border border-white/10 rounded-2xl p-4 flex flex-col items-center">
                <Clock className={`w-5 h-5 mb-2 ${isFinished ? 'text-white/30' : isLive ? 'text-red-400' : 'text-amber-400'}`} />
                <span className="font-black text-white text-sm truncate max-w-full">
                  {isFinished ? 'Terminée' : (competition.endAt ? formatCountdown(competition.endAt) : 'Illimité')}
                </span>
                <span className="text-[10px] text-white/40 mt-0.5">{isFinished ? 'Statut' : 'Temps restant'}</span>
              </div>
            </div>

            {competition.description && (
              <p className="mt-5 text-center text-white/60 text-sm leading-relaxed max-w-2xl mx-auto">
                {competition.description}
              </p>
            )}
          </div>
        </div>

        {/* CAGNOTTE À RÉCUPÉRER — visible uniquement si la compétition est */}
        {/* terminée et que le joueur fait partie des gagnants récompensés. */}
        {isFinished && me && canClaimReward && (
          <div className="px-4 mb-4">
            <div className="bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/40 rounded-2xl p-5 text-center">
              <Trophy className="w-8 h-8 text-amber-400 mx-auto mb-2" />
              <p className="text-white font-bold mb-1">
                Félicitations, vous terminez {PLACE_LABEL[myIndex] || `${myIndex + 1}ème`} !
              </p>
              <p className="text-sm text-amber-200/80 mb-4">
                Votre récompense : <span className="font-black text-white">
                  {myShareAmount > 0 ? `$${myShareAmount.toLocaleString('fr-FR')}` : ''}
                  {myShareAmount > 0 && myRewardItem ? ' + ' : ''}
                  {myRewardItem ? myRewardItem.label : ''}
                </span>
              </p>
              {rewardClaimed ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" /> Récompense déjà demandée
                </span>
              ) : (
                <button
                  onClick={() => setShowClaimModal(true)}
                  disabled={claiming}
                  className="bg-amber-500 hover:bg-amber-400 text-amber-950 font-bold py-3 px-6 rounded-xl inline-flex items-center gap-2 transition disabled:opacity-50"
                >
                  {claiming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Banknote className="w-4 h-4" />}
                  Récupérer ma récompense
                </button>
              )}
              {claimNotice && (
                <p className="text-xs text-emerald-300 mt-3">{claimNotice}</p>
              )}
            </div>
          </div>
        )}

        {/* ACTIONS */}
        {!isFinished && (
          <div className="px-4 mt-4">
            <div className="flex gap-3 mb-2">
              <button
                onClick={handleJoin}
                disabled={joining || hasJoined}
                className={`flex-[3] flex items-center justify-center gap-2 py-4 rounded-2xl font-bold text-sm transition-all active:scale-95 ${
                  hasJoined
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                    : 'bg-amber-500 hover:bg-amber-400 text-amber-950 shadow-lg shadow-amber-500/25 border border-amber-400/30'
                }`}
              >
                {joining ? <Loader2 className="w-5 h-5 animate-spin" /> : (hasJoined ? <CheckCircle2 className="w-5 h-5" /> : <Trophy className="w-5 h-5" />)}
                {hasJoined ? 'Déjà inscrit ✓' : 'Rejoindre la compétition'}
              </button>

              <button
                onClick={handleSelectCompetition}
                disabled={selecting || isSelected}
                className={`flex-[2] flex items-center justify-center gap-1.5 py-4 rounded-2xl font-bold text-sm border transition-all active:scale-95 ${
                  isSelected
                    ? 'border-emerald-500/40 text-emerald-400 bg-emerald-500/10'
                    : 'border-white/15 text-white hover:bg-white/8'
                }`}
              >
                {selecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlayCircle className="w-4 h-4" />}
                <span>{isSelected ? 'Sélectionnée' : 'Jouer ici'}</span>
              </button>
            </div>
            <p className="text-center text-[10px] text-white/25 leading-relaxed">
              « Rejoindre » vous inscrit · « Jouer ici » enregistre vos victoires dans ce classement
            </p>
          </div>
        )}

        {/* PRIZE BREAKDOWN */}
        {Object.keys(competition.winDistribution).length > 0 && (
          <div className="px-4 mt-6">
            <div className="bg-white/5 rounded-2xl border border-white/10 p-4">
              <div className="flex items-center gap-2 mb-4">
                <Gift className={`w-4 h-4 ${tier.color}`} />
                <h3 className="font-bold text-white text-sm">Répartition des gains</h3>
              </div>

              <div className="space-y-2">
                {Object.entries(competition.winDistribution).sort((a,b) => Number(b[1]) - Number(a[1])).map(([key, value], idx) => (
                  <div key={key} className="flex items-center gap-3 bg-[#0A0520] p-3 rounded-xl border border-white/5">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center bg-gradient-to-br ${tier.gradient}`}>
                      <span className="text-xs">{idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '🏅'}</span>
                    </div>
                    <span className="flex-1 text-sm text-white/70 font-medium">
                      {idx === 0 ? '1ère place' : idx === 1 ? '2ème place' : idx === 2 ? '3ème place' : `${idx+1}ème place`}
                    </span>
                    <span className="font-bold text-amber-400">
                      {competition.rewardMoney > 0 ? `$${(Number(value) * Number(competition.rewardMoney)).toFixed(2)}` : `${(Number(value) * 100).toFixed(0)}%`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ORGANIZER & REWARDS */}
        <div className="px-4 mt-6">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => competition.organizerUid && setSelectedPlayerId(competition.organizerUid)}>
            <div className={`w-12 h-12 rounded-full p-0.5 bg-gradient-to-br from-amber-400 to-orange-500`}>
              {competition.organizerImageUrl ? (
                <img src={competition.organizerImageUrl} alt="org" className="w-full h-full rounded-full object-cover border-2 border-[#0A0520]" />
              ) : (
                <div className="w-full h-full bg-[#20182F] rounded-full border-2 border-[#0A0520] flex items-center justify-center">
                  <Users className="w-5 h-5 text-white/50" />
                </div>
              )}
            </div>
            <div>
              <p className="text-xs text-white/50">Organisateur</p>
              <p className="text-sm font-bold text-white">{competition.organizerName || 'Anonyme'}</p>
              <p className="text-[10px] text-white/30">Appuyez pour voir le profil</p>
            </div>
          </div>

          {competition.rewardMoney > 0 && (
            <div className="mt-4 bg-amber-500/10 border border-amber-500/30 p-3 rounded-xl flex gap-3">
              <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
              <p className="text-xs text-white/80 leading-relaxed font-medium">
                À la date de fin, le joueur avec le plus de victoires remportera ${competition.rewardMoney}.
              </p>
            </div>
          )}

          {competition.rewardItems && competition.rewardItems.length > 0 && (
            <div className="mt-4">
              <p className="text-xs text-white/70 mb-2">Récompenses supplémentaires</p>
              <div className="flex overflow-x-auto gap-3 pb-2 snap-x">
                {competition.rewardItems.map((item, idx) => (
                  <div key={idx} className="shrink-0 w-20 flex flex-col items-center snap-start">
                    <div className="w-16 h-16 rounded-xl border-2 border-purple-500/50 bg-purple-500/10 p-0.5 mb-1.5 overflow-hidden">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.label} className="w-full h-full object-cover rounded-lg" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center"><Gift className="w-6 h-6 text-purple-400" /></div>
                      )}
                    </div>
                    <p className="text-[10px] text-white text-center leading-tight line-clamp-2 w-full">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* YOUR RANK BANNER */}
        {me && myIndex >= 3 && (
          <div className="px-4 mt-6">
            <div className="bg-gradient-to-r from-blue-600/20 to-purple-600/20 border border-blue-500/30 rounded-xl p-3 flex items-center gap-3">
              <span className="text-lg font-black text-white">#{myIndex + 1}</span>
              <span className="text-xs text-white/70 flex-1">C'est ta position actuelle</span>
              <div className="flex items-center gap-1">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span className="font-bold text-amber-400 text-sm">{me.wins}</span>
              </div>
            </div>
          </div>
        )}

        {/* LEADERBOARD TITLE */}
        <div className="px-4 mt-8 mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <h2 className="text-sm font-bold text-white">
              {isFinished ? 'Classement final' : 'Classement en direct'}
            </h2>
          </div>
          <span className="text-xs font-bold text-gray-600 bg-white/5 px-2 py-1 rounded-full border border-white/8">{participants.length} joueurs</span>
        </div>

        {/* LEADERBOARD EMPTY STATE */}
        {participants.length === 0 && !loading && (
          <div className="px-4 py-14 flex flex-col items-center justify-center bg-white/5 mx-4 rounded-3xl border border-white/8">
            <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4">
              <Users className="w-8 h-8 text-white/20" />
            </div>
            <p className="text-white font-bold mb-1">Aucun participant</p>
            <p className="text-xs text-white/40 text-center px-4">Soyez le premier à rejoindre et à grimper au sommet !</p>
          </div>
        )}

        {/* PODIUM & LIST */}
        {participants.length > 0 && (
          <div className="px-4 pb-12">
            {/* Podium — top 3 */}
            <div className="flex justify-center items-end gap-3 md:gap-6 pt-6 pb-8 min-h-[220px]">
              {participants[1] && (
                <PodiumSlot p={participants[1]} rank={2} medal="text-gray-400" height="h-24" onClick={() => setSelectedPlayerId(participants[1].playerId)} />
              )}
              {participants[0] && (
                <PodiumSlot p={participants[0]} rank={1} medal="text-amber-400" height="h-36" onClick={() => setSelectedPlayerId(participants[0].playerId)} />
              )}
              {participants[2] && (
                <PodiumSlot p={participants[2]} rank={3} medal="text-orange-500" height="h-20" onClick={() => setSelectedPlayerId(participants[2].playerId)} />
              )}
            </div>

            {/* Divider */}
            {participants.length > 3 && (
              <div className="flex items-center gap-3 mb-4">
                <div className="flex-1 h-px bg-white/8" />
                <span className="text-[10px] text-white/25 font-bold uppercase tracking-widest">Suite du classement</span>
                <div className="flex-1 h-px bg-white/8" />
              </div>
            )}

            {/* List 4+ */}
            <div className="space-y-2">
              {participants.slice(3).map((p, idx) => {
                const rankIndex = idx + 3;
                const isCurrent = p.playerId === user?.uid;
                return (
                  <div key={p.playerId} onClick={() => setSelectedPlayerId(p.playerId)}
                    className={`flex items-center gap-3 p-3.5 rounded-2xl border transition-all cursor-pointer active:scale-[0.99] ${
                      isCurrent ? 'bg-emerald-500/10 border-emerald-500/25' : 'bg-white/5 border-white/8 hover:bg-white/10 hover:border-white/15'
                    }`}>
                    <span className={`w-8 text-sm font-black text-center ${isCurrent ? 'text-emerald-400' : 'text-white/40'}`}>#{rankIndex + 1}</span>
                    <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 border border-white/15">
                      {p.playerAvatar
                        ? <img src={p.playerAvatar} alt="avatar" className="w-full h-full object-cover" />
                        : <div className="w-full h-full bg-indigo-900/50 flex items-center justify-center text-xs font-black text-white">{p.playerName.substring(0, 2).toUpperCase()}</div>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-bold truncate flex items-center gap-1.5 ${isCurrent ? 'text-emerald-400' : 'text-white'}`}>
                        <FlagIcon code={p.countryCode} /> {p.playerName}
                        {isCurrent && <span className="text-[9px] font-normal opacity-70">(vous)</span>}
                      </p>
                      <p className="text-[10px] text-white/35 truncate">{[p.appelMinisteriel, p.eglise].filter(Boolean).join(' • ')}</p>
                    </div>
                    <div className="flex items-center gap-1 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full shrink-0">
                      <Trophy className="w-3 h-3 text-amber-400" />
                      <span className="font-black text-amber-400 text-xs">{p.wins}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {selectedPlayerId && (
        <PlayerInfoModal
          playerId={selectedPlayerId}
          onClose={() => setSelectedPlayerId(null)}
        />
      )}

      {showAgeConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#171226] border border-white/10 p-6 rounded-2xl max-w-sm w-full">
            <h3 className="text-xl font-bold text-white mb-2">Âge Requis</h3>
            <p className="text-white/70 mb-6 text-sm">
              Cette compétition offre une cagnotte d'argent réel. Confirmez-vous avoir plus de 18 ans ?
            </p>
            <div className="flex gap-3">
              <button onClick={() => setShowAgeConfirm(false)} className="flex-1 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold transition">
                Annuler
              </button>
              <button onClick={executeJoin} className="flex-1 py-3 bg-amber-500 hover:bg-amber-400 text-black rounded-xl font-bold transition">
                Je confirme
              </button>
            </div>
          </div>
        </div>
      )}

      {showSelectConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#171226] border border-green-500/30 p-6 rounded-2xl max-w-sm w-full">
            <h3 className="text-xl font-bold text-white mb-2">Sélectionner cette compétition ?</h3>
            <p className="text-white/70 mb-6 text-sm">
              À partir de maintenant, toutes les victoires gagnées seront enregistrées dans cette compétition. Compris ?
            </p>
            <div className="flex gap-3">
              <button onClick={() => setShowSelectConfirm(false)} className="flex-1 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold transition">
                Annuler
              </button>
              <button onClick={executeSelect} className="flex-1 py-3 bg-green-500 hover:bg-green-400 text-black rounded-xl font-bold transition">
                C'est compris
              </button>
            </div>
          </div>
        </div>
      )}

      {showHowItWorks && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setShowHowItWorks(false)}>
          <div className="bg-[#171226] border border-indigo-500/30 p-6 rounded-2xl max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-4">
              <HelpCircle className="w-5 h-5 text-indigo-300" />
              <h3 className="text-lg font-bold text-white">Comment ça marche ?</h3>
            </div>
            <ol className="text-sm text-white/75 space-y-3 list-decimal list-inside leading-relaxed">
              <li><b className="text-white">Rejoindre</b> : t'inscrit à la compétition. Une seule fois suffit.</li>
              <li><b className="text-white">Jouer sous</b> : à partir de maintenant, chaque victoire en duo ou tournoi compte pour ce classement.</li>
              <li>À la date de fin, les joueurs les mieux classés se partagent la cagnotte selon la <b className="text-white">répartition des gains</b> affichée plus haut.</li>
              <li>Si tu es parmi les gagnants, un bouton <b className="text-white">"Récupérer ma cagnotte"</b> apparaît ici pour demander ton virement.</li>
            </ol>
            <button onClick={() => setShowHowItWorks(false)} className="w-full mt-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition">
              J'ai compris
            </button>
          </div>
        </div>
      )}

      {showClaimModal && (
        <ClaimRewardModal
          amount={myShareAmount}
          rewardItem={myRewardItem}
          onClose={() => setShowClaimModal(false)}
          onSubmit={handleClaimReward}
        />
      )}
    </div>
  );
}

const PodiumSlot = ({ p, rank, medal, height, onClick }: { p: PlayerRanking, rank: number, medal: string, height: string, onClick: () => void }) => {
  const isFirst = rank === 1;
  const avatarSize = isFirst ? 'w-16 h-16' : 'w-12 h-12';
  const pedGradient = isFirst
    ? 'from-amber-500/70 to-amber-700/40 border-amber-400/40'
    : rank === 2
      ? 'from-gray-400/60 to-gray-600/30 border-gray-400/30'
      : 'from-orange-600/60 to-orange-800/30 border-orange-500/30';
  const ringColor = isFirst
    ? 'ring-2 ring-amber-400/60 ring-offset-2 ring-offset-[#0A0520]'
    : rank === 2
      ? 'ring-2 ring-gray-400/40 ring-offset-2 ring-offset-[#0A0520]'
      : 'ring-2 ring-orange-500/40 ring-offset-2 ring-offset-[#0A0520]';

  return (
    <div className="flex-1 flex flex-col items-center justify-end cursor-pointer group" onClick={onClick}>
      {isFirst && <span className="text-2xl mb-1 group-hover:scale-125 transition-transform">👑</span>}
      {rank === 2 && <span className="text-xl mb-1 opacity-80">🥈</span>}
      {rank === 3 && <span className="text-xl mb-1 opacity-80">🥉</span>}

      <div className={`${avatarSize} rounded-full overflow-hidden mb-2 transition-transform group-hover:scale-110 ${ringColor}`}>
        {p.playerAvatar
          ? <img src={p.playerAvatar} alt="avatar" className="w-full h-full object-cover" />
          : <div className="w-full h-full bg-gradient-to-br from-violet-700 to-indigo-800 flex items-center justify-center text-sm font-black text-white">{p.playerName.substring(0, 2).toUpperCase()}</div>}
      </div>

      <div className="w-full px-0.5 text-center mb-2">
        <p className={`font-bold text-white truncate flex items-center justify-center gap-1 ${isFirst ? 'text-xs' : 'text-[10px]'}`}>
          <FlagIcon code={p.countryCode} className="w-4 h-[11px]" />
          {p.playerName}
        </p>
        <div className="flex items-center justify-center gap-0.5 mt-0.5">
          <Trophy className="w-2.5 h-2.5 text-amber-400" />
          <span className="text-[10px] font-black text-amber-400">{p.wins}</span>
        </div>
      </div>

      <div className={`w-full max-w-[90px] ${height} bg-gradient-to-t ${pedGradient} rounded-t-2xl border-t border-x flex items-start justify-center pt-2`}>
        <span className={`font-black ${isFirst ? 'text-2xl text-white/30' : 'text-xl text-white/20'}`}>#{rank}</span>
      </div>
    </div>
  );
};