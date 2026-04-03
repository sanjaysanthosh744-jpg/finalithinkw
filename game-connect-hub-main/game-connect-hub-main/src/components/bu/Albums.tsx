import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, ArrowLeft, Camera, X, Trash2, ZoomIn, MessageSquare } from 'lucide-react';
import { collection, query, where, orderBy, onSnapshot, addDoc, deleteDoc, doc, updateDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/firebase';
import { UserProfile, Couple, Album, Photo } from '@/types';
import { BUButton, BUInput, BUCard } from './UIComponents';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';

export default function Albums({ profile, couple }: { profile: UserProfile; couple: Couple | null }) {
  const [albums, setAlbums] = useState<Album[]>([]);
  const [selectedAlbum, setSelectedAlbum] = useState<Album | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');

  useEffect(() => {
    if (!couple?.id) return;
    const q = query(collection(db, 'albums'), where('coupleId', '==', couple.id), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => { setAlbums(snap.docs.map(d => ({ id: d.id, ...d.data() } as Album))); });
    return unsub;
  }, [couple?.id]);

  const handleCreate = async () => {
    if (!newTitle.trim() || !couple?.id) return;
    try {
      await addDoc(collection(db, 'albums'), { coupleId: couple.id, title: newTitle, createdAt: Timestamp.now() });
      setNewTitle(''); setShowCreate(false);
    } catch (err: any) { alert(`Failed: ${err.message}`); }
  };

  const handleDeleteAlbum = async (albumId: string) => {
    if (!confirm('Delete this album and all its photos?')) return;
    try { await deleteDoc(doc(db, 'albums', albumId)); } catch (err: any) { alert(`Failed: ${err.message}`); }
  };

  if (selectedAlbum) return <PhotoGrid album={selectedAlbum} profile={profile} couple={couple} onBack={() => setSelectedAlbum(null)} />;

  return (
    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h2 className="text-2xl font-bold text-foreground">Memory Lane 📸</h2><p className="text-muted-foreground">Your shared photo albums.</p></div>
        <button onClick={() => setShowCreate(true)} className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg"><Plus className="w-5 h-5" /></button>
      </div>
      {showCreate && (
        <BUCard className="space-y-4">
          <BUInput value={newTitle} onChange={(e: any) => setNewTitle(e.target.value)} placeholder="Album name..." />
          <div className="flex gap-2">
            <BUButton onClick={handleCreate} className="flex-1">Create</BUButton>
            <BUButton variant="ghost" onClick={() => setShowCreate(false)}>Cancel</BUButton>
          </div>
        </BUCard>
      )}
      <div className="grid grid-cols-2 gap-4">
        {albums.map(album => (
          <div key={album.id} className="relative group">
            <button onClick={() => setSelectedAlbum(album)} className="w-full bg-card rounded-2xl p-6 text-center shadow-sm border border-border hover:shadow-md transition-shadow space-y-2">
              <div className="w-16 h-16 mx-auto bg-primary/10 rounded-2xl flex items-center justify-center text-3xl">📸</div>
              <p className="font-bold text-foreground">{album.title}</p>
            </button>
            <button onClick={() => handleDeleteAlbum(album.id)} className="absolute top-2 right-2 p-1.5 bg-destructive/80 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>
      {albums.length === 0 && !showCreate && (
        <div className="text-center py-12 space-y-4">
          <p className="text-muted-foreground">No albums yet. Create your first one!</p>
          <BUButton onClick={() => setShowCreate(true)}>Create Album</BUButton>
        </div>
      )}
    </motion.div>
  );
}

function PhotoGrid({ album, profile, couple, onBack }: { album: Album; profile: UserProfile; couple: Couple | null; onBack: () => void }) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [uploading, setUploading] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<Photo | null>(null);
  const [caption, setCaption] = useState('');
  const [showCaptionInput, setShowCaptionInput] = useState(false);

  useEffect(() => {
    if (!couple?.id) return;
    const q = query(collection(db, 'photos'), where('albumId', '==', album.id), orderBy('timestamp', 'desc'));
    const unsub = onSnapshot(q, (snap) => { setPhotos(snap.docs.map(d => ({ id: d.id, ...d.data() } as Photo))); });
    return unsub;
  }, [album.id, couple?.id]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !couple?.id) return;
    setUploading(true);
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const reader = new FileReader();
      await new Promise<void>((resolve) => {
        reader.onload = async () => {
          try {
            await addDoc(collection(db, 'photos'), { 
              albumId: album.id, coupleId: couple.id, authorId: profile.uid, 
              imageUrl: reader.result as string, caption: caption || '', 
              timestamp: Timestamp.now() 
            });
          } catch (err: any) { alert(`Failed: ${err.message}`); }
          resolve();
        };
        reader.readAsDataURL(file);
      });
    }
    setUploading(false);
    setCaption('');
    setShowCaptionInput(false);
  };

  const handleDeletePhoto = async (photoId: string) => {
    if (!confirm('Delete this photo?')) return;
    try { await deleteDoc(doc(db, 'photos', photoId)); } catch (err: any) { alert(`Failed: ${err.message}`); }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="p-2 hover:bg-muted rounded-full"><ArrowLeft className="w-5 h-5" /></button>
        <h2 className="text-xl font-bold text-foreground flex-1">{album.title}</h2>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowCaptionInput(!showCaptionInput)} className="p-2 rounded-full bg-muted text-muted-foreground hover:text-foreground">
            <MessageSquare className="w-4 h-4" />
          </button>
          <label className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center cursor-pointer shadow-lg">
            {uploading ? (
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }} className="w-5 h-5 border-2 border-white border-t-transparent rounded-full" />
            ) : (
              <Camera className="w-5 h-5" />
            )}
            <input type="file" accept="image/*" multiple className="hidden" onChange={handleUpload} disabled={uploading} />
          </label>
        </div>
      </div>

      {showCaptionInput && (
        <BUInput value={caption} onChange={(e: any) => setCaption(e.target.value)} placeholder="Add a caption to your next upload..." />
      )}

      <div className="grid grid-cols-3 gap-2">
        {photos.map(photo => (
          <div key={photo.id} className="relative group">
            <button onClick={() => setLightboxPhoto(photo)} className="aspect-square rounded-xl overflow-hidden w-full">
              <img src={photo.imageUrl} className="w-full h-full object-cover hover:scale-105 transition-transform" alt={photo.caption || ''} />
            </button>
            <button onClick={() => handleDeletePhoto(photo.id)} className="absolute top-1 right-1 p-1 bg-black/50 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
              <Trash2 className="w-3 h-3" />
            </button>
            {photo.caption && (
              <p className="text-[10px] text-muted-foreground mt-1 truncate px-1">{photo.caption}</p>
            )}
          </div>
        ))}
      </div>

      {photos.length === 0 && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No photos yet. Upload the first one!</p>
        </div>
      )}

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxPhoto && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4"
            onClick={() => setLightboxPhoto(null)}
          >
            <button onClick={() => setLightboxPhoto(null)} className="absolute top-4 right-4 p-2 text-white/70 hover:text-white">
              <X className="w-6 h-6" />
            </button>
            <img src={lightboxPhoto.imageUrl} className="max-w-full max-h-[80vh] object-contain rounded-lg" alt={lightboxPhoto.caption || ''} />
            {lightboxPhoto.caption && (
              <p className="text-white/80 mt-4 text-center text-sm">{lightboxPhoto.caption}</p>
            )}
            <p className="text-white/50 text-xs mt-2">
              {lightboxPhoto.timestamp?.toDate ? formatDistanceToNow(lightboxPhoto.timestamp.toDate(), { addSuffix: true }) : ''}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
