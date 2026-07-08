import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/AuthContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  HeartHandshake, Crown, Sparkles, Loader2, XCircle, CheckCircle2,
  Zap, ShieldCheck, Infinity as InfinityIcon, Gem,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { doc, setDoc, updateDoc, collection, serverTimestamp } from 'firebase/firestore';

const MIN_AMOUNT = 5;
const SUGGESTED_AMOUNTS = [5, 10, 20, 50];

const BENEFITS = [
  { icon: XCircle, text: 'Plus jamais aucune publicité, à vie' },
  { icon: InfinityIcon, text: 'Accès Premium définitif — un seul paiement, pour toujours' },
  { icon: Zap, text: "Une application plus fluide, sans interruption" },
  { icon: Gem, text: 'Un badge Premium visible sur votre profil' },
  { icon: HeartHandshake, text: 'Vous soutenez directement les serveurs et les futures fonctionnalités' },
];

export function Contribute() {
  const { user, player } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [selectedAmount, setSelectedAmount] = useState<number | null>(MIN_AMOUNT);
  const [customAmount, setCustomAmount] = useState('');
  const [successNotice, setSuccessNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  const finalAmount = selectedAmount ?? parseInt(customAmount || '0');
  const isValidAmount = !isNaN(finalAmount) && finalAmount >= MIN_AMOUNT;

  useEffect(() => {
    const isSuccess = searchParams.get('success') === 'true';
    const isCanceled = searchParams.get('canceled') === 'true';

    if (isCanceled) {
      setErrorNotice("Le paiement a été annulé.");
      searchParams.delete('canceled');
      setSearchParams(searchParams, { replace: true });
      return;
    }

    if (isSuccess && user) {
      const typeParam = searchParams.get('type') || 'premium';
      const amountParam = searchParams.get('amount');
      const amountVal = Number(amountParam) || MIN_AMOUNT;

      const fulfillPayment = async () => {
        try {
          if (typeParam === 'premium') {
            const playerRef = doc(db, 'newquiz', 'newuser', 'newprofil', user.uid);
            await updateDoc(playerRef, {
              premium: 1
            });
          }

          await setDoc(doc(collection(db, 'contributions')), {
            userId: user.uid,
            amount: amountVal,
            createdAt: serverTimestamp(),
            type: typeParam
          });

          setSuccessNotice(
            typeParam === 'premium'
              ? `Félicitations ! Vous êtes maintenant membre Premium à vie. Merci pour votre don de $${amountVal} !`
              : `Merci pour votre don de soutien de $${amountVal} !`
          );
        } catch (err: any) {
          console.error("Error fulfilling payment client-side:", err);
          setErrorNotice("Impossible d'enregistrer votre statut Premium. Veuillez contacter le support.");
        } finally {
          searchParams.delete('success');
          searchParams.delete('amount');
          searchParams.delete('type');
          setSearchParams(searchParams, { replace: true });
        }
      };

      fulfillPayment();
    }
  }, [searchParams, user, setSearchParams]);

  const handlePresetClick = (amount: number) => {
    setSelectedAmount(amount);
    setCustomAmount('');
  };

  const handleCustomChange = (value: string) => {
    setCustomAmount(value);
    setSelectedAmount(null);
  };

  const handleCheckout = async (type: 'premium' | 'donation', amount?: number) => {
    if (!user) {
      navigate('/login');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/stripe/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [
            {
              price_data: {
                currency: 'usd',
                product_data: {
                  name: type === 'premium' ? 'Premium à vie' : 'Don de soutien',
                  description: type === 'premium' ? 'Soutenez le projet et retirez les publicités, à vie.' : 'Merci pour votre générosité !',
                },
                unit_amount: Math.round((amount || MIN_AMOUNT) * 100),
              },
              quantity: 1,
            },
          ],
          successUrl: `${window.location.origin}/contribute?success=true&amount=${amount || MIN_AMOUNT}&type=${type}`,
          cancelUrl: `${window.location.origin}/contribute?canceled=true`,
          clientReferenceId: user.uid,
          metadata: {
            type,
            amount: String(amount || MIN_AMOUNT),
          }
        }),
      });

      const session = await response.json();
      if (session.url) {
        window.location.href = session.url;
      }
    } catch (err) {
      console.error(err);
      console.error("Erreur lors de la redirection vers Stripe.");
    } finally {
      setLoading(false);
    }
  };

  const handleBecomePremium = () => {
    if (!isValidAmount) return;
    handleCheckout('premium', finalAmount);
  };

  return (
    <div className="flex-1 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-12">
        <div className="text-center space-y-4 mb-12">
          <div className="relative w-20 h-20 mx-auto">
            <div className="absolute inset-0 bg-purple-500/30 blur-2xl rounded-full" />
            <Crown className="w-20 h-20 text-purple-400 relative" />
          </div>
          <h1 className="text-4xl font-display font-black tracking-tight">Passez Premium, à Vie</h1>
          <p className="text-white/60 max-w-xl mx-auto text-lg">
            Un seul geste, pour toujours sans publicité. Vous choisissez le montant, selon ce que Dieu met à votre cœur —
            et vous aidez directement à maintenir les serveurs et à faire avancer l'application.
          </p>
        </div>

        {successNotice && (
          <div className="max-w-2xl mx-auto bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-4 rounded-2xl text-center text-sm flex items-center justify-center gap-2 animate-in fade-in slide-in-from-top-2 duration-300">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{successNotice}</span>
          </div>
        )}

        {errorNotice && (
          <div className="max-w-2xl mx-auto bg-red-500/10 border border-red-500/30 text-red-300 p-4 rounded-2xl text-center text-sm flex items-center justify-center gap-2 animate-in fade-in slide-in-from-top-2 duration-300">
            <XCircle className="w-5 h-5 shrink-0" />
            <span>{errorNotice}</span>
          </div>
        )}

        <div className="max-w-2xl mx-auto">
          <div className="bg-gradient-to-br from-purple-900/40 to-indigo-900/40 border border-purple-500/30 rounded-3xl p-6 md:p-10 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-40 h-40 bg-purple-500/20 blur-3xl -z-10" />
            <div className="absolute bottom-0 left-0 w-40 h-40 bg-indigo-500/10 blur-3xl -z-10" />

            <div className="flex flex-col items-center text-center mb-8">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-purple-300 bg-purple-500/10 border border-purple-500/30 rounded-full px-3 py-1 mb-4">
                <Sparkles className="w-3 h-3" /> Paiement unique — accès pour toujours
              </span>
              <h2 className="text-2xl font-bold text-purple-100">Ce que vous obtenez</h2>
            </div>

            {/* Liste des avantages : donne envie et justifie le prix */}
            <div className="space-y-3 mb-10 max-w-md mx-auto">
              {BENEFITS.map((b) => (
                <div key={b.text} className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-4 py-3">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/15 flex items-center justify-center shrink-0">
                    <b.icon className="w-4 h-4 text-purple-300" />
                  </div>
                  <p className="text-sm text-purple-100/90 text-left">{b.text}</p>
                </div>
              ))}
            </div>

            {/* Choix du montant */}
            <div className="max-w-md mx-auto">
              <p className="text-center text-sm text-purple-200/70 mb-4">
                Choisissez votre montant <span className="text-purple-300 font-semibold">(minimum ${MIN_AMOUNT})</span>
              </p>

              <div className="grid grid-cols-4 gap-2.5 mb-5">
                {SUGGESTED_AMOUNTS.map((amount) => (
                  <button
                    key={amount}
                    onClick={() => handlePresetClick(amount)}
                    disabled={loading}
                    className={`relative font-bold py-3.5 rounded-xl transition disabled:opacity-50 border ${
                      selectedAmount === amount
                        ? 'bg-purple-500 border-purple-400 text-white shadow-lg shadow-purple-500/30 scale-[1.04]'
                        : 'bg-white/5 hover:bg-white/10 border-purple-500/20 text-purple-200'
                    }`}
                  >
                    ${amount}
                    {amount === MIN_AMOUNT && (
                      <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-[8px] font-bold uppercase tracking-wide bg-purple-400 text-purple-950 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                        Minimum
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 mb-5">
                <div className="flex-1 h-px bg-white/10" />
                <span className="text-white/30 text-[11px] font-bold uppercase tracking-wider">Ou votre propre montant</span>
                <div className="flex-1 h-px bg-white/10" />
              </div>

              <div className="relative mb-2">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-purple-300/60 font-bold text-lg">$</span>
                <input
                  type="number"
                  min={MIN_AMOUNT}
                  value={customAmount}
                  onChange={(e) => handleCustomChange(e.target.value)}
                  placeholder={`Entrez un montant (min. $${MIN_AMOUNT})`}
                  className="w-full bg-[#0A0520]/50 border border-purple-500/20 text-white font-bold py-3.5 pl-8 pr-4 rounded-xl focus:outline-none focus:border-purple-400 transition-colors text-center"
                />
              </div>

              {customAmount && !isValidAmount && (
                <p className="text-center text-xs text-red-300 mb-2">
                  Le montant minimum pour devenir Premium est de ${MIN_AMOUNT}.
                </p>
              )}

              <div className="text-center my-6">
                <p className="text-xs text-purple-300/50 uppercase tracking-widest font-bold mb-1">Votre contribution</p>
                <p className="text-5xl font-black text-purple-200">
                  ${isValidAmount ? finalAmount : MIN_AMOUNT}
                </p>
                <p className="text-xs text-purple-300/40 mt-1">payé une seule fois, Premium conservé pour toujours</p>
              </div>

              <button
                onClick={handleBecomePremium}
                disabled={loading || !isValidAmount}
                className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold py-4 px-8 rounded-2xl transition disabled:opacity-40 flex items-center justify-center gap-2 text-base shadow-lg shadow-purple-600/30"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Crown className="w-5 h-5" />}
                <span>Devenir Premium à vie{isValidAmount ? ` — $${finalAmount}` : ''}</span>
              </button>

              <div className="flex items-center justify-center gap-1.5 mt-4 text-white/30 text-[11px]">
                <ShieldCheck className="w-3.5 h-3.5" />
                Paiement sécurisé par Stripe — activation immédiate après paiement
              </div>
            </div>
          </div>

          <p className="text-center text-white/40 text-xs mt-8 max-w-md mx-auto leading-relaxed">
            Selon ce que Dieu vous met à cœur, chaque contribution — petite ou grande — nous aide à faire grandir cette œuvre
            et à continuer de servir la communauté. Merci pour votre générosité. 🙏
          </p>
        </div>
      </div>
    </div>
  );
}