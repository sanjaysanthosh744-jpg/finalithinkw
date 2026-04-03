import { Timestamp } from 'firebase/firestore';

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  partnerId?: string;
  inviteCode?: string;
  timezone?: string;
  gender?: 'male' | 'female' | 'other';
  birthDate?: string;
  coupleId?: string;
  lastActive?: string;
}

export interface Couple {
  id: string;
  partner1Id: string;
  partner2Id: string;
  anniversaryDate?: string;
  backgroundUrl?: string;
  themeColor?: string;
  missYouCount?: number;
  createdAt: Timestamp;
}

export interface JournalEntry {
  id: string;
  coupleId: string;
  authorId: string;
  text: string;
  imageUrl?: string;
  timestamp: Timestamp;
}

export interface Album {
  id: string;
  coupleId: string;
  title: string;
  createdAt: Timestamp;
}

export interface Photo {
  id: string;
  albumId: string;
  coupleId: string;
  authorId: string;
  imageUrl: string;
  caption?: string;
  timestamp: Timestamp;
}

export interface DateNight {
  id: string;
  coupleId: string;
  inviterId: string;
  inviteeId: string;
  title: string;
  description?: string;
  scheduledAt: Timestamp;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: Timestamp;
}

export interface Message {
  id: string;
  coupleId: string;
  authorId: string;
  text: string;
  type?: 'text' | 'sticker' | 'image';
  timestamp: Timestamp;
}

export interface Pet {
  id: string;
  coupleId: string;
  name: string;
  type: 'cat' | 'dog' | 'rabbit';
  level: number;
  experience: number;
  hunger: number;
  happiness: number;
  lastFed?: Timestamp;
  lastPlayed?: Timestamp;
  createdAt: Timestamp;
}

export interface GameSession {
  id: string;
  coupleId: string;
  gameType: 'truth-or-dare' | 'would-you-rather' | 'quiz' | 'tic-tac-toe';
  state: any;
  currentTurn: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
