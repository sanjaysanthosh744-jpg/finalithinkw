import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Plus, X, User as UserIcon, PawPrint, Gamepad2 } from 'lucide-react';
import { doc, updateDoc, collection, query, where, limit, onSnapshot, increment } from 'firebase/firestore';
import { db } from '@/firebase';
import { UserProfile, Couple, Pet } from '@/types';
import { BUButton, BUInput, BUCard } from './UIComponents';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

interface DashboardProps {
  profile: UserProfile;
  partner: UserProfile | null;
  couple: Couple;
  setActiveTab: (tab: string) => void;
  unreadCount: number;
}

export default function Dashboard({ profile, partner, couple, setActiveTab, unreadCount }: DashboardProps) {
  const [pet, setPet] = useState<Pet | null>(null);
  const [showAnnivPicker, setShowAnnivPicker] = useState(false);
  const [annivDate, setAnnivDate] = useState(couple?.anniversaryDate || '');
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (couple?.id) {
      const q = query(collection(db, 'pets'), where('coupleId', '==', couple.id), limit(1));
      const unsub = onSnapshot(q, (snap) => {
        if (!snap.empty) setPet({ id: snap.docs[0].id, ...snap.docs[0].data() } as Pet);
        else setPet(null);
      });
      return unsub;
    }
  }, [couple?.id]);

  const isOnlineCheck = (lastActive?: string) => {
    if (!lastActive) return false;
    return (Date.now() - new Date(lastActive).getTime()) < 120000;
  };

  const formatTime = (date: Date, timezone?: string) => {
    try {
      return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: timezone || Intl.DateTimeFormat().resolvedOptions().timeZone }).format(date);
    } catch { return format(date, 'h:mm a'); }
  };

  const getTimeDiff = () => {
    if (!profile.timezone || !partner?.timezone) return null;
    try {
      const t1 = formatTime(currentTime, profile.timezone);
      const t2 = formatTime(currentTime, partner.timezone);
      if (t1 === t2) return null;
      return `${profile.timezone?.split('/')[1]?.replace('_', ' ') || ''} ↔ ${partner.timezone?.split('/')[1]?.replace('_', ' ') || ''}`;
    } catch { return null; }
  };

  const handleSaveAnniv = async () => {
    if (!couple?.id) return;
    try {
      await updateDoc(doc(db, 'couples', couple.id), { anniversaryDate: annivDate });
      setShowAnnivPicker(false);
    } catch (err: any) { alert(`Failed: ${err.message}`); }
  };

  const handleMissYou = async () => {
    if (!couple?.id) return;
    try { await updateDoc(doc(db, 'couples', couple.id), { missYouCount: increment(1) }); } catch (err) { console.error(err); }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="relative min-h-screen -m-4 overflow-hidden flex flex-col">
      {/* Top Bar */}
      <div className="relative z-10 p-6 flex items-start justify-between">
        <button onClick={() => setActiveTab('settings')} className="flex flex-col items-center gap-1 hover:scale-105 transition-transform">
          <div className="relative">
            <div className="w-16 h-16 rounded-full bg-white/80 backdrop-blur-md p-1 shadow-lg">
              {profile.photoURL ? <img src={profile.photoURL} className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" alt="" /> : <div className="w-full h-full rounded-full bg-muted flex items-center justify-center text-muted-foreground"><UserIcon className="w-8 h-8" /></div>}
            </div>
            <div className={cn("absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-white shadow-sm", isOnlineCheck(profile.lastActive) ? "bg-green-500" : "bg-gray-400")} />
          </div>
          <span className="text-[10px] font-bold text-white drop-shadow-md bg-black/20 px-2 py-0.5 rounded-full">YOU</span>
          <span className="text-[10px] font-bold text-white drop-shadow-md">{formatTime(currentTime, profile.timezone)}</span>
        </button>

        <div className="flex-1 px-4 flex flex-col items-center gap-4">
          <button onClick={() => setShowAnnivPicker(true)} className="bg-white/30 backdrop-blur-md border border-white/40 px-6 py-2 rounded-full flex items-center gap-2 text-white font-medium shadow-lg hover:bg-white/40 transition-all">
            <Plus className="w-4 h-4" />
            <span className="text-sm">{couple?.anniversaryDate ? format(new Date(couple.anniversaryDate), 'MMM d, yyyy') : 'Save your special day'}</span>
          </button>
          <div className="text-center">
            <p className="text-white font-bold text-lg drop-shadow-lg flex items-center gap-2 justify-center">
              {profile.displayName} <Heart className="w-4 h-4 fill-red-500 text-red-500" /> {partner?.displayName || 'Partner'}
            </p>
            {getTimeDiff() && <p className="text-[10px] font-bold text-white/80 drop-shadow-md bg-black/10 px-2 py-0.5 rounded-full inline-block mt-1">{getTimeDiff()}</p>}
          </div>
        </div>

        <button onClick={() => setActiveTab('settings')} className="flex flex-col items-center gap-1 hover:scale-105 transition-transform">
          <div className="relative">
            <div className="w-16 h-16 rounded-full bg-white/80 backdrop-blur-md p-1 shadow-lg">
              {partner?.photoURL ? <img src={partner.photoURL} className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" alt="" /> : <div className="w-full h-full rounded-full bg-muted flex items-center justify-center text-muted-foreground"><UserIcon className="w-8 h-8" /></div>}
            </div>
            <div className={cn("absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-white shadow-sm", isOnlineCheck(partner?.lastActive) ? "bg-green-500" : "bg-gray-400")} />
          </div>
          <span className="text-[10px] font-bold text-white drop-shadow-md bg-black/20 px-2 py-0.5 rounded-full uppercase">{partner?.displayName || 'Partner'}</span>
          <span className="text-[10px] font-bold text-white drop-shadow-md">{formatTime(currentTime, partner?.timezone)}</span>
        </button>
      </div>

      {/* Anniversary Picker */}
      <AnimatePresence>
        {showAnnivPicker && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm">
            <BUCard className="w-full max-w-xs space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-foreground">Our Special Day</h3>
                <button onClick={() => setShowAnnivPicker(false)} className="p-1 hover:bg-muted rounded-full"><X className="w-4 h-4" /></button>
              </div>
              <BUInput type="date" value={annivDate} onChange={(e: any) => setAnnivDate(e.target.value)} />
              <BUButton onClick={handleSaveAnniv} className="w-full">Save Date</BUButton>
            </BUCard>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Center Heart */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center relative z-10">
        <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={handleMissYou} className="bg-white/20 backdrop-blur-sm p-10 rounded-full border border-white/30 mb-6 group relative">
          <Heart className="w-20 h-20 text-white fill-white/20 group-hover:fill-red-500/40 transition-all" />
          <div className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-lg">{couple?.missYouCount || 0}</div>
        </motion.button>
        <div className="space-y-2">
          <p className="text-white font-bold text-xl drop-shadow-lg">Miss you!</p>
          <p className="text-white/90 font-medium drop-shadow-md">Tap the heart to let them know</p>
        </div>
      </div>

      {/* Bottom actions - Pet & Games buttons */}
      <div className="relative z-10 px-6 pb-24 flex justify-center items-end gap-4">
        {pet && (
          <motion.button whileHover={{ scale: 1.05 }} onClick={() => setActiveTab('pet')} className="bg-white/80 backdrop-blur-md p-4 rounded-[32px] shadow-xl border border-white/50 flex items-center gap-4">
            <div className="w-12 h-12 bg-teal-50 rounded-2xl flex items-center justify-center text-3xl">
              {pet.type === 'cat' ? '🐱' : pet.type === 'dog' ? '🐶' : '🐰'}
            </div>
            <div className="pr-2 text-left">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">LVL {pet.level}</p>
              <p className="text-sm font-bold text-foreground">{pet.name}</p>
              <div className="w-20 h-1.5 bg-muted rounded-full overflow-hidden mt-1">
                <div className="bg-primary h-full transition-all" style={{ width: `${pet.happiness}%` }} />
              </div>
            </div>
          </motion.button>
        )}
        {!pet && (
          <motion.button whileHover={{ scale: 1.05 }} onClick={() => setActiveTab('pet')} className="bg-white/80 backdrop-blur-md p-4 rounded-[32px] shadow-xl border border-white/50 flex items-center gap-3">
            <PawPrint className="w-8 h-8 text-primary" />
            <span className="font-bold text-foreground">Adopt a Pet</span>
          </motion.button>
        )}
        <motion.button whileHover={{ scale: 1.05 }} onClick={() => setActiveTab('games')} className="bg-white/80 backdrop-blur-md p-4 rounded-[32px] shadow-xl border border-white/50 flex items-center gap-3">
          <Gamepad2 className="w-8 h-8 text-game-purple" />
          <span className="font-bold text-foreground">Games</span>
        </motion.button>
      </div>
    </motion.div>
  );
}
