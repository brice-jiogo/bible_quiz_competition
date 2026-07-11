import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Trophy, ArrowRight, ShieldCheck, Flame, Medal, HeartHandshake, Sparkles,
  Users, Gift, Coins, PlayCircle, ChevronRight, Globe2, Crown, Gamepad2,
  Zap, BookOpen,
} from 'lucide-react';
import { motion } from 'motion/react';
import { collection, getDocs, getCountFromServer, query, orderBy, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Competition } from '../types';
import { getTierInfo } from '../components/CompetitionCard';

/* ------------------------------------------------------------------ */
/* CountUp                                                              */
/* ------------------------------------------------------------------ */
function CountUp({ value, duration = 1400, prefix = '', suffix = '' }: {
  value: number; duration?: number; prefix?: string; suffix?: string;
}) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (!value) { setDisplay(0); return; }
    let raf: number;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(eased * value));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <span>{prefix}{display.toLocaleString('fr-FR')}{suffix}</span>;
}

const STEPS = [
  {
    num: '01', icon: Users, color: 'text-violet-400', bg: 'bg-violet-500/10 border-violet-500/20',
    title: 'Créez votre profil',
    desc: "Connectez-vous en quelques secondes et synchronisez votre progression avec l'application mobile.",
  },
  {
    num: '02', icon: Gamepad2, color: 'text-cyan-400', bg: 'bg-cyan-500/10 border-cyan-500/20',
    title: 'Affrontez des joueurs',
    desc: 'Rejoignez une compétition, disputez vos duels et montez dans le classement mondial.',
  },
  {
    num: '03', icon: Gift, color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20',
    title: 'Récoltez vos gains',
    desc: 'Cagnottes réelles, coins, Premium, lots physiques — retirez vos récompenses en toute simplicité.',
  },
];

const FEATURES = [
  {
    icon: ShieldCheck, title: 'Connexion Unifiée',
    desc: 'Un seul compte Firebase pour retrouver votre progression, sur mobile comme sur le web.',
    color: 'text-blue-400', bg: 'bg-blue-500/10', glow: 'hover:shadow-[0_0_40px_rgba(59,130,246,0.12)]', border: 'hover:border-blue-500/30',
  },
  {
    icon: Trophy, title: 'Récompenses Réelles',
    desc: "Gagnez de l'argent réel, des coins et des lots physiques livrés directement chez vous.",
    color: 'text-amber-400', bg: 'bg-amber-500/10', glow: 'hover:shadow-[0_0_40px_rgba(245,158,11,0.12)]', border: 'hover:border-amber-500/30',
  },
  {
    icon: Globe2, title: 'Compétition Mondiale',
    desc: 'Affrontez des champions du monde entier ou restez entre joueurs de votre pays.',
    color: 'text-cyan-400', bg: 'bg-cyan-500/10', glow: 'hover:shadow-[0_0_40px_rgba(34,211,238,0.12)]', border: 'hover:border-cyan-500/30',
  },
  {
    icon: Crown, title: 'Premium À Vie',
    desc: 'Contribuez symboliquement, supprimez les pubs et débloquez des avantages exclusifs pour toujours.',
    color: 'text-purple-400', bg: 'bg-purple-500/10', glow: 'hover:shadow-[0_0_40px_rgba(168,85,247,0.12)]', border: 'hover:border-purple-500/30',
  },
];

