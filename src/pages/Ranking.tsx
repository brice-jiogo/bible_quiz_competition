import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  collection, query, where, orderBy, limit, startAfter, getDocs, getDoc, doc,
  onSnapshot, runTransaction, increment, serverTimestamp, addDoc, setDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../lib/AuthContext';
import {
  Medal, Trophy, Gift, HeartHandshake, Crown, X, ChevronLeft, ChevronRight,
  Globe2, MapPin, Loader2, Users, Church, Sparkles, Coins, CheckCircle2,
  PartyPopper, Gamepad2, Flame, Landmark, Smartphone, Send, Wallet, Banknote,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

/* ------------------------------------------------------------------ */
/* Reproduit exactement la génération des clés de période utilisée    */
/* côté Flutter (RankingUtils.generatePeriodKey) afin d'interroger    */
/* les MÊMES documents des collections "rankings" et "prize_pools".   */
/* ------------------------------------------------------------------ */
function dartWeekday(date) {
  const d = date.getDay(); // 0 = dimanche ... 6 = samedi
  return d === 0 ? 7 : d; // 1 = lundi ... 7 = dimanche
}

function isoWeekNumber(date) {
  const year = date.getFullYear();
  const firstJan = new Date(year, 0, 1);
  const firstMonday = new Date(firstJan);
  firstMonday.setDate(firstJan.getDate() - (dartWeekday(firstJan) - 1));
  const diffDays = Math.floor((date.getTime() - firstMonday.getTime()) / 86400000);
  return Math.floor(diffDays / 7) + 1;
}

function periodKeyFor(date, period) {
  if (period === 'week') {
    return `${date.getFullYear()}-W${String(isoWeekNumber(date)).padStart(2, '0')}`;
  }
  if (period === 'month') {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }
  return `${date.getFullYear()}`;
}

function previousPeriodKeyFor(period) {
  const now = new Date();
  if (period === 'week') {
    return periodKeyFor(new Date(now.getTime() - 7 * 86400000), 'week');
  }
  if (period === 'month') {
    const y = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    const m = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
    return periodKeyFor(new Date(y, m, 1), 'month');
  }
  return periodKeyFor(new Date(now.getFullYear() - 1, 0, 1), 'year');
}

// Extrait l'UID Firebase depuis l'ID d'un document "rankings"
// (format `${uid}_RankingPeriod.xxx_RankingScope.yyy_periodKey`).
function extractUid(rowId, period) {
  if (period === 'all') return rowId;
  const idx = rowId.indexOf('_RankingPeriod.');
  return idx === -1 ? rowId : rowId.slice(0, idx);
}

/* ------------------------------------------------------------------ */
/* Vrai drapeau (image), pas l'emoji Unicode : sur Windows/certains    */
/* navigateurs, les emoji drapeaux s'affichent comme du texte "US".    */
/* ------------------------------------------------------------------ */
function FlagIcon({ code, className = 'w-5 h-[14px]' }) {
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

const PAGE_SIZE = 15;

const PERIOD_TABS = [
  { key: 'week', label: 'Cette semaine' },
  { key: 'month', label: 'Ce mois-ci' },
  { key: 'year', label: 'Cette année' },
  { key: 'all', label: 'Total' },
];

const PERIOD_NOUN = { week: 'la semaine', month: 'le mois', year: "l'année" };
const PERIOD_LABEL = { week: 'Semaine', month: 'Mois', year: 'Année' };

// Barème du podium (coins + jours Premium) — différent pour chaque période :
// une année de classement "vaut" naturellement plus qu'une semaine.
const REWARD_TIERS_BY_PERIOD = {
  week: [
    { rank: 1, coins: 10000, premiumDays: 3, label: '1er', icon: '🥇', color: 'amber' },
    { rank: 2, coins: 5000, premiumDays: 2, label: '2ème', icon: '🥈', color: 'gray' },
    { rank: 3, coins: 3000, premiumDays: 1, label: '3ème', icon: '🥉', color: 'orange' },
  ],
  month: [
    { rank: 1, coins: 40000, premiumDays: 10, label: '1er', icon: '🥇', color: 'amber' },
    { rank: 2, coins: 20000, premiumDays: 6, label: '2ème', icon: '🥈', color: 'gray' },
    { rank: 3, coins: 10000, premiumDays: 3, label: '3ème', icon: '🥉', color: 'orange' },
  ],
  year: [
    { rank: 1, coins: 200000, premiumDays: 30, label: '1er', icon: '🥇', color: 'amber' },
    { rank: 2, coins: 100000, premiumDays: 15, label: '2ème', icon: '🥈', color: 'gray' },
    { rank: 3, coins: 50000, premiumDays: 7, label: '3ème', icon: '🥉', color: 'orange' },
  ],
};

// Moyens de retrait proposés pour la Cagnotte Spéciale (argent réel).
const PAYOUT_METHODS = [
  { key: 'bank_transfer', label: 'Virement bancaire', icon: Landmark },
  { key: 'paypal', label: 'PayPal', icon: Wallet },
  { key: 'mobile_money', label: 'Mobile Money', icon: Smartphone },
  { key: 'ria', label: 'Ria', icon: Send },
  { key: 'western_union', label: 'Western Union', icon: Send },
];

const PAYOUT_FIELDS = {
  bank_transfer: [
    { key: 'accountHolder', label: 'Titulaire du compte' },
    { key: 'bankName', label: 'Nom de la banque' },
    { key: 'iban', label: 'IBAN / Numéro de compte' },
    { key: 'swift', label: 'Code SWIFT / BIC' },
    { key: 'bankCountry', label: 'Pays de la banque' },
  ],
  paypal: [
    { key: 'paypalEmail', label: 'Email du compte PayPal' },
  ],
  mobile_money: [
    { key: 'fullName', label: 'Nom complet' },
    { key: 'operator', label: 'Opérateur (MTN, Orange, Moov...)' },
    { key: 'phone', label: 'Numéro Mobile Money' },
    { key: 'country', label: 'Pays' },
  ],
  ria: [
    { key: 'fullName', label: 'Nom complet (comme sur la pièce d\'identité)' },
    { key: 'country', label: 'Pays de retrait' },
    { key: 'phone', label: 'Téléphone' },
  ],
  western_union: [
    { key: 'fullName', label: 'Nom complet (comme sur la pièce d\'identité)' },
    { key: 'country', label: 'Pays de retrait' },
    { key: 'phone', label: 'Téléphone' },
  ],
};

/* ------------------------------------------------------------------ */
/* Une "page" de classement = une requête Firestore paginée (curseur  */
/* startAfter), donc on ne télécharge jamais plus de PAGE_SIZE joueurs */
/* à la fois — l'objectif "économiser les données".                   */
/* ------------------------------------------------------------------ */
async function fetchRankingPage({ period, scope, countryCode, cursor }) {
  if (period === 'all') {
    const constraints: any[] = [orderBy('wins', 'desc')];
    if (scope === 'country' && countryCode) {
      constraints.unshift(where('countryCode', '==', countryCode));
    }
    if (cursor) constraints.push(startAfter(cursor));
    constraints.push(limit(PAGE_SIZE + 1));

    const q = query(collection(db, 'newquiz', 'newuser', 'newprofil'), ...constraints);
    const snap = await getDocs(q);
    const docs = snap.docs;
    const hasMore = docs.length > PAGE_SIZE;
    const pageDocs = docs.slice(0, PAGE_SIZE);

    return {
      hasMore,
      lastDoc: pageDocs[pageDocs.length - 1] || null,
      players: pageDocs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          uid: d.id,
          playerName: data.name || 'Joueur',
          playerAvatar: data.avatar || '',
          countryCode: data.countryCode || '',
          eglise: data.eglise || '',
          wins: data.wins || 0,
        };
      }),
    };
  }

  const now = new Date();
  const periodKey = periodKeyFor(now, period);
  const constraints: any[] = [
    where('period', '==', `RankingPeriod.${period}`),
    where('scope', '==', `RankingScope.${scope}`),
    where('periodKey', '==', periodKey),
  ];
  if (scope === 'country' && countryCode) {
    constraints.push(where('countryCode', '==', countryCode));
  }
  constraints.push(orderBy('wins', 'desc'));
  if (cursor) constraints.push(startAfter(cursor));
  constraints.push(limit(PAGE_SIZE + 1));

  const q = query(collection(db, 'rankings'), ...constraints);
  const snap = await getDocs(q);
  const docs = snap.docs;
  const hasMore = docs.length > PAGE_SIZE;
  const pageDocs = docs.slice(0, PAGE_SIZE);

  return {
    hasMore,
    lastDoc: pageDocs[pageDocs.length - 1] || null,
    players: pageDocs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: extractUid(d.id, period),
        playerName: data.playerName || 'Joueur',
        playerAvatar: data.playerAvatar || '',
        countryCode: data.countryCode || '',
        eglise: data.eglise || '',
        wins: data.wins || 0,
      };
    }),
  };
}

