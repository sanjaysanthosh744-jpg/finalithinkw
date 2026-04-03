import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, RotateCcw, Users, Wifi } from 'lucide-react';
import { doc, setDoc, onSnapshot, updateDoc, deleteDoc, Timestamp, collection, addDoc, query, where, limit as fbLimit, getDocs } from 'firebase/firestore';
import { db } from '@/firebase';
import { UserProfile, Couple, GameSession } from '@/types';
import { BUButton, BUCard } from './UIComponents';
import { cn } from '@/lib/utils';

// --- TRUTH OR DARE ---
const TRUTHS = [
  "What's your favorite memory of us?", "When did you first know you liked me?",
  "What's one thing you wish we could do together right now?", "What song reminds you of me?",
  "What's the sweetest thing I've ever done for you?", "What do you miss most about me right now?",
  "What's your favorite thing about our relationship?", "What's a dream date you want us to have?",
  "If you could relive one moment with me, which would it be?", "What's something you've never told me?",
];
const DARES = [
  "Send me your most embarrassing selfie right now!", "Sing a love song and send me a voice note",
  "Write me a poem in 2 minutes", "Do your best impression of me",
  "Send a screenshot of your last Google search", "Change your profile picture to a funny one for 1 hour",
  "Tell me 3 things you love about me in 30 seconds", "Draw a picture of us and send it",
];

function TruthOrDare({ coupleId, profileUid }: { coupleId: string; profileUid: string }) {
  const [mode, setMode] = useState<'truth' | 'dare' | null>(null);
  const [current, setCurrent] = useState('');
  const [used, setUsed] = useState<string[]>([]);
  const [synced, setSynced] = useState(false);

  // Listen for synced game state
  useEffect(() => {
    if (!coupleId || !synced) return;
    const unsub = onSnapshot(doc(db, 'gameState', `${coupleId}_tod`), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setCurrent(data.current || '');
        setMode(data.mode || null);
      }
    });
    return unsub;
  }, [coupleId, synced]);

  const pick = async (type: 'truth' | 'dare') => {
    setMode(type);
    const pool = (type === 'truth' ? TRUTHS : DARES).filter(t => !used.includes(t));
    const item = pool.length === 0 
      ? (type === 'truth' ? TRUTHS : DARES)[0] 
      : pool[Math.floor(Math.random() * pool.length)];
    setCurrent(item);
    setUsed(prev => [...prev, item]);

    if (synced && coupleId) {
      await setDoc(doc(db, 'gameState', `${coupleId}_tod`), {
        mode: type, current: item, pickedBy: profileUid, timestamp: new Date().toISOString()
      });
    }
  };

  return (
    <div className="space-y-6 text-center">
      <div className="text-6xl mb-4">🎭</div>
      <h3 className="text-xl font-bold text-foreground">Truth or Dare</h3>
      <button onClick={() => setSynced(!synced)} className={cn("flex items-center gap-2 mx-auto px-4 py-2 rounded-full text-sm font-medium transition-all", synced ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground")}>
        <Wifi className="w-4 h-4" /> {synced ? 'Synced with Partner ✓' : 'Play Solo — Tap to Sync'}
      </button>
      <p className="text-muted-foreground text-sm">Play with your partner — pick truth or dare!</p>
      
      {current && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="space-y-4">
          <BUCard className={cn("p-6", mode === 'truth' ? "bg-blue-50 border-blue-200" : "bg-red-50 border-red-200")}>
            <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: mode === 'truth' ? '#3b82f6' : '#ef4444' }}>
              {mode === 'truth' ? '💙 Truth' : '❤️ Dare'}
            </p>
            <p className="text-lg font-medium text-foreground">{current}</p>
          </BUCard>
        </motion.div>
      )}

      <div className="flex gap-4">
        <BUButton onClick={() => pick('truth')} className="flex-1 bg-blue-500 hover:bg-blue-600 py-4 text-lg text-white">💙 Truth</BUButton>
        <BUButton onClick={() => pick('dare')} className="flex-1 bg-red-500 hover:bg-red-600 py-4 text-lg text-white">❤️ Dare</BUButton>
      </div>
    </div>
  );
}

// --- WOULD YOU RATHER (SYNCED) ---
const WYR_QUESTIONS = [
  { a: "Live together now but far from family", b: "Stay long distance 1 more year then live near family" },
  { a: "Never be able to text each other", b: "Never be able to video call" },
  { a: "Have a perfect memory of every date", b: "Be able to teleport to each other once a month" },
  { a: "Cook together every night", b: "Go on a new date adventure every week" },
  { a: "Read each other's thoughts for a day", b: "Switch bodies for a day" },
  { a: "Go on a world trip together", b: "Build your dream home together" },
  { a: "Have matching tattoos", b: "Have matching outfits for a week" },
  { a: "Relive your first date", b: "Fast forward to your wedding day" },
];

function WouldYouRather({ coupleId, profileUid }: { coupleId: string; profileUid: string }) {
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<'a' | 'b' | null>(null);
  const [partnerChoice, setPartnerChoice] = useState<'a' | 'b' | null>(null);
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    if (!coupleId || !synced) return;
    const unsub = onSnapshot(doc(db, 'gameState', `${coupleId}_wyr`), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setCurrent(data.questionIndex ?? 0);
        // Show partner's choice
        if (data[`choice_${profileUid}`]) setSelected(data[`choice_${profileUid}`]);
        const otherKey = Object.keys(data).find(k => k.startsWith('choice_') && k !== `choice_${profileUid}`);
        if (otherKey) setPartnerChoice(data[otherKey]);
        else setPartnerChoice(null);
      }
    });
    return unsub;
  }, [coupleId, synced, profileUid]);

  const handleSelect = async (choice: 'a' | 'b') => {
    setSelected(choice);
    if (synced && coupleId) {
      await setDoc(doc(db, 'gameState', `${coupleId}_wyr`), {
        questionIndex: current,
        [`choice_${profileUid}`]: choice,
      }, { merge: true });
    }
  };

  const next = async () => {
    const nextIdx = (current + 1) % WYR_QUESTIONS.length;
    setCurrent(nextIdx);
    setSelected(null);
    setPartnerChoice(null);
    if (synced && coupleId) {
      await setDoc(doc(db, 'gameState', `${coupleId}_wyr`), {
        questionIndex: nextIdx,
      });
    }
  };

  const q = WYR_QUESTIONS[current];

  return (
    <div className="space-y-6 text-center">
      <div className="text-6xl mb-4">🤔</div>
      <h3 className="text-xl font-bold text-foreground">Would You Rather</h3>
      <button onClick={() => setSynced(!synced)} className={cn("flex items-center gap-2 mx-auto px-4 py-2 rounded-full text-sm font-medium transition-all", synced ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground")}>
        <Wifi className="w-4 h-4" /> {synced ? 'Synced ✓' : 'Tap to Sync'}
      </button>
      <p className="text-sm text-muted-foreground">Question {current + 1} of {WYR_QUESTIONS.length}</p>

      <div className="space-y-4">
        <motion.button whileTap={{ scale: 0.95 }} onClick={() => handleSelect('a')} className={cn("w-full p-5 rounded-2xl text-left transition-all border-2", selected === 'a' ? "border-blue-500 bg-blue-50" : "border-border bg-card hover:bg-muted")}>
          <div className="flex justify-between items-start">
            <div>
              <span className="text-xs font-bold text-blue-500">Option A</span>
              <p className="font-medium text-foreground mt-1">{q.a}</p>
            </div>
            {partnerChoice === 'a' && <span className="text-xs bg-pink-100 text-pink-600 px-2 py-1 rounded-full font-bold">Partner ❤️</span>}
          </div>
        </motion.button>
        
        <div className="text-muted-foreground font-bold text-sm">— OR —</div>
        
        <motion.button whileTap={{ scale: 0.95 }} onClick={() => handleSelect('b')} className={cn("w-full p-5 rounded-2xl text-left transition-all border-2", selected === 'b' ? "border-pink-500 bg-pink-50" : "border-border bg-card hover:bg-muted")}>
          <div className="flex justify-between items-start">
            <div>
              <span className="text-xs font-bold text-pink-500">Option B</span>
              <p className="font-medium text-foreground mt-1">{q.b}</p>
            </div>
            {partnerChoice === 'b' && <span className="text-xs bg-pink-100 text-pink-600 px-2 py-1 rounded-full font-bold">Partner ❤️</span>}
          </div>
        </motion.button>
      </div>

      {selected && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          {partnerChoice && selected === partnerChoice && (
            <p className="text-green-600 font-bold mb-2">🎉 You both chose the same!</p>
          )}
          {partnerChoice && selected !== partnerChoice && (
            <p className="text-orange-500 font-bold mb-2">😄 Different choices — discuss it!</p>
          )}
          <BUButton onClick={next} className="w-full py-3">Next Question →</BUButton>
        </motion.div>
      )}
    </div>
  );
}

// --- QUIZ ABOUT US ---
const QUIZ_QUESTIONS = [
  { q: "What's your partner's favorite color?", type: 'open' },
  { q: "What was the first thing you said to each other?", type: 'open' },
  { q: "What's your partner's biggest fear?", type: 'open' },
  { q: "What food does your partner hate the most?", type: 'open' },
  { q: "What's your partner's dream vacation?", type: 'open' },
  { q: "What makes your partner laugh the most?", type: 'open' },
  { q: "What's your partner's love language?", type: 'open' },
  { q: "What's your partner's favorite movie?", type: 'open' },
];

function QuizAboutUs({ coupleId, profileUid }: { coupleId: string; profileUid: string }) {
  const [current, setCurrent] = useState(0);
  const [answer, setAnswer] = useState('');
  const [answers, setAnswers] = useState<string[]>([]);
  const [partnerAnswers, setPartnerAnswers] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    if (!coupleId || !synced) return;
    const unsub = onSnapshot(doc(db, 'gameState', `${coupleId}_quiz`), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const otherKey = Object.keys(data).find(k => k.startsWith('answers_') && k !== `answers_${profileUid}`);
        if (otherKey) setPartnerAnswers(data[otherKey] || []);
      }
    });
    return unsub;
  }, [coupleId, synced, profileUid]);

  const handleAnswer = async () => {
    if (!answer.trim()) return;
    const newAnswers = [...answers, answer];
    setAnswers(newAnswers);
    setAnswer('');

    if (synced && coupleId) {
      await setDoc(doc(db, 'gameState', `${coupleId}_quiz`), {
        [`answers_${profileUid}`]: newAnswers,
      }, { merge: true });
    }

    if (current + 1 >= QUIZ_QUESTIONS.length) setDone(true);
    else setCurrent(prev => prev + 1);
  };

  const restart = async () => {
    setCurrent(0); setAnswer(''); setAnswers([]); setPartnerAnswers([]); setDone(false);
    if (synced && coupleId) {
      await setDoc(doc(db, 'gameState', `${coupleId}_quiz`), {
        [`answers_${profileUid}`]: [],
      }, { merge: true });
    }
  };

  if (done) {
    return (
      <div className="space-y-6 text-center">
        <div className="text-6xl">🏆</div>
        <h3 className="text-xl font-bold text-foreground">Quiz Complete!</h3>
        <p className="text-muted-foreground">Compare your answers with your partner!</p>
        <BUCard className="p-4 space-y-3 text-left">
          {QUIZ_QUESTIONS.map((q, i) => (
            <div key={i} className="space-y-1 border-b border-border pb-2 last:border-0">
              <p className="text-xs text-muted-foreground font-bold">{q.q}</p>
              <p className="text-sm font-medium text-foreground">You: {answers[i]}</p>
              {partnerAnswers[i] && (
                <p className="text-sm font-medium text-primary">Partner: {partnerAnswers[i]}</p>
              )}
            </div>
          ))}
        </BUCard>
        <BUButton onClick={restart} className="w-full">Play Again</BUButton>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-center">
      <div className="text-6xl mb-4">💝</div>
      <h3 className="text-xl font-bold text-foreground">Quiz About Us</h3>
      <button onClick={() => setSynced(!synced)} className={cn("flex items-center gap-2 mx-auto px-4 py-2 rounded-full text-sm font-medium transition-all", synced ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground")}>
        <Wifi className="w-4 h-4" /> {synced ? 'Synced ✓' : 'Tap to Sync'}
      </button>
      <p className="text-sm text-muted-foreground">Question {current + 1} of {QUIZ_QUESTIONS.length}</p>
      
      <BUCard className="p-6">
        <p className="text-lg font-medium text-foreground">{QUIZ_QUESTIONS[current].q}</p>
      </BUCard>

      <div className="flex gap-2">
        <input value={answer} onChange={(e) => setAnswer(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAnswer()} placeholder="Your answer..." className="flex-1 px-4 py-3 rounded-xl border border-border bg-card focus:outline-none focus:ring-2 focus:ring-primary/20" />
        <BUButton onClick={handleAnswer} disabled={!answer.trim()}>→</BUButton>
      </div>
    </div>
  );
}

// --- TIC TAC TOE (SYNCED) ---
function TicTacToe({ coupleId, profileUid }: { coupleId: string; profileUid: string }) {
  const [board, setBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [isX, setIsX] = useState(true);
  const [winner, setWinner] = useState<string | null>(null);
  const [synced, setSynced] = useState(false);
  const [mySymbol, setMySymbol] = useState<string>('❤️');
  const [gameId, setGameId] = useState<string>(`${coupleId}_ttt`);

  useEffect(() => {
    if (!coupleId || !synced) return;
    const unsub = onSnapshot(doc(db, 'gameState', gameId), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setBoard(data.board || Array(9).fill(null));
        setIsX(data.isXTurn ?? true);
        setWinner(data.winner || null);
        // Assign symbol based on who created game
        if (data.player1 === profileUid) setMySymbol('❤️');
        else setMySymbol('💙');
      }
    });
    return unsub;
  }, [coupleId, synced, gameId, profileUid]);

  const checkWinner = (b: (string | null)[]) => {
    const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    for (const [a, bb, c] of lines) {
      if (b[a] && b[a] === b[bb] && b[a] === b[c]) return b[a];
    }
    return b.every(Boolean) ? 'draw' : null;
  };

  const handleClick = async (i: number) => {
    if (board[i] || winner) return;
    
    // In synced mode, enforce turns
    if (synced) {
      const myTurn = (isX && mySymbol === '❤️') || (!isX && mySymbol === '💙');
      if (!myTurn) return; // Not your turn
    }

    const symbol = isX ? '❤️' : '💙';
    const newBoard = [...board];
    newBoard[i] = symbol;
    const w = checkWinner(newBoard);

    if (synced && coupleId) {
      await setDoc(doc(db, 'gameState', gameId), {
        board: newBoard,
        isXTurn: !isX,
        winner: w,
        player1: profileUid,
        lastMove: profileUid,
      }, { merge: true });
    } else {
      setBoard(newBoard);
      if (w) setWinner(w);
      setIsX(!isX);
    }
  };

  const restart = async () => {
    const emptyBoard = Array(9).fill(null);
    if (synced && coupleId) {
      await setDoc(doc(db, 'gameState', gameId), {
        board: emptyBoard, isXTurn: true, winner: null, player1: profileUid,
      });
    }
    setBoard(emptyBoard); setIsX(true); setWinner(null);
  };

  return (
    <div className="space-y-6 text-center">
      <div className="text-6xl mb-4">⭕❌</div>
      <h3 className="text-xl font-bold text-foreground">Tic Tac Toe</h3>
      <button onClick={() => setSynced(!synced)} className={cn("flex items-center gap-2 mx-auto px-4 py-2 rounded-full text-sm font-medium transition-all", synced ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground")}>
        <Users className="w-4 h-4" /> {synced ? `Online • You are ${mySymbol}` : 'Local — Tap for Online'}
      </button>
      
      {winner ? (
        <p className="text-lg font-bold text-foreground">{winner === 'draw' ? "It's a draw! 🤝" : `${winner} wins! 🎉`}</p>
      ) : (
        <p className="text-muted-foreground">
          {synced 
            ? ((isX && mySymbol === '❤️') || (!isX && mySymbol === '💙') ? "Your turn!" : "Partner's turn...")
            : `Turn: ${isX ? '❤️ Player 1' : '💙 Player 2'}`
          }
        </p>
      )}

      <div className="grid grid-cols-3 gap-2 max-w-[280px] mx-auto">
        {board.map((cell, i) => (
          <motion.button key={i} whileTap={{ scale: 0.9 }} onClick={() => handleClick(i)} className={cn("aspect-square rounded-2xl text-4xl flex items-center justify-center transition-all border-2", cell ? "bg-muted border-border" : "bg-card border-border hover:bg-muted cursor-pointer")}>
            {cell}
          </motion.button>
        ))}
      </div>

      {winner && (
        <BUButton onClick={restart} className="flex items-center gap-2 mx-auto">
          <RotateCcw className="w-4 h-4" /> Play Again
        </BUButton>
      )}
    </div>
  );
}

// --- MAIN GAMES VIEW ---
const GAMES = [
  { id: 'truth-or-dare', title: 'Truth or Dare', emoji: '🎭', color: 'from-red-500 to-orange-500' },
  { id: 'would-you-rather', title: 'Would You Rather', emoji: '🤔', color: 'from-blue-500 to-purple-500' },
  { id: 'quiz', title: 'Quiz About Us', emoji: '💝', color: 'from-pink-500 to-rose-500' },
  { id: 'tic-tac-toe', title: 'Tic Tac Toe', emoji: '⭕', color: 'from-green-500 to-teal-500' },
];

export default function MiniGames({ onBack, coupleId, profileUid }: { onBack: () => void; coupleId?: string; profileUid?: string }) {
  const [activeGame, setActiveGame] = useState<string | null>(null);

  if (activeGame) {
    return (
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
        <button onClick={() => setActiveGame(null)} className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-5 h-5" /> Back to Games
        </button>
        {activeGame === 'truth-or-dare' && <TruthOrDare coupleId={coupleId || ''} profileUid={profileUid || ''} />}
        {activeGame === 'would-you-rather' && <WouldYouRather coupleId={coupleId || ''} profileUid={profileUid || ''} />}
        {activeGame === 'quiz' && <QuizAboutUs coupleId={coupleId || ''} profileUid={profileUid || ''} />}
        {activeGame === 'tic-tac-toe' && <TicTacToe coupleId={coupleId || ''} profileUid={profileUid || ''} />}
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-foreground">Mini Games 🎮</h2>
        <p className="text-muted-foreground">Fun games to play together — now with real-time sync!</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {GAMES.map(game => (
          <motion.button key={game.id} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} onClick={() => setActiveGame(game.id)} className={cn("p-6 rounded-2xl text-center space-y-3 bg-gradient-to-br text-white shadow-lg", game.color)}>
            <span className="text-4xl block">{game.emoji}</span>
            <p className="font-bold text-sm">{game.title}</p>
            <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full">🔄 Syncable</span>
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}
