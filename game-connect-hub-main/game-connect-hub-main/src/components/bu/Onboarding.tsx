import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, LogOut } from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { auth, db } from '@/firebase';
import { UserProfile } from '@/types';
import { BUButton, BUInput } from './UIComponents';
import { cn } from '@/lib/utils';

export default function Onboarding({ profile, onComplete }: { profile: UserProfile; onComplete: (p: UserProfile) => void }) {
  const [step, setStep] = useState(1);
  const [gender, setGender] = useState<'male' | 'female' | 'other'>('male');
  const [name, setName] = useState(profile.displayName || '');
  const [birthDate, setBirthDate] = useState('');

  const handleNext = async () => {
    if (step === 1) {
      setStep(2);
    } else {
      if (!name.trim() || !birthDate) {
        alert("Please enter your name and birth date");
        return;
      }
      try {
        const updated = { ...profile, gender, displayName: name, birthDate, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone };
        await setDoc(doc(db, 'users', profile.uid), updated);
        onComplete(updated);
      } catch (err: any) {
        alert(`Failed to save profile: ${err.message}`);
      }
    }
  };

  return (
    <div className="min-h-screen bg-background p-6 flex flex-col">
      <div className="flex justify-between items-center mb-12">
        <div className="flex items-center gap-2">
          <button onClick={() => setStep(1)} className={cn("p-2", step === 1 && "invisible")}>
            <ChevronRight className="w-6 h-6 rotate-180" />
          </button>
          <button onClick={() => signOut(auth)} className="p-2 text-muted-foreground hover:text-destructive">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
        <span className="text-primary font-bold">{step}/2</span>
      </div>

      <AnimatePresence mode="wait">
        {step === 1 ? (
          <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="flex-1 space-y-8">
            <div className="space-y-2">
              <h2 className="text-3xl font-bold text-foreground">What's your gender?</h2>
              <p className="text-muted-foreground">This info will be shown to your partner.</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[{ g: 'female' as const, icon: '🌸', color: 'bg-pink-100' }, { g: 'male' as const, icon: '🐻', color: 'bg-blue-100' }].map(({ g, icon, color }) => (
                <button key={g} onClick={() => setGender(g)} className={cn("flex flex-col items-center gap-4 p-6 rounded-3xl transition-all border-2", gender === g ? "border-primary bg-secondary" : "border-transparent bg-muted")}>
                  <div className={cn("w-20 h-20 rounded-full flex items-center justify-center text-4xl shadow-inner", color)}>{icon}</div>
                  <span className={cn("font-bold capitalize", gender === g ? "text-primary" : "text-muted-foreground")}>{g}</span>
                </button>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="flex-1 space-y-8">
            <div className="space-y-2">
              <h2 className="text-3xl font-bold text-foreground">Tell us your name and birth date</h2>
              <p className="text-muted-foreground">Nicknames are fine too.</p>
            </div>
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-bold text-foreground">Name</label>
                <BUInput value={name} onChange={(e: any) => setName(e.target.value)} placeholder="Enter your name" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-foreground">Birth Date</label>
                <BUInput type="date" value={birthDate} onChange={(e: any) => setBirthDate(e.target.value)} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <BUButton onClick={handleNext} className="w-full py-4 text-lg mt-8">
        {step === 1 ? 'Next' : 'Start Between Us'}
      </BUButton>
    </div>
  );
}
