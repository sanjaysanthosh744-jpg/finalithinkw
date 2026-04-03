import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Send, Phone, Video, Smile, X, Image as ImageIcon } from 'lucide-react';
import { collection, query, where, orderBy, limit as fbLimit, onSnapshot, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/firebase';
import { UserProfile, Couple, Message } from '@/types';
import { BUInput } from './UIComponents';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import EmojiPicker from 'emoji-picker-react';
import { CallState } from './CallingOverlay';

const STICKERS = ['❤️', '😘', '🥰', '💕', '🌹', '🤗', '💋', '🦋', '✨', '🌙', '🍕', '🎉'];

export default function Chat({ profile, couple, partner, setCallState }: { 
  profile: UserProfile; couple: Couple | null; partner: UserProfile | null; setCallState: (s: CallState) => void 
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showStickers, setShowStickers] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!couple?.id) return;
    const q = query(collection(db, 'messages'), where('coupleId', '==', couple.id), orderBy('timestamp', 'asc'), fbLimit(100));
    const unsub = onSnapshot(q, (snap) => {
      setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() } as Message)));
    });
    return unsub;
  }, [couple?.id]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!text.trim() || !couple?.id) return;
    const msg = text.trim();
    setText('');
    try {
      await addDoc(collection(db, 'messages'), { coupleId: couple.id, authorId: profile.uid, text: msg, type: 'text', timestamp: Timestamp.now() });
    } catch (err: any) { alert(`Failed: ${err.message}`); }
  };

  const handleSendSticker = async (sticker: string) => {
    if (!couple?.id) return;
    try {
      await addDoc(collection(db, 'messages'), { coupleId: couple.id, authorId: profile.uid, text: sticker, type: 'sticker', timestamp: Timestamp.now() });
    } catch (err: any) { console.error(err); }
    setShowStickers(false);
  };

  const handleSendImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !couple?.id) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await addDoc(collection(db, 'messages'), { coupleId: couple.id, authorId: profile.uid, text: reader.result as string, type: 'image', timestamp: Timestamp.now() });
      } catch (err: any) { alert(`Failed: ${err.message}`); }
    };
    reader.readAsDataURL(file);
  };

  const handleCall = (type: 'voice' | 'video') => {
    setCallState({ active: true, type, partner: partner || null, isIncoming: false });
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col h-[calc(100vh-180px)]">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-border">
        <div className="flex items-center gap-3">
          {partner?.photoURL ? (
            <img src={partner.photoURL} className="w-10 h-10 rounded-full object-cover" referrerPolicy="no-referrer" alt="" />
          ) : (
            <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground text-sm font-bold">{partner?.displayName?.[0] || '?'}</div>
          )}
          <div>
            <p className="font-bold text-foreground">{partner?.displayName || 'Partner'}</p>
            <p className="text-xs text-muted-foreground">{partner?.lastActive ? `Active ${formatDistanceToNow(new Date(partner.lastActive), { addSuffix: true })}` : 'Offline'}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => handleCall('voice')} className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary hover:bg-primary/20 transition-colors">
            <Phone className="w-5 h-5" />
          </button>
          <button onClick={() => handleCall('video')} className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary hover:bg-primary/20 transition-colors">
            <Video className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto py-4 space-y-3 scrollbar-hide">
        {messages.map((msg) => {
          const isMine = msg.authorId === profile.uid;
          const isSticker = msg.type === 'sticker';
          const isImage = msg.type === 'image';
          return (
            <div key={msg.id} className={cn("flex", isMine ? "justify-end" : "justify-start")}>
              {isImage ? (
                <div className={cn("max-w-[70%] rounded-2xl overflow-hidden", isMine ? "rounded-br-md" : "rounded-bl-md")}>
                  <img src={msg.text} className="w-full h-auto max-h-64 object-cover" alt="Shared photo" />
                  <p className={cn("text-[10px] px-3 py-1", isMine ? "bg-primary text-primary-foreground/60" : "bg-muted text-muted-foreground")}>
                    {msg.timestamp?.toDate ? formatDistanceToNow(msg.timestamp.toDate(), { addSuffix: true }) : ''}
                  </p>
                </div>
              ) : (
                <div className={cn(
                  isSticker ? "text-5xl p-2" : "max-w-[80%] px-4 py-2.5 rounded-2xl text-sm",
                  !isSticker && isMine ? "bg-primary text-primary-foreground rounded-br-md" : "",
                  !isSticker && !isMine ? "bg-muted text-foreground rounded-bl-md" : ""
                )}>
                  {msg.text}
                  {!isSticker && (
                    <p className={cn("text-[10px] mt-1", isMine ? "text-primary-foreground/60" : "text-muted-foreground")}>
                      {msg.timestamp?.toDate ? formatDistanceToNow(msg.timestamp.toDate(), { addSuffix: true }) : ''}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <div ref={scrollRef} />
      </div>

      {/* Stickers panel */}
      {showStickers && (
        <div className="border-t border-border p-3 bg-card rounded-t-xl">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-bold text-muted-foreground uppercase">Stickers</span>
            <button onClick={() => setShowStickers(false)}><X className="w-4 h-4 text-muted-foreground" /></button>
          </div>
          <div className="grid grid-cols-6 gap-2">
            {STICKERS.map(s => (
              <button key={s} onClick={() => handleSendSticker(s)} className="text-3xl p-2 hover:bg-muted rounded-xl transition-colors">{s}</button>
            ))}
          </div>
        </div>
      )}

      {/* Emoji Picker */}
      {showEmoji && (
        <div className="border-t border-border">
          <EmojiPicker onEmojiClick={(e) => { setText(prev => prev + e.emoji); setShowEmoji(false); }} width="100%" height={300} />
        </div>
      )}

      {/* Input */}
      <div className="flex items-center gap-2 pt-3 border-t border-border">
        <button onClick={() => { setShowStickers(!showStickers); setShowEmoji(false); }} className="p-2 text-muted-foreground hover:text-primary transition-colors">💟</button>
        <button onClick={() => { setShowEmoji(!showEmoji); setShowStickers(false); }} className="p-2 text-muted-foreground hover:text-primary transition-colors">
          <Smile className="w-5 h-5" />
        </button>
        <label className="p-2 text-muted-foreground hover:text-primary transition-colors cursor-pointer">
          <ImageIcon className="w-5 h-5" />
          <input type="file" accept="image/*" className="hidden" onChange={handleSendImage} />
        </label>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Type a message..."
          className="flex-1 px-4 py-2.5 rounded-full bg-muted border-0 focus:outline-none focus:ring-2 focus:ring-primary/20 text-sm"
        />
        <button onClick={handleSend} disabled={!text.trim()} className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground disabled:opacity-50 hover:bg-primary/80 transition-colors">
          <Send className="w-5 h-5" />
        </button>
      </div>
    </motion.div>
  );
}
