import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { User as UserIcon, Heart, Globe, LogOut, Palette, ChevronRight, X } from 'lucide-react';
import { doc, updateDoc, deleteDoc, deleteField } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { auth, db } from '@/firebase';
import { UserProfile, Couple } from '@/types';
import { BUButton, BUInput, BUCard } from './UIComponents';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

export default function SettingsView({ profile, partner, couple }: { profile: UserProfile; partner: UserProfile | null; couple: Couple | null }) {
  const [showAnnivPicker, setShowAnnivPicker] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [annivDate, setAnnivDate] = useState(couple?.anniversaryDate || '');
  const [editName, setEditName] = useState(profile.displayName || '');
  const [editGender, setEditGender] = useState(profile.gender || 'other');
  const [bgUrl, setBgUrl] = useState(couple?.backgroundUrl || '');
  const [themeColor, setThemeColor] = useState(couple?.themeColor || '#14b8a6');
  const [isUpdating, setIsUpdating] = useState(false);

  const handleUpdateAnniv = async () => {
    if (!couple?.id) return;
    try { await updateDoc(doc(db, 'couples', couple.id), { anniversaryDate: annivDate }); setShowAnnivPicker(false); } catch (err: any) { alert(`Failed: ${err.message}`); }
  };

  const handleUpdateProfile = async () => {
    try { await updateDoc(doc(db, 'users', profile.uid), { displayName: editName, gender: editGender }); setShowEditProfile(false); } catch (err: any) { alert(`Failed: ${err.message}`); }
  };

  const handleUpdateTheme = async () => {
    if (!couple?.id) return;
    setIsUpdating(true);
    try { await updateDoc(doc(db, 'couples', couple.id), { backgroundUrl: bgUrl, themeColor }); alert("Theme updated!"); } catch (err: any) { alert(`Failed: ${err.message}`); }
    finally { setIsUpdating(false); }
  };

  const handleBgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) { const reader = new FileReader(); reader.onload = () => setBgUrl(reader.result as string); reader.readAsDataURL(file); }
  };

  const handleDisconnect = async () => {
    if (!couple?.id || !partner?.uid) return;
    if (!confirm("Are you sure you want to disconnect?")) return;
    try {
      try { await updateDoc(doc(db, 'users', partner.uid), { coupleId: deleteField(), partnerId: deleteField() }); } catch {}
      try { await deleteDoc(doc(db, 'couples', couple.id)); } catch {}
      await updateDoc(doc(db, 'users', profile.uid), { coupleId: deleteField(), partnerId: deleteField() });
      window.location.reload();
    } catch (err: any) { alert(`Failed: ${err.message}`); }
  };

  const handleRequestNotifications = async () => {
    if ('Notification' in window) {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') alert('Notifications enabled! 🎉');
      else alert('Notifications were denied. Please enable them in browser settings.');
    } else {
      alert('Your browser does not support notifications.');
    }
  };

  const SettingItem = ({ icon: Icon, label, subLabel, danger, onClick }: any) => (
    <button onClick={onClick} className={cn("w-full flex items-center gap-4 p-4 rounded-xl transition-all hover:bg-muted", danger && "hover:bg-red-50")}>
      <Icon className={cn("w-5 h-5", danger ? "text-destructive" : "text-muted-foreground")} />
      <div className="flex-1 text-left">
        <p className={cn("font-medium", danger ? "text-destructive" : "text-foreground")}>{label}</p>
        {subLabel && <p className="text-xs text-muted-foreground">{subLabel}</p>}
      </div>
      <ChevronRight className="w-4 h-4 text-muted-foreground" />
    </button>
  );

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 pb-24">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-foreground">Settings</h2>
        <p className="text-muted-foreground">Manage your profile and connection.</p>
      </div>

      {showEditProfile && (
        <BUCard className="p-4 space-y-4">
          <h3 className="font-bold text-foreground">Edit Profile</h3>
          <div className="space-y-2"><label className="text-sm font-bold text-foreground">Display Name</label><BUInput value={editName} onChange={(e: any) => setEditName(e.target.value)} /></div>
          <div className="space-y-2">
            <label className="text-sm font-bold text-foreground">Gender</label>
            <div className="flex gap-2">
              {(['male', 'female', 'other'] as const).map(g => (
                <button key={g} onClick={() => setEditGender(g)} className={cn("px-4 py-2 rounded-xl text-sm font-bold capitalize transition-all", editGender === g ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{g}</button>
              ))}
            </div>
          </div>
          <div className="flex gap-2"><BUButton onClick={handleUpdateProfile} className="flex-1">Save</BUButton><BUButton variant="ghost" onClick={() => setShowEditProfile(false)}>Cancel</BUButton></div>
        </BUCard>
      )}

      {showAnnivPicker && (
        <BUCard className="p-4 space-y-4">
          <h3 className="font-bold text-foreground">Set Anniversary Date</h3>
          <BUInput type="date" value={annivDate} onChange={(e: any) => setAnnivDate(e.target.value)} />
          <div className="flex gap-2"><BUButton onClick={handleUpdateAnniv} className="flex-1">Save</BUButton><BUButton variant="ghost" onClick={() => setShowAnnivPicker(false)}>Cancel</BUButton></div>
        </BUCard>
      )}

      <BUCard className="p-0 overflow-hidden">
        <div className="p-6 flex items-center gap-4 border-b border-border">
          {profile.photoURL ? <img src={profile.photoURL} className="w-16 h-16 rounded-2xl bg-muted" referrerPolicy="no-referrer" alt="" /> : <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center text-muted-foreground"><UserIcon className="w-8 h-8" /></div>}
          <div><h3 className="font-bold text-lg text-foreground">{profile.displayName}</h3><p className="text-sm text-muted-foreground">{profile.email}</p></div>
        </div>
        <div className="p-2 space-y-1">
          <SettingItem icon={UserIcon} label="Edit Profile" onClick={() => setShowEditProfile(true)} />
          <SettingItem icon={Heart} label="Anniversary Date" subLabel={couple?.anniversaryDate ? format(new Date(couple.anniversaryDate), 'MMMM d, yyyy') : 'Not set'} onClick={() => setShowAnnivPicker(true)} />
          <SettingItem icon={Globe} label="Timezone" subLabel={profile.timezone} />
          <SettingItem icon={Globe} label="Enable Notifications" subLabel="Get notified of new messages" onClick={handleRequestNotifications} />
          <SettingItem icon={LogOut} label="Sign Out" danger onClick={() => signOut(auth)} />
        </div>
      </BUCard>

      <BUCard className="p-6 space-y-6">
        <h3 className="font-bold text-foreground flex items-center gap-2"><Palette className="w-5 h-5 text-primary" /> App Customization</h3>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-bold text-muted-foreground uppercase">Background Image</label>
            <div className="flex gap-2">
              <BUInput value={bgUrl} onChange={(e: any) => setBgUrl(e.target.value)} placeholder="Image URL or upload" className="flex-1" />
              <label className="p-2 bg-primary text-primary-foreground rounded-xl cursor-pointer hover:bg-teal-600 transition-colors flex items-center justify-center">
                📷<input type="file" accept="image/*" className="hidden" onChange={handleBgUpload} />
              </label>
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold text-muted-foreground uppercase">Theme Color</label>
            <input type="color" value={themeColor} onChange={(e) => setThemeColor(e.target.value)} className="w-full h-12 rounded-xl cursor-pointer" />
          </div>
          <BUButton onClick={handleUpdateTheme} className="w-full" disabled={isUpdating}>{isUpdating ? 'Saving...' : 'Save Theme'}</BUButton>
        </div>
      </BUCard>

      <BUButton variant="danger" onClick={handleDisconnect} className="w-full">Disconnect from Partner</BUButton>
    </motion.div>
  );
}