export function Home() {
  const [stats, setStats] = useState<{ players: number; competitions: number; prizePool: number } | null>(null);
  const [featured, setFeatured] = useState<Competition[]>([]);
  const [loadingFeatured, setLoadingFeatured] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [playersSnap, compsSnap] = await Promise.all([
          getCountFromServer(collection(db, 'newquiz', 'newuser', 'newprofil')),
          getDocs(collection(db, 'competitions')),
        ]);
        if (cancelled) return;

        const allDocs = compsSnap.docs;
        // Inclure les compétitions actives ET celles sans paymentStatus (créées depuis mobile)
        const activeDocs = allDocs.filter((d) => {
          const data = d.data();
          return data.isActive === true || !data.paymentStatus || data.paymentStatus !== 'pending';
        });

        const prizePool = activeDocs.reduce((sum, d) => sum + (Number(d.data().rewardMoney) || 0), 0);
        setStats({
          players: playersSnap.data().count,
          competitions: activeDocs.length,
          prizePool,
        });

        const now = new Date();
        const comps = activeDocs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ...data,
              rewardMoney: Number(data.rewardMoney) || 0,
              startAt: data.startAt?.toDate ? data.startAt.toDate() : null,
              endAt: data.endAt?.toDate ? data.endAt.toDate() : null,
            } as Competition;
          })
          .filter((c) => !c.endAt || c.endAt > now);

        // Sort by rewardMoney descending and take top 3
        comps.sort((a, b) => (b.rewardMoney || 0) - (a.rewardMoney || 0));
        
        if (!cancelled) {
          setFeatured(comps.slice(0, 3));
          setLoadingFeatured(false);
        }
      } catch (err) {
        console.error("Error loading home stats/featured comps:", err);
        if (!cancelled) {
          setStats({ players: 0, competitions: 0, prizePool: 0 });
          setLoadingFeatured(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col overflow-x-hidden">

      {/* ============================================================ */}
      {/* HERO                                                          */}
      {/* ============================================================ */}
      <div className="relative min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center px-4 py-20 overflow-hidden">
        {/* Background orbs */}
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[900px] bg-violet-600/15 rounded-full blur-[140px] -z-10 animate-pulse" style={{ animationDuration: '4s' }} />
        <div className="absolute top-0 right-0 w-[450px] h-[450px] bg-indigo-500/10 rounded-full blur-[120px] -z-10" style={{ animation: 'pulse 5s ease-in-out infinite' }} />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-purple-600/8 rounded-full blur-[130px] -z-10" />
        <div className="absolute bottom-20 right-10 w-[300px] h-[300px] bg-amber-500/8 rounded-full blur-[100px] -z-10" />

        {/* Floating icons */}
        <motion.div className="absolute top-[14%] left-[8%] hidden xl:block -z-10" animate={{ y: [0, -20, 0], rotate: [0, 8, 0] }} transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}>
          <Trophy className="w-12 h-12 text-amber-400/15" />
        </motion.div>
        <motion.div className="absolute top-[22%] right-[8%] hidden xl:block -z-10" animate={{ y: [0, -14, 0], rotate: [0, -6, 0] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}>
          <BookOpen className="w-10 h-10 text-violet-400/15" />
        </motion.div>
        <motion.div className="absolute bottom-[20%] left-[12%] hidden xl:block -z-10" animate={{ y: [0, 16, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 1 }}>
          <Medal className="w-9 h-9 text-cyan-400/15" />
        </motion.div>
        <motion.div className="absolute bottom-[28%] right-[14%] hidden xl:block -z-10" animate={{ y: [0, -12, 0], rotate: [0, 10, 0] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}>
          <Sparkles className="w-7 h-7 text-indigo-400/20" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="text-center max-w-5xl mx-auto z-10"
        >
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-violet-500/10 border border-violet-500/25 mb-8 backdrop-blur-sm shadow-[0_0_30px_rgba(139,92,246,0.15)]"
          >
            <Zap className="w-4 h-4 text-violet-300 fill-violet-300" />
            <span className="text-sm font-bold text-violet-200 tracking-wide">Synchronisé avec l'app Bible Quiz</span>
          </motion.div>

          {/* Title */}
          <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-display font-black tracking-tight mb-6 leading-none">
            <span className="bg-clip-text text-transparent bg-gradient-to-b from-white via-gray-100 to-gray-400">
              L'Arène des
            </span>
            <br />
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-violet-300 via-indigo-300 to-purple-300 drop-shadow-[0_0_40px_rgba(139,92,246,0.4)]">
              Champions
            </span>
          </h1>

          <p className="text-base md:text-xl text-gray-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            Rejoignez la compétition officielle Bible Quiz. Affrontez des joueurs du monde entier,
            remportez des récompenses exclusives et montez sur le podium.
          </p>

          {/* Live stats */}
          <div className="flex items-center justify-center gap-8 md:gap-12 mb-12 flex-wrap">
            {[
              { value: stats?.players, label: 'Champions', color: 'text-white' },
              { value: stats?.competitions, label: 'Compétitions', color: 'text-white' },
              { value: stats?.prizePool, label: 'En cagnottes', color: 'text-amber-400', prefix: '$' },
            ].map((s, i) => (
              <React.Fragment key={s.label}>
                {i > 0 && <div className="w-px h-10 bg-white/10 hidden sm:block" />}
                <div className="text-center">
                  <p className={`text-3xl md:text-4xl font-black ${s.color}`}>
                    {stats ? <CountUp value={s.value!} prefix={s.prefix} /> : <span className="opacity-30 text-2xl">···</span>}
                  </p>
                  <p className="text-[11px] text-gray-500 uppercase tracking-[0.15em] font-bold mt-1">{s.label}</p>
                </div>
              </React.Fragment>
            ))}
          </div>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 flex-wrap">
            <Link
              to="/competitions"
              className="group relative overflow-hidden flex items-center gap-2.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white px-8 py-4 rounded-2xl font-bold text-sm shadow-[0_0_25px_rgba(124,58,237,0.45)] hover:shadow-[0_0_40px_rgba(124,58,237,0.65)] transition-all active:scale-95 border border-violet-400/30 w-full sm:w-auto justify-center uppercase tracking-widest"
            >
              <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
              <Trophy className="w-5 h-5 relative z-10 group-hover:scale-110 transition-transform" />
              <span className="relative z-10">Voir les Compétitions</span>
            </Link>

            <Link
              to="/ranking"
              className="flex items-center gap-2.5 bg-white/5 hover:bg-white/10 border border-white/15 hover:border-white/25 px-8 py-4 rounded-2xl font-bold text-sm text-gray-300 transition-all active:scale-95 backdrop-blur-md w-full sm:w-auto justify-center uppercase tracking-widest"
            >
              <Medal className="w-5 h-5 text-amber-400" />
              Classement
            </Link>

            <a
              href="https://play.google.com/store/apps/details?id=com.resurrection.biblequiz"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 bg-emerald-600 hover:bg-emerald-500 text-white px-8 py-4 rounded-2xl font-bold text-sm shadow-lg shadow-emerald-500/25 transition-all active:scale-95 w-full sm:w-auto justify-center uppercase tracking-widest"
            >
              <Gamepad2 className="w-5 h-5" />
              Télécharger l'App
            </a>
          </div>
        </motion.div>

        {/* Scroll hint */}
        <motion.div
          className="absolute bottom-6 flex flex-col items-center gap-1 text-white/25"
          animate={{ y: [0, 7, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <span className="text-[9px] uppercase tracking-[0.2em] font-bold">Découvrir</span>
          <ChevronRight className="w-4 h-4 rotate-90" />
        </motion.div>
      </div>

      {/* ============================================================ */}
      {/* HOW IT WORKS                                                  */}
      {/* ============================================================ */}
      <div className="px-4 py-24 md:py-32 max-w-5xl mx-auto w-full">
        <motion.div
          initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }} transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <span className="inline-block text-xs font-black uppercase tracking-[0.2em] text-violet-400 bg-violet-500/10 border border-violet-500/20 rounded-full px-4 py-1.5 mb-5">
            Comment ça marche
          </span>
          <h2 className="text-3xl md:text-5xl font-black text-white">Trois étapes vers la victoire</h2>
        </motion.div>

        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Connector line */}
          <div className="hidden md:block absolute top-10 left-[20%] right-[20%] h-px bg-gradient-to-r from-transparent via-violet-500/30 to-transparent" />

          {STEPS.map((step, idx) => (
            <motion.div
              key={step.title}
              initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.5, delay: idx * 0.15 }}
              className="relative group text-center"
            >
              <div className={`w-20 h-20 mx-auto rounded-2xl ${step.bg} border flex items-center justify-center mb-6 relative z-10 shadow-lg group-hover:scale-105 transition-transform`}>
                <step.icon className={`w-8 h-8 ${step.color}`} />
                <span className="absolute -top-2 -right-2 w-6 h-6 bg-[#12142E] border border-white/10 rounded-full flex items-center justify-center text-[10px] font-black text-gray-500">
                  {idx + 1}
                </span>
              </div>
              <h3 className="text-lg font-bold text-white mb-3">{step.title}</h3>
              <p className="text-sm text-gray-400 leading-relaxed max-w-xs mx-auto">{step.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* ============================================================ */}
      {/* FEATURED COMPETITIONS                                         */}
      {/* ============================================================ */}
      {(loadingFeatured || featured.length > 0) && (
        <div className="px-4 pb-24 md:pb-32 max-w-5xl mx-auto w-full">
          <motion.div
            initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-100px' }} transition={{ duration: 0.5 }}
            className="flex items-end justify-between mb-10 flex-wrap gap-4"
          >
            <div>
              <span className="inline-block text-xs font-black uppercase tracking-[0.2em] text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-full px-4 py-1.5 mb-4">
                En ce moment
              </span>
              <h2 className="text-3xl md:text-4xl font-black text-white">Compétitions en vedette</h2>
            </div>
            <Link to="/competitions" className="flex items-center gap-1.5 text-sm font-bold text-violet-400 hover:text-violet-300 transition-colors">
              Voir tout <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>

          {loadingFeatured ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[0, 1, 2].map((i) => <div key={i} className="h-52 rounded-3xl bg-white/5 border border-white/10 animate-pulse" />)}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {featured.map((comp, idx) => {
                const tier = getTierInfo(comp.rewardMoney);
                return (
                  <motion.div
                    key={comp.id}
                    initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.4, delay: idx * 0.1 }}
                  >
                    <Link
                      to={`/competitions/${comp.id}`}
                      className={`group block h-full p-6 rounded-3xl bg-[#12142E] border border-white/8 hover:border-amber-500/30 transition-all duration-300 hover:shadow-[0_0_40px_rgba(245,158,11,0.1)] relative overflow-hidden`}
                    >
                      {/* top gradient accent */}
                      <div className={`absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r ${tier.gradient} opacity-60`} />

                      <div className="flex items-start justify-between mb-5">
                        <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${tier.gradient} flex items-center justify-center shadow-lg`}>
                          <Trophy className="w-6 h-6 text-white" />
                        </div>
                        <span className="text-xs font-bold text-gray-500 flex items-center gap-1 bg-white/5 px-2 py-1 rounded-full">
                          <Users className="w-3 h-3" /> {comp.participantsCount || 0}
                        </span>
                      </div>

                      <h3 className="font-bold text-white mb-1 truncate group-hover:text-amber-200 transition-colors">{comp.title}</h3>
                      <p className="text-xs text-gray-500 mb-5 truncate">par {comp.organizerName || 'Anonyme'}</p>

                      <div className="flex items-center justify-between">
                        <span className="font-black text-amber-400 text-lg">
                          {comp.rewardMoney > 0 ? `$${comp.rewardMoney}` : 'Lots à gagner'}
                        </span>
                        <span className="text-xs font-bold text-violet-400 flex items-center gap-1 group-hover:gap-2 transition-all bg-violet-500/10 px-2.5 py-1 rounded-full">
                          Rejoindre <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* FEATURES GRID                                                 */}
      {/* ============================================================ */}
      <div className="px-4 pb-24 md:pb-32 max-w-5xl mx-auto w-full">
        <motion.div
          initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }} transition={{ duration: 0.5 }}
          className="text-center mb-12"
        >
          <span className="inline-block text-xs font-black uppercase tracking-[0.2em] text-blue-400 bg-blue-500/10 border border-blue-500/20 rounded-full px-4 py-1.5 mb-5">
            Pourquoi nous rejoindre
          </span>
          <h2 className="text-3xl md:text-4xl font-black text-white">Tout ce dont vous avez besoin</h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {FEATURES.map((feat, idx) => (
            <motion.div
              key={feat.title}
              initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.5, delay: idx * 0.08 }}
              className={`group p-8 rounded-3xl bg-[#0D0B1F]/70 backdrop-blur-xl border border-white/6 transition-all duration-300 cursor-default ${feat.border} ${feat.glow}`}
            >
              <div className={`w-14 h-14 rounded-2xl ${feat.bg} border border-white/8 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300`}>
                <feat.icon className={`w-7 h-7 ${feat.color}`} />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">{feat.title}</h3>
              <p className="text-gray-400 text-sm leading-relaxed">{feat.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* ============================================================ */}
      {/* FINAL CTA                                                     */}
      {/* ============================================================ */}
      <motion.div
        initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-100px' }} transition={{ duration: 0.6 }}
        className="px-4 pb-28 max-w-4xl mx-auto w-full"
      >
        <div className="relative overflow-hidden rounded-[32px] p-12 md:p-16 text-center border border-violet-500/20">
          <div className="absolute inset-0 bg-gradient-to-br from-violet-900/50 via-[#0D0B1F] to-indigo-900/30" />
          <div className="absolute -top-32 -right-32 w-80 h-80 bg-violet-500/15 rounded-full blur-[120px]" />
          <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-indigo-500/10 rounded-full blur-[100px]" />

          <div className="relative z-10">
            <div className="w-16 h-16 bg-amber-400/10 border border-amber-400/20 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <Crown className="w-8 h-8 text-amber-400" />
            </div>
            <h2 className="text-3xl md:text-4xl font-black text-white mb-4">Prêt à monter sur le podium ?</h2>
            <p className="text-gray-400 mb-10 max-w-lg mx-auto leading-relaxed">
              Créez votre compte, rejoignez une compétition et commencez à cumuler des victoires dès aujourd'hui.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2.5 bg-white text-[#0A0520] px-9 py-4 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-gray-100 transition-all shadow-2xl active:scale-95"
              >
                <PlayCircle className="w-5 h-5" />
                Commencer maintenant
              </Link>
              <Link
                to="/contribute"
                className="inline-flex items-center justify-center gap-2.5 bg-violet-600/20 border border-violet-500/30 hover:bg-violet-600/30 text-violet-300 px-9 py-4 rounded-2xl font-black text-sm uppercase tracking-widest transition-all active:scale-95"
              >
                <HeartHandshake className="w-5 h-5" />
                Soutenir le projet
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}