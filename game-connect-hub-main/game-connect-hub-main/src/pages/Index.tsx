import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, GoogleAuthProvider, signOut, User } from 'firebase/auth';
import { doc, setDoc, onSnapshot, updateDoc, collection, query, where, orderBy, limit as fbLimit } from 'firebase/firestore';
import { auth, db } from '@/firebase';
import { UserProfile, Couple, Message } from '@/types';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Image as ImageIcon, Calendar, Settings, MessageCircle, LogOut, ArrowLeft, Globe, User as UserIcon, Gamepad2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BUButton, BUInput, BUCard } from '@/components/bu/UIComponents';
import CallingOverlay, { CallState } from '@/components/bu/CallingOverlay';
import Onboarding from '@/components/bu/Onboarding';
import Connect from '@/components/bu/Connect';
import Dashboard from '@/components/bu/Dashboard';
import Chat from '@/components/bu/Chat';
import Journal from '@/components/bu/Journal';
import Albums from '@/components/bu/Albums';
import PetSimulator from '@/components/bu/PetSimulator';
import DatePlanner from '@/components/bu/DatePlanner';
import SettingsView from '@/components/bu/Settings';
import MiniGames from '@/components/bu/MiniGames';

const LoadingHeart = () => (
  <div className="min-h-screen flex items-center justify-center bg-secondary">
    <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ repeat: Infinity, duration: 1.5 }}>
      <Heart className="w-12 h-12 text-primary fill-primary" />
    </motion.div>
  </div>
);