async function fetchPreviousWinners(period) {
  const periodKey = previousPeriodKeyFor(period);
  const q = query(
    collection(db, 'rankings'),
    where('period', '==', `RankingPeriod.${period}`),
    where('scope', '==', 'RankingScope.world'),
    where('periodKey', '==', periodKey),
    orderBy('wins', 'desc'),
    limit(3),
  );
  const snap = await getDocs(q);
  return {
    periodKey,
    winners: snap.docs.map((d, i) => {
      const data = d.data();
      return {
        id: d.id,
        uid: extractUid(d.id, period),
        rank: i + 1,
        playerName: data.playerName || 'Joueur',
        playerAvatar: data.playerAvatar || '',
        countryCode: data.countryCode || '',
        wins: data.wins || 0,
      };
    }),
  };
}

// Ajoute une contribution réelle (Stripe) à la Cagnotte Spéciale d'une période.
// Le montant cumulé est stocké dans le champ "prise" (le champ "amount" reste
// réservé au montant individuel de chaque contribution).
async function contributeToPrizePool({ periodKey, amount, comment = '', isAnonymous = false, user, player }: any) {
  const prizePoolRef = doc(db, 'prize_pools', periodKey);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(prizePoolRef);
    if (!snap.exists()) {
      tx.set(prizePoolRef, {
        prise: amount,
        contributorsCount: 1,
        periodKey,
        jackpotClaimed: false,
        lastUpdated: serverTimestamp(),
      });
    } else {
      tx.update(prizePoolRef, {
        prise: increment(amount),
        contributorsCount: increment(1),
        lastUpdated: serverTimestamp(),
      });
    }
  });

  await addDoc(collection(db, 'prize_pools', periodKey, 'contributions'), {
    userId: user.uid,
    userName: isAnonymous ? 'Anonyme' : (player?.name || 'Joueur'),
    userAvatar: isAnonymous ? '' : (player?.avatar || ''),
    countryCode: player?.countryCode || '',
    amount,
    premiumDays: 0,
    comment: comment || '',
    createdAt: serverTimestamp(),
    isAnonymous: !!isAnonymous,
    reactions: {},
    replyCount: 0,
  });
}

// Récompense coins/Premium du barème (accessible au top 3, tiers par période).
async function claimTierReward({ uid, periodKey, tier }: any) {
  const playerRef = doc(db, 'newquiz', 'newuser', 'newprofil', uid);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(playerRef);
    if (!snap.exists()) throw new Error('Profil introuvable.');
    const data = snap.data();
    const claimed = data.claimedRewards || {};
    if (claimed[periodKey]) throw new Error('Cette récompense a déjà été récupérée.');

    const updates: Record<string, any> = {
      coins: increment(tier.coins),
      [`claimedRewards.${periodKey}`]: true,
    };
    if (tier.premiumDays > 0) {
      updates.manyDaysPremium = increment(tier.premiumDays);
      updates.premium = 1;
      if (!data.dateStartPremium) updates.dateStartPremium = serverTimestamp();
    }
    tx.update(playerRef, updates);
  });
}

