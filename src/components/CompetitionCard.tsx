import React, { useMemo } from 'react';
import { Trophy, Users, Clock, Info, PlayCircle } from 'lucide-react';
import { Competition } from '../types';
import { isPast, isFuture, differenceInDays, differenceInHours, differenceInMinutes } from 'date-fns';

interface Props {
  competition: Competition;
  onTap: () => void;
  onInfoTap?: () => void;
  isSelected?: boolean;
  compact?: boolean;
}

const formatCountdown = (endAt?: Date | null) => {
  if (!endAt) return '';
  const now = new Date();
  if (isPast(endAt)) return 'Terminée';
  const days = differenceInDays(endAt, now);
  if (days > 0) return `${days}j ${differenceInHours(endAt, now) % 24}h`;
  const hours = differenceInHours(endAt, now);
  if (hours > 0) return `${hours}h ${differenceInMinutes(endAt, now) % 60}m`;
  const mins = differenceInMinutes(endAt, now);
  if (mins > 0) return `${mins}m`;
  return '< 1m';
};

export const getTierInfo = (reward: number) => {
  if (reward >= 500) return { label: 'LÉGENDAIRE', gradient: 'from-[#FFD700] via-[#FF8C00] to-[#FF3D00]', glow: 'shadow-[#FFD700]/40', color: 'text-[#FFD700]' };
  if (reward >= 100) return { label: 'ÉPIQUE', gradient: 'from-[#B794F6] via-[#8B5CF6] to-[#6D28D9]', glow: 'shadow-[#B794F6]/40', color: 'text-[#B794F6]' };
  if (reward >= 20) return { label: 'RARE', gradient: 'from-[#60A5FA] via-[#3B82F6] to-[#1D4ED8]', glow: 'shadow-[#60A5FA]/40', color: 'text-[#60A5FA]' };
  if (reward > 0) return { label: 'COMMUNE', gradient: 'from-[#34D399] via-[#10B981] to-[#059669]', glow: 'shadow-[#34D399]/40', color: 'text-[#34D399]' };
  return { label: 'GRATUITE', gradient: 'from-[#9CA3AF] via-[#6B7280] to-[#4B5563]', glow: 'shadow-[#9CA3AF]/40', color: 'text-[#9CA3AF]' };
};

export const CompetitionCard: React.FC<Props> = ({ competition, onTap, onInfoTap, isSelected, compact }) => {
  const isLive = competition.isActive && (!competition.startAt || isPast(competition.startAt)) && (!competition.endAt || isFuture(competition.endAt));
  const isUpcoming = competition.startAt && isFuture(competition.startAt);
  const isFinished = competition.endAt && isPast(competition.endAt);

  const tier = getTierInfo(competition.rewardMoney);

  let statusBadge = { label: 'INACTIVE', bg: 'bg-white/10', text: 'text-white/50', border: 'border-white/20' };
  if (isFinished) {
    statusBadge = { label: 'TERMINÉE', bg: 'bg-white/10', text: 'text-white/50', border: 'border-white/20' };
  } else if (isUpcoming) {
    statusBadge = { label: 'BIENTÔT', bg: 'bg-amber-500/20', text: 'text-amber-500', border: 'border-amber-500/50' };
  } else if (isLive) {
    statusBadge = { label: 'EN DIRECT', bg: 'bg-red-500/20', text: 'text-red-500', border: 'border-red-500/50' };
  }

  const hexPattern = useMemo(() => {
    return (
      <svg className="absolute inset-0 w-full h-full opacity-[0.03] pointer-events-none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id={`hex-${competition.id}`} width="48" height="83.138" patternUnits="userSpaceOnUse" patternTransform="scale(0.5)">
            <path d="M24 0L48 13.856V41.569L24 55.425L0 41.569V13.856L24 0ZM24 83.138L48 69.282V41.569L24 55.425L0 69.282V83.138Z" fill="none" stroke="currentColor" strokeWidth="2"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#hex-${competition.id})`} className={tier.color} />
      </svg>
    );
  }, [competition.id, tier.color]);

  return (
    <div 
      className={`relative overflow-hidden rounded-2xl cursor-pointer transition-all duration-300 hover:-translate-y-1 shadow-lg ${isLive ? tier.glow : ''} ${isFinished ? 'opacity-70 hover:opacity-100' : ''}`}
      onClick={onTap}
    >
      <div className={`absolute inset-0 bg-gradient-to-br from-[#171226] via-[#1F1735] to-[#171226] border-2 ${isSelected ? 'border-green-400' : 'border-white/10'} rounded-2xl`} />
      
      {hexPattern}

      <div className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r ${tier.gradient}`} />

      <div className={`relative p-${compact ? '4' : '5'} flex flex-col h-full`}>
        
        <div className="flex items-start gap-4 mb-4">
          {/* Organizer Avatar */}
          <div className={`shrink-0 w-12 h-12 rounded-full p-0.5 bg-gradient-to-br ${tier.gradient}`}>
            {competition.organizerImageUrl ? (
              <img src={competition.organizerImageUrl} alt="Org" className="w-full h-full rounded-full object-cover border-2 border-[#171226]" />
            ) : (
              <div className="w-full h-full rounded-full bg-[#20182F] border-2 border-[#171226] flex items-center justify-center">
                <Trophy className="w-5 h-5 text-white/70" />
              </div>
            )}
          </div>
          
          <div className="flex-1 min-w-0 pt-0.5">
            <div className="flex flex-wrap gap-2 mb-1.5">
              <span className={`px-2 py-0.5 text-[9px] font-black rounded-full border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border} tracking-wide flex items-center`}>
                {isLive && <span className="inline-block w-1.5 h-1.5 rounded-full bg-red-500 mr-1 animate-pulse" />}
                {statusBadge.label}
              </span>
              <span className={`px-2 py-0.5 text-[9px] font-black rounded-full bg-gradient-to-r ${tier.gradient} text-black tracking-wide`}>
                {tier.label}
              </span>
            </div>
            
            <h3 className="font-bold text-white text-base truncate">
              {competition.title || 'Compétition'}
            </h3>
            {competition.organizerName && (
              <p className="text-[11px] text-white/50 truncate mt-0.5">
                par {competition.organizerName}
              </p>
            )}
          </div>

          {(onInfoTap || !compact) && (
            <button 
              onClick={(e) => { e.stopPropagation(); onInfoTap?.(); }}
              className="shrink-0 w-9 h-9 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors text-white/50 hover:text-white"
            >
              <Info className="w-5 h-5" />
            </button>
          )}
        </div>

        {!compact && competition.description && (
          <p className="text-white/70 text-xs line-clamp-2 mb-4 leading-relaxed">
            {competition.description}
          </p>
        )}

        <div className="mt-auto flex items-center gap-2">
          {/* Reward Pill */}
          <div className={`flex-1 flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/10 bg-gradient-to-br from-white/5 to-transparent`}>
            <Trophy className={`w-4 h-4 ${tier.color}`} />
            <span className="font-black text-white text-sm truncate">
              {competition.rewardMoney > 0 ? `$${competition.rewardMoney}` : (competition.rewardItems?.length ? competition.rewardItems[0].label : 'Gratuite')}
            </span>
            {competition.rewardMoney > 0 && competition.rewardItems?.length > 0 && (
              <span className="text-white/50 text-xs font-bold">+</span>
            )}
          </div>

          <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 border border-white/5">
            <Users className="w-3.5 h-3.5 text-cyan-400" />
            <span className="font-bold text-cyan-400 text-[11px]">{competition.participantsCount}</span>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 border border-white/5">
            <Clock className={`w-3.5 h-3.5 ${isFinished ? 'text-white/30' : 'text-orange-400'}`} />
            <span className={`font-bold text-[11px] ${isFinished ? 'text-white/30' : 'text-orange-400'}`}>
              {isFinished ? 'Fin' : (competition.endAt ? formatCountdown(competition.endAt) : '∞')}
            </span>
          </div>
        </div>

        {isSelected && (
          <div className="mt-3 flex items-center justify-center gap-2 w-full py-1.5 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400">
            <PlayCircle className="w-4 h-4" />
            <span className="text-[11px] font-bold">Vous jouez sous ce compte</span>
          </div>
        )}
      </div>
    </div>
  );
}