export default function Index() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [partner, setPartner] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('home');
  const [callState, setCallState] = useState<CallState | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showEmailLogin, setShowEmailLogin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) { setProfile(null); setCouple(null); setPartner(null); setLoading(false); }
    });
    return unsub;
  }, []);

  // Profile listener
  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (snap.exists()) setProfile(snap.data() as UserProfile);
      else {
        const np: UserProfile = { uid: user.uid, email: user.email || '', displayName: user.displayName || '', photoURL: user.photoURL || '', inviteCode: Math.random().toString(36).substring(2, 10).toUpperCase() };
        setDoc(doc(db, 'users', user.uid), np).catch(console.error);
        setProfile(np);
      }
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [user]);

  // Update lastActive
  useEffect(() => {
    if (!profile?.uid) return;
    const update = () => updateDoc(doc(db, 'users', profile.uid), { lastActive: new Date().toISOString() }).catch(() => {});
    update();
    const interval = setInterval(update, 60000);
    return () => clearInterval(interval);
  }, [profile?.uid]);

  // Couple listener
  useEffect(() => {
    if (!profile?.coupleId) return;
    const unsub = onSnapshot(doc(db, 'couples', profile.coupleId), (snap) => {
      if (snap.exists()) setCouple({ id: snap.id, ...snap.data() } as Couple);
    });
    return unsub;
  }, [profile?.coupleId]);

  // Partner listener
  useEffect(() => {
    if (!couple || !profile) return;
    const pid = couple.partner1Id === profile.uid ? couple.partner2Id : couple.partner1Id;
    const unsub = onSnapshot(doc(db, 'users', pid), (snap) => {
      if (snap.exists()) setPartner(snap.data() as UserProfile);
    });
    return unsub;
  }, [couple, profile]);

  // Unread messages counter
  useEffect(() => {
    if (!couple?.id || !profile?.uid || activeTab === 'chat') { setUnreadCount(0); return; }
    const q = query(collection(db, 'messages'), where('coupleId', '==', couple.id), orderBy('timestamp', 'desc'), fbLimit(50));
    const unsub = onSnapshot(q, (snap) => {
      const msgs = snap.docs.map(d => d.data() as Message);
      const unread = msgs.filter(m => m.authorId !== profile.uid).length;
      setUnreadCount(Math.min(unread, 99));
      
      if (msgs.length > 0 && msgs[0].authorId !== profile.uid && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        new Notification('Between Us 💕', { body: `${partner?.displayName || 'Partner'}: ${msgs[0].text?.substring(0, 50)}`, icon: '/favicon.ico' });
      }
    });
    return unsub;
  }, [couple?.id, profile?.uid, activeTab, partner?.displayName]);

  // Login handlers
  const handleLogin = async () => {
    setLoginError(null);
    try { await signInWithPopup(auth, new GoogleAuthProvider()); } catch (err: any) {
      setLoginError(err.message);
      if (err.code?.includes('popup')) setLoginError("Popup blocked. Please try Email login.");
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault(); setLoginError(null);
    try {
      if (isRegistering) await createUserWithEmailAndPassword(auth, email, password);
      else await signInWithEmailAndPassword(auth, email, password);
      setShowEmailLogin(false);
    } catch (err: any) { setLoginError(err.message); }
  };

  if (loading) return <LoadingHeart />;

  // LOGIN SCREEN
  if (!user) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-md w-full space-y-8">
          <div className="space-y-2">
            <Heart className="w-16 h-16 text-primary fill-primary mx-auto mb-4" />
            <p className="text-primary font-medium">Your precious private space</p>
            <h1 className="text-4xl font-bold text-foreground tracking-tight">Between Us</h1>
          </div>
          <div className="space-y-4">
            <BUButton onClick={handleLogin} className="w-full flex items-center justify-center gap-3 py-4 text-lg"><Globe className="w-5 h-5" /> Start with Google</BUButton>
            <div className="relative py-2"><div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div><div className="relative flex justify-center text-xs uppercase"><span className="bg-background px-2 text-muted-foreground">Or</span></div></div>
            <BUButton variant="secondary" onClick={() => setShowEmailLogin(!showEmailLogin)} className="w-full py-3">Start with Email</BUButton>
          </div>
          <AnimatePresence>
            {showEmailLogin && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                <BUCard className="space-y-4 p-6">
                  <form onSubmit={handleEmailLogin} className="space-y-4">
                    <div className="space-y-2"><label className="text-sm font-bold text-foreground">Email</label><BUInput type="email" value={email} onChange={(e: any) => setEmail(e.target.value)} required /></div>
                    <div className="space-y-2"><label className="text-sm font-bold text-foreground">Password</label><BUInput type="password" value={password} onChange={(e: any) => setPassword(e.target.value)} required /></div>
                    <BUButton type="submit" className="w-full py-3">{isRegistering ? 'Sign Up' : 'Sign In'}</BUButton>
                  </form>
                  <button onClick={() => setIsRegistering(!isRegistering)} className="w-full text-sm text-primary font-medium hover:underline">
                    {isRegistering ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
                  </button>
                </BUCard>
              </motion.div>
            )}
          </AnimatePresence>
          {loginError && <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-xl text-destructive text-sm text-left"><p className="font-bold mb-1">Login Issue:</p><p>{loginError}</p></div>}
        </motion.div>
      </div>
    );
  }

  if (!profile) return <LoadingHeart />;
  if (!profile.gender) return <Onboarding profile={profile} onComplete={setProfile} />;
  if (!profile.coupleId) return <Connect profile={profile} onConnected={setProfile} />;
  if (!couple) return <LoadingHeart />;

  const themeColor = couple?.themeColor || '#14b8a6';

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ '--theme-primary': themeColor } as React.CSSProperties}>
      {/* Background */}
      <div className="fixed inset-0 z-0">
        <img src={couple?.backgroundUrl || "https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=1080&q=80"} className="w-full h-full object-cover opacity-80" referrerPolicy="no-referrer" alt="Background" />
        <div className="absolute inset-0 bg-gradient-to-b from-white/20 via-transparent to-white/40" />
      </div>

      <div className="relative z-10 min-h-screen pb-24">
        {/* Header */}
        {activeTab !== 'home' && (
          <header className="bg-white/60 backdrop-blur-md border-b border-white/20 px-6 py-4 sticky top-0 z-20 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button onClick={() => setActiveTab('home')} className="p-2 -ml-2 hover:bg-white/40 rounded-full transition-colors"><ArrowLeft className="w-5 h-5 text-foreground" /></button>
              <Heart className="w-6 h-6 fill-current" style={{ color: themeColor }} />
              <span className="font-bold text-xl text-foreground">Between Us</span>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={() => signOut(auth)} className="p-2 text-muted-foreground hover:text-destructive rounded-full transition-all"><LogOut className="w-5 h-5" /></button>
            </div>
          </header>
        )}

        <main className={cn("max-w-2xl mx-auto", activeTab === 'home' ? "p-0" : "p-4")}>
          <AnimatePresence mode="wait">
            {activeTab === 'home' && <Dashboard key="home" profile={profile} partner={partner} couple={couple} setActiveTab={setActiveTab} unreadCount={unreadCount} />}
            {activeTab === 'chat' && <Chat key="chat" profile={profile} couple={couple} partner={partner} setCallState={setCallState} />}
            {activeTab === 'journal' && <Journal key="journal" profile={profile} couple={couple} />}
            {activeTab === 'albums' && <Albums key="albums" profile={profile} couple={couple} />}
            {activeTab === 'pet' && <PetSimulator key="pet" couple={couple} />}
            {activeTab === 'games' && <MiniGames key="games" onBack={() => setActiveTab('home')} coupleId={couple?.id} profileUid={profile.uid} />}
            {activeTab === 'planner' && <DatePlanner key="planner" profile={profile} partner={partner} couple={couple} />}
            {activeTab === 'settings' && <SettingsView key="settings" profile={profile} partner={partner} couple={couple} />}
          </AnimatePresence>
        </main>

        <AnimatePresence>
          <CallingOverlay callState={callState} setCallState={setCallState} coupleId={couple?.id} profile={profile} />
        </AnimatePresence>

        {/* Navigation */}
        <nav className="fixed bottom-0 left-0 right-0 bg-white/60 backdrop-blur-md border-t border-white/20 px-4 py-3 flex items-center justify-between z-30 max-w-2xl mx-auto rounded-t-[32px] shadow-2xl">
          <NavBtn icon={Heart} label="Home" active={activeTab === 'home'} onClick={() => setActiveTab('home')} color={themeColor} />
          <NavBtn icon={ImageIcon} label="Photos" active={activeTab === 'albums'} onClick={() => setActiveTab('albums')} color={themeColor} />
          
          <div className="relative -top-6">
            <button onClick={() => setActiveTab('chat')} className="w-16 h-16 rounded-full flex items-center justify-center shadow-xl transition-all active:scale-95 border-4 border-white text-white" style={{ backgroundColor: themeColor }}>
              <MessageCircle className="w-8 h-8 fill-white/20" />
            </button>
            {unreadCount > 0 && (
              <div className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center text-white text-[10px] font-bold shadow-lg animate-pulse">
                {unreadCount}
              </div>
            )}
          </div>

          <NavBtn icon={Calendar} label="Plans" active={activeTab === 'planner'} onClick={() => setActiveTab('planner')} color={themeColor} />
          <NavBtn icon={Settings} label="More" active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} color={themeColor} />
        </nav>
      </div>
    </div>
  );
}

function NavBtn({ icon: Icon, label, active, onClick, color }: any) {
  return (
    <button onClick={onClick} className={cn("flex flex-col items-center gap-1 transition-colors", active ? "text-primary" : "text-muted-foreground hover:text-foreground")} style={active ? { color } : {}}>
      <Icon className={cn("w-6 h-6", active && "fill-current opacity-10")} />
      <span className="text-[10px] font-medium">{label}</span>
    </button>
  );
}