// Demande de virement de la Cagnotte Spéciale — réservée au 1er de la période.
// L'argent réel ne peut pas être crédité automatiquement : on enregistre une
// demande de paiement que l'équipe traite manuellement.
async function submitJackpotClaim({ periodKey, uid, amount, method, fields }: any) {
  const poolRef = doc(db, 'prize_pools', periodKey);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(poolRef);
    const data = snap.exists() ? snap.data() : {};
    if (data.jackpotClaimed) throw new Error('La Cagnotte Spéciale a déjà été réclamée.');
    tx.set(poolRef, { jackpotClaimed: true, jackpotClaimedBy: uid, jackpotClaimedAt: serverTimestamp() }, { merge: true });
  });

  await setDoc(doc(db, 'prize_pools', periodKey, 'payoutRequests', uid), {
    uid,
    periodKey,
    amount,
    method,
    fields,
    status: 'pending',
    createdAt: serverTimestamp(),
  });
}

function Avatar({ name, url, size = 'w-10 h-10', ring = '' }) {
  return (
    <div className={`${size} ${ring} rounded-full overflow-hidden shrink-0 bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center`}>
      {url ? (
        <img src={url} alt={name} className="w-full h-full object-cover" />
      ) : (
        <span className="font-bold text-white text-xs">{(name || '?').substring(0, 2).toUpperCase()}</span>
      )}
    </div>
  );
}

function RowSkeleton() {
  return (
    <div className="grid grid-cols-4 items-center p-3 rounded-lg bg-[#0D0B1F]/50 border border-white/5 animate-pulse">
      <div className="h-3 w-6 bg-white/10 rounded" />
      <div className="col-span-2 flex items-center gap-3">
        <div className="w-6 h-6 rounded-full bg-white/10" />
        <div className="h-3 w-24 bg-white/10 rounded" />
      </div>
      <div className="h-3 w-10 bg-white/10 rounded justify-self-end" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Fiche joueur : ouverte au clic sur n'importe quelle ligne du       */
/* classement (podium inclus). Va chercher le profil complet.        */
/* ------------------------------------------------------------------ */
function PlayerProfileModal({ uid, onClose }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    getDoc(doc(db, 'newquiz', 'newuser', 'newprofil', uid))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) setProfile(snap.data());
        else setNotFound(true);
      })
      .catch(() => { if (!cancelled) setNotFound(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [uid]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-[#171226] border border-white/10 rounded-3xl max-w-sm w-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-24 bg-gradient-to-br from-violet-700 to-indigo-800">
          <button onClick={onClose} className="absolute top-3 right-3 text-white/70 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="p-8 flex flex-col items-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-violet-400" />
            <p className="text-sm text-white/50">Chargement du profil...</p>
          </div>
        ) : notFound ? (
          <div className="p-8 text-center text-white/50 text-sm">Profil introuvable.</div>
        ) : (
          <div className="px-6 pb-6">
            <div className="-mt-12 mb-4 flex justify-center">
              <Avatar
                name={profile.name}
                url={profile.avatar}
                size="w-24 h-24"
                ring="border-4 border-[#171226] shadow-xl"
              />
            </div>
            <div className="text-center mb-6">
              <h3 className="text-xl font-bold text-white">{profile.name || 'Joueur'}</h3>
              <p className="text-sm text-gray-400 flex items-center justify-center gap-1.5 mt-1">
                <FlagIcon code={profile.countryCode} />
                {profile.country || profile.countryCode || 'Pays inconnu'}
              </p>
              {profile.eglise && (
                <p className="text-xs text-violet-300/80 flex items-center justify-center gap-1 mt-1">
                  <Church className="w-3.5 h-3.5" /> {profile.eglise}
                </p>
              )}
              {profile.appelMinisteriel && (
                <p className="text-xs text-gray-500 mt-0.5">{profile.appelMinisteriel}</p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 mb-4">
              <div className="bg-white/5 rounded-xl p-3 text-center">
                <Trophy className="w-4 h-4 text-amber-400 mx-auto mb-1" />
                <p className="text-lg font-black text-white leading-none">{profile.wins || 0}</p>
                <p className="text-[10px] text-gray-500 mt-1">Victoires</p>
              </div>
              <div className="bg-white/5 rounded-xl p-3 text-center">
                <Gamepad2 className="w-4 h-4 text-cyan-400 mx-auto mb-1" />
                <p className="text-lg font-black text-white leading-none">{profile.gamesPlayed || 0}</p>
                <p className="text-[10px] text-gray-500 mt-1">Parties</p>
              </div>
              <div className="bg-white/5 rounded-xl p-3 text-center">
                <Flame className="w-4 h-4 text-orange-400 mx-auto mb-1" />
                <p className="text-lg font-black text-white leading-none">{profile.bestStreak || 0}</p>
                <p className="text-[10px] text-gray-500 mt-1">Meilleure série</p>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 text-xs text-gray-400">
              <span className="flex items-center gap-1"><Coins className="w-3.5 h-3.5 text-amber-400" /> {profile.coins ?? 0} coins</span>
              <span>Niveau {profile.level || 1}</span>
              {profile.premium === 1 && (
                <span className="flex items-center gap-1 text-violet-300"><Crown className="w-3.5 h-3.5" /> Premium</span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Formulaire de retrait de la Cagnotte Spéciale — uniquement pour le  */
/* joueur classé 1er de la période concernée.                         */
/* ------------------------------------------------------------------ */
function JackpotClaimModal({ periodKey, amount, uid, onClose, onSuccess }) {
  const [method, setMethod] = useState('bank_transfer');
  const [values, setValues] = useState({});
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
      await submitJackpotClaim({ periodKey, uid, amount, method, fields: values });

      // Notification email à l'admin (non bloquant)
      try {
        await fetch('/api/notify/reward-claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'jackpot',
            playerUid: uid,
            periodKey,
            amount,
            method,
            fields: values,
          }),
        });
      } catch (emailErr) {
        console.warn('Email notification failed (non-blocking):', emailErr);
      }

      onSuccess();
    } catch (err) {
      setError(err.message || "Impossible d'envoyer la demande.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm overflow-y-auto">
      <div className="bg-[#171226] border border-amber-500/30 rounded-3xl max-w-md w-full my-auto">
        <div className="p-6 border-b border-white/10 flex justify-between items-start">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Banknote className="w-5 h-5 text-amber-400" /> Récupérer la Cagnotte Spéciale
            </h2>
            <p className="text-xs text-gray-400 mt-1">
              Montant à recevoir : <span className="text-amber-400 font-bold">${amount.toLocaleString('fr-FR')}</span>
            </p>
          </div>
          <button onClick={onClose} className="text-white/50 hover:text-white shrink-0"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-xs text-gray-400">
            Choisissez comment vous souhaitez recevoir votre virement. Notre équipe traitera votre demande manuellement sous quelques jours.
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
            Envoyer ma demande de virement
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Panneau Récompenses & Gagnants : cagnotte réelle en direct,        */
/* formulaire de contribution Stripe, gagnants de la période          */
/* précédente, barème par période et retrait de la Cagnotte Spéciale. */
/* ------------------------------------------------------------------ */
function RewardsModal({ period, onClose, onOpenProfile }) {
  const { user, player } = useAuth();
  const navigate = useNavigate();

  const [prizePool, setPrizePool] = useState(null);
  const [previous, setPrevious] = useState({ periodKey: '', winners: [] });
  const [previousPool, setPreviousPool] = useState(null);
  const [loadingPrevious, setLoadingPrevious] = useState(true);
  const [amount, setAmount] = useState(10);
  const [paying, setPaying] = useState(false);
  const [claimingRank, setClaimingRank] = useState(null);
  const [tierClaimedNow, setTierClaimedNow] = useState(false);
  const [showJackpotForm, setShowJackpotForm] = useState(false);
  const [jackpotClaimedNow, setJackpotClaimedNow] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const tiers = REWARD_TIERS_BY_PERIOD[period] || REWARD_TIERS_BY_PERIOD.week;
  const currentPeriodKey = period !== 'all' ? periodKeyFor(new Date(), period) : null;

  // Cagnotte en direct pour la période EN COURS (celle qu'on alimente).
  useEffect(() => {
    if (!currentPeriodKey) { setPrizePool(null); return; }
    const ref = doc(db, 'prize_pools', currentPeriodKey);
    const unsub = onSnapshot(ref, (snap) => {
      setPrizePool(snap.exists() ? snap.data() : { prise: 0, contributorsCount: 0 });
    }, () => setPrizePool({ prise: 0, contributorsCount: 0 }));
    return () => unsub();
  }, [currentPeriodKey]);

  // Gagnants de la période précédente + cagnotte de cette période (à réclamer).
  useEffect(() => {
    if (period === 'all') { setPrevious({ periodKey: '', winners: [] }); setLoadingPrevious(false); return; }
    setLoadingPrevious(true);
    fetchPreviousWinners(period)
      .then(setPrevious)
      .catch(() => setPrevious({ periodKey: '', winners: [] }))
      .finally(() => setLoadingPrevious(false));
  }, [period]);

  useEffect(() => {
    if (!previous.periodKey) { setPreviousPool(null); return; }
    const ref = doc(db, 'prize_pools', previous.periodKey);
    const unsub = onSnapshot(ref, (snap) => {
      setPreviousPool(snap.exists() ? snap.data() : { prise: 0, jackpotClaimed: false });
    });
    return () => unsub();
  }, [previous.periodKey]);

  const alreadyClaimedTier = player?.claimedRewards?.[previous.periodKey] === true;
  const champion = previous.winners[0];
  const isChampion = user && champion && champion.uid === user.uid;
  const jackpotAmount = previousPool?.prise || 0;
  const jackpotAlreadyClaimed = previousPool?.jackpotClaimed === true;

  const handleContribute = async () => {
    if (!user) { navigate('/login'); return; }
    if (!currentPeriodKey) return;
    if (!amount || amount < 1) {
      setActionError('Entrez un montant valide.');
      return;
    }
    setActionError('');
    setPaying(true);
    try {
      const response = await fetch('/api/stripe/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [{
            price_data: {
              currency: 'usd',
              product_data: { name: `Contribution à la Cagnotte Spéciale (${currentPeriodKey})` },
              unit_amount: Math.round(amount * 100),
            },
            quantity: 1,
          }],
          successUrl: `${window.location.origin}${window.location.pathname}?contribution=success&periodKey=${currentPeriodKey}&amount=${amount}`,
          cancelUrl: `${window.location.origin}${window.location.pathname}?contribution=cancel`,
          clientReferenceId: user.uid,
          metadata: { type: 'prize_pool_contribution', periodKey: currentPeriodKey, contributorUid: user.uid },
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.url) { window.location.href = data.url; return; }
      }

      // Stripe non configuré (environnement de dev) : on enregistre directement.
      console.warn('Stripe indisponible, contribution enregistrée directement (dev).');
      await contributeToPrizePool({ periodKey: currentPeriodKey, amount, user, player });
      setActionSuccess(`Merci ! $${amount} ajoutés à la Cagnotte Spéciale.`);
    } catch (err) {
      console.error(err);
      setActionError('Erreur lors de la contribution. Réessayez.');
    } finally {
      setPaying(false);
    }
  };

  const handleClaimTier = async (tier) => {
    if (!user || !previous.periodKey) return;
    setActionError('');
    setClaimingRank(tier.rank);
    try {
      await claimTierReward({ uid: user.uid, periodKey: previous.periodKey, tier });
      setTierClaimedNow(true);
      setActionSuccess(`Récompense récupérée : ${tier.coins.toLocaleString('fr-FR')} coins${tier.premiumDays ? ` + ${tier.premiumDays}j Premium` : ''} !`);
    } catch (err) {
      setActionError(err.message || 'Impossible de récupérer la récompense.');
    } finally {
      setClaimingRank(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="bg-[#171226] border border-white/10 rounded-3xl max-w-xl w-full my-auto max-h-[90vh] flex flex-col">

        <div className="p-6 border-b border-white/10 flex justify-between items-center sticky top-0 bg-[#171226] z-10 rounded-t-3xl">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Gift className="w-6 h-6 text-amber-400" />
            Récompenses & Gagnants
          </h2>
          <button onClick={onClose} className="text-white/50 hover:text-white transition">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-8">

          {period === 'all' ? (
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 text-center text-white/60 text-sm">
              Choisissez "Cette semaine", "Ce mois-ci" ou "Cette année" en haut de la page pour voir la Cagnotte Spéciale et les gagnants de cette période.
            </div>
          ) : (
            <>
              {/* Cagnotte Spéciale réelle en direct — remise au 1er uniquement */}
              <div className="bg-gradient-to-br from-indigo-900/40 to-blue-900/40 border border-blue-500/30 rounded-2xl p-6 text-center">
                <h3 className="text-lg font-black text-blue-200 mb-1">Cagnotte Spéciale</h3>
                <p className="text-blue-200/70 text-sm mb-4">
                  Alimentée par les dons de la communauté, remise en argent réel au <span className="font-bold text-white">1er</span> de {PERIOD_NOUN[period]} uniquement.
                </p>
                <div className="flex items-center justify-center gap-6 mb-5">
                  <div>
                    <p className="text-3xl font-black text-white">
                      {prizePool ? `$${(prizePool.prise || 0).toLocaleString('fr-FR')}` : <Loader2 className="w-6 h-6 animate-spin inline" />}
                    </p>
                    <p className="text-xs text-blue-200/60 mt-1">Cagnotte en cours</p>
                  </div>
                  <div className="w-px h-10 bg-white/10" />
                  <div>
                    <p className="text-3xl font-black text-white">{prizePool?.contributorsCount ?? 0}</p>
                    <p className="text-xs text-blue-200/60 mt-1">Contributeurs</p>
                  </div>
                </div>

                {user ? (
                  <div className="flex items-center gap-2">
                    <div className="flex-1 flex items-center gap-1 bg-black/20 rounded-xl px-3 py-2">
                      <span className="text-white/60 text-sm">$</span>
                      <input
                        type="number"
                        min="1"
                        value={amount}
                        onChange={(e) => setAmount(Number(e.target.value))}
                        className="w-full bg-transparent text-white text-sm font-bold focus:outline-none"
                        aria-label="Montant à contribuer en dollars"
                      />
                    </div>
                    <button
                      onClick={handleContribute}
                      disabled={paying}
                      className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 px-5 rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50 shrink-0"
                    >
                      {paying ? <Loader2 className="w-4 h-4 animate-spin" /> : <HeartHandshake className="w-4 h-4" />}
                      Contribuer
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => navigate('/login')}
                    className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-6 rounded-xl flex items-center justify-center gap-2 w-full transition"
                  >
                    <HeartHandshake className="w-5 h-5" />
                    Se connecter pour contribuer
                  </button>
                )}
              </div>

              {/* Bandeau champion : uniquement si l'utilisateur est le 1er de la période précédente */}
              {isChampion && jackpotAmount > 0 && (
                <div className="bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/40 rounded-2xl p-5 text-center">
                  <PartyPopper className="w-8 h-8 text-amber-400 mx-auto mb-2" />
                  <p className="text-white font-bold mb-1">
                    Félicitations, vous êtes le grand gagnant{period === 'week' ? ' de la semaine' : period === 'month' ? ' du mois' : " de l'année"} précédent{period === 'month' ? '' : 'e'} !
                  </p>
                  <p className="text-sm text-amber-200/80 mb-4">
                    Cagnotte Spéciale à recevoir : <span className="font-black text-white">${jackpotAmount.toLocaleString('fr-FR')}</span>
                  </p>
                  {jackpotAlreadyClaimed || jackpotClaimedNow ? (
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" /> Demande de virement envoyée
                    </span>
                  ) : (
                    <button
                      onClick={() => setShowJackpotForm(true)}
                      className="bg-amber-500 hover:bg-amber-400 text-amber-950 font-bold py-3 px-6 rounded-xl inline-flex items-center gap-2 transition"
                    >
                      <Banknote className="w-4 h-4" /> Récupérer ma Cagnotte Spéciale
                    </button>
                  )}
                </div>
              )}

              {/* Messages d'action */}
              {actionError && (
                <p className="text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl p-3">{actionError}</p>
              )}
              {actionSuccess && (
                <p className="text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 flex items-center gap-2">
                  <PartyPopper className="w-4 h-4" /> {actionSuccess}
                </p>
              )}

              {/* Barème du podium — spécifique à la période sélectionnée */}
              <div>
                <h3 className="text-sm font-bold text-white/50 uppercase tracking-widest mb-4">
                  Barème du podium — {PERIOD_LABEL[period]}
                </h3>
                <div className="space-y-3">
                  {tiers.map((tier) => (
                    <div key={tier.rank} className={`flex items-center gap-4 p-4 rounded-xl border ${
                      tier.color === 'amber' ? 'border-amber-500/20 bg-amber-500/10 text-amber-400'
                        : tier.color === 'gray' ? 'border-gray-500/20 bg-gray-500/10 text-gray-400'
                        : 'border-orange-500/20 bg-orange-500/10 text-orange-400'
                    }`}>
                      <span className="text-2xl">{tier.icon}</span>
                      <div className="flex-1">
                        <p className="font-bold text-white">{tier.label} Place</p>
                        <div className="flex gap-4 mt-1">
                          <span className="text-xs font-bold flex items-center gap-1"><span className="text-base">🪙</span> {tier.coins.toLocaleString('fr-FR')} Coins</span>
                          <span className="text-xs font-bold flex items-center gap-1"><Crown className="w-3 h-3" /> {tier.premiumDays}j Premium</span>
                        </div>
                      </div>
                      {tier.rank === 1 && (
                        <span className="text-[10px] uppercase font-bold text-blue-300 bg-blue-500/10 border border-blue-500/30 rounded-full px-2 py-1 shrink-0">+ Cagnotte $</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Gagnants de la période précédente, avec données réelles */}
              <div>
                <h3 className="text-sm font-bold text-white/50 uppercase tracking-widest mb-4">
                  Gagnants — {PERIOD_NOUN[period]} précédente
                </h3>
                {loadingPrevious ? (
                  <div className="space-y-2">
                    {[0, 1, 2].map((i) => <RowSkeleton key={i} />)}
                  </div>
                ) : previous.winners.length === 0 ? (
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6 text-center text-white/50 text-sm">
                    Pas encore de gagnants enregistrés pour la période précédente.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {previous.winners.map((w) => {
                      const tier = tiers[w.rank - 1];
                      const isMe = user && w.uid === user.uid;
                      const claimed = isMe && (tierClaimedNow || alreadyClaimedTier);
                      return (
                        <div
                          key={w.id}
                          className="flex items-center gap-3 p-3 bg-[#0E0F29] border border-white/5 rounded-xl cursor-pointer hover:border-white/20 transition-colors"
                          onClick={() => onOpenProfile(w.uid)}
                        >
                          <span className="text-xl w-6 text-center">{tier?.icon}</span>
                          <Avatar name={w.playerName} url={w.playerAvatar} size="w-9 h-9" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                              <FlagIcon code={w.countryCode} /> {w.playerName}
                              {isMe && <span className="text-[10px] text-violet-300 font-normal">(vous)</span>}
                            </p>
                            <p className="text-xs text-gray-500">{w.wins} victoires</p>
                          </div>
                          {isMe && tier && (
                            claimed ? (
                              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 shrink-0">
                                <CheckCircle2 className="w-4 h-4" /> Récupérée
                              </span>
                            ) : (
                              <button
                                onClick={(e) => { e.stopPropagation(); handleClaimTier(tier); }}
                                disabled={claimingRank === tier.rank}
                                className="text-xs font-bold text-amber-950 bg-amber-400 hover:bg-amber-300 rounded-lg px-3 py-1.5 flex items-center gap-1.5 shrink-0 transition disabled:opacity-50"
                              >
                                {claimingRank === tier.rank ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                Coins
                              </button>
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {showJackpotForm && user && (
        <JackpotClaimModal
          periodKey={previous.periodKey}
          amount={jackpotAmount}
          uid={user.uid}
          onClose={() => setShowJackpotForm(false)}
          onSuccess={() => {
            setShowJackpotForm(false);
            setJackpotClaimedNow(true);
            setActionSuccess('Votre demande de virement a été envoyée. Notre équipe vous contactera sous peu.');
          }}
        />
      )}
    </div>
  );
}

export function Ranking() {
  const { player, user, loading: authLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [period, setPeriod] = useState('week');
  const [scope, setScope] = useState('world');
  const [leaders, setLeaders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showRewards, setShowRewards] = useState(false);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [contributionNotice, setContributionNotice] = useState('');

  // Pile de curseurs Firestore : cursors[i] = point de départ de la page i.
  const [cursors, setCursors] = useState([null]);
  const [pageIndex, setPageIndex] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const countryCode = player?.countryCode || '';
  const handledContribution = useRef(false);

  const loadPage = useCallback(async (targetPageIndex, cursorList) => {
    setLoading(true);
    try {
      const cursor = cursorList[targetPageIndex] || null;
      const result = await fetchRankingPage({ period, scope, countryCode, cursor });
      setLeaders(result.players);
      setHasMore(result.hasMore);
      setCursors((prev) => {
        const next = [...prev];
        if (result.lastDoc) next[targetPageIndex + 1] = result.lastDoc;
        return next;
      });
    } catch (error) {
      console.log('Classement indisponible pour le moment', error);
      setLeaders([]);
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  }, [period, scope, countryCode]);

  // Réinitialise la pagination à chaque changement de filtre.
  useEffect(() => {
    setCursors([null]);
    setPageIndex(0);
    loadPage(0, [null]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, scope]);

  // Retour de Stripe : on enregistre la contribution puis on ouvre le panneau.
  useEffect(() => {
    if (authLoading) return;
    if (handledContribution.current) return;
    const params = new URLSearchParams(location.search);
    const status = params.get('contribution');
    if (!status) return;
    handledContribution.current = true;

    if (status === 'success' && user) {
      const periodKey = params.get('periodKey');
      const amount = Number(params.get('amount'));
      if (periodKey && amount > 0) {
        contributeToPrizePool({ periodKey, amount, user, player })
          .then(() => setContributionNotice(`Merci pour votre contribution de $${amount} à la Cagnotte Spéciale !`))
          .catch(() => setContributionNotice("La contribution n'a pas pu être enregistrée."))
          .finally(() => setShowRewards(true));
      }
    }
    navigate(location.pathname, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search, user, authLoading]);

  const goNext = () => {
    if (!hasMore || loading) return;
    const next = pageIndex + 1;
    setPageIndex(next);
    loadPage(next, cursors);
  };

  const goPrev = () => {
    if (pageIndex === 0 || loading) return;
    const prev = pageIndex - 1;
    setPageIndex(prev);
    loadPage(prev, cursors);
  };

  const top3 = pageIndex === 0 ? leaders.slice(0, 3) : [];
  const others = pageIndex === 0 ? leaders.slice(3) : leaders;
  const startPosition = pageIndex * PAGE_SIZE + (pageIndex === 0 ? 4 : 1);

  return (
    <div className="flex-1 p-4 md:p-8 pb-24 md:pb-8">
      <div className="max-w-4xl mx-auto space-y-8">

        <div className="text-center relative py-6">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 bg-violet-600/10 rounded-full blur-[100px] -z-10 animate-pulse" />
          <div className="w-16 h-16 bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-xl border border-amber-400/30">
            <Medal className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-3xl md:text-5xl font-black text-white tracking-tight uppercase mb-2">Classement Général</h1>
          <p className="text-gray-400 text-sm">Les meilleurs champions de la Bible Quiz Arena</p>

          <button
            onClick={() => setShowRewards(true)}
            className="mt-6 inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500/10 to-orange-500/10 hover:from-amber-500/20 hover:to-orange-500/20 border border-amber-500/20 hover:border-amber-400/40 rounded-2xl text-amber-400 font-bold text-sm transition-all shadow-[0_0_30px_rgba(245,158,11,0.15)] uppercase tracking-wider text-xs"
          >
            <Gift className="w-4 h-4" />
            Voir les Récompenses & Gagnants
          </button>

          {contributionNotice && (
            <div className="mt-4 max-w-md mx-auto text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-2xl p-4 flex items-center justify-center gap-2">
              <PartyPopper className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{contributionNotice}</span>
            </div>
          )}
        </div>

        {/* Period tabs */}
        <div className="flex bg-[#12142E] rounded-2xl p-1.5 border border-white/10 max-w-2xl mx-auto overflow-x-auto gap-1">
          {PERIOD_TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setPeriod(key)}
              className={`flex-1 px-4 py-3 rounded-xl text-xs font-black transition whitespace-nowrap uppercase tracking-wider ${
                period === key
                  ? 'bg-violet-600 border border-violet-500 text-white shadow-lg shadow-violet-500/20'
                  : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Scope selector */}
        {countryCode && (
          <div className="flex justify-center">
            <div className="flex bg-[#12142E] rounded-2xl p-1 border border-white/10 gap-1">
              <button
                onClick={() => setScope('world')}
                className={`flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                  scope === 'world' ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30' : 'text-gray-500 hover:text-white border border-transparent'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5" /> Monde
              </button>
              <button
                onClick={() => setScope('country')}
                className={`flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                  scope === 'country' ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30' : 'text-gray-500 hover:text-white border border-transparent'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" /> Mon pays
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="space-y-2 max-w-2xl mx-auto pt-6">
            {Array.from({ length: 8 }).map((_, i) => <RowSkeleton key={i} />)}
          </div>
        ) : leaders.length === 0 ? (
          <div className="text-center py-20 flex flex-col items-center justify-center bg-[#12142E]/40 border border-white/6 rounded-3xl max-w-2xl mx-auto px-6">
            <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/8 flex items-center justify-center mb-4">
              <Users className="w-8 h-8 text-white/20" />
            </div>
            <h3 className="text-lg font-bold text-white mb-1">Aucun joueur classé</h3>
            <p className="text-gray-500 text-sm mb-6 max-w-xs">
              Aucun participant n'est encore enregistré pour cette période{scope === 'country' ? ' dans votre pays' : ''}.
            </p>
            {scope === 'country' && (
              <button onClick={() => setScope('world')} className="text-cyan-400 text-sm font-bold hover:underline flex items-center gap-1.5">
                <Globe2 className="w-4 h-4" /> Voir le classement mondial
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {/* Podium — top 3 */}
            {top3.length > 0 && (
              <div className="relative overflow-hidden rounded-3xl border border-white/5 p-6 bg-gradient-to-b from-[#12142E]/30 to-[#0A0520]/80">
                <div className="flex justify-center items-end gap-3 md:gap-8 pt-8 pb-4 min-h-[240px]">
                  {top3[1] && (
                    <button type="button" onClick={() => setSelectedUid(top3[1].uid)} className="flex flex-col items-center group flex-1 max-w-[120px]">
                      <span className="text-2xl mb-1.5 opacity-90 group-hover:scale-110 transition-transform">🥈</span>
                      <div className="w-16 h-16 rounded-full overflow-hidden border-4 border-gray-400/50 ring-4 ring-gray-400/10 ring-offset-2 ring-offset-[#0A0520] mb-3 group-hover:scale-105 transition-transform shadow-lg">
                        {top3[1].playerAvatar ? (
                          <img src={top3[1].playerAvatar} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-slate-600 to-slate-700 flex items-center justify-center text-sm font-black text-white">
                            {top3[1].playerName.substring(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <p className="text-xs font-bold text-gray-300 truncate w-full text-center flex items-center justify-center gap-1 mb-1">
                        <FlagIcon code={top3[1].countryCode} className="w-3.5 h-[11px]" />
                        <span className="truncate">{top3[1].playerName}</span>
                      </p>
                      <p className="text-[10px] font-black text-amber-400/80 mb-3 font-mono">{top3[1].wins} 🏆</p>
                      <div className="w-full h-20 bg-gradient-to-t from-gray-500/40 to-gray-500/10 border-t border-x border-gray-400/20 rounded-t-2xl flex items-start justify-center pt-2.5">
                        <span className="text-xl font-black text-gray-400/40">#2</span>
                      </div>
                    </button>
                  )}

                  {top3[0] && (
                    <button type="button" onClick={() => setSelectedUid(top3[0].uid)} className="flex flex-col items-center group flex-1 max-w-[130px] -translate-y-4">
                      <span className="text-3xl mb-1 group-hover:scale-125 transition-transform">👑</span>
                      <div className="w-20 h-20 rounded-full overflow-hidden border-4 border-amber-400 ring-4 ring-amber-400/10 ring-offset-2 ring-offset-[#0A0520] mb-3 group-hover:scale-105 transition-transform shadow-[0_0_30px_rgba(245,158,11,0.25)]">
                        {top3[0].playerAvatar ? (
                          <img src={top3[0].playerAvatar} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-lg font-black text-white">
                            {top3[0].playerName.substring(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <p className="text-sm font-black text-amber-300 truncate w-full text-center flex items-center justify-center gap-1 mb-1">
                        <FlagIcon code={top3[0].countryCode} className="w-4 h-3" />
                        <span className="truncate">{top3[0].playerName}</span>
                      </p>
                      <p className="text-xs font-black text-amber-400 mb-3 font-mono">{top3[0].wins} 🏆</p>
                      <div className="w-full h-28 bg-gradient-to-t from-amber-500/40 to-amber-500/10 border-t border-x border-amber-400/30 rounded-t-2xl flex items-start justify-center pt-2.5 shadow-[0_0_20px_rgba(245,158,11,0.1)]">
                        <span className="text-2xl font-black text-amber-400/40">#1</span>
                      </div>
                    </button>
                  )}

                  {top3[2] && (
                    <button type="button" onClick={() => setSelectedUid(top3[2].uid)} className="flex flex-col items-center group flex-1 max-w-[120px]">
                      <span className="text-2xl mb-1.5 opacity-90 group-hover:scale-110 transition-transform">🥉</span>
                      <div className="w-14 h-14 rounded-full overflow-hidden border-4 border-orange-700/60 ring-4 ring-orange-700/10 ring-offset-2 ring-offset-[#0A0520] mb-3 group-hover:scale-105 transition-transform shadow-lg">
                        {top3[2].playerAvatar ? (
                          <img src={top3[2].playerAvatar} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-orange-600 to-orange-700 flex items-center justify-center text-xs font-black text-white">
                            {top3[2].playerName.substring(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <p className="text-xs font-bold text-orange-400/80 truncate w-full text-center flex items-center justify-center gap-1 mb-1">
                        <FlagIcon code={top3[2].countryCode} className="w-3.5 h-[11px]" />
                        <span className="truncate">{top3[2].playerName}</span>
                      </p>
                      <p className="text-[10px] font-black text-orange-400/70 mb-3 font-mono">{top3[2].wins} 🏆</p>
                      <div className="w-full h-16 bg-gradient-to-t from-orange-700/40 to-orange-700/10 border-t border-x border-orange-700/20 rounded-t-2xl flex items-start justify-center pt-2">
                        <span className="text-lg font-black text-orange-700/40">#3</span>
                      </div>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* List 4+ */}
            <div className="space-y-2 max-w-2xl mx-auto">
              {pageIndex > 0 && (
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex-1 h-px bg-white/8" />
                  <span className="text-[10px] text-white/20 font-black uppercase tracking-widest">Page {pageIndex + 1}</span>
                  <div className="flex-1 h-px bg-white/8" />
                </div>
              )}

              {others.map((p, idx) => {
                const pos = startPosition + idx;
                const isMe = user?.uid === p.uid;
                return (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => setSelectedUid(p.uid)}
                    className={`w-full flex items-center gap-4 p-4 rounded-2xl border transition-all active:scale-[0.99] ${
                      isMe
                        ? 'bg-violet-500/10 border-violet-500/25 shadow-[0_0_15px_rgba(139,92,246,0.05)]'
                        : 'bg-[#12142E]/70 border-white/6 hover:bg-white/5 hover:border-white/12'
                    }`}
                  >
                    <span className={`w-8 text-sm font-black text-center shrink-0 ${isMe ? 'text-violet-400' : 'text-white/30'}`}>
                      {pos.toString().padStart(2, '0')}
                    </span>
                    <Avatar name={p.playerName} url={p.playerAvatar} size="w-9 h-9" />
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-bold truncate flex items-center gap-1.5 ${isMe ? 'text-violet-300' : 'text-white'}`}>
                        <FlagIcon code={p.countryCode} /> {p.playerName}
                        {isMe && <span className="text-[9px] font-normal opacity-60">(vous)</span>}
                      </p>
                      {p.eglise && <p className="text-[10px] text-white/35 truncate mt-0.5">{p.eglise}</p>}
                    </div>
                    <div className="flex items-center gap-1 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full shrink-0">
                      <Trophy className="w-3.5 h-3.5 text-amber-400" />
                      <span className="font-black text-amber-400 text-xs">{p.wins}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Paginator */}
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                onClick={goPrev}
                disabled={pageIndex === 0 || loading}
                className="flex items-center gap-1.5 px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider text-white bg-white/5 hover:bg-white/10 disabled:opacity-20 disabled:cursor-not-allowed transition border border-white/8"
              >
                <ChevronLeft className="w-4 h-4" /> Précédent
              </button>
              <div className="px-4 py-2.5 bg-[#12142E] border border-white/10 rounded-xl min-w-[90px] text-center shadow-inner">
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin inline text-violet-400" />
                ) : (
                  <span className="text-xs font-bold text-gray-400">Page {pageIndex + 1}</span>
                )}
              </div>
              <button
                onClick={goNext}
                disabled={!hasMore || loading}
                className="flex items-center gap-1.5 px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider text-white bg-white/5 hover:bg-white/10 disabled:opacity-20 disabled:cursor-not-allowed transition border border-white/8"
              >
                Suivant <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {showRewards && (
        <RewardsModal
          period={period === 'all' ? 'week' : period}
          onClose={() => setShowRewards(false)}
          onOpenProfile={(uid) => setSelectedUid(uid)}
        />
      )}

      {selectedUid && (
        <PlayerProfileModal uid={selectedUid} onClose={() => setSelectedUid(null)} />
      )}
    </div>
  );
}