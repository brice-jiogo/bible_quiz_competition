import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { collection, doc, setDoc } from 'firebase/firestore';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../lib/firebase';
import {
  Trophy, PlusCircle, Calendar, Lock, Loader2, Info, PieChart, Gift,
  ShieldCheck, ChevronDown, Camera, Search, X, CheckCircle2, Circle,
  AlertCircle, DollarSign
} from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Liste des pays (ISO 3166-1 alpha-2) — le drapeau est calculé à la  */
/* volée à partir du code, donc aucune image à charger ni à maintenir. */
/* ------------------------------------------------------------------ */
const COUNTRIES = [
  ['AF','Afghanistan'],['ZA','Afrique du Sud'],['AL','Albanie'],['DZ','Algérie'],
  ['DE','Allemagne'],['AD','Andorre'],['AO','Angola'],['AG','Antigua-et-Barbuda'],
  ['SA','Arabie Saoudite'],['AR','Argentine'],['AM','Arménie'],['AU','Australie'],
  ['AT','Autriche'],['AZ','Azerbaïdjan'],['BS','Bahamas'],['BH','Bahreïn'],
  ['BD','Bangladesh'],['BB','Barbade'],['BE','Belgique'],['BZ','Belize'],
  ['BJ','Bénin'],['BT','Bhoutan'],['BY','Biélorussie'],['MM','Birmanie'],
  ['BO','Bolivie'],['BA','Bosnie-Herzégovine'],['BW','Botswana'],['BR','Brésil'],
  ['BN','Brunei'],['BG','Bulgarie'],['BF','Burkina Faso'],['BI','Burundi'],
  ['KH','Cambodge'],['CM','Cameroun'],['CA','Canada'],['CV','Cap-Vert'],
  ['CF','République centrafricaine'],['CL','Chili'],['CN','Chine'],
  ['CY','Chypre'],['CO','Colombie'],['KM','Comores'],['CG','Congo-Brazzaville'],
  ['CD','République démocratique du Congo'],['KR','Corée du Sud'],
  ['KP','Corée du Nord'],['CR','Costa Rica'],['CI',"Côte d'Ivoire"],
  ['HR','Croatie'],['CU','Cuba'],['DK','Danemark'],['DJ','Djibouti'],
  ['DO','République dominicaine'],['DM','Dominique'],['EG','Égypte'],
  ['AE','Émirats arabes unis'],['EC','Équateur'],['ER','Érythrée'],
  ['ES','Espagne'],['EE','Estonie'],['SZ','Eswatini'],['US','États-Unis'],
  ['ET','Éthiopie'],['FJ','Fidji'],['FI','Finlande'],['FR','France'],
  ['GA','Gabon'],['GM','Gambie'],['GE','Géorgie'],['GH','Ghana'],
  ['GR','Grèce'],['GD','Grenade'],['GT','Guatemala'],['GN','Guinée'],
  ['GW','Guinée-Bissau'],['GQ','Guinée équatoriale'],['GY','Guyana'],
  ['HT','Haïti'],['HN','Honduras'],['HU','Hongrie'],['IN','Inde'],
  ['ID','Indonésie'],['IQ','Irak'],['IR','Iran'],['IE','Irlande'],
  ['IS','Islande'],['IL','Israël'],['IT','Italie'],['JM','Jamaïque'],
  ['JP','Japon'],['JO','Jordanie'],['KZ','Kazakhstan'],['KE','Kenya'],
  ['KG','Kirghizistan'],['KI','Kiribati'],['KW','Koweït'],['LA','Laos'],
  ['LS','Lesotho'],['LV','Lettonie'],['LB','Liban'],['LR','Liberia'],
  ['LY','Libye'],['LI','Liechtenstein'],['LT','Lituanie'],['LU','Luxembourg'],
  ['MK','Macédoine du Nord'],['MG','Madagascar'],['MY','Malaisie'],
  ['MW','Malawi'],['MV','Maldives'],['ML','Mali'],['MT','Malte'],
  ['MA','Maroc'],['MH','Îles Marshall'],['MU','Maurice'],['MR','Mauritanie'],
  ['MX','Mexique'],['FM','Micronésie'],['MD','Moldavie'],['MC','Monaco'],
  ['MN','Mongolie'],['ME','Monténégro'],['MZ','Mozambique'],['NA','Namibie'],
  ['NR','Nauru'],['NP','Népal'],['NI','Nicaragua'],['NE','Niger'],
  ['NG','Nigeria'],['NO','Norvège'],['NZ','Nouvelle-Zélande'],['OM','Oman'],
  ['UG','Ouganda'],['UZ','Ouzbékistan'],['PK','Pakistan'],['PW','Palaos'],
  ['PA','Panama'],['PG','Papouasie-Nouvelle-Guinée'],['PY','Paraguay'],
  ['NL','Pays-Bas'],['PE','Pérou'],['PH','Philippines'],['PL','Pologne'],
  ['PT','Portugal'],['QA','Qatar'],['RO','Roumanie'],['GB','Royaume-Uni'],
  ['RU','Russie'],['RW','Rwanda'],['KN','Saint-Christophe-et-Niévès'],
  ['SM','Saint-Marin'],['VC','Saint-Vincent-et-les-Grenadines'],
  ['LC','Sainte-Lucie'],['SB','Îles Salomon'],['SV','Salvador'],
  ['WS','Samoa'],['ST','Sao Tomé-et-Principe'],['SN','Sénégal'],
  ['RS','Serbie'],['SC','Seychelles'],['SL','Sierra Leone'],
  ['SG','Singapour'],['SK','Slovaquie'],['SI','Slovénie'],['SO','Somalie'],
  ['SD','Soudan'],['SS','Soudan du Sud'],['LK','Sri Lanka'],['SE','Suède'],
  ['CH','Suisse'],['SR','Suriname'],['SY','Syrie'],['TJ','Tadjikistan'],
  ['TZ','Tanzanie'],['TD','Tchad'],['CZ','Tchéquie'],['TH','Thaïlande'],
  ['TL','Timor oriental'],['TG','Togo'],['TO','Tonga'],
  ['TT','Trinité-et-Tobago'],['TN','Tunisie'],['TM','Turkménistan'],
  ['TR','Turquie'],['TV','Tuvalu'],['UA','Ukraine'],['UY','Uruguay'],
  ['VU','Vanuatu'],['VA','Vatican'],['VE','Venezuela'],['VN','Vietnam'],
  ['YE','Yémen'],['ZM','Zambie'],['ZW','Zimbabwe'],
];

