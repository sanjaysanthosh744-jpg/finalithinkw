import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Send, Camera, X } from 'lucide-react';
import { collection, query, where, orderBy, limit as fbLimit, onSnapshot, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/firebase';
import { UserProfile, Couple, JournalEntry } from '@/types';
import { BUButton, BUCard } from './UIComponents';
import { formatDistanceToNow } from 'date-fns';

export default function Journal({ profile, couple }: { profile: UserProfile; couple: Couple | null }) {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [text, setText] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isPosting, setIsPosting] = useState(false);

  useEffect(() => {
    if (!couple?.id) return;
    const q = query(collection(db, 'journalEntries'), where('coupleId', '==', couple.id), orderBy('timestamp', 'desc'), fbLimit(50));
    const unsub = onSnapshot(q, (snap) => {
      setEntries(snap.docs.map(d => ({ id: d.id, ...d.data() } as JournalEntry)));
    });
    return unsub;
  }, [couple?.id]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setImageUrl(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handlePost = async () => {
    if (!text.trim() && !imageUrl) return;
    if (!couple?.id) return;
    setIsPosting(true);
    try {
      await addDoc(collection(db, 'journalEntries'), { coupleId: couple.id, authorId: profile.uid, text, imageUrl: imageUrl || null, timestamp: Timestamp.now() });
      setText(''); setImageUrl(null);
    } catch (err: any) { alert(`Failed: ${err.message}`); }
    finally { setIsPosting(false); }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-foreground">Shared Journal</h2>
        <p className="text-muted-foreground">Write down your thoughts and memories together.</p>
      </div>
      <BUCard className="p-2 flex flex-col gap-2">
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="What's on your mind?" className="w-full p-4 min-h-[100px] resize-none focus:outline-none text-foreground bg-transparent" />
        {imageUrl && (
          <div className="relative p-2">
            <img src={imageUrl} className="w-full h-48 object-cover rounded-xl" alt="" />
            <button onClick={() => setImageUrl(null)} className="absolute top-4 right-4 p-1 bg-black/50 text-white rounded-full"><X className="w-4 h-4" /></button>
          </div>
        )}
        <div className="flex items-center justify-between p-2 border-t border-border">
          <label className="p-2 text-muted-foreground hover:text-primary transition-colors cursor-pointer">
            <Camera className="w-5 h-5" />
            <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
          </label>
          <BUButton onClick={handlePost} disabled={isPosting || (!text.trim() && !imageUrl)} className="flex items-center gap-2">
            <Send className="w-4 h-4" /> Post
          </BUButton>
        </div>
      </BUCard>
      <div className="space-y-4">
        {entries.map((entry) => (
          <motion.div key={entry.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <BUCard className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                  {entry.authorId === profile.uid ? 'ME' : 'YOU'}
                </div>
                <span className="text-xs text-muted-foreground">
                  {entry.timestamp?.toDate ? formatDistanceToNow(entry.timestamp.toDate(), { addSuffix: true }) : ''}
                </span>
              </div>
              <p className="text-foreground leading-relaxed whitespace-pre-wrap">{entry.text}</p>
              {entry.imageUrl && <img src={entry.imageUrl} className="rounded-xl w-full object-cover max-h-64" alt="" />}
            </BUCard>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
