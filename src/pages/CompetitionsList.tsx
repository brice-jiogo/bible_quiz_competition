import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../lib/firebase';
import { Competition } from '../types';
import { CompetitionCard } from '../components/CompetitionCard';
import {
  Trophy, Search, Loader2, PlusCircle, X, Clock, Users, CheckCircle2, Gift,
  Info, Landmark, Wallet, Smartphone, Send, Banknote, HelpCircle, PlayCircle,
  Flame, Filter,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { isPast, format } from 'date-fns';
import {
  getDocs, limit, doc, runTransaction, serverTimestamp, query, collection,
  orderBy, where, onSnapshot, setDoc,
} from 'firebase/firestore';

/* ------------------------------------------------------------------ */
/* FlagIcon                                                             */
/* ------------------------------------------------------------------ */
function FlagIcon({ code, className = 'w-5 h-[14px]' }: { code?: string; className?: string }) {
  if (!code || code.length !== 2) return <span className={`${className} inline-block rounded-sm bg-white/10`} />;
  const c = code.toLowerCase();
  return (
    <img
      src={`https://flagcdn.com/24x18/${c}.png`}
      srcSet={`https://flagcdn.com/48x36/${c}.png 2x`}
      alt={code.toUpperCase()} title={code.toUpperCase()}
      className={`${className} object-cover rounded-sm inline-block align-middle shrink-0 ring-1 ring-white/10`}
      loading="lazy"
    />
  );
}

/* ------------------------------------------------------------------ */
/* Payout constants                                                     */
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

const PLACE_LABEL = ['1ère place', '2ème place', '3ème place', '4ème place', '5ème place'];
const PLACE_ICON = ['🥇', '🥈', '🥉', '🏅', '🏅'];

/* ------------------------------------------------------------------ */
/* Payout Form Modal                                                    */
/* ------------------------------------------------------------------ */
function PayoutFormModal({ amount, onClose, onSubmit, rewardItem }: {
  amount: number;
  onClose: () => void;
  onSubmit: (method: string, fields: Record<string, string>) => Promise<void>;
  rewardItem?: any;
}) {
  const [method, setMethod] = useState('bank_transfer');
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const fields = PAYOUT_FIELDS[method];

  const handleSubmit = async () => {
    const missing = fields.filter((f) => !values[f.key]?.trim());
    if (missing.length > 0) { setError(`Complétez : ${missing.map((f) => f.label).join(', ')}.`); return; }
    setError(''); setSubmitting(true);
    try { await onSubmit(method, values); } catch (err: any) { setError(err.message || "Impossible d'envoyer la demande."); } finally { setSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm overflow-y-auto">
      <div className="bg-[#12142E] border border-amber-500/30 rounded-3xl max-w-md w-full my-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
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
          <button onClick={onClose} className="text-white/40 hover:text-white"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-6 space-y-5">
          <p className="text-xs text-gray-500 bg-white/5 border border-white/8 rounded-xl p-3 leading-relaxed">
            Choisissez comment recevoir votre gain. Votre demande sera traitée manuellement sous quelques jours.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {PAYOUT_METHODS.map(({ key, label, icon: Icon }) => (
              <button key={key} type="button" onClick={() => { setMethod(key); setValues({}); setError(''); }}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold border transition-all ${method === key ? 'bg-amber-500/15 border-amber-500/50 text-amber-300' : 'bg-white/5 border-white/10 text-gray-400 hover:border-white/20'}`}>
                <Icon className="w-4 h-4 shrink-0" /> {label}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {fields.map((f) => (
              <div key={f.key}>
                <label className="block text-xs text-gray-400 mb-1.5 font-medium">{f.label}</label>
                <input type="text" value={values[f.key] || ''} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  className="w-full bg-[#0A0910] border border-white/10 rounded-xl py-2.5 px-3 text-sm text-white focus:outline-none focus:border-amber-500 transition" />
              </div>
            ))}
          </div>
          {error && <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl p-3">{error}</p>}
          <button onClick={handleSubmit} disabled={submitting}
            className="w-full bg-amber-500 hover:bg-amber-400 text-amber-950 font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50 shadow-lg shadow-amber-500/20">
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Envoyer ma demande
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Competition Info Modal                                               */
/* ------------------------------------------------------------------ */
function CompetitionInfoModal({ competition, onClose }: { competition: Competition; onClose: () => void }) {
  const { user } = useAuth();
  const [winners, setWinners] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [claimedKeys, setClaimedKeys] = useState<Record<string, boolean>>({});
  const [payoutTarget, setPayoutTarget] = useState<{ winnerId: string; amount: number; rewardItem?: any } | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const isFinished = competition.endAt && isPast(competition.endAt);

  useEffect(() => {
    if (!isFinished) return;
    setLoading(true);
    const q = query(collection(db, 'competitions', competition.id, 'participants'), orderBy('wins', 'desc'), limit(10));
    getDocs(q).then((snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setWinners(list);
      const claimed: Record<string, boolean> = {};
      list.forEach((w: any) => { if (w.rewardClaimed) claimed[w.id] = true; });
      setClaimedKeys(claimed);
    }).catch(console.error).finally(() => setLoading(false));
  }, [isFinished, competition.id]);

  const sortedShares = Object.entries(competition.winDistribution || {}).sort((a, b) => Number(b[1]) - Number(a[1])).map(([, v]) => Number(v));
  const amountForRank = (i: number) => {
    const share = sortedShares[i];
    return share ? Math.round(share * (competition.rewardMoney || 0) * 100) / 100 : 0;
  };

  const handleClaim = async (winner: any, rankIndex: number, method: string, fields: Record<string, string>) => {
    const amount = amountForRank(rankIndex);
    const rewardItem = competition.rewardItems?.[rankIndex] || null;
    const pRef = doc(db, 'competitions', competition.id, 'participants', winner.id);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(pRef);
      if (snap.exists() && snap.data().rewardClaimed) throw new Error('Déjà récupérée.');
      tx.update(pRef, { rewardClaimed: true, rewardClaimedAt: serverTimestamp() });
    });
    if (user) {
      await setDoc(doc(db, 'competitions', competition.id, 'payoutRequests', user.uid), {
        uid: user.uid,
        rank: rankIndex + 1,
        amount,
        rewardItem: rewardItem ? { label: rewardItem.label, description: rewardItem.description } : null,
        method,
        fields,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      // Envoyer une notification email à l'admin
      try {
        await fetch('/api/notify/reward-claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'competition',
            playerName: winner.playerName || 'Joueur',
            playerUid: user.uid,
            competitionTitle: competition.title,
            amount,
            rewardItem: rewardItem ? rewardItem.label : null,
            method,
            fields,
          }),
        });
      } catch (emailErr) {
        console.warn('Email notification failed (non-blocking):', emailErr);
      }
    }
    setClaimedKeys((prev) => ({ ...prev, [winner.id]: true }));
    setNotice(amount > 0 ? `Demande envoyée pour $${amount.toLocaleString('fr-FR')} !` : 'Récompense marquée comme récupérée !');
    setPayoutTarget(null);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm overflow-y-auto" onClick={onClose}>
      <div className="bg-[#12142E] border border-white/10 rounded-3xl max-w-lg w-full my-auto flex flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="p-6 border-b border-white/10 flex justify-between items-start sticky top-0 bg-[#12142E] z-10 rounded-t-3xl">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" /> {competition.title}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">Organisée par {competition.organizerName}</p>
          </div>
          <button onClick={onClose} className="text-white/40 hover:text-white shrink-0 transition"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto">
          {!isFinished ? (
            <>
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Description</p>
                <p className="text-white/80 text-sm leading-relaxed whitespace-pre-wrap">{competition.description || 'Aucune description fournie.'}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white/5 border border-white/8 rounded-2xl p-4">
                  <Clock className="w-5 h-5 text-orange-400 mb-2" />
                  <p className="text-[11px] text-gray-500 mb-1 uppercase tracking-wider font-bold">Date de fin</p>
                  <p className="font-bold text-white text-sm">{competition.endAt ? format(competition.endAt, 'dd/MM/yyyy HH:mm') : 'Non définie'}</p>
                </div>
                <div className="bg-white/5 border border-white/8 rounded-2xl p-4">
                  <Gift className="w-5 h-5 text-amber-400 mb-2" />
                  <p className="text-[11px] text-gray-500 mb-1 uppercase tracking-wider font-bold">Récompense</p>
                  <p className="font-bold text-white text-sm">{competition.rewardMoney > 0 ? `$${competition.rewardMoney}` : (competition.rewardItems?.length ? competition.rewardItems[0].label : 'Gratuite')}</p>
                </div>
              </div>

              {competition.rewardItems && competition.rewardItems.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Lots additionnels</p>
                  <div className="space-y-2">
                    {competition.rewardItems.map((item: any, i: number) => (
                      <div key={i} className="flex items-center gap-3 bg-white/5 border border-white/8 rounded-xl p-3">
                        <div className="w-10 h-10 rounded-xl overflow-hidden bg-purple-500/10 shrink-0">
                          {item.imageUrl ? <img src={item.imageUrl} className="w-full h-full object-cover" alt="" /> : <Gift className="w-5 h-5 m-2.5 text-purple-400" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">{item.label}</p>
                          <p className="text-xs text-gray-500 truncate">{item.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-indigo-500/10 border border-indigo-500/25 rounded-2xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <HelpCircle className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-sm font-bold text-white">Comment participer ?</h3>
                </div>
                <ol className="text-xs text-white/70 space-y-2 list-decimal list-inside leading-relaxed">
                  <li><b>Rejoindre</b> : inscris-toi à la compétition (une seule fois).</li>
                  <li><b>Jouer sous</b> : tes futures victoires en duo/tournoi comptent pour ce classement.</li>
                  <li>À la fin, le classement décide des gagnants selon la répartition des gains.</li>
                </ol>
              </div>
            </>
          ) : (
            <>
              <div className="text-center py-2">
                <span className="inline-block px-4 py-1.5 rounded-full bg-red-500/15 text-red-400 text-xs font-black border border-red-500/40 uppercase tracking-wider mb-3">Compétition terminée</span>
                <h3 className="text-lg font-bold text-white">Résultats finaux</h3>
                <p className="text-xs text-white/40 mt-1">Chaque gagnant peut retirer sa part ci-dessous.</p>
              </div>

              {notice && <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 text-center">{notice}</p>}
              {error && <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-center">{error}</p>}

              {loading ? (
                <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-violet-400" /></div>
              ) : winners.length === 0 ? (
                <p className="text-center py-8 text-white/40 text-sm">Aucun participant classé.</p>
              ) : (
                <div className="space-y-3">
                  {winners.map((w, i) => {
                    const amount = amountForRank(i);
                    const isMe = user && (w.playerId === user.uid || w.id === user.uid);
                    const claimed = claimedKeys[w.id];
                    const rewardItem = competition.rewardItems?.[i] || null;
                    const hasReward = amount > 0 || !!rewardItem;
                    return (
                      <div key={w.id} className="p-4 bg-white/5 border border-white/8 rounded-2xl">
                        <div className="flex items-center gap-3">
                          <span className="w-8 text-center text-lg shrink-0">{PLACE_ICON[i] || '🏅'}</span>
                          <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 bg-white/10">
                            {w.playerAvatar ? <img src={w.playerAvatar} alt="" className="w-full h-full object-cover" /> : <Users className="w-4 h-4 m-2.5 text-white/50" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-white text-sm truncate flex items-center gap-1.5">
                              <FlagIcon code={w.countryCode} /> {w.playerName}
                              {isMe && <span className="text-[10px] text-violet-400">(vous)</span>}
                            </p>
                            <p className="text-xs text-gray-500">{PLACE_LABEL[i] || `${i + 1}ème`} · {w.wins || 0} victoires</p>
                          </div>
                          {hasReward && (
                            <span className="text-sm font-bold text-amber-400 shrink-0 text-right max-w-[120px] truncate font-mono">
                              {amount > 0 ? `$${amount.toLocaleString('fr-FR')}` : ''}
                              {amount > 0 && rewardItem ? ' + ' : ''}
                              {rewardItem ? rewardItem.label : ''}
                            </span>
                          )}
                        </div>
                        {isMe && hasReward && (
                          <div className="mt-3 pt-3 border-t border-white/8">
                            {claimed ? (
                              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-400">
                                <CheckCircle2 className="w-4 h-4" /> Récompense récupérée
                              </span>
                            ) : (
                              <button onClick={() => setPayoutTarget({ winnerId: w.id, amount, rewardItem })}
                                className="w-full bg-amber-500 hover:bg-amber-400 text-amber-950 font-bold py-2.5 rounded-xl transition flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20">
                                <Gift className="w-4 h-4" /> Retirer ma récompense {amount > 0 ? `($${amount.toLocaleString('fr-FR')})` : ''}{amount > 0 && rewardItem ? ' + ' : ''}{rewardItem ? rewardItem.label : ''}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {competition.rewardItems && competition.rewardItems.length > 0 && (
                <div className="bg-purple-500/10 border border-purple-500/25 rounded-2xl p-4 flex gap-3">
                  <Info className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-white/70 leading-relaxed">
                    Des lots physiques ({competition.rewardItems.map((r: any) => r.label).join(', ')}) sont aussi en jeu. L'organisateur contactera directement le(s) gagnant(s).
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {payoutTarget && (
        <PayoutFormModal
          amount={payoutTarget.amount}
          rewardItem={payoutTarget.rewardItem}
          onClose={() => setPayoutTarget(null)}
          onSubmit={async (method, fields) => {
            const winner = winners.find((w) => w.id === payoutTarget.winnerId);
            const rankIndex = winners.findIndex((w) => w.id === payoutTarget.winnerId);
            if (!winner) return;
            try { await handleClaim(winner, rankIndex, method, fields); } catch (err: any) { setError(err.message || "Erreur."); throw err; }
          }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main CompetitionsList component                                      */
/* ------------------------------------------------------------------ */
export function CompetitionsList() {
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'active' | 'finished'>('active');
  const [selectedCompetitionForInfo, setSelectedCompetitionForInfo] = useState<Competition | null>(null);
  const navigate = useNavigate();
  const { player, user } = useAuth();

  useEffect(() => {
    const q = query(collection(db, 'competitions'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const comps: Competition[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const isOrganizer = user && data.organizerUid === user.uid;
        // Masquer uniquement les compétitions web non payées (paymentStatus=pending + isActive!=true)
        // Les compétitions créées depuis l'application mobile n'ont pas de paymentStatus → toujours afficher
        const isWebPending = data.paymentStatus === 'pending' && data.isActive !== true;
        if (isWebPending && !isOrganizer) return;
        comps.push({
          id: docSnap.id, ...data,
          rewardMoney: Number(data.rewardMoney) || 0,
          startAt: data.startAt?.toDate ? data.startAt.toDate() : null,
          endAt: data.endAt?.toDate ? data.endAt.toDate() : null,
        } as Competition);
      });
      comps.sort((a, b) => (b.rewardMoney || 0) - (a.rewardMoney || 0));
      setCompetitions(comps);
      setLoading(false);
      setLoadError('');
    }, (err) => {
      console.error('Erreur de chargement:', err);
      setLoadError('Impossible de charger les compétitions. Vérifiez les règles Firestore ou votre connexion.');
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user]);

  const now = new Date();
  const filteredComps = competitions.filter((c) => {
    const matchesSearch = (c.title || '').toLowerCase().includes(search.toLowerCase()) ||
      (c.organizerName || '').toLowerCase().includes(search.toLowerCase());
    const isFinished = !!(c.endAt && c.endAt < now);
    return matchesSearch && (tab === 'active' ? !isFinished : isFinished);
  });

  const activeCount = competitions.filter((c) => c.isActive && !(c.endAt && c.endAt < now)).length;
  const finishedCount = competitions.filter((c) => c.isActive && !!(c.endAt && c.endAt < now)).length;

  return (
    <div className="flex-1 p-4 md:p-8 pb-24 md:pb-8">
      <div className="max-w-5xl mx-auto">

        {/* Page header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 mb-8">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-gradient-to-br from-violet-600 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-violet-500/25 border border-violet-400/30 shrink-0">
              <Trophy className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight uppercase">Arène des Compétitions</h1>
              <p className="text-sm text-gray-500 font-medium">Affrontez des joueurs · Remportez des récompenses</p>
            </div>
          </div>
          <button
            onClick={() => navigate('/competitions/create')}
            className="flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 text-white text-sm font-black px-6 py-3 rounded-2xl transition shadow-lg shadow-violet-500/25 border border-violet-400/30 active:scale-95 uppercase tracking-wider whitespace-nowrap shrink-0"
          >
            <PlusCircle className="w-4 h-4" /> Nouvelle Compétition
          </button>
        </div>

        {/* Error */}
        {loadError && (
          <div className="mb-6 flex items-start gap-3 bg-red-500/10 border border-red-500/30 rounded-2xl p-4 text-sm text-red-300">
            <Info className="w-5 h-5 shrink-0 mt-0.5" /> {loadError}
          </div>
        )}

        {/* Search + Tabs */}
        <div className="mb-6 flex flex-col sm:flex-row gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-gray-500" />
            </div>
            <input
              type="text" value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#12142E] border border-white/10 rounded-2xl py-3.5 pl-11 pr-4 text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 transition placeholder-gray-600 text-sm"
              placeholder="Rechercher une compétition, un organisateur..."
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute inset-y-0 right-3 flex items-center text-gray-500 hover:text-white transition">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Tabs */}
          <div className="flex bg-[#12142E] rounded-2xl p-1 border border-white/10 shrink-0">
            <button onClick={() => setTab('active')}
              className={`flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold transition ${tab === 'active' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}>
              <Flame className="w-3.5 h-3.5" /> EN COURS ({activeCount})
            </button>
            <button onClick={() => setTab('finished')}
              className={`flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold transition ${tab === 'finished' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}>
              <CheckCircle2 className="w-3.5 h-3.5" /> TERMINÉES ({finishedCount})
            </button>
          </div>
        </div>

        {/* Finished notice */}
        {tab === 'finished' && !loading && filteredComps.length > 0 && (
          <div className="mb-5 flex items-center gap-2.5 text-xs text-white/50 bg-white/5 border border-white/8 rounded-2xl p-3.5">
            <Info className="w-4 h-4 shrink-0 text-indigo-400" />
            Cliquez sur le bouton <span className="mx-1 inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/15 text-[10px] font-bold">i</span> d'une compétition pour voir le classement final et retirer une récompense gagnée.
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-28 gap-4 text-gray-600">
            <div className="w-16 h-16 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-violet-400" />
            </div>
            <p className="text-sm font-medium">Chargement des arènes...</p>
          </div>
        ) : filteredComps.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 bg-[#12142E]/60 rounded-3xl border border-white/8 text-center px-6">
            <div className="w-20 h-20 rounded-2xl bg-white/5 border border-white/8 flex items-center justify-center mb-5">
              <Trophy className="w-10 h-10 text-white/15" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Aucune compétition</h3>
            <p className="text-gray-500 text-sm mb-6 max-w-xs">
              {tab === 'active' ? 'Aucune compétition en cours. Revenez bientôt ou créez la vôtre !' : "L'historique des compétitions apparaîtra ici."}
            </p>
            {tab === 'active' && (
              <button onClick={() => navigate('/competitions/create')}
                className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white font-bold px-6 py-3 rounded-2xl transition shadow-lg shadow-violet-500/20">
                <PlusCircle className="w-4 h-4" /> Créer une compétition
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredComps.map((comp) => (
              <CompetitionCard
                key={comp.id}
                competition={comp}
                isSelected={player?.activeCompetitionId === comp.id}
                onTap={() => navigate(`/competitions/${comp.id}`)}
                onInfoTap={() => setSelectedCompetitionForInfo(comp)}
              />
            ))}
          </div>
        )}
      </div>

      {selectedCompetitionForInfo && (
        <CompetitionInfoModal competition={selectedCompetitionForInfo} onClose={() => setSelectedCompetitionForInfo(null)} />
      )}
    </div>
  );
}