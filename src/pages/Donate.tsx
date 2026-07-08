import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/AuthContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  HeartHandshake, Loader2, Smartphone, Rocket, Sparkles, ServerCog,
  Heart, Quote, Church, TreeDeciduous, ShieldCheck, Gift, CheckCircle2, XCircle
} from 'lucide-react';
import { db } from '../lib/firebase';
import { doc, setDoc, updateDoc, collection, serverTimestamp } from 'firebase/firestore';

const PRESET_AMOUNTS = [5, 10, 20, 50, 100];

const REASONS = [
  {
    icon: Smartphone,
    color: 'from-blue-500/20 to-cyan-500/10 border-blue-500/30 text-blue-300',
    title: "Lancer la version iOS",
    text: "Offrir Bible Quiz à nos frères et sœurs sur iPhone et iPad, pour que personne ne soit laissé de côté à cause de son téléphone.",
  },
  {
    icon: Rocket,
    color: 'from-violet-500/20 to-purple-500/10 border-violet-500/30 text-violet-300',
    title: "Avancer plus vite",
    text: "Corriger les bugs, améliorer les performances et faire évoluer l'application avec la réactivité que la communauté mérite.",
  },
  {
    icon: Sparkles,
    color: 'from-amber-500/20 to-orange-500/10 border-amber-500/30 text-amber-300',
    title: "Créer de nouvelles fonctionnalités",
    text: "Compétitions, récompenses, classements, nouveaux modes de jeu... chaque don finance une idée de plus au service de la Parole.",
  },
  {
    icon: ServerCog,
    color: 'from-emerald-500/20 to-teal-500/10 border-emerald-500/30 text-emerald-300',
    title: "Payer les serveurs",
    text: "Firebase, stockage, hébergement... l'application tourne jour et nuit pour des milliers de joueurs, et cela a un coût réel.",
  },
];

