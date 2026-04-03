import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Plus, Clock, Check, X, Video, Sparkles } from 'lucide-react';
import { collection, query, where, orderBy, onSnapshot, addDoc, updateDoc, doc, Timestamp } from 'firebase/firestore';
import { db } from '@/firebase';
import { UserProfile, Couple, DateNight } from '@/types';
import { BUButton, BUInput, BUCard } from './UIComponents';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { suggestDatePlans } from '@/services/geminiService';

export default function DatePlanner({ profile, partner, couple }: { profile: UserProfile; partner: UserProfile | null; couple: Couple | null }) {
  const [plans, setPlans] = useState<DateNight[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [dateTime, setDateTime] = useState('');
  const [aiIdeas, setAiIdeas] = useState<any[]>([]);
  const [loadingAI, setLoadingAI] = useState(false);

  useEffect(() => {
    if (!couple?.id) return;
    const q = query(collection(db, 'dateNights'), where('coupleId', '==', couple.id), orderBy('scheduledAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => { setPlans(snap.docs.map(d => ({ id: d.id, ...d.data() } as DateNight))); });
    return unsub;
  }, [couple?.id]);

  const handleAdd = async () => {
    if (!title.trim() || !dateTime || !couple?.id || !partner) return;
    try {
      await addDoc(collection(db, 'dateNights'), {
        coupleId: couple.id, inviterId: profile.uid, inviteeId: partner.uid,
        title, description: desc, scheduledAt: Timestamp.fromDate(new Date(dateTime)),
        status: 'pending', createdAt: Timestamp.now()
      });
      setTitle(''); setDesc(''); setDateTime(''); setShowAdd(false);
    } catch (err: any) { alert(`Failed: ${err.message}`); }
  };

  const handleStatus = async (id: string, status: 'accepted' | 'declined') => {
    try { await updateDoc(doc(db, 'dateNights', id), { status }); } catch (err: any) { alert(`Failed: ${err.message}`); }
  };

  const handleGetAIIdeas = async () => {
    setLoadingAI(true);
    try {
      const ideas = await suggestDatePlans(profile.timezone || 'UTC', partner?.timezone || 'UTC');
      setAiIdeas(ideas);
    } catch (err) { console.error(err); }
    finally { setLoadingAI(false); }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 pb-24">
      <div className="flex items-center justify-between">
        <div><h2 className="text-2xl font-bold text-foreground">Date Planner</h2><p className="text-muted-foreground">Plan your virtual date nights.</p></div>
        <button onClick={() => setShowAdd(true)} className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg"><Plus className="w-5 h-5" /></button>
      </div>

      {/* AI Date Ideas */}
      <BUCard className="p-4 space-y-4 bg-gradient-to-br from-game-purple/5 to-game-pink/5 border-game-purple/20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-game-purple" />
            <h3 className="font-bold text-foreground">AI Date Ideas</h3>
          </div>
          <BUButton onClick={handleGetAIIdeas} variant="secondary" className="text-xs px-3 py-1" disabled={loadingAI}>
            {loadingAI ? 'Thinking...' : '✨ Get Ideas'}
          </BUButton>
        </div>
        {aiIdeas.length > 0 && (
          <div className="space-y-3">
            {aiIdeas.map((idea: any, i: number) => (
              <div key={i} className="p-3 bg-card rounded-xl space-y-1">
                <p className="font-bold text-foreground text-sm">{idea.title}</p>
                <p className="text-xs text-muted-foreground">{idea.description}</p>
                <p className="text-[10px] text-game-purple font-medium">💡 {idea.whyItWorks}</p>
                <BUButton variant="secondary" className="text-xs mt-2" onClick={() => { setTitle(idea.title); setDesc(idea.description); setShowAdd(true); }}>
                  Use This Idea
                </BUButton>
              </div>
            ))}
          </div>
        )}
      </BUCard>

      {showAdd && (
        <BUCard className="space-y-4">
          <h3 className="font-bold text-foreground">Schedule a Date</h3>
          <BUInput value={title} onChange={(e: any) => setTitle(e.target.value)} placeholder="Date night title..." />
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description (optional)..." className="w-full px-4 py-3 rounded-xl border border-border bg-card focus:outline-none focus:ring-2 focus:ring-primary/20 text-sm min-h-[80px] resize-none" />
          <BUInput type="datetime-local" value={dateTime} onChange={(e: any) => setDateTime(e.target.value)} />
          <div className="flex gap-2">
            <BUButton onClick={handleAdd} className="flex-1">Send Invite</BUButton>
            <BUButton variant="ghost" onClick={() => setShowAdd(false)}>Cancel</BUButton>
          </div>
        </BUCard>
      )}

      <div className="space-y-4">
        {plans.length === 0 && !showAdd && (
          <div className="text-center py-12 space-y-4">
            <p className="text-muted-foreground">No dates planned yet.</p>
            <BUButton onClick={() => setShowAdd(true)}>Schedule a Date</BUButton>
          </div>
        )}
        {plans.map((plan) => (
          <BUCard key={plan.id} className="p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <h5 className="font-bold text-foreground text-lg">{plan.title}</h5>
                <p className="text-sm text-muted-foreground flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  {plan.scheduledAt?.toDate ? format(plan.scheduledAt.toDate(), 'EEEE, MMM d @ h:mm a') : ''}
                </p>
              </div>
              <span className={cn("px-2 py-1 rounded-lg text-[10px] font-bold uppercase",
                plan.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                plan.status === 'accepted' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
              )}>{plan.status}</span>
            </div>
            {plan.description && <p className="text-sm text-muted-foreground">{plan.description}</p>}
            <div className="flex gap-2 pt-2">
              {plan.status === 'pending' && plan.inviteeId === profile.uid ? (
                <>
                  <BUButton onClick={() => handleStatus(plan.id, 'accepted')} className="flex-1 flex items-center justify-center gap-2"><Check className="w-4 h-4" /> Accept</BUButton>
                  <BUButton onClick={() => handleStatus(plan.id, 'declined')} variant="secondary" className="flex-1 flex items-center justify-center gap-2"><X className="w-4 h-4" /> Decline</BUButton>
                </>
              ) : (
                <BUButton onClick={() => window.open(`https://meet.jit.si/BetweenUs_${couple?.id?.substring(0, 8)}`, '_blank')} className="w-full flex items-center justify-center gap-2 bg-indigo-500 hover:bg-indigo-600">
                  <Video className="w-4 h-4" /> Start Video Call
                </BUButton>
              )}
            </div>
          </BUCard>
        ))}
      </div>
    </motion.div>
  );
}