function flagEmoji(iso: string | null | undefined) {
  if (!iso || iso.length !== 2) return '🏳️';
  const points = [...iso.toUpperCase()].map(c => 0x1f1e6 + c.charCodeAt(0) - 65);
  return String.fromCodePoint(...points);
}

const COUNTRY_OPTIONS = COUNTRIES
  .map(([code, name]) => ({ code, name, flag: flagEmoji(code) }))
  .sort((a, b) => a.name.localeCompare(b.name, 'fr'));

/* ------------------------------------------------------------------ */
/* Sélecteur de pays : recherche par nom ou par code, drapeaux inclus. */
/* Conçu pour être utilisable sans notice : un champ, une liste, et    */
/* c'est tout.                                                        */
/* ------------------------------------------------------------------ */
function CountryPicker({ value, onChange, id }: { value: string; onChange: (v: string) => void; id?: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const selected = COUNTRY_OPTIONS.find(c => c.code === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRY_OPTIONS;
    return COUNTRY_OPTIONS.filter(
      c => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        id={id}
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-3 bg-[#0E0F29] border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-colors"
      >
        <span className="flex items-center gap-3 truncate">
          {selected ? (
            <>
              <span className="text-xl leading-none">{selected.flag}</span>
              <span className="truncate">{selected.name}</span>
              <span className="text-xs text-gray-500">({selected.code})</span>
            </>
          ) : (
            <span className="text-gray-500">Choisissez votre pays</span>
          )}
        </span>
        <ChevronDown className={`w-5 h-5 text-gray-500 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute z-20 mt-2 w-full bg-[#12142E] border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-white/5">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Tapez le nom d'un pays..."
                className="w-full bg-[#0E0F29] border border-white/5 rounded-lg py-2 pl-9 pr-8 text-sm text-white focus:outline-none focus:border-violet-500"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                  aria-label="Effacer la recherche"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
          <div className="max-h-60 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-6">Aucun pays trouvé.</p>
            ) : (
              filtered.map(c => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    onChange(c.code);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-white/5 transition-colors ${c.code === value ? 'bg-violet-500/10 text-violet-300' : 'text-white'}`}
                >
                  <span className="text-lg leading-none">{c.flag}</span>
                  <span className="flex-1 truncate">{c.name}</span>
                  <span className="text-xs text-gray-500">{c.code}</span>
                  {c.code === value && <CheckCircle2 className="w-4 h-4 text-violet-400" />}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* Petit badge de progression : aide à savoir, d'un coup d'œil, ce qui  */
/* reste à compléter — sans jargon, juste des coches.                  */
const ChecklistBadge: React.FC<{ done: boolean; label: string }> = ({ done, label }) => {
  return (
    <div className="flex items-center gap-1.5">
      {done ? (
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
      ) : (
        <Circle className="w-4 h-4 text-gray-600 shrink-0" />
      )}
      <span className={`text-xs ${done ? 'text-emerald-400' : 'text-gray-500'}`}>{label}</span>
    </div>
  );
}

export function CreateCompetition() {
  const { user, player } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [organizerName, setOrganizerName] = useState(player?.name || '');
  const [countryCode, setCountryCode] = useState(player?.countryCode || 'CM');

  // Photo de l'organisateur : réutilisée sur toutes les affiches de la
  // compétition, donc on la choisit explicitement ici plutôt que de
  // reprendre l'avatar du profil par défaut.
  const [organizerImage, setOrganizerImage] = useState(player?.avatar || '');
  const organizerFileRef = useRef(null);

  const handleOrganizerImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => setOrganizerImage(reader.result);
    reader.readAsDataURL(file);
  };

  // La cagnotte principale est désormais toujours en dollars ($) : une
  // seule devise, plus simple à comprendre et à comparer entre compétitions.
  const currency = 'USD';
  const [rewardMoney, setRewardMoney] = useState(10);

  const [distPreset, setDistPreset] = useState('winner');
  const [customEntries, setCustomEntries] = useState([
    { place: '1ère place', percent: 50 },
    { place: '2e place', percent: 30 },
    { place: '3e place', percent: 20 },
  ]);

  const [durationMode, setDurationMode] = useState('picker');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [manualDuration, setManualDuration] = useState('');
  const [participantsCount, setParticipantsCount] = useState(0);

  const [accessType, setAccessType] = useState('public');
  const [accessValue, setAccessValue] = useState('');

  const [rewardItems, setRewardItems] = useState([]);
  const [newRewardLabel, setNewRewardLabel] = useState('');
  const [newRewardDesc, setNewRewardDesc] = useState('');
  const [newRewardImg, setNewRewardImg] = useState('');
  const [showRewardModal, setShowRewardModal] = useState(false);

  const handleRewardImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setNewRewardImg(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const computedWinDistribution = () => {
    if (distPreset === 'winner') return { first: 1.0 };
    if (distPreset === 'top3') return { first: 0.7, second: 0.2, third: 0.1 };
    const dist = {};
    const keys = ['first', 'second', 'third', 'fourth', 'fifth'];
    customEntries.forEach((entry, i) => {
      if (keys[i]) dist[keys[i]] = entry.percent / 100;
    });
    return dist;
  };

  const isDistValid = () => {
    if (distPreset !== 'custom') return true;
    const total = customEntries.reduce((acc, curr) => acc + curr.percent, 0);
    return Math.abs(total - 100) < 0.1;
  };

  // Checklist visible en haut du formulaire : aide quiconque, quel que
  // soit son niveau d'aisance avec le numérique, à voir en un coup d'œil
  // ce qu'il reste à faire avant de pouvoir lancer la compétition.
  const checklist = [
    { label: 'Titre & description', done: title.trim().length > 0 && description.trim().length > 0 },
    { label: 'Photo organisateur', done: !!organizerImage },
    { label: 'Cagnotte ($10 min.)', done: rewardMoney >= 10 },
    { label: 'Répartition à 100%', done: isDistValid() },
    { label: 'Pays', done: !!countryCode },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || !player) return;
    setFormError('');

    if (!organizerImage) {
      setFormError("Ajoutez une photo pour l'organisateur : elle sera utilisée sur toutes les affiches de la compétition.");
      return;
    }
    if (rewardMoney < 10) {
      setFormError('La récompense minimale est de $10.');
      return;
    }
    if (!isDistValid()) {
      setFormError('La répartition des gains doit totaliser 100%.');
      return;
    }
    if (accessType !== 'public' && !accessValue.trim()) {
      setFormError("Complétez la valeur d'accès (pays, église ou code) ou repassez en accès public.");
      return;
    }

    let accessibility = 'public';
    if (accessType === 'by_country') accessibility = `by_country:${accessValue || countryCode}`;
    if (accessType === 'by_church') accessibility = `by_church:${accessValue}`;
    if (accessType === 'by_code') accessibility = `by_code:${accessValue}`;

    setLoading(true);
    try {
      const compRef = doc(collection(db, 'competitions'));
      const compId = compRef.id;

      let finalOrganizerImage = organizerImage;
      if (organizerImage && organizerImage.startsWith('data:image')) {
        const imageRef = ref(storage, `competitions/${compId}/organizer.jpg`);
        await uploadString(imageRef, organizerImage, 'data_url');
        finalOrganizerImage = await getDownloadURL(imageRef);
      }

      const finalRewardItems = [];
      for (let i = 0; i < rewardItems.length; i++) {
        const r = rewardItems[i] as any;
        let finalImageUrl = r.imageUrl;
        if (finalImageUrl && finalImageUrl.startsWith('data:image')) {
          const imageRef = ref(storage, `competitions/${compId}/rewards/reward_${i}.jpg`);
          await uploadString(imageRef, finalImageUrl, 'data_url');
          finalImageUrl = await getDownloadURL(imageRef);
        }
        finalRewardItems.push({ ...r, imageUrl: finalImageUrl });
      }

      await setDoc(compRef, {
        title,
        description,
        organizerName,
        organizerImageUrl: finalOrganizerImage,
        organizerUid: user.uid,
        countryFlag: countryCode,
        rewardMoney,
        currency,
        rewardItems: finalRewardItems,
        accessibility,
        winDistribution: computedWinDistribution(),
        startAt: durationMode === 'picker' && startAt ? new Date(startAt) : null,
        endAt: durationMode === 'picker' && endAt ? new Date(endAt) : null,
        manualDuration: durationMode === 'manual' ? manualDuration : null,
        isActive: false, // Inactive tant que le paiement n'est pas confirmé
        paymentStatus: 'pending',
        participantsCount: participantsCount,
      });

      // Tentative de paiement via Stripe Checkout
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
            successUrl: `${window.location.origin}/competitions/${compRef.id}?payment=success`,
            cancelUrl: `${window.location.origin}/competitions/${compRef.id}?payment=cancel`,
            clientReferenceId: compRef.id,
            metadata: { competitionId: compRef.id, organizerUid: user.uid }
          })
        });

        if (response.ok) {
          const data = await response.json();
          if (data.url) {
            window.location.href = data.url;
            return;
          }
        }

        // Si Stripe échoue (ex: non configuré), on bypass pour le dev
        console.warn('Stripe not configured or failed, bypassing payment for development.');
        await setDoc(compRef, { isActive: true, paymentStatus: 'paid' }, { merge: true });
        navigate(`/competitions/${compRef.id}`);

      } catch (stripeErr) {
        console.warn('Stripe error, bypassing payment for development:', stripeErr);
        await setDoc(compRef, { isActive: true, paymentStatus: 'paid' }, { merge: true });
        navigate(`/competitions/${compRef.id}`);
      }

    } catch (err) {
      console.error(err);
      setFormError('Une erreur est survenue lors de la création. Réessayez.');
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="bg-[#0D0B1F] p-8 rounded-3xl border border-white/10 text-center max-w-md shadow-2xl">
          <Lock className="w-16 h-16 text-violet-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-4 text-white">Accès Restreint</h2>
          <p className="text-gray-400 mb-6">Vous devez être connecté pour créer une compétition.</p>
          <button onClick={() => navigate('/login')} className="w-full bg-violet-600 hover:bg-violet-500 py-3 rounded-xl font-bold text-white transition-colors">
            Se connecter
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-4 md:p-8 bg-[#060714]">
      <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">

        {/* Header Hero */}
        <div className="relative p-6 md:p-8 rounded-[28px] border border-white/10 overflow-hidden shadow-[0_12px_26px_rgba(124,58,237,0.18)]">
          <div className="absolute inset-0 bg-gradient-to-br from-[#1B1F55] to-[#0E0F29]" />
          <div className="absolute top-0 right-0 w-64 h-64 bg-violet-600/20 blur-[80px] rounded-full pointer-events-none" />

          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-2">
              <Trophy className="w-6 h-6 text-amber-400" />
              <h1 className="text-2xl font-bold text-white">Mode Compétition</h1>
            </div>
            <p className="text-gray-400 text-sm mb-6">Configurez votre tournoi et récompensez vos champions.</p>

            {/* Checklist de progression : simple, visuel, sans jargon */}
            <div className="flex flex-wrap gap-x-5 gap-y-2 mb-6 bg-black/20 rounded-xl px-4 py-3">
              {checklist.map((item, i) => (
                <ChecklistBadge key={i} done={item.done} label={item.label} />
              ))}
            </div>

            <div className="flex items-center gap-4 mb-6">
              <div className="relative shrink-0">
                <div className="w-20 h-20 rounded-full bg-violet-600 flex items-center justify-center text-xl font-bold text-white shadow-lg overflow-hidden border-2 border-violet-400/50">
                  {organizerImage ? (
                    <img src={organizerImage} alt="Photo de l'organisateur" className="w-full h-full object-cover" />
                  ) : (
                    <Trophy className="w-8 h-8" />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => organizerFileRef.current?.click()}
                  className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-violet-500 hover:bg-violet-400 border-2 border-[#12142E] flex items-center justify-center text-white transition-colors"
                  aria-label="Choisir une photo dans la galerie"
                  title="Choisir une photo dans la galerie"
                >
                  <Camera className="w-4 h-4" />
                </button>
                <input
                  ref={organizerFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleOrganizerImageUpload}
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Organisateur</p>
                <p className="text-lg font-bold text-white truncate">{organizerName || 'Organisateur'}</p>
                <p className="text-xs text-gray-500 flex items-center gap-1">
                  <span className="text-sm">{flagEmoji(countryCode)}</span> {countryCode}
                </p>
                <p className="text-[11px] text-violet-300/80 mt-1">
                  📌 Cette photo apparaîtra sur toutes les affiches de la compétition.
                </p>
              </div>
            </div>

            <div className="bg-gradient-to-r from-amber-500 to-orange-500 rounded-2xl p-4 flex items-center justify-between shadow-[0_8px_16px_rgba(245,158,11,0.3)] flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-black/20 rounded-xl flex items-center justify-center">
                  <Trophy className="w-5 h-5 text-amber-100" />
                </div>
                <div>
                  <p className="text-xs font-bold text-amber-900 uppercase">Cagnotte Principale</p>
                  <p className="text-[11px] text-amber-900/70">Le montant remis aux gagnants, en dollars.</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 bg-black/20 rounded-lg px-3 py-2">
                <DollarSign className="w-4 h-4 text-white shrink-0" />
                <input
                  type="number"
                  value={rewardMoney}
                  onChange={e => setRewardMoney(Number(e.target.value))}
                  className="w-20 bg-transparent text-white border-none text-lg font-black focus:outline-none focus:ring-0 p-0 text-right"
                  min="10"
                  aria-label="Montant de la cagnotte en dollars"
                />
              </div>
            </div>
            {rewardMoney < 10 && (
              <p className="text-xs text-amber-300 mt-2 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5" /> Le montant minimum est de $10.
              </p>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Informations générales */}
          <div className="bg-[#12142E] border border-white/5 rounded-3xl p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 bg-violet-500/20 rounded-xl">
                <Info className="w-5 h-5 text-violet-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Informations générales</h3>
                <p className="text-xs text-gray-400">Le titre et la description apparaissent sur la carte.</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="comp-title" className="block text-sm text-gray-400 mb-1.5">
                  Titre de la compétition <span className="text-red-400">*</span>
                </label>
                <input
                  id="comp-title"
                  type="text"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full bg-[#0E0F29] border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-colors"
                  placeholder="Ex: Champions Arena"
                />
              </div>

              <div>
                <label htmlFor="comp-desc" className="block text-sm text-gray-400 mb-1.5">
                  Description détaillée <span className="text-red-400">*</span>
                </label>
                <textarea
                  id="comp-desc"
                  required
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="w-full bg-[#0E0F29] border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-colors"
                  rows={4}
                  placeholder="Expliquez simplement les règles : qui participe, comment gagner..."
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="organizer-name" className="block text-sm text-gray-400 mb-1.5">
                    Nom de l'organisateur <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="organizer-name"
                    type="text"
                    required
                    value={organizerName}
                    onChange={e => setOrganizerName(e.target.value)}
                    className="w-full bg-[#0E0F29] border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-violet-500 transition-colors"
                  />
                </div>
                <div>
                  <label htmlFor="country-picker" className="block text-sm text-gray-400 mb-1.5">
                    Pays <span className="text-red-400">*</span>
                  </label>
                  <CountryPicker id="country-picker" value={countryCode} onChange={setCountryCode} />
                  <p className="text-[11px] text-gray-500 mt-1.5">Tapez un nom de pays pour le retrouver rapidement.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Répartition des gains */}
          <div className="bg-[#12142E] border border-white/5 rounded-3xl p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 bg-cyan-500/20 rounded-xl">
                <PieChart className="w-5 h-5 text-cyan-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Répartition des gains</h3>
                <p className="text-xs text-gray-400">Comment la cagnotte sera partagée.</p>
              </div>
            </div>

            <div className="space-y-3">
              <label
                className={`flex items-start gap-4 p-4 rounded-2xl border cursor-pointer transition-all ${distPreset === 'winner' ? 'bg-cyan-500/10 border-cyan-500/50' : 'bg-[#0E0F29] border-white/5 hover:border-white/20'}`}
                onClick={() => setDistPreset('winner')}
              >
                <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center ${distPreset === 'winner' ? 'border-cyan-400' : 'border-gray-500'}`}>
                  {distPreset === 'winner' && <div className="w-2.5 h-2.5 rounded-full bg-cyan-400" />}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white mb-1">🏆 Le grand gagnant — 100%</h4>
                  <p className="text-xs text-gray-400">Une seule personne remporte toute la cagnotte.</p>
                </div>
              </label>

              <label
                className={`flex items-start gap-4 p-4 rounded-2xl border cursor-pointer transition-all ${distPreset === 'top3' ? 'bg-cyan-500/10 border-cyan-500/50' : 'bg-[#0E0F29] border-white/5 hover:border-white/20'}`}
                onClick={() => setDistPreset('top3')}
              >
                <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center ${distPreset === 'top3' ? 'border-cyan-400' : 'border-gray-500'}`}>
                  {distPreset === 'top3' && <div className="w-2.5 h-2.5 rounded-full bg-cyan-400" />}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white mb-1">🥇🥈🥉 Podium — 70% / 20% / 10%</h4>
                  <p className="text-xs text-gray-400">Le top 3 est récompensé.</p>
                </div>
              </label>

              <label
                className={`flex items-start gap-4 p-4 rounded-2xl border cursor-pointer transition-all ${distPreset === 'custom' ? 'bg-cyan-500/10 border-cyan-500/50' : 'bg-[#0E0F29] border-white/5 hover:border-white/20'}`}
                onClick={() => setDistPreset('custom')}
              >
                <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center ${distPreset === 'custom' ? 'border-cyan-400' : 'border-gray-500'}`}>
                  {distPreset === 'custom' && <div className="w-2.5 h-2.5 rounded-full bg-cyan-400" />}
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-bold text-white mb-1">Personnalisé</h4>
                  <p className="text-xs text-gray-400 mb-3">Définissez librement les pourcentages.</p>

                  {distPreset === 'custom' && (
                    <div className="space-y-2 mt-2" onClick={e => e.stopPropagation()}>
                      {customEntries.map((entry, idx) => (
                        <div key={idx} className="flex items-center gap-3">
                          <span className="text-xs text-gray-400 w-20">{entry.place}</span>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={entry.percent}
                            onChange={(e) => {
                              const newEntries = [...customEntries];
                              newEntries[idx].percent = Number(e.target.value);
                              setCustomEntries(newEntries);
                            }}
                            className="flex-1 accent-cyan-400"
                          />
                          <span className="text-xs font-mono text-white w-10 text-right">{entry.percent}%</span>
                        </div>
                      ))}
                      <div className="flex justify-between items-center pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (customEntries.length < 5) {
                              setCustomEntries([...customEntries, { place: `${customEntries.length + 1}e place`, percent: 0 }]);
                            }
                          }}
                          className="text-xs text-cyan-400 font-bold hover:underline"
                        >
                          + Ajouter une place
                        </button>
                        <span className={`text-xs font-bold ${isDistValid() ? 'text-green-400' : 'text-red-400'}`}>
                          Total: {customEntries.reduce((a, b) => a + b.percent, 0)}% {isDistValid() ? '✓' : '(doit faire 100%)'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </label>
            </div>
          </div>

          {/* Durée */}
          <div className="bg-[#12142E] border border-white/5 rounded-3xl p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 bg-green-500/20 rounded-xl">
                <Calendar className="w-5 h-5 text-green-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Durée</h3>
                <p className="text-xs text-gray-400">Quand se déroule l'arène ?</p>
              </div>
            </div>

            <div className="flex bg-[#0E0F29] p-1 rounded-xl mb-4">
              <button
                type="button"
                onClick={() => setDurationMode('picker')}
                className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${durationMode === 'picker' ? 'bg-green-500/20 text-green-400' : 'text-gray-400 hover:text-white'}`}
              >
                Calendrier
              </button>
              <button
                type="button"
                onClick={() => setDurationMode('manual')}
                className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${durationMode === 'manual' ? 'bg-green-500/20 text-green-400' : 'text-gray-400 hover:text-white'}`}
              >
                Entrée manuelle
              </button>
            </div>

            {durationMode === 'picker' ? (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="start-at" className="block text-xs text-gray-400 mb-1.5">Début</label>
                  <input
                    id="start-at"
                    type="datetime-local"
                    value={startAt}
                    onChange={e => setStartAt(e.target.value)}
                    className="w-full bg-[#0E0F29] border border-white/5 rounded-xl py-3 px-3 text-white focus:outline-none focus:border-green-500 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="end-at" className="block text-xs text-gray-400 mb-1.5">Fin</label>
                  <input
                    id="end-at"
                    type="datetime-local"
                    value={endAt}
                    onChange={e => setEndAt(e.target.value)}
                    className="w-full bg-[#0E0F29] border border-white/5 rounded-xl py-3 px-3 text-white focus:outline-none focus:border-green-500 text-sm"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="manual-duration" className="block text-xs text-gray-400 mb-1.5">Durée libre (ex: 3 jours)</label>
                <input
                  id="manual-duration"
                  type="text"
                  value={manualDuration}
                  onChange={e => setManualDuration(e.target.value)}
                  className="w-full bg-[#0E0F29] border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-green-500"
                  placeholder="Saisir la durée"
                />
              </div>
            )}
          </div>

          {/* Accessibilité */}
          <div className="bg-[#12142E] border border-white/5 rounded-3xl p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 bg-violet-500/20 rounded-xl">
                <ShieldCheck className="w-5 h-5 text-violet-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Accessibilité</h3>
                <p className="text-xs text-gray-400">Qui peut rejoindre ?</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="access-type" className="block text-xs text-gray-400 mb-1.5">Type d'accès</label>
                <div className="relative">
                  <select
                    id="access-type"
                    value={accessType}
                    onChange={e => {
                      setAccessType(e.target.value);
                      setAccessValue('');
                    }}
                    className="w-full bg-[#0E0F29] border border-white/5 rounded-xl py-3 pl-4 pr-10 text-white focus:outline-none focus:border-violet-500 appearance-none"
                  >
                    <option value="public">Public (Tout le monde)</option>
                    <option value="by_country">Restreint par pays</option>
                    <option value="by_church">Restreint par église</option>
                    <option value="by_code">Restreint par code secret</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 pointer-events-none" />
                </div>
              </div>

              {accessType === 'by_country' && (
                <div className="animate-in slide-in-from-top-2">
                  <label className="block text-xs text-gray-400 mb-1.5">Pays autorisé</label>
                  <CountryPicker value={accessValue || countryCode} onChange={setAccessValue} />
                </div>
              )}

              {(accessType === 'by_church' || accessType === 'by_code') && (
                <div className="animate-in slide-in-from-top-2">
                  <label htmlFor="access-value" className="block text-xs text-gray-400 mb-1.5">
                    {accessType === 'by_church' ? "Nom de l'église" : 'Code secret'}
                  </label>
                  <input
                    id="access-value"
                    type="text"
                    required
                    value={accessValue}
                    onChange={e => setAccessValue(e.target.value)}
                    className="w-full bg-[#0E0F29] border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-violet-500"
                    placeholder="Valeur requise..."
                  />
                </div>
              )}
            </div>
          </div>

          {/* Récompenses Optionnelles */}
          <div className="bg-[#12142E] border border-white/5 rounded-3xl p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 bg-amber-500/20 rounded-xl">
                <Gift className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Récompenses optionnelles</h3>
                <p className="text-xs text-gray-400">Appareils, livres, voyages... en plus de la cagnotte.</p>
              </div>
            </div>

            {rewardItems.length > 0 && (
              <div className="space-y-3 mb-4">
                {rewardItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-4 p-3 bg-[#0E0F29] border border-white/5 rounded-xl">
                    {item.imageUrl && (
                      <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0">
                        <img src={item.imageUrl} alt={item.label} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm text-white truncate">{item.label}</p>
                      <p className="text-xs text-gray-400 truncate">{item.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRewardItems(rewardItems.filter((_, i) => i !== idx))}
                      className="text-red-400 hover:text-red-300 text-xs font-bold shrink-0"
                    >
                      Retirer
                    </button>
                  </div>
                ))}
              </div>
            )}

            {!showRewardModal ? (
              <button
                type="button"
                onClick={() => setShowRewardModal(true)}
                className="flex items-center justify-center gap-2 w-full py-3 border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 rounded-xl font-bold transition-colors text-sm"
              >
                <PlusCircle className="w-4 h-4" />
                Ajouter une récompense
              </button>
            ) : (
              <div className="bg-[#0E0F29] p-4 rounded-xl border border-amber-500/30 space-y-4">
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">Image de la récompense (Optionnel)</label>
                  <label className="cursor-pointer flex items-center justify-center gap-2 border-2 border-dashed border-white/10 hover:border-amber-500/50 rounded-xl p-4 transition-colors">
                    <input type="file" accept="image/*" className="hidden" onChange={handleRewardImageUpload} />
                    {newRewardImg ? (
                      <img src={newRewardImg} alt="Aperçu" className="h-16 w-16 object-cover rounded-lg" />
                    ) : (
                      <>
                        <Camera className="w-5 h-5 text-gray-500" />
                        <span className="text-sm text-gray-400">Cliquez pour ajouter une image</span>
                      </>
                    )}
                  </label>
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">Nom de la récompense</label>
                  <input
                    type="text"
                    value={newRewardLabel}
                    onChange={(e) => setNewRewardLabel(e.target.value)}
                    className="w-full bg-[#12142E] border border-white/5 rounded-xl py-2 px-3 text-white focus:outline-none focus:border-amber-500 text-sm"
                    placeholder="Ex: Smartphone"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">Description</label>
                  <input
                    type="text"
                    value={newRewardDesc}
                    onChange={(e) => setNewRewardDesc(e.target.value)}
                    className="w-full bg-[#12142E] border border-white/5 rounded-xl py-2 px-3 text-white focus:outline-none focus:border-amber-500 text-sm"
                    placeholder="Description de la récompense"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRewardModal(false);
                      setNewRewardLabel('');
                      setNewRewardDesc('');
                      setNewRewardImg('');
                    }}
                    className="flex-1 py-2 rounded-lg font-bold text-white bg-white/5 hover:bg-white/10 transition-colors text-sm"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newRewardLabel || !newRewardDesc) {
                        setFormError('Le nom et la description de la récompense sont requis.');
                        return;
                      }
                      setFormError('');
                      setRewardItems([...rewardItems, { label: newRewardLabel, description: newRewardDesc, type: 'other', imageUrl: newRewardImg }]);
                      setShowRewardModal(false);
                      setNewRewardLabel('');
                      setNewRewardDesc('');
                      setNewRewardImg('');
                    }}
                    className="flex-1 bg-amber-500 hover:bg-amber-400 text-amber-950 py-2 rounded-lg font-bold transition-colors text-sm"
                  >
                    Ajouter
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Message d'erreur inline — plus lisible et accessible qu'une alerte navigateur */}
          {formError && (
            <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/30 rounded-2xl p-4">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <p className="text-sm text-red-300">{formError}</p>
            </div>
          )}

          <div className="flex gap-4 pt-4">
            <button
              type="button"
              onClick={() => navigate('/competitions')}
              className="flex-1 py-4 rounded-2xl font-bold text-white bg-white/5 hover:bg-white/10 transition-colors border border-white/10"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-[2] bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-black py-4 px-6 rounded-2xl transition-all shadow-[0_0_20px_rgba(124,58,237,0.3)] disabled:opacity-50 flex items-center justify-center space-x-2 text-lg active:scale-95"
            >
              {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Trophy className="w-6 h-6" />}
              <span>Lancer la Compétition</span>
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}