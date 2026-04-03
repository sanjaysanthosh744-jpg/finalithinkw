import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Phone, Video, User as UserIcon, Mic, MicOff, VideoOff, Camera } from 'lucide-react';
import { doc, setDoc, onSnapshot, deleteDoc, collection, addDoc, updateDoc, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/firebase';
import { UserProfile } from '@/types';

export interface CallState {
  active: boolean;
  type: 'voice' | 'video';
  partner: UserProfile | null;
  isIncoming?: boolean;
  callDocId?: string;
}

interface CallDocument {
  callerId: string;
  calleeId: string;
  type: 'voice' | 'video';
  status: 'ringing' | 'answered' | 'ended';
  offer?: RTCSessionDescriptionInit;
  answer?: RTCSessionDescriptionInit;
  createdAt: string;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

function playRingtone(audioCtxRef: React.MutableRefObject<AudioContext | null>, oscillatorRef: React.MutableRefObject<OscillatorNode | null>) {
  try {
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 440;
    osc.type = 'sine';
    const now = ctx.currentTime;
    for (let i = 0; i < 20; i++) {
      gain.gain.setValueAtTime(0.3, now + i * 1.5);
      gain.gain.setValueAtTime(0, now + i * 1.5 + 0.5);
      gain.gain.setValueAtTime(0.3, now + i * 1.5 + 0.6);
      gain.gain.setValueAtTime(0, now + i * 1.5 + 1.1);
    }
    osc.start();
    oscillatorRef.current = osc;
  } catch (e) {
    console.error('Failed to play ringtone:', e);
  }
}

function stopRingtone(audioCtxRef: React.MutableRefObject<AudioContext | null>, oscillatorRef: React.MutableRefObject<OscillatorNode | null>) {
  try {
    oscillatorRef.current?.stop();
    audioCtxRef.current?.close();
    oscillatorRef.current = null;
    audioCtxRef.current = null;
  } catch (e) { /* ignore */ }
}

export default function CallingOverlay({ callState, setCallState, coupleId, profile }: { 
  callState: CallState | null; 
  setCallState: (s: CallState | null) => void;
  coupleId?: string;
  profile?: UserProfile;
}) {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);
  const [answered, setAnswered] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [connectionState, setConnectionState] = useState<string>('connecting');

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const callDocIdRef = useRef<string | null>(null);
  const unsubCallRef = useRef<(() => void) | null>(null);
  const unsubCandidatesRef = useRef<(() => void) | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Listen for incoming calls
  useEffect(() => {
    if (!profile?.uid || !coupleId) return;
    
    const callDocRef = doc(db, 'calls', coupleId);
    const unsub = onSnapshot(callDocRef, (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as CallDocument;
      
      // Incoming call for this user
      if (data.calleeId === profile.uid && data.status === 'ringing' && !callState?.active) {
        setCallState({
          active: true,
          type: data.type,
          partner: callState?.partner || null,
          isIncoming: true,
          callDocId: coupleId,
        });
      }
      
      // Call ended by other party
      if (data.status === 'ended' && callState?.active) {
        handleCleanup();
      }
    });
    
    return () => unsub();
  }, [profile?.uid, coupleId, callState?.active]);

  // Ringtone for incoming calls
  useEffect(() => {
    if (callState?.active && callState?.isIncoming && !answered) {
      playRingtone(audioCtxRef, oscillatorRef);
    }
    return () => stopRingtone(audioCtxRef, oscillatorRef);
  }, [callState?.active, callState?.isIncoming, answered]);

  // Call duration timer
  useEffect(() => {
    if (answered) {
      timerRef.current = setInterval(() => setCallDuration(prev => prev + 1), 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [answered]);

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getMediaStream = async (type: 'voice' | 'video') => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === 'video' ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false,
      });
      localStreamRef.current = stream;
      if (localVideoRef.current && type === 'video') {
        localVideoRef.current.srcObject = stream;
      }
      return stream;
    } catch (err) {
      console.error('Failed to get media:', err);
      alert('Camera/Microphone permission denied. Please allow access to make calls.');
      return null;
    }
  };

  const setupPeerConnection = (stream: MediaStream) => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnectionRef.current = pc;

    stream.getTracks().forEach(track => pc.addTrack(track, stream));

    pc.ontrack = (event) => {
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    pc.oniceconnectionstatechange = () => {
      setConnectionState(pc.iceConnectionState);
      if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
        handleCleanup();
      }
    };

    return pc;
  };

  // Place an outgoing call
  const placeCall = useCallback(async () => {
    if (!coupleId || !profile?.uid || !callState) return;

    const stream = await getMediaStream(callState.type);
    if (!stream) return;

    const pc = setupPeerConnection(stream);
    callDocIdRef.current = coupleId;

    // Collect ICE candidates
    pc.onicecandidate = async (event) => {
      if (event.candidate) {
        try {
          await addDoc(collection(db, 'calls', coupleId, 'callerCandidates'), event.candidate.toJSON());
        } catch (e) { console.error('Failed to add candidate:', e); }
      }
    };

    // Create offer
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    const partnerId = callState.partner?.uid || '';
    const callDoc: CallDocument = {
      callerId: profile.uid,
      calleeId: partnerId,
      type: callState.type,
      status: 'ringing',
      offer: { type: offer.type, sdp: offer.sdp },
      createdAt: new Date().toISOString(),
    };

    await setDoc(doc(db, 'calls', coupleId), callDoc);

    // Listen for answer
    unsubCallRef.current = onSnapshot(doc(db, 'calls', coupleId), async (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as CallDocument;
      
      if (data.status === 'answered' && data.answer && pc.signalingState !== 'stable') {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
          setAnswered(true);
          setConnectionState('connected');
        } catch (e) { console.error('Failed to set remote description:', e); }
      }

      if (data.status === 'ended') {
        handleCleanup();
      }
    });

    // Listen for callee ICE candidates
    unsubCandidatesRef.current = onSnapshot(collection(db, 'calls', coupleId, 'calleeCandidates'), (snap) => {
      snap.docChanges().forEach(async (change) => {
        if (change.type === 'added') {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(change.doc.data()));
          } catch (e) { console.error('Failed to add ICE candidate:', e); }
        }
      });
    });
  }, [coupleId, profile?.uid, callState]);

  // Outgoing call: create offer when call starts (not incoming)
  useEffect(() => {
    if (callState?.active && !callState?.isIncoming && !answered) {
      placeCall();
    }
  }, [callState?.active, callState?.isIncoming]);

  // Answer an incoming call
  const handleAnswer = async () => {
    stopRingtone(audioCtxRef, oscillatorRef);
    if (!coupleId || !callState) return;

    const stream = await getMediaStream(callState.type);
    if (!stream) return;

    const pc = setupPeerConnection(stream);
    callDocIdRef.current = coupleId;

    // Get the call document with the offer
    const callSnap = await getDocs(query(collection(db, 'calls'), where('__name__', '==', coupleId)));
    // Actually use doc directly
    const callDocSnap = await new Promise<any>((resolve) => {
      const unsub = onSnapshot(doc(db, 'calls', coupleId), (snap) => {
        unsub();
        resolve(snap);
      });
    });

    if (!callDocSnap.exists()) return;
    const callData = callDocSnap.data() as CallDocument;

    if (callData.offer) {
      await pc.setRemoteDescription(new RTCSessionDescription(callData.offer));
    }

    // Collect ICE candidates
    pc.onicecandidate = async (event) => {
      if (event.candidate) {
        try {
          await addDoc(collection(db, 'calls', coupleId, 'calleeCandidates'), event.candidate.toJSON());
        } catch (e) { console.error('Failed to add candidate:', e); }
      }
    };

    // Listen for caller ICE candidates
    unsubCandidatesRef.current = onSnapshot(collection(db, 'calls', coupleId, 'callerCandidates'), (snap) => {
      snap.docChanges().forEach(async (change) => {
        if (change.type === 'added') {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(change.doc.data()));
          } catch (e) { console.error('Failed to add ICE candidate:', e); }
        }
      });
    });

    // Create answer
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    await updateDoc(doc(db, 'calls', coupleId), {
      status: 'answered',
      answer: { type: answer.type, sdp: answer.sdp },
    });

    setAnswered(true);
    setConnectionState('connected');

    // Listen for call end
    unsubCallRef.current = onSnapshot(doc(db, 'calls', coupleId), (snap) => {
      if (!snap.exists()) { handleCleanup(); return; }
      const data = snap.data() as CallDocument;
      if (data.status === 'ended') handleCleanup();
    });
  };

  const handleCleanup = useCallback(() => {
    stopRingtone(audioCtxRef, oscillatorRef);
    
    // Stop all tracks
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    localStreamRef.current = null;
    
    // Close peer connection
    peerConnectionRef.current?.close();
    peerConnectionRef.current = null;

    // Unsubscribe listeners
    unsubCallRef.current?.();
    unsubCandidatesRef.current?.();
    
    // Clear timer
    if (timerRef.current) clearInterval(timerRef.current);

    setAnswered(false);
    setCallDuration(0);
    setIsMuted(false);
    setIsVideoOff(false);
    setConnectionState('connecting');
    setCallState(null);
  }, [setCallState]);

  const handleDecline = async () => {
    if (coupleId) {
      try {
        await updateDoc(doc(db, 'calls', coupleId), { status: 'ended' });
        // Clean up subcollections
        const callerCands = await getDocs(collection(db, 'calls', coupleId, 'callerCandidates'));
        callerCands.forEach(d => deleteDoc(d.ref));
        const calleeCands = await getDocs(collection(db, 'calls', coupleId, 'calleeCandidates'));
        calleeCands.forEach(d => deleteDoc(d.ref));
        await deleteDoc(doc(db, 'calls', coupleId));
      } catch (e) { console.error('Cleanup error:', e); }
    }
    handleCleanup();
  };

  const toggleMute = () => {
    const audioTrack = localStreamRef.current?.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      setIsMuted(!audioTrack.enabled);
    }
  };

  const toggleVideo = () => {
    const videoTrack = localStreamRef.current?.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      setIsVideoOff(!videoTrack.enabled);
    }
  };

  if (!callState?.active) return null;

  const isVideoCall = callState.type === 'video';

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-gray-900 flex flex-col"
    >
      {/* Video streams */}
      {isVideoCall && answered && (
        <>
          {/* Remote video - full screen */}
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="absolute inset-0 w-full h-full object-cover"
          />
          {/* Local video - small overlay */}
          <motion.div
            drag
            dragConstraints={{ top: 0, left: 0, right: 200, bottom: 400 }}
            className="absolute top-16 right-4 w-32 h-44 rounded-2xl overflow-hidden shadow-2xl border-2 border-white/30 z-10"
          >
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover mirror"
              style={{ transform: 'scaleX(-1)' }}
            />
          </motion.div>
        </>
      )}

      {/* Calling / Ringing UI */}
      {!answered && (
        <div className="flex-1 flex flex-col items-center justify-center p-8 relative z-10">
          <div className="absolute inset-0 overflow-hidden opacity-20">
            {callState.partner?.photoURL && (
              <img src={callState.partner.photoURL} className="w-full h-full object-cover blur-2xl" alt="" />
            )}
          </div>
          
          <div className="relative z-10 flex flex-col items-center gap-8 text-center text-white">
            <div className="relative">
              <motion.div 
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ repeat: Infinity, duration: 2 }}
                className="absolute inset-0 rounded-full blur-xl bg-teal-400/30"
              />
              <div className="w-32 h-32 rounded-full border-4 border-teal-400/50 p-1 relative z-10">
                {callState.partner?.photoURL ? (
                  <img src={callState.partner.photoURL} className="w-full h-full rounded-full object-cover" alt="" />
                ) : (
                  <div className="w-full h-full rounded-full bg-teal-800 flex items-center justify-center">
                    <UserIcon className="w-12 h-12" />
                  </div>
                )}
              </div>
            </div>
            
            <div className="space-y-2">
              <h2 className="text-3xl font-bold">{callState.partner?.displayName || 'Partner'}</h2>
              <motion.p animate={{ opacity: [1, 0.5, 1] }} transition={{ repeat: Infinity, duration: 1.5 }} className="text-teal-300 font-medium">
                {callState.isIncoming 
                  ? (isVideoCall ? '📹 Incoming Video Call...' : '📞 Incoming Voice Call...')
                  : (isVideoCall ? '📹 Calling...' : '📞 Calling...')
                }
              </motion.p>
            </div>

            <div className="flex gap-8 mt-12">
              <motion.button 
                whileTap={{ scale: 0.9 }}
                onClick={handleDecline} 
                className="w-16 h-16 rounded-full bg-red-500 flex items-center justify-center shadow-lg hover:bg-red-600 transition-colors"
              >
                <Phone className="w-8 h-8 rotate-[135deg] text-white" />
              </motion.button>
              {callState.isIncoming && (
                <motion.button 
                  whileTap={{ scale: 0.9 }}
                  animate={{ scale: [1, 1.1, 1] }}
                  transition={{ repeat: Infinity, duration: 1 }}
                  onClick={handleAnswer} 
                  className="w-16 h-16 rounded-full bg-green-500 flex items-center justify-center shadow-lg hover:bg-green-600 transition-colors"
                >
                  {isVideoCall ? <Video className="w-8 h-8 text-white" /> : <Phone className="w-8 h-8 text-white" />}
                </motion.button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* In-call controls */}
      {answered && (
        <div className="absolute bottom-0 left-0 right-0 z-20">
          {/* Call info */}
          <div className="text-center pb-4">
            <p className="text-white font-bold text-lg">{callState.partner?.displayName || 'Partner'}</p>
            <p className="text-white/70 text-sm">{formatDuration(callDuration)}</p>
            {connectionState !== 'connected' && (
              <p className="text-yellow-400 text-xs mt-1">
                {connectionState === 'connecting' ? 'Connecting...' : connectionState}
              </p>
            )}
          </div>

          {/* Voice call - show partner avatar */}
          {!isVideoCall && (
            <div className="flex justify-center pb-8">
              <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-white/30">
                {callState.partner?.photoURL ? (
                  <img src={callState.partner.photoURL} className="w-full h-full object-cover" alt="" />
                ) : (
                  <div className="w-full h-full bg-teal-800 flex items-center justify-center">
                    <UserIcon className="w-10 h-10 text-white" />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Controls bar */}
          <div className="bg-black/60 backdrop-blur-md rounded-t-3xl px-8 py-6 flex items-center justify-center gap-6">
            <button 
              onClick={toggleMute} 
              className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${isMuted ? 'bg-red-500' : 'bg-white/20'}`}
            >
              {isMuted ? <MicOff className="w-6 h-6 text-white" /> : <Mic className="w-6 h-6 text-white" />}
            </button>

            {isVideoCall && (
              <button 
                onClick={toggleVideo} 
                className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${isVideoOff ? 'bg-red-500' : 'bg-white/20'}`}
              >
                {isVideoOff ? <VideoOff className="w-6 h-6 text-white" /> : <Camera className="w-6 h-6 text-white" />}
              </button>
            )}

            <button 
              onClick={handleDecline} 
              className="w-16 h-16 rounded-full bg-red-500 flex items-center justify-center shadow-lg hover:bg-red-600 transition-colors"
            >
              <Phone className="w-8 h-8 rotate-[135deg] text-white" />
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}

export type { CallDocument };
