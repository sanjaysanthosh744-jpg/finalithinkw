import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { collection, query, where, limit as fbLimit, onSnapshot, addDoc, updateDoc, doc, Timestamp } from 'firebase/firestore';
import { db } from '@/firebase';
import { Couple, Pet } from '@/types';
import { BUButton, BUInput, BUCard } from './UIComponents';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';

const PET_TYPES = [
  { type: 'cat' as const, emoji: '🐱', label: 'Cat' },
  { type: 'dog' as const, emoji: '🐶', label: 'Dog' },
  { type: 'rabbit' as const, emoji: '🐰', label: 'Rabbit' },
];

const PET_STAGES = ['🥚', '🐣', '🐥'];

export default function PetSimulator({ couple }: { couple: Couple | null }) {
  const [pet, setPet] = useState<Pet | null>(null);
  const [showAdopt, setShowAdopt] = useState(false);
  const [petName, setPetName] = useState('');
  const [petType, setPetType] = useState<'cat' | 'dog' | 'rabbit'>('cat');
  const [feedAnimation, setFeedAnimation] = useState(false);
  const [playAnimation, setPlayAnimation] = useState(false);

  useEffect(() => {
    if (!couple?.id) return;
    const q = query(collection(db, 'pets'), where('coupleId', '==', couple.id), fbLimit(1));
    const unsub = onSnapshot(q, (snap) => {
      if (!snap.empty) setPet({ id: snap.docs[0].id, ...snap.docs[0].data() } as Pet);
      else { setPet(null); setShowAdopt(true); }
    });
    return unsub;
  }, [couple?.id]);

  const handleAdopt = async () => {
    if (!petName.trim() || !couple?.id) return;
    try {
      await addDoc(collection(db, 'pets'), {
        coupleId: couple.id, name: petName, type: petType,
        level: 1, experience: 0, hunger: 80, happiness: 80,
        createdAt: Timestamp.now()
      });
      setShowAdopt(false);
    } catch (err: any) { alert(`Failed: ${err.message}`); }
  };

  const handleAction = async (action: 'feed' | 'play') => {
    if (!pet) return;
    const updates: any = {};
    if (action === 'feed') {
      updates.hunger = Math.min(100, pet.hunger + 20);
      updates.experience = pet.experience + 15;
      updates.lastFed = Timestamp.now();
      setFeedAnimation(true);
      setTimeout(() => setFeedAnimation(false), 1000);
    } else {
      updates.happiness = Math.min(100, pet.happiness + 20);
      updates.experience = pet.experience + 10;
      updates.lastPlayed = Timestamp.now();
      setPlayAnimation(true);
      setTimeout(() => setPlayAnimation(false), 1000);
    }
    // Level up
    const newExp = updates.experience || pet.experience;
    if (newExp >= pet.level * 100) {
      updates.level = pet.level + 1;
      updates.experience = 0;
    }
    try { await updateDoc(doc(db, 'pets', pet.id), updates); } catch (err) { console.error(err); }
  };

  const getPetEmoji = () => {
    if (!pet) return '🥚';
    const typeEmoji = pet.type === 'cat' ? '🐱' : pet.type === 'dog' ? '🐶' : '🐰';
    if (pet.level >= 5) return pet.type === 'cat' ? '🦁' : pet.type === 'dog' ? '🐺' : '🦊';
    if (pet.level >= 3) return pet.type === 'cat' ? '😺' : pet.type === 'dog' ? '🐕' : '🐇';
    return typeEmoji;
  };

  if (!pet && showAdopt) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-foreground">Adopt a Pet Together!</h2>
          <p className="text-muted-foreground">Choose your shared companion and watch it grow.</p>
        </div>
        <div className="grid grid-cols-3 gap-4">
          {PET_TYPES.map(({ type, emoji, label }) => (
            <button key={type} onClick={() => setPetType(type)} className={cn("flex flex-col items-center gap-3 p-6 rounded-2xl transition-all border-2", petType === type ? "border-primary bg-secondary" : "border-transparent bg-card")}>
              <span className="text-5xl">{emoji}</span>
              <span className={cn("font-bold", petType === type ? "text-primary" : "text-muted-foreground")}>{label}</span>
            </button>
          ))}
        </div>
        <BUInput value={petName} onChange={(e: any) => setPetName(e.target.value)} placeholder="Name your pet..." />
        <BUButton onClick={handleAdopt} className="w-full py-4 text-lg" disabled={!petName.trim()}>Adopt {petName || 'Pet'} 🎉</BUButton>
      </motion.div>
    );
  }

  if (!pet) return null;

  return (
    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
      <BUCard className="p-8 text-center space-y-6 relative overflow-hidden">
        <div className="absolute top-4 right-4 bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-bold">LVL {pet.level}</div>
        
        <motion.div 
          animate={feedAnimation ? { rotate: [0, -10, 10, 0] } : playAnimation ? { y: [0, -30, 0, -15, 0] } : { y: [0, -10, 0] }}
          transition={feedAnimation || playAnimation ? { duration: 0.5 } : { repeat: Infinity, duration: 2 }}
          className="text-8xl"
        >
          {getPetEmoji()}
        </motion.div>

        <div className="space-y-1">
          <h2 className="text-2xl font-bold text-foreground">{pet.name}</h2>
          <div className="w-full bg-muted h-2 rounded-full overflow-hidden">
            <motion.div className="bg-primary h-full" animate={{ width: `${(pet.experience / (pet.level * 100)) * 100}%` }} transition={{ duration: 0.5 }} />
          </div>
          <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Experience • Level {pet.level}</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-bold">
              <span>Hunger</span>
              <span className={cn(pet.hunger < 30 ? "text-destructive" : "text-muted-foreground")}>{pet.hunger}%</span>
            </div>
            <div className="w-full bg-muted h-2 rounded-full overflow-hidden">
              <div className={cn("h-full transition-all duration-500", pet.hunger < 30 ? "bg-destructive" : "bg-orange-400")} style={{ width: `${pet.hunger}%` }} />
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-bold">
              <span>Happiness</span>
              <span className={cn(pet.happiness < 30 ? "text-destructive" : "text-muted-foreground")}>{pet.happiness}%</span>
            </div>
            <div className="w-full bg-muted h-2 rounded-full overflow-hidden">
              <div className={cn("h-full transition-all duration-500", pet.happiness < 30 ? "bg-destructive" : "bg-pink-400")} style={{ width: `${pet.happiness}%` }} />
            </div>
          </div>
        </div>

        <div className="flex gap-4">
          <BUButton onClick={() => handleAction('feed')} className="flex-1 bg-orange-500 hover:bg-orange-600 flex items-center justify-center gap-2">🍎 Feed</BUButton>
          <BUButton onClick={() => handleAction('play')} className="flex-1 bg-pink-500 hover:bg-pink-600 flex items-center justify-center gap-2">🎾 Play</BUButton>
        </div>
      </BUCard>

      <div className="grid grid-cols-2 gap-4">
        <BUCard className="p-4 text-center">
          <p className="text-xs text-muted-foreground font-bold uppercase">Last Fed</p>
          <p className="text-sm font-medium text-foreground">{pet.lastFed ? formatDistanceToNow(pet.lastFed.toDate(), { addSuffix: true }) : 'Never'}</p>
        </BUCard>
        <BUCard className="p-4 text-center">
          <p className="text-xs text-muted-foreground font-bold uppercase">Last Played</p>
          <p className="text-sm font-medium text-foreground">{pet.lastPlayed ? formatDistanceToNow(pet.lastPlayed.toDate(), { addSuffix: true }) : 'Never'}</p>
        </BUCard>
      </div>

      {/* Growth stages info */}
      <BUCard className="p-4 space-y-3">
        <h3 className="font-bold text-foreground text-sm">Growth Stages</h3>
        <div className="flex justify-around">
          {[{ lvl: '1-2', emoji: pet.type === 'cat' ? '🐱' : pet.type === 'dog' ? '🐶' : '🐰', label: 'Baby' },
            { lvl: '3-4', emoji: pet.type === 'cat' ? '😺' : pet.type === 'dog' ? '🐕' : '🐇', label: 'Teen' },
            { lvl: '5+', emoji: pet.type === 'cat' ? '🦁' : pet.type === 'dog' ? '🐺' : '🦊', label: 'Adult' }
          ].map(stage => (
            <div key={stage.lvl} className={cn("text-center space-y-1", pet.level >= parseInt(stage.lvl) ? "opacity-100" : "opacity-40")}>
              <span className="text-3xl">{stage.emoji}</span>
              <p className="text-[10px] font-bold text-muted-foreground">LVL {stage.lvl}</p>
              <p className="text-xs font-medium text-foreground">{stage.label}</p>
            </div>
          ))}
        </div>
      </BUCard>
    </motion.div>
  );
}