export function Donate() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [customAmount, setCustomAmount] = useState('');
  const [selectedAmount, setSelectedAmount] = useState<number | null>(20);
  const [successNotice, setSuccessNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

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
      const amountParam = searchParams.get('amount');
      const amountVal = Number(amountParam) || 20;

      const fulfillDonation = async () => {
        try {
          await setDoc(doc(collection(db, 'contributions')), {
            userId: user.uid,
            amount: amountVal,
            createdAt: serverTimestamp(),
            type: 'donation'
          });

          setSuccessNotice(`Merci infiniment pour votre don de soutien de $${amountVal} ! Votre générosité permet à Bible Quiz Arena de grandir.`);
        } catch (err) {
          console.error("Error fulfilling donation client-side:", err);
          setErrorNotice("Une erreur est survenue lors de l'enregistrement de votre don. Merci de contacter le support.");
        } finally {
          searchParams.delete('success');
          searchParams.delete('amount');
          setSearchParams(searchParams, { replace: true });
        }
      };

      fulfillDonation();
    }
  }, [searchParams, user, setSearchParams]);

  const handleCheckout = async (amount: number) => {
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
                  name: 'Don de soutien',
                  description: 'Merci pour votre générosité !',
                },
                unit_amount: amount * 100,
              },
              quantity: 1,
            },
          ],
          successUrl: `${window.location.origin}/donate?success=true&amount=${amount}`,
          cancelUrl: `${window.location.origin}/donate?canceled=true`,
          clientReferenceId: user.uid,
          metadata: {
            type: 'donation',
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

  const handleCustomDonation = () => {
    const amount = parseInt(customAmount);
    if (!isNaN(amount) && amount >= 1) {
      handleCheckout(amount);
    }
  };

  const handlePresetClick = (amount: number) => {
    setSelectedAmount(amount);
    setCustomAmount('');
  };

  const handleConfirm = () => {
    if (selectedAmount) {
      handleCheckout(selectedAmount);
    } else {
      handleCustomDonation();
    }
  };

  return (
    <div className="flex-1 p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-14 pb-16">

        {/* HERO */}
        <div className="text-center space-y-5 relative">
          <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-green-500/10 to-transparent blur-2xl -z-10" />
          <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br from-green-500 to-teal-600 flex items-center justify-center shadow-xl shadow-green-500/20">
            <HeartHandshake className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl md:text-5xl font-display font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-green-100 to-white">
            Un Don Libre, Un Geste de Foi
          </h1>
          <p className="text-white/60 max-w-xl mx-auto text-base md:text-lg leading-relaxed">
            Merci de faire partie de cette communauté. Chaque quiz joué, chaque victoire fêtée, chaque compétition disputée existe grâce à des personnes comme toi.
          </p>
        </div>

        {successNotice && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-4 rounded-2xl text-center text-sm flex items-center justify-center gap-2 animate-in fade-in slide-in-from-top-2 duration-300">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{successNotice}</span>
          </div>
        )}

        {errorNotice && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-300 p-4 rounded-2xl text-center text-sm flex items-center justify-center gap-2 animate-in fade-in slide-in-from-top-2 duration-300">
            <XCircle className="w-5 h-5 shrink-0" />
            <span>{errorNotice}</span>
          </div>
        )}

        {/* MERCI / APPARTENANCE */}
        <div className="bg-white/5 border border-white/10 rounded-3xl p-6 md:p-8 flex flex-col md:flex-row gap-6 items-start">
          <div className="w-12 h-12 rounded-2xl bg-green-500/15 border border-green-500/30 flex items-center justify-center shrink-0">
            <Heart className="w-6 h-6 text-green-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white mb-2">Merci d'être des nôtres</h2>
            <p className="text-white/70 text-sm leading-relaxed">
              Que tu joues chaque jour, que tu partages l'application à ton église, ou que tu passes simplement du temps ici à apprendre les Écritures en t'amusant : tu fais déjà partie de cette famille. Bible Quiz n'est pas qu'une application, c'est un espace où la Parole de Dieu se transmet dans la joie, la mémoire et le jeu. Et cette famille continue de grandir, un joueur à la fois — grâce à toi.
            </p>
          </div>
        </div>

        {/* POURQUOI DONNER */}
        <div>
          <div className="text-center mb-8">
            <h2 className="text-2xl md:text-3xl font-bold text-white mb-2">Pourquoi votre don compte vraiment</h2>
            <p className="text-white/50 text-sm max-w-lg mx-auto">
              Bible Quiz est porté par une petite équipe, pas par un géant de la tech. Chaque don a un impact direct et concret.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {REASONS.map((reason) => (
              <div
                key={reason.title}
                className={`bg-gradient-to-br ${reason.color} border rounded-2xl p-5 flex gap-4 items-start`}
              >
                <div className="w-10 h-10 rounded-xl bg-black/20 flex items-center justify-center shrink-0">
                  <reason.icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm mb-1">{reason.title}</h3>
                  <p className="text-white/60 text-xs leading-relaxed">{reason.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* APPEL DU COEUR */}
        <div className="relative bg-gradient-to-br from-indigo-950/60 to-violet-950/40 border border-indigo-500/20 rounded-3xl p-8 md:p-10 overflow-hidden">
          <Church className="absolute -right-6 -bottom-6 w-40 h-40 text-white/[0.03]" />
          <div className="relative">
            <div className="flex items-center gap-2 mb-4">
              <Quote className="w-5 h-5 text-indigo-300" />
              <span className="text-xs font-bold uppercase tracking-widest text-indigo-300">Un mot du cœur</span>
            </div>
            <p className="text-white/80 text-sm md:text-base leading-relaxed space-y-4">
              La Bible nous enseigne que celui qui donne avec joie est béni par Dieu, et que ce que nous semons avec générosité, nous le moissonnons au centuple. Ton don d'aujourd'hui n'est pas une simple transaction : c'est une semence plantée dans une œuvre qui aide des milliers de croyants, jeunes et moins jeunes, à mémoriser la Parole, à la partager en famille, entre amis, dans leur église.
              <br /><br />
              Nous ne te demandons pas de donner ce que tu n'as pas. Nous te demandons de donner avec le cœur, selon ce que Dieu a mis à ta disposition — un peu comme la veuve qui a donné ses deux pites : ce n'est pas la taille du don qui compte, mais la fidélité et l'amour qui l'accompagnent.
            </p>
          </div>
        </div>

        {/* MONTANT */}
        <div className="max-w-xl mx-auto w-full" id="don">
          <div className="bg-gradient-to-br from-green-900/40 to-teal-900/40 border border-green-500/30 rounded-3xl p-6 md:p-8 flex flex-col items-center text-center relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-green-500/20 blur-3xl -z-10 group-hover:bg-green-500/40 transition-colors" />

            <Gift className="w-8 h-8 text-green-400 mb-3" />
            <h2 className="text-xl font-bold text-white mb-1">Choisis ton geste de générosité</h2>
            <p className="text-white/50 text-xs mb-6">100% libre, sécurisé, et utilisé pour faire grandir l'œuvre</p>

            <div className="w-full grid grid-cols-3 md:grid-cols-5 gap-3 mb-6">
              {PRESET_AMOUNTS.map((amount) => (
                <button
                  key={amount}
                  onClick={() => handlePresetClick(amount)}
                  disabled={loading}
                  className={`font-bold py-4 px-3 rounded-xl transition disabled:opacity-50 flex items-center justify-center gap-2 border ${
                    selectedAmount === amount
                      ? 'bg-green-500 border-green-400 text-green-950 shadow-lg shadow-green-500/30 scale-[1.03]'
                      : 'bg-white/5 hover:bg-white/10 border-green-500/20 text-green-300'
                  }`}
                >
                  ${amount}
                </button>
              ))}
            </div>

            <div className="w-full flex items-center gap-4 mb-6">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-white/30 text-xs font-bold uppercase tracking-wider">Ou un autre montant</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            <div className="w-full flex gap-3 mb-6">
              <div className="relative flex-1">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-green-400/50 font-bold text-lg">$</span>
                <input
                  type="number"
                  min="1"
                  value={customAmount}
                  onChange={(e) => { setCustomAmount(e.target.value); setSelectedAmount(null); }}
                  placeholder="Montant libre"
                  className="w-full bg-[#0A0520]/50 border border-green-500/20 text-white font-bold py-3 pl-8 pr-4 rounded-xl focus:outline-none focus:border-green-400 transition-colors"
                />
              </div>
            </div>

            <button
              onClick={handleConfirm}
              disabled={loading || (!selectedAmount && (!customAmount || isNaN(parseInt(customAmount)) || parseInt(customAmount) < 1))}
              className="w-full bg-green-600 hover:bg-green-500 text-white font-bold py-4 rounded-xl transition disabled:opacity-40 flex items-center justify-center gap-2 text-base shadow-lg shadow-green-600/20"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <HeartHandshake className="w-5 h-5" />
                  Faire mon don{selectedAmount ? ` de $${selectedAmount}` : ''}
                </>
              )}
            </button>

            <div className="flex items-center gap-1.5 mt-4 text-white/30 text-[11px]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Paiement sécurisé par Stripe — aucune donnée bancaire stockée par nos soins
            </div>
          </div>
        </div>

        {/* PRIERE DE BENEDICTION */}
        <div className="relative bg-gradient-to-b from-amber-950/30 via-[#171226] to-[#171226] border border-amber-500/20 rounded-3xl p-8 md:p-10 text-center overflow-hidden">
          <TreeDeciduous className="w-12 h-12 text-amber-400/80 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Une branche du même arbre</h2>
          <p className="text-white/70 text-sm max-w-lg mx-auto leading-relaxed mb-6">
            En donnant aujourd'hui, tu ne fais plus seulement partie des joueurs de Bible Quiz Competition :
            tu deviens une <span className="text-amber-300 font-semibold">branche de cet arbre</span> que nous construisons ensemble.
            Ce que cet arbre portera comme fruits — des vies touchées, des familles rapprochées de la Parole, des cœurs affermis —
            tu les récolteras aussi, au même titre que nous.
          </p>

          <div className="bg-black/20 border border-amber-500/20 rounded-2xl p-6 max-w-lg mx-auto">
            <Quote className="w-5 h-5 text-amber-400/70 mx-auto mb-3" />
            <p className="text-amber-100/90 text-sm italic leading-relaxed">
              Que le Seigneur bénisse chaque main qui donne aujourd'hui. Qu'Il rende au centuple ce qui est semé ici,
              qu'Il ouvre sur cette famille des portes de provision, de santé et de paix, et qu'Il fasse fructifier
              cette œuvre pour Sa gloire, jusque dans la vie de ceux qui ne l'ont pas encore rencontrée.
              Que chaque contributeur soit gardé, gardé sa maison, et béni dans tout ce qu'il entreprend. Amen.
            </p>
          </div>

          <p className="text-white/40 text-xs mt-6">
            Que tu puisses donner aujourd'hui ou non, sache que ta prière et ta présence dans cette communauté comptent déjà énormément. Merci d'être ici. 🙏
          </p>
        </div>

      </div>
    </div>
  );
}