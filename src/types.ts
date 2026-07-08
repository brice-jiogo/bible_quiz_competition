export interface RewardItem {
  label: string;
  description: string;
  imageUrl: string;
  type: string; // 'device', 'book', 'travel', 'voucher', 'other'
}

export interface Competition {
  id: string;
  title: string;
  description: string;
  organizerName: string;
  organizerImageUrl: string;
  organizerUid?: string;
  countryFlag: string;
  rewardMoney: number;
  currency: string;
  rewardItems: RewardItem[];
  accessibility: string;
  winDistribution: Record<string, number>;
  startAt: Date | null;
  endAt: Date | null;
  isActive: boolean;
  participantsCount: number;
}

export interface Player {
  id: string;
  name: string;
  avatar: string;
  country: string;
  countryCode: string;
  eglise: string;
  appelMinisteriel: string;
  coins: number;
  premium: number; // 0 or 1
  manyDaysPremium: number;
  birthDate?: Date | null;
  activeCompetitionId?: string;
}

export interface PlayerRanking {
  playerId: string;
  playerName: string;
  playerAvatar: string;
  country: string;
  countryCode: string;
  eglise: string;
  appelMinisteriel: string;
  wins: number;
  position: number;
  periodKey: string;
}

export interface Contribution {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  countryCode: string;
  amount: number;
  premiumDays: number;
  comment: string;
  createdAt: Date;
  isAnonymous: boolean;
}
