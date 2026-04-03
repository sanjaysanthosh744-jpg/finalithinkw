import React, { useState } from 'react';
import { collection, query, where, getDocs, addDoc, updateDoc, doc, Timestamp } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { auth, db } from '@/firebase';
import { UserProfile } from '@/types';
import { BUButton, BUInput, BUCard } from './UIComponents';
import { LogOut } from 'lucide-react';

export default function Connect({ profile, onConnected }: { profile: UserProfile; onConnected: (p: UserProfile) => void }) {
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');

  const handleConnect = async () => {
    setError('');
    try {
      const q = query(collection(db, 'users'), where('inviteCode', '==', inviteCode.toUpperCase()));
      const snap = await getDocs(q);
      if (snap.empty) { setError('Invalid invite code.'); return; }
      const partnerData = snap.docs[0].data() as UserProfile;
      if (partnerData.uid === profile.uid) { setError("You can't connect with yourself!"); return; }
      if (partnerData.coupleId) { setError("This user is already connected."); return; }
      
      const coupleRef = await addDoc(collection(db, 'couples'), { partner1Id: profile.uid, partner2Id: partnerData.uid, createdAt: Timestamp.now() });
      await updateDoc(doc(db, 'users', profile.uid), { coupleId: coupleRef.id, partnerId: partnerData.uid });
      await updateDoc(doc(db, 'users', partnerData.uid), { coupleId: coupleRef.id, partnerId: profile.uid });
      onConnected({ ...profile, coupleId: coupleRef.id, partnerId: partnerData.uid });
    } catch (err: any) {
      setError(`Connection failed: ${err.message}`);
    }
  };

  return (
    <div className="min-h-screen bg-background p-6 flex flex-col items-center justify-center text-center space-y-8">
      <div className="absolute top-6 right-6">
        <button onClick={() => signOut(auth)} className="p-3 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-full transition-all">
          <LogOut className="w-6 h-6" />
        </button>
      </div>
      <div className="space-y-2">
        <h2 className="text-3xl font-bold text-foreground">Connect with your partner</h2>
        <p className="text-muted-foreground">Share your code or enter theirs to start your private space.</p>
      </div>

      <BUCard className="w-full max-w-sm p-8 space-y-4 bg-secondary border-primary/20">
        <p className="text-sm font-bold text-primary uppercase tracking-wider">My Invite Code</p>
        <div className="text-4xl font-black text-primary tracking-widest">{profile.inviteCode}</div>
        <BUButton variant="secondary" className="w-full" onClick={() => navigator.clipboard.writeText(profile.inviteCode || '')}>Copy Code</BUButton>
      </BUCard>

      <div className="w-full max-w-sm space-y-4">
        <div className="relative">
          <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border" /></div>
          <div className="relative flex justify-center text-xs uppercase"><span className="bg-background px-2 text-muted-foreground">Or enter partner's code</span></div>
        </div>
        <BUInput value={inviteCode} onChange={(e: any) => setInviteCode(e.target.value)} placeholder="ENTER CODE" className="text-center text-xl font-bold tracking-widest uppercase" />
        {error && <p className="text-destructive text-sm font-medium">{error}</p>}
        <BUButton onClick={handleConnect} className="w-full py-4 text-lg">Connect with Partner</BUButton>
      </div>
    </div>
  );
}
