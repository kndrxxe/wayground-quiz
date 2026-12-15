import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Shield,
  ShieldAlert,
  Lock,
  Unlock,
  Users,
  Play,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  Trophy,
  Clock,
  Flame,
  Zap,
  BarChart3,
  ArrowRight,
  LogOut,
  Copy,
  Check,
  Sparkles,
  Bot,
  Eye,
  EyeOff,
  Award,
  ChevronRight,
  AlertTriangle,
  RefreshCw,
  Volume2,
  VolumeX,
  Download,
  FileSpreadsheet,
  FolderCheck
} from 'lucide-react';

// ============================================================================
// TYPESCRIPT INTERFACES
// ============================================================================

interface AvatarOption {
  id: string;
  emoji: string;
  name: string;
  color: string;
}

interface Question {
  id: string;
  text: string;
  options: string[];
  correctIndex: number;
  timeLimit: number;
  points: number;
}

interface Quiz {
  id: string;
  title: string;
  subject: string;
  description: string;
  createdAt: string;
  questions: Question[];
}

interface CheatIncident {
  type: 'tab_switch' | 'window_blur' | 'copy_attempt' | 'context_menu';
  label: string;
  timestamp: string;
  questionNumber: number;
}

interface StudentPlayer {
  id: string;
  nickname: string;
  avatar: AvatarOption;
  score: number;
  streak: number;
  correctCount: number;
  isBot: boolean;
  currentAnswer: number | null;
  answerTimeMs: number | null;
  lastCorrect: boolean | null;
  lastPointsEarned: number;
  cheatCount: number;
  cheatLogs: CheatIncident[];
}

interface QuestionStat {
  questionId: string;
  text: string;
  correctCount: number;
  totalStudents: number;
  answeredCount: number;
}

interface SavedSessionReport {
  id: string;
  pin: string;
  quizId: string;
  quizTitle: string;
  playedAt: string;
  totalQuestions: number;
  avgAccuracy: number;
  totalCheatFlags: number;
  students: StudentPlayer[];
  questionStats: QuestionStat[];
}

type SessionPhase = 'lobby' | 'question' | 'question_results' | 'ended';

interface LiveHostSession {
  pin: string;
  quizId: string;
  quizTitle: string;
  questions: Question[];
  phase: SessionPhase;
  currentQuestionIndex: number;
  questionStartedAt: number | null;
  students: StudentPlayer[];
  questionStats: QuestionStat[];
  savedToReports?: boolean;
}

interface SanitizedQuestion {
  id: string;
  text: string;
  options: string[];
  timeLimit: number;
  points: number;
  correctIndex: number | null;
}

interface SanitizedStudent {
  id: string;
  nickname: string;
  avatar: AvatarOption;
  score: number;
  streak: number;
  isBot: boolean;
  hasAnsweredCurrent: boolean;
  lastCorrect: boolean | null;
  lastPointsEarned: number;
  cheatCount: number;
}

interface SanitizedSession {
  pin: string;
  quizTitle: string;
  phase: SessionPhase;
  currentQuestionIndex: number;
  totalQuestions: number;
  questionStartedAt: number | null;
  timeLimit: number;
  activeQuestion: SanitizedQuestion | null;
  students: SanitizedStudent[];
}

interface StudentIdentity {
  id: string;
  pin: string;
  nickname: string;
  avatar: AvatarOption;
}

interface ToastMessage {
  message: string;
  type: 'info' | 'success' | 'error';
  id: number;
}

type PortalView = 'landing' | 'teacher_auth' | 'teacher_app' | 'student_join' | 'student_app';
type TeacherTab = 'dashboard' | 'editor' | 'live_host' | 'reports';
type MusicTrack = 'none' | 'lobby' | 'question';

// ============================================================================
// WEB AUDIO MUSIC & SOUND EFFECTS ENGINE
// ============================================================================

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private currentTrack: MusicTrack = 'none';
  private loopTimer: ReturnType<typeof setInterval> | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    if (this.enabled) {
      this.ensureContext();
    }
  }

  private playNote(
    freq: number,
    type: OscillatorType = 'triangle',
    duration = 0.16,
    volume = 0.08,
    delay = 0
  ) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public setMusicTrack(track: MusicTrack) {
    if (this.currentTrack === track && this.loopTimer) return;
    this.stopMusic();
    this.currentTrack = track;

    if (!this.enabled || track === 'none') return;

    this.step = 0;
    if (track === 'lobby') {
      const melody = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 392.0];
      const bass = [130.81, 130.81, 164.81, 164.81, 174.61, 174.61, 196.0, 196.0];
      this.loopTimer = setInterval(() => {
        if (!this.enabled) return;
        const idx = this.step % melody.length;
        this.playNote(melody[idx], 'triangle', 0.22, 0.04);
        this.playNote(bass[idx], 'sine', 0.28, 0.05);
        this.step++;
      }, 360);
    } else if (track === 'question') {
      const pulse = [220.0, 220.0, 261.63, 293.66, 329.63, 293.66, 261.63, 246.94];
      const sub = [110.0, 110.0, 130.81, 130.81, 146.83, 146.83, 164.81, 164.81];
      this.loopTimer = setInterval(() => {
        if (!this.enabled) return;
        const idx = this.step % pulse.length;
        this.playNote(pulse[idx], 'sawtooth', 0.14, 0.024);
        this.playNote(sub[idx], 'sine', 0.2, 0.055);
        this.step++;
      }, 270);
    }
  }

  public stopMusic() {
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this.currentTrack = 'none';
  }

  public click() {
    this.playNote(587.33, 'sine', 0.07, 0.08);
  }

  public joinChime() {
    this.playNote(523.25, 'triangle', 0.11, 0.1, 0);
    this.playNote(783.99, 'triangle', 0.16, 0.1, 0.07);
  }

  public correct(streak = 1) {
    const boost = Math.min(streak * 30, 180);
    this.playNote(523.25 + boost, 'triangle', 0.14, 0.14, 0);
    this.playNote(659.25 + boost, 'triangle', 0.14, 0.14, 0.08);
    this.playNote(783.99 + boost, 'triangle', 0.22, 0.16, 0.16);
  }

  public wrong() {
    this.playNote(233.08, 'sawtooth', 0.16, 0.1, 0);
    this.playNote(174.61, 'sawtooth', 0.24, 0.11, 0.13);
  }

  public alertBeep() {
    this.playNote(440, 'sawtooth', 0.12, 0.12, 0);
    this.playNote(349.23, 'sawtooth', 0.16, 0.12, 0.1);
  }

  public podiumFanfare() {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.11, 0.22, 0.34, 0.5, 0.64];
    fanfare.forEach((freq, i) => {
      this.playNote(freq, 'triangle', 0.24, 0.15, times[i]);
    });
  }
}

const soundEngine = new SoundEngine();

// ============================================================================
// CONSTANTS & LOCAL PERSISTENCE KEYS
// ============================================================================

const CHANNEL_NAME = 'wayground_quiz_realtime_v1';
const STORAGE_STATE_KEY = 'wayground_quiz_shared_state_v1';
const SAVED_QUIZZES_KEY = 'wayground_saved_quizzes_v1';
const SAVED_REPORTS_KEY = 'wayground_saved_reports_v1';

const AVATARS: AvatarOption[] = [
  { id: 'fox', emoji: '🦊', name: 'Cyber Fox', color: 'from-orange-500 to-amber-500' },
  { id: 'astro', emoji: '🧑‍🚀', name: 'Star Voyager', color: 'from-blue-500 to-indigo-500' },
  { id: 'dino', emoji: '🦖', name: 'Neon Rex', color: 'from-emerald-500 to-teal-500' },
  { id: 'unicorn', emoji: '🦄', name: 'Prism Myth', color: 'from-pink-500 to-purple-500' },
  { id: 'robot', emoji: '🤖', name: 'Logic Bot', color: 'from-cyan-500 to-sky-500' },
  { id: 'owl', emoji: '🦉', name: 'Night Scholar', color: 'from-violet-500 to-fuchsia-500' },
  { id: 'tiger', emoji: '🐯', name: 'Volt Tiger', color: 'from-amber-500 to-red-500' },
  { id: 'alien', emoji: '👾', name: 'Pixel Invader', color: 'from-lime-500 to-green-500' }
];

const OPTION_STYLES = [
  {
    bg: 'bg-gradient-to-b from-[#FF5E7E] to-[#E11D48] hover:brightness-110 border-b-[6px] border-[#9F1239] active:border-b-0 active:translate-y-1',
    badge: 'bg-black/25 text-white border border-white/20',
    shape: '▲',
    label: 'A'
  },
  {
    bg: 'bg-gradient-to-b from-[#38BDF8] to-[#0284C7] hover:brightness-110 border-b-[6px] border-[#075985] active:border-b-0 active:translate-y-1',
    badge: 'bg-black/25 text-white border border-white/20',
    shape: '◆',
    label: 'B'
  },
  {
    bg: 'bg-gradient-to-b from-[#FBBF24] to-[#D97706] hover:brightness-110 border-b-[6px] border-[#92400E] active:border-b-0 active:translate-y-1',
    badge: 'bg-black/25 text-white border border-white/20',
    shape: '●',
    label: 'C'
  },
  {
    bg: 'bg-gradient-to-b from-[#34D399] to-[#059669] hover:brightness-110 border-b-[6px] border-[#065F46] active:border-b-0 active:translate-y-1',
    badge: 'bg-black/25 text-white border border-white/20',
    shape: '■',
    label: 'D'
  }
];

const WAYGROUND_MEMES = {
  correct: [
    { emoji: '🔥', title: 'UNSTOPPABLE!', sub: 'Pure big-brain energy detected!' },
    { emoji: '🚀', title: 'LIGHTSPEED!', sub: 'You crushed that question!' },
    { emoji: '👑', title: 'ABSOLUTE LEGEND!', sub: 'Keep that streak blazing!' },
    { emoji: '⚡', title: 'ELECTRIFYING!', sub: 'Spot-on answer!' }
  ],
  wrong: [
    { emoji: '🧊', title: 'SO CLOSE!', sub: 'Shake it off — next one is yours!' },
    { emoji: '🤔', title: 'PLOT TWIST!', sub: 'That one tricked a lot of players.' },
    { emoji: '🛡️', title: 'REBOOTING...', sub: 'Stay sharp for the comeback!' }
  ]
};

const SAMPLE_QUIZZES: Quiz[] = [
  {
    id: 'quiz-sci-101',
    title: 'General Science & Future Tech',
    subject: 'STEM & Innovation',
    description: 'Explore physics, space exploration, computing, and breakthroughs shaping tomorrow.',
    createdAt: '2026-12-10',
    questions: [
      {
        id: 'q1',
        text: 'Which particle is responsible for giving fundamental particles mass in the Standard Model?',
        options: ['Higgs Boson', 'Gluon', 'Neutrino', 'Graviton'],
        correctIndex: 0,
        timeLimit: 20,
        points: 1000
      },
      {
        id: 'q2',
        text: 'What does "qubit" stand for in quantum computing?',
        options: ['Quick Binary Unit', 'Quantum Bit', 'Quadruple Byte', 'Quasi-digital Bit'],
        correctIndex: 1,
        timeLimit: 15,
        points: 1000
      },
      {
        id: 'q3',
        text: 'Which planet in our solar system has the highest surface temperature due to a runaway greenhouse effect?',
        options: ['Mercury', 'Mars', 'Venus', 'Jupiter'],
        correctIndex: 2,
        timeLimit: 20,
        points: 1000
      },
      {
        id: 'q4',
        text: 'What is the powerhouse organelle of eukaryotic cells that generates most chemical energy (ATP)?',
        options: ['Ribosome', 'Golgi Apparatus', 'Endoplasmic Reticulum', 'Mitochondrion'],
        correctIndex: 3,
        timeLimit: 15,
        points: 1000
      }
    ]
  },
  {
    id: 'quiz-geo-202',
    title: 'World Geography & Wonders',
    subject: 'Geography',
    description: 'Test your knowledge of capitals, tectonic plates, rivers, and iconic global landmarks.',
    createdAt: '2026-12-12',
    questions: [
      {
        id: 'g1',
        text: 'Which strait separates Asia and North America at their closest point?',
        options: ['Strait of Malacca', 'Bering Strait', 'Strait of Gibraltar', 'Bosporus Strait'],
        correctIndex: 1,
        timeLimit: 20,
        points: 1000
      },
      {
        id: 'g2',
        text: 'Which country contains the most natural lakes in the world?',
        options: ['Finland', 'Russia', 'Canada', 'Brazil'],
        correctIndex: 2,
        timeLimit: 20,
        points: 1000
      },
      {
        id: 'g3',
        text: 'Mount Kilimanjaro, Africa’s tallest peak, is located in which country?',
        options: ['Kenya', 'Tanzania', 'Uganda', 'Ethiopia'],
        correctIndex: 1,
        timeLimit: 15,
        points: 1000
      }
    ]
  }
];

// ============================================================================
// UTILITY FUNCTIONS, CSV EXPORT & SUPABASE CLIENT HELPER
// ============================================================================

const generateRoomPin = (): string => Math.floor(100000 + Math.random() * 900000).toString();
const generateId = (prefix = 'id'): string =>
  `${prefix}_${Math.random().toString(36).substring(2, 9)}`;

const copyTextToClipboard = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-9999px';
    textArea.style.top = '0';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textArea);
    return successful;
  } catch {
    return false;
  }
};

const exportReportToCSV = (report: {
  quizTitle: string;
  pin: string;
  playedAt?: string;
  totalQuestions: number;
  students: StudentPlayer[];
}) => {
  const sorted = [...report.students].sort((a, b) => b.score - a.score);
  const headers = [
    'Rank',
    'Student Nickname',
    'Player Type',
    'Total Score',
    'Correct Answers',
    'Total Questions',
    'Accuracy (%)',
    'Max Streak',
    'Integrity Status',
    'Cheating Alerts Count',
    'Incident Details'
  ];

  const rows = sorted.map((st, idx) => {
    const accuracy =
      report.totalQuestions > 0
        ? Math.round(((st.correctCount || 0) / report.totalQuestions) * 100)
        : 0;
    const status = st.cheatCount > 0 ? `FLAGGED (${st.cheatCount})` : 'CLEAN';
    const incidents = (st.cheatLogs || [])
      .map((c) => `[Q${c.questionNumber} ${c.timestamp}] ${c.label}`)
      .join(' | ');

    return [
      idx + 1,
      `"${st.nickname.replace(/"/g, '""')}"`,
      st.isBot ? 'Bot' : 'Student',
      st.score,
      st.correctCount || 0,
      report.totalQuestions,
      `${accuracy}%`,
      st.streak,
      `"${status}"`,
      st.cheatCount || 0,
      `"${incidents.replace(/"/g, '""')}"`
    ].join(',');
  });

  const csvContent =
    'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  const safeTitle = report.quizTitle.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `${safeTitle}_room_${report.pin}_scores.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const loadLocalQuizzes = (): Quiz[] => {
  try {
    const raw = localStorage.getItem(SAVED_QUIZZES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Ignore
  }
  return SAMPLE_QUIZZES;
};

const loadLocalReports = (): SavedSessionReport[] => {
  try {
    const raw = localStorage.getItem(SAVED_REPORTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore
  }
  return [];
};

const loadEnvConfig = () => {
  const metaEnv =
    typeof import.meta !== 'undefined' && (import.meta as any).env
      ? (import.meta as any).env
      : {};
  const winEnv =
    typeof window !== 'undefined'
      ? ((window as unknown as { __ENV__?: Record<string, string> }).__ENV__ || {})
      : {};
  const procEnv =
    typeof globalThis !== 'undefined' &&
    (globalThis as unknown as { process?: { env?: Record<string, string> } }).process?.env
      ? (globalThis as unknown as { process: { env: Record<string, string> } }).process.env
      : {};

  const envUrl =
    metaEnv.VITE_SUPABASE_URL || winEnv.VITE_SUPABASE_URL || procEnv.VITE_SUPABASE_URL || '';
  const envKey =
    metaEnv.VITE_SUPABASE_ANON_KEY ||
    winEnv.VITE_SUPABASE_ANON_KEY ||
    procEnv.VITE_SUPABASE_ANON_KEY ||
    '';
  return { url: envUrl.trim(), anonKey: envKey.trim() };
};

const loadSupabaseSdk = (): Promise<any> => {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const win = window as unknown as { supabase?: { createClient?: (...args: any[]) => any } };
  if (win.supabase?.createClient) {
    return Promise.resolve(win.supabase);
  }
  return new Promise((resolve) => {
    const existing = document.querySelector('script[data-supabase-sdk="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(win.supabase || null));
      existing.addEventListener('error', () => resolve(null));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
    script.async = true;
    script.dataset.supabaseSdk = 'true';
    script.onload = () => resolve(win.supabase || null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
};

const buildStudentSafePayload = (session: LiveHostSession | null): SanitizedSession | null => {
  if (!session) return null;
  const currentQ = session.questions[session.currentQuestionIndex] || null;
  const isRevealPhase = session.phase === 'question_results' || session.phase === 'ended';

  return {
    pin: session.pin,
    quizTitle: session.quizTitle,
    phase: session.phase,
    currentQuestionIndex: session.currentQuestionIndex,
    totalQuestions: session.questions.length,
    questionStartedAt: session.questionStartedAt,
    timeLimit: currentQ ? currentQ.timeLimit : 0,
    activeQuestion: currentQ
      ? {
          id: currentQ.id,
          text: currentQ.text,
          options: currentQ.options,
          timeLimit: currentQ.timeLimit,
          points: currentQ.points,
          correctIndex: isRevealPhase ? currentQ.correctIndex : null
        }
      : null,
    students: session.students.map((s) => ({
      id: s.id,
      nickname: s.nickname,
      avatar: s.avatar,
      score: s.score,
      streak: s.streak,
      isBot: s.isBot,
      hasAnsweredCurrent: s.currentAnswer !== null && s.currentAnswer !== undefined,
      lastCorrect: isRevealPhase ? s.lastCorrect : null,
      lastPointsEarned: isRevealPhase ? s.lastPointsEarned : 0,
      cheatCount: s.cheatCount || 0
    }))
  };
};

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  const [portalView, setPortalView] = useState<PortalView>('landing');
  const [teacherAuthenticated, setTeacherAuthenticated] = useState<boolean>(false);
  const [educatorEmail, setEducatorEmail] = useState<string>('');
  const [teacherTab, setTeacherTab] = useState<TeacherTab>('dashboard');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const [envConfig] = useState(loadEnvConfig);
  const [sbStatus, setSbStatus] = useState<'checking' | 'connected' | 'local_fallback'>('checking');
  const [supabase, setSupabase] = useState<any>(null);

  useEffect(() => {
    let active = true;
    async function initClient() {
      if (!envConfig.url || !envConfig.anonKey) {
        setSupabase(null);
        setSbStatus('local_fallback');
        return;
      }
      setSbStatus('checking');
      const sdk = await loadSupabaseSdk();
      if (!active) return;
      if (!sdk?.createClient) {
        setSupabase(null);
        setSbStatus('local_fallback');
        return;
      }
      try {
        const client = sdk.createClient(envConfig.url, envConfig.anonKey, {
          realtime: { params: { eventsPerSecond: 10 } }
        });
        setSupabase(client);
      } catch {
        setSupabase(null);
        setSbStatus('local_fallback');
      }
    }
    initClient();
    return () => {
      active = false;
    };
  }, [envConfig.url, envConfig.anonKey]);

  const [quizzes, setQuizzes] = useState<Quiz[]>(loadLocalQuizzes);
  const [savedReports, setSavedReports] = useState<SavedSessionReport[]>(loadLocalReports);
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);
  const [hostSession, setHostSession] = useState<LiveHostSession | null>(null);

  const [studentIdentity, setStudentIdentity] = useState<StudentIdentity | null>(null);
  const [sanitizedSession, setSanitizedSession] = useState<SanitizedSession | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [submittedAnswerForQ, setSubmittedAnswerForQ] = useState<number | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = (message: string, type: 'info' | 'success' | 'error' = 'info') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 2900 ? null : prev));
    }, 3200);
  };

  // Persist quizzes & reports to localStorage automatically as a reliable backup
  useEffect(() => {
    try {
      localStorage.setItem(SAVED_QUIZZES_KEY, JSON.stringify(quizzes));
    } catch {
      // Ignore
    }
  }, [quizzes]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_REPORTS_KEY, JSON.stringify(savedReports));
    } catch {
      // Ignore
    }
  }, [savedReports]);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEngine.enabled = next;
    if (!next) {
      soundEngine.stopMusic();
    } else {
      soundEngine.click();
    }
  };

  const hostSessionRef = useRef<LiveHostSession | null>(hostSession);
  hostSessionRef.current = hostSession;

  const channelRef = useRef<BroadcastChannel | null>(null);
  const prevPhaseRef = useRef<string | null>(null);

  // ==========================================================================
  // AUTOMATIC PHASE-AWARE MUSIC & SFX TRIGGERS
  // ==========================================================================
  useEffect(() => {
    if (!soundEnabled) {
      soundEngine.stopMusic();
      return;
    }

    const activePhase =
      portalView === 'teacher_app' && teacherTab === 'live_host' && hostSession
        ? hostSession.phase
        : portalView === 'student_app' && sanitizedSession
        ? sanitizedSession.phase
        : null;

    if (activePhase === 'lobby') {
      soundEngine.setMusicTrack('lobby');
    } else if (activePhase === 'question') {
      soundEngine.setMusicTrack('question');
    } else {
      soundEngine.stopMusic();
    }

    if (activePhase === 'ended' && prevPhaseRef.current !== 'ended') {
      soundEngine.podiumFanfare();
    }

    if (
      activePhase === 'question_results' &&
      prevPhaseRef.current !== 'question_results' &&
      portalView === 'student_app' &&
      sanitizedSession &&
      studentIdentity
    ) {
      const me = sanitizedSession.students.find((s) => s.id === studentIdentity.id);
      if (me) {
        if (me.lastCorrect) {
          soundEngine.correct(me.streak);
        } else {
          soundEngine.wrong();
        }
      }
    }

    prevPhaseRef.current = activePhase;
  }, [
    soundEnabled,
    portalView,
    teacherTab,
    hostSession?.phase,
    sanitizedSession?.phase,
    sanitizedSession?.students,
    studentIdentity?.id
  ]);

  useEffect(() => {
    return () => {
      soundEngine.stopMusic();
    };
  }, []);

  // ==========================================================================
  // VERIFY SUPABASE CONNECTION, RESTORE EDUCATOR SESSION, LOAD QUIZZES & REPORTS
  // ==========================================================================
  useEffect(() => {
    let cancelled = false;
    async function verifySupabase() {
      if (!supabase) {
        setSbStatus('local_fallback');
        return;
      }
      setSbStatus('checking');
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (!cancelled && sessionData?.session?.user) {
          setTeacherAuthenticated(true);
          setEducatorEmail(sessionData.session.user.email || 'Educator');
        }

        const { data: quizRows, error: quizErr } = await supabase
          .from('quizzes')
          .select('*')
          .order('created_at', { ascending: false });

        if (cancelled) return;
        if (quizErr) {
          console.warn('Supabase table check warning:', quizErr.message);
          setSbStatus('local_fallback');
          return;
        }
        setSbStatus('connected');

        if (quizRows && quizRows.length > 0) {
          setQuizzes(
            quizRows.map((row: any) => ({
              id: row.id,
              title: row.title,
              subject: row.subject || 'General',
              description: row.description || '',
              createdAt: row.created_at?.split('T')[0] || '2026-12-14',
              questions: row.questions || []
            }))
          );
        }

        // Load saved session reports from Supabase if table exists
        const { data: reportRows } = await supabase
          .from('session_reports')
          .select('*')
          .order('created_at', { ascending: false });

        if (!cancelled && reportRows && reportRows.length > 0) {
          setSavedReports(
            reportRows.map((r: any) => ({
              id: r.id,
              pin: r.pin,
              quizId: r.quiz_id || '',
              quizTitle: r.quiz_title,
              playedAt: r.created_at ? new Date(r.created_at).toLocaleString() : 'Saved',
              totalQuestions: r.total_questions || 0,
              avgAccuracy: r.avg_accuracy || 0,
              totalCheatFlags: r.total_cheat_flags || 0,
              students: r.students || [],
              questionStats: r.question_stats || []
            }))
          );
        }
      } catch {
        if (!cancelled) setSbStatus('local_fallback');
      }
    }
    verifySupabase();
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  // ==========================================================================
  // REAL-TIME MULTI-DEVICE & SAME-BROWSER SYNC
  // ==========================================================================

  const broadcastSafeState = async (sessionObj: LiveHostSession | null) => {
    const safePayload = buildStudentSafePayload(sessionObj);
    setSanitizedSession(safePayload);

    try {
      if (safePayload) {
        localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(safePayload));
      } else {
        localStorage.removeItem(STORAGE_STATE_KEY);
      }
    } catch {
      // Ignore storage quota issues
    }

    if (channelRef.current) {
      channelRef.current.postMessage({
        type: 'SESSION_STATE_UPDATE',
        payload: safePayload
      });
    }

    if (supabase && sbStatus === 'connected') {
      try {
        if (sessionObj && safePayload) {
          await supabase.from('live_rooms').upsert({
            pin: sessionObj.pin,
            quiz_title: sessionObj.quizTitle,
            phase: sessionObj.phase,
            public_state: safePayload,
            updated_at: new Date().toISOString()
          });
        } else if (hostSessionRef.current?.pin) {
          await supabase.from('live_rooms').delete().eq('pin', hostSessionRef.current.pin);
        }
      } catch (err) {
        console.warn('Supabase room sync warning:', err);
      }
    }
  };

  const processStudentActionOnHost = (actionType: string, payload: any) => {
    setHostSession((prev) => {
      if (!prev || prev.pin !== payload.pin) return prev;

      if (actionType === 'JOIN_ROOM') {
        const exists = prev.students.find((s) => s.id === payload.student.id);
        let updatedStudents: StudentPlayer[];
        if (exists) {
          updatedStudents = prev.students.map((s) =>
            s.id === payload.student.id
              ? { ...s, nickname: payload.student.nickname, avatar: payload.student.avatar }
              : s
          );
        } else {
          soundEngine.joinChime();
          updatedStudents = [
            ...prev.students,
            {
              id: payload.student.id,
              nickname: payload.student.nickname,
              avatar: payload.student.avatar,
              score: 0,
              streak: 0,
              correctCount: 0,
              isBot: false,
              currentAnswer: null,
              answerTimeMs: null,
              lastCorrect: null,
              lastPointsEarned: 0,
              cheatCount: 0,
              cheatLogs: []
            }
          ];
        }
        const nextSession = { ...prev, students: updatedStudents };
        broadcastSafeState(nextSession);
        return nextSession;
      }

      if (actionType === 'SUBMIT_ANSWER') {
        if (prev.phase !== 'question') return prev;
        if (prev.currentQuestionIndex !== payload.questionIndex) return prev;

        const currentQ = prev.questions[prev.currentQuestionIndex];
        if (!currentQ) return prev;

        const updatedStudents = prev.students.map((s) => {
          if (s.id !== payload.studentId) return s;
          if (s.currentAnswer !== null && s.currentAnswer !== undefined) return s;

          const isCorrect = payload.optionIndex === currentQ.correctIndex;
          const startedAt = prev.questionStartedAt || Date.now();
          const elapsedSec = Math.max(0, (Date.now() - startedAt) / 1000);
          const timeRatio = Math.max(0.25, 1 - elapsedSec / (currentQ.timeLimit * 1.4));
          const newStreak = isCorrect ? s.streak + 1 : 0;
          const streakMultiplier = isCorrect ? Math.min(1.5, 1 + (newStreak - 1) * 0.1) : 0;
          const pointsEarned = isCorrect
            ? Math.round(currentQ.points * timeRatio * streakMultiplier)
            : 0;

          return {
            ...s,
            score: s.score + pointsEarned,
            streak: newStreak,
            correctCount: (s.correctCount || 0) + (isCorrect ? 1 : 0),
            currentAnswer: payload.optionIndex,
            answerTimeMs: Date.now() - startedAt,
            lastCorrect: isCorrect,
            lastPointsEarned: pointsEarned
          };
        });

        const nextSession = { ...prev, students: updatedStudents };
        broadcastSafeState(nextSession);
        return nextSession;
      }

      if (actionType === 'CHEAT_ALERT') {
        let flaggedNickname = '';
        const updatedStudents = prev.students.map((s) => {
          if (s.id !== payload.studentId) return s;
          flaggedNickname = s.nickname;
          const incident: CheatIncident = {
            type: payload.incidentType,
            label: payload.label,
            timestamp: payload.timestamp || new Date().toLocaleTimeString(),
            questionNumber: (prev.currentQuestionIndex || 0) + 1
          };
          return {
            ...s,
            cheatCount: (s.cheatCount || 0) + 1,
            cheatLogs: [...(s.cheatLogs || []), incident]
          };
        });

        if (flaggedNickname) {
          soundEngine.alertBeep();
          showToast(
            `⚠️ Integrity Alert: ${flaggedNickname} (${payload.label})`,
            'error'
          );
        }

        const nextSession = { ...prev, students: updatedStudents };
        broadcastSafeState(nextSession);
        return nextSession;
      }

      return prev;
    });
  };

  const sendStudentAction = async (actionType: string, payload: any) => {
    if (hostSessionRef.current) {
      processStudentActionOnHost(actionType, payload);
    }
    if (channelRef.current) {
      channelRef.current.postMessage({
        type: 'STUDENT_ACTION',
        actionType,
        payload
      });
    }

    if (supabase && sbStatus === 'connected') {
      try {
        await supabase.from('room_events').insert({
          pin: payload.pin,
          student_id: actionType === 'JOIN_ROOM' ? payload.student.id : payload.studentId,
          action_type: actionType,
          payload
        });
      } catch (err) {
        console.warn('Supabase student event send error:', err);
      }
    }
  };

  useEffect(() => {
    if (!supabase || sbStatus !== 'connected') return;

    const activePin = hostSession?.pin || studentIdentity?.pin;
    if (!activePin) return;

    const channel = supabase
      .channel(`room-sync-${activePin}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'live_rooms',
          filter: `pin=eq.${activePin}`
        },
        (payload: any) => {
          if (payload.eventType === 'DELETE') {
            setSanitizedSession(null);
          } else if (payload.new?.public_state) {
            setSanitizedSession(payload.new.public_state);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'room_events',
          filter: `pin=eq.${activePin}`
        },
        (payload: any) => {
          if (hostSessionRef.current && payload.new) {
            processStudentActionOnHost(payload.new.action_type, payload.new.payload);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, sbStatus, hostSession?.pin, studentIdentity?.pin]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_STATE_KEY);
      if (saved) {
        setSanitizedSession(JSON.parse(saved));
      }
    } catch {
      // Ignore
    }

    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = bc;

      bc.onmessage = (event) => {
        const msg = event.data;
        if (!msg) return;

        if (msg.type === 'SESSION_STATE_UPDATE') {
          setSanitizedSession(msg.payload);
        } else if (msg.type === 'STUDENT_ACTION') {
          if (hostSessionRef.current) {
            processStudentActionOnHost(msg.actionType, msg.payload);
          }
        } else if (msg.type === 'REQUEST_SYNC') {
          if (hostSessionRef.current) {
            broadcastSafeState(hostSessionRef.current);
          }
        }
      };

      bc.postMessage({ type: 'REQUEST_SYNC' });

      return () => {
        bc.close();
      };
    }
  }, []);

  useEffect(() => {
    if (sanitizedSession) {
      if (submittedAnswerForQ !== sanitizedSession.currentQuestionIndex) {
        setSelectedOption(null);
      }
    }
  }, [sanitizedSession?.currentQuestionIndex, sanitizedSession?.phase, submittedAnswerForQ]);

  // ==========================================================================
  // SAVE COMPLETED SESSION REPORT (SUPABASE + LOCAL STORAGE)
  // ==========================================================================

  const persistCompletedReport = async (sessionToSave: LiveHostSession) => {
    if (sessionToSave.savedToReports) return;
    if (sessionToSave.students.length === 0) return;

    const totalPossible =
      sessionToSave.students.length * Math.max(1, sessionToSave.questions.length);
    const totalCorrect = sessionToSave.students.reduce(
      (sum, s) => sum + (s.correctCount || 0),
      0
    );
    const avgAccuracy =
      totalPossible > 0 ? Math.round((totalCorrect / totalPossible) * 100) : 0;
    const totalCheatFlags = sessionToSave.students.reduce(
      (sum, s) => sum + (s.cheatCount || 0),
      0
    );

    const newReport: SavedSessionReport = {
      id: generateId('rep'),
      pin: sessionToSave.pin,
      quizId: sessionToSave.quizId,
      quizTitle: sessionToSave.quizTitle,
      playedAt: new Date().toLocaleString(),
      totalQuestions: sessionToSave.questions.length,
      avgAccuracy,
      totalCheatFlags,
      students: sessionToSave.students,
      questionStats: sessionToSave.questionStats
    };

    setSavedReports((prev) => [newReport, ...prev]);
    sessionToSave.savedToReports = true;

    if (supabase && sbStatus === 'connected') {
      try {
        const { data: { user: currentUser } } = await supabase.auth.getUser();

        if (currentUser) {
          const { error } = await supabase.from('session_reports').insert({
            id: newReport.id,
            teacher_id: currentUser.id,
            pin: newReport.pin,
            quiz_id: newReport.quizId,
            quiz_title: newReport.quizTitle,
            played_at: newReport.playedAt,
            total_questions: newReport.totalQuestions,
            avg_accuracy: newReport.avgAccuracy,
            total_cheat_flags: newReport.totalCheatFlags,
            students: newReport.students,
            question_stats: newReport.questionStats
          });

          if (error) {
            console.error('Supabase insert error (session_reports):', error.message);
          }
        }
      } catch (err) {
        console.warn('Could not sync session report to Supabase:', err);
      }
    }
  };

  // ==========================================================================
  // TEACHER ACTIONS
  // ==========================================================================

  const handleLaunchQuizSession = async (quiz: Quiz) => {
    soundEngine.click();
    const pin = generateRoomPin();
    const newSession: LiveHostSession = {
      pin,
      quizId: quiz.id,
      quizTitle: quiz.title,
      questions: quiz.questions,
      phase: 'lobby',
      currentQuestionIndex: 0,
      questionStartedAt: null,
      students: [],
      questionStats: [],
      savedToReports: false
    };
    setHostSession(newSession);
    await broadcastSafeState(newSession);
    setTeacherTab('live_host');
    showToast(`Live Room ${pin} created! Waiting for students...`, 'success');
  };

  const handleRegenerateRoomPin = async () => {
    if (!hostSession || hostSession.phase !== 'lobby') return;
    soundEngine.click();
    const oldPin = hostSession.pin;
    const newPin = generateRoomPin();
    const updatedSession: LiveHostSession = {
      ...hostSession,
      pin: newPin,
      students: []
    };
    setHostSession(updatedSession);
    if (supabase && sbStatus === 'connected' && oldPin) {
      await supabase.from('live_rooms').delete().eq('pin', oldPin);
    }
    await broadcastSafeState(updatedSession);
    showToast(`New Room PIN generated: ${newPin}`, 'success');
  };

  const handleAddBotStudents = () => {
    if (!hostSession) return;
    const botNames = ['Nova_99', 'QuantumKid', 'Apex_Learner', 'ByteWizard', 'ZetaStar'];
    const existingNames = new Set(hostSession.students.map((s) => s.nickname));
    const available = botNames.filter((n) => !existingNames.has(n));
    const toAdd = available.slice(0, 3);

    if (toAdd.length === 0) {
      showToast('Bot squad is already in the room!', 'info');
      return;
    }

    soundEngine.joinChime();
    const newBots: StudentPlayer[] = toAdd.map((name, idx) => ({
      id: generateId('bot'),
      nickname: name,
      avatar: AVATARS[(hostSession.students.length + idx) % AVATARS.length],
      score: 0,
      streak: 0,
      correctCount: 0,
      isBot: true,
      currentAnswer: null,
      answerTimeMs: null,
      lastCorrect: null,
      lastPointsEarned: 0,
      cheatCount: 0,
      cheatLogs: []
    }));

    const nextSession: LiveHostSession = {
      ...hostSession,
      students: [...hostSession.students, ...newBots]
    };
    setHostSession(nextSession);
    broadcastSafeState(nextSession);
    showToast(`Added ${newBots.length} simulated students to lobby!`, 'success');
  };

  const handleStartOrNextQuestion = () => {
    if (!hostSession) return;
    soundEngine.click();
    const nextIdx =
      hostSession.phase === 'lobby' ? 0 : hostSession.currentQuestionIndex + 1;

    if (nextIdx >= hostSession.questions.length) {
      handleEndSession();
      return;
    }

    const resetStudents: StudentPlayer[] = hostSession.students.map((s) => ({
      ...s,
      currentAnswer: null,
      answerTimeMs: null,
      lastCorrect: null,
      lastPointsEarned: 0
    }));

    const nextSession: LiveHostSession = {
      ...hostSession,
      phase: 'question',
      currentQuestionIndex: nextIdx,
      questionStartedAt: Date.now(),
      students: resetStudents
    };
    setHostSession(nextSession);
    broadcastSafeState(nextSession);
  };

  const handleRevealQuestionResults = () => {
    if (!hostSession || hostSession.phase !== 'question') return;
    const currentQ = hostSession.questions[hostSession.currentQuestionIndex];

    const answeredCount = hostSession.students.filter(
      (s) => s.currentAnswer !== null && s.currentAnswer !== undefined
    ).length;
    const correctCount = hostSession.students.filter(
      (s) => s.currentAnswer === currentQ.correctIndex
    ).length;

    const updatedStats: QuestionStat[] = [
      ...hostSession.questionStats.filter((st) => st.questionId !== currentQ.id),
      {
        questionId: currentQ.id,
        text: currentQ.text,
        correctCount,
        totalStudents: hostSession.students.length,
        answeredCount
      }
    ];

    const updatedStudents: StudentPlayer[] = hostSession.students.map((s) => {
      if (s.currentAnswer === null || s.currentAnswer === undefined) {
        return { ...s, streak: 0, lastCorrect: false, lastPointsEarned: 0 };
      }
      return s;
    });

    const nextSession: LiveHostSession = {
      ...hostSession,
      phase: 'question_results',
      students: updatedStudents,
      questionStats: updatedStats
    };
    setHostSession(nextSession);
    broadcastSafeState(nextSession);
  };

  const handleEndSession = async () => {
    if (!hostSession) return;
    const endedSession: LiveHostSession = {
      ...hostSession,
      phase: 'ended',
      savedToReports: false
    };
    setHostSession(endedSession);
    await persistCompletedReport(endedSession);
    const savedSession = { ...endedSession, savedToReports: true };
    setHostSession(savedSession);
    broadcastSafeState(savedSession);
    showToast('Game ended & full results report saved permanently!', 'success');
  };

  const handleCloseLiveRoom = async () => {
    soundEngine.click();
    if (hostSession && !hostSession.savedToReports && hostSession.students.length > 0) {
      await persistCompletedReport(hostSession);
    }
    const oldPin = hostSession?.pin;
    setHostSession(null);
    setSanitizedSession(null);
    try {
      localStorage.removeItem(STORAGE_STATE_KEY);
    } catch {
      // Ignore
    }
    if (supabase && sbStatus === 'connected' && oldPin) {
      await supabase.from('live_rooms').delete().eq('pin', oldPin);
    }
    setTeacherTab('reports');
  };

  useEffect(() => {
    let cancelled = false;

    const fetchCloudReports = async () => {
      if (!supabase) return;
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        if (!cancelled) setSavedReports([]);
        return;
      }

      const { data: reportRows, error: reportErr } = await supabase
        .from('session_reports')
        .select('*')
        .order('created_at', { ascending: false });

      if (!cancelled && !reportErr && reportRows) {
        setSavedReports(
          reportRows.map((r: any) => ({
            id: r.id,
            pin: r.pin,
            quizId: r.quiz_id || '',
            quizTitle: r.quiz_title,
            playedAt: r.played_at || (r.created_at ? new Date(r.created_at).toLocaleString() : 'Saved'),
            totalQuestions: r.total_questions || 0,
            avgAccuracy: r.avg_accuracy || 0,
            totalCheatFlags: r.total_cheat_flags || 0,
            students: r.students || [],
            questionStats: r.question_stats || []
          }))
        );
      }
    };

    async function verifySupabase() {
      if (!supabase) {
        setSbStatus('local_fallback');
        return;
      }
      setSbStatus('checking');
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (!cancelled && sessionData?.session?.user) {
          setTeacherAuthenticated(true);
          setEducatorEmail(sessionData.session.user.email || 'Educator');
        }

        const { data: quizRows, error: quizErr } = await supabase
          .from('quizzes')
          .select('*')
          .order('created_at', { ascending: false });

        if (cancelled) return;
        if (quizErr) {
          console.warn('Supabase table check warning:', quizErr.message);
          setSbStatus('local_fallback');
          return;
        }
        setSbStatus('connected');

        if (quizRows && quizRows.length > 0) {
          setQuizzes(
            quizRows.map((row: any) => ({
              id: row.id,
              title: row.title,
              subject: row.subject || 'General',
              description: row.description || '',
              createdAt: row.created_at?.split('T')[0] || '2026-12-14',
              questions: row.questions || []
            }))
          );
        }

        await fetchCloudReports();
      } catch {
        if (!cancelled) setSbStatus('local_fallback');
      }
    }

    verifySupabase();

    const authSub = supabase?.auth?.onAuthStateChange((_event: string, session: any) => {
      if (session?.user) {
        fetchCloudReports();
      } else {
        setSavedReports([]);
      }
    });

    return () => {
      cancelled = true;
      authSub?.data?.subscription?.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    if (!hostSession || hostSession.phase !== 'question') return;
    const bots = hostSession.students.filter(
      (s) => s.isBot && (s.currentAnswer === null || s.currentAnswer === undefined)
    );
    if (bots.length === 0) return;

    const currentQ = hostSession.questions[hostSession.currentQuestionIndex];
    if (!currentQ) return;

    const timers = bots.map((bot, idx) => {
      const delay = 1800 + idx * 1100 + Math.random() * 1800;
      return setTimeout(() => {
        const picksCorrect = Math.random() < 0.72;
        let chosenOption = currentQ.correctIndex;
        if (!picksCorrect) {
          const wrongOptions = [0, 1, 2, 3].filter((i) => i !== currentQ.correctIndex);
          chosenOption = wrongOptions[Math.floor(Math.random() * wrongOptions.length)];
        }
        processStudentActionOnHost('SUBMIT_ANSWER', {
          pin: hostSession.pin,
          studentId: bot.id,
          questionIndex: hostSession.currentQuestionIndex,
          optionIndex: chosenOption
        });
      }, delay);
    });

    return () => timers.forEach(clearTimeout);
  }, [hostSession?.phase, hostSession?.currentQuestionIndex, hostSession?.students.length]);

  useEffect(() => {
    if (!hostSession || hostSession.phase !== 'question') return;
    const currentQ = hostSession.questions[hostSession.currentQuestionIndex];
    if (!currentQ) return;

    const interval = setInterval(() => {
      const startedAt = hostSession.questionStartedAt || Date.now();
      const elapsed = (Date.now() - startedAt) / 1000;
      const allAnswered =
        hostSession.students.length > 0 &&
        hostSession.students.every(
          (s) => s.currentAnswer !== null && s.currentAnswer !== undefined
        );

      if (elapsed >= currentQ.timeLimit || allAnswered) {
        clearInterval(interval);
        handleRevealQuestionResults();
      }
    }, 400);

    return () => clearInterval(interval);
  }, [hostSession]);

  const handleLookupRoomPin = async (pin: string): Promise<SanitizedSession | null> => {
    if (sanitizedSession && sanitizedSession.pin === pin) {
      return sanitizedSession;
    }
    if (supabase && sbStatus === 'connected') {
      const { data, error } = await supabase
        .from('live_rooms')
        .select('public_state')
        .eq('pin', pin)
        .single();
      if (!error && data?.public_state) {
        setSanitizedSession(data.public_state);
        return data.public_state;
      }
    }
    return null;
  };

  // ==========================================================================
  // RENDER
  // ==========================================================================

  return (
    <div
      onPointerDown={() => soundEngine.unlock()}
      style={{
        backgroundImage:
          'radial-gradient(circle at 12% 10%, rgba(168, 85, 247, 0.22) 0%, transparent 42%), radial-gradient(circle at 88% 85%, rgba(236, 72, 153, 0.18) 0%, transparent 42%)'
      }}
      className="min-h-screen bg-[#150826] text-slate-100 font-sans selection:bg-fuchsia-500 selection:text-white flex flex-col"
    >
      <header className="sticky top-0 z-40 border-b-2 border-purple-500/25 bg-[#1B0C30]/95 backdrop-blur-md shadow-lg shadow-black/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            onClick={() => {
              soundEngine.click();
              setPortalView('landing');
            }}
            className="flex items-center gap-3 text-left group focus:outline-none cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#9333EA] via-[#EC4899] to-[#F59E0B] border-b-[3px] border-[#581C87] flex items-center justify-center shadow-lg shadow-fuchsia-600/30 group-hover:scale-105 transition-transform">
              <Zap className="w-5 h-5 text-white fill-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-xl tracking-tight bg-gradient-to-r from-white via-fuchsia-200 to-amber-200 bg-clip-text text-transparent">
                  Wayground
                </span>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40">
                  Arcade
                </span>
              </div>
              <p className="text-[11px] text-purple-300/70 hidden sm:block font-medium">
                Live Gamified Classroom Arena
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleSound}
              title={soundEnabled ? 'Mute Music & SFX' : 'Enable Music & SFX'}
              className={`p-2.5 rounded-xl border-b-[3px] text-xs font-bold transition-all cursor-pointer active:translate-y-0.5 active:border-b-0 ${
                soundEnabled
                  ? 'bg-[#2B1549] border-[#180A2B] text-amber-300 hover:bg-[#361B5B]'
                  : 'bg-[#1D0E33] border-[#110720] text-purple-400/50 hover:text-purple-200'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <div className="flex items-center bg-[#120621] p-1 rounded-2xl border border-purple-500/25">
              <button
                onClick={() => {
                  soundEngine.click();
                  if (teacherAuthenticated) {
                    setPortalView('teacher_app');
                  } else {
                    setPortalView('teacher_auth');
                  }
                }}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  portalView === 'teacher_app' || portalView === 'teacher_auth'
                    ? 'bg-gradient-to-b from-violet-500 to-purple-700 border-b-2 border-purple-950 text-white shadow-md'
                    : 'text-purple-300/70 hover:text-white'
                }`}
              >
                {teacherAuthenticated ? (
                  <Unlock className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <Lock className="w-3.5 h-3.5" />
                )}
                <span>Teacher</span>
              </button>

              <button
                onClick={() => {
                  soundEngine.click();
                  if (studentIdentity && sanitizedSession?.pin === studentIdentity.pin) {
                    setPortalView('student_app');
                  } else {
                    setPortalView('student_join');
                  }
                }}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  portalView === 'student_app' || portalView === 'student_join'
                    ? 'bg-gradient-to-b from-fuchsia-500 to-pink-600 border-b-2 border-pink-950 text-white shadow-md'
                    : 'text-purple-300/70 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Student</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 animate-bounce max-w-sm">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl border-2 backdrop-blur-md text-sm font-bold ${
              toast.type === 'error'
                ? 'bg-rose-950/95 border-rose-500/60 text-rose-200'
                : toast.type === 'success'
                ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-200'
                : 'bg-[#251142]/95 border-purple-400/60 text-purple-100'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0 text-amber-300" />
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col">
        {portalView === 'landing' && (
          <LandingGate
            onSelectTeacher={() => {
              soundEngine.click();
              setPortalView(teacherAuthenticated ? 'teacher_app' : 'teacher_auth');
            }}
            onSelectStudent={() => {
              soundEngine.click();
              setPortalView(
                studentIdentity && sanitizedSession?.pin === studentIdentity.pin
                  ? 'student_app'
                  : 'student_join'
              );
            }}
            activeRoomPin={sanitizedSession?.pin || hostSession?.pin || null}
            teacherAuthenticated={teacherAuthenticated}
          />
        )}

        {portalView === 'teacher_auth' && (
          <TeacherLoginGate
            supabase={supabase}
            sbStatus={sbStatus}
            onSuccess={(email) => {
              soundEngine.joinChime();
              setTeacherAuthenticated(true);
              setEducatorEmail(email);
              setPortalView('teacher_app');
              showToast('Educator session unlocked! Welcome back.', 'success');
            }}
            onBack={() => {
              soundEngine.click();
              setPortalView('landing');
            }}
          />
        )}

        {portalView === 'teacher_app' && teacherAuthenticated && (
          <TeacherPortal
            educatorEmail={educatorEmail}
            quizzes={quizzes}
            setQuizzes={setQuizzes}
            savedReports={savedReports}
            setSavedReports={setSavedReports}
            supabase={supabase}
            sbStatus={sbStatus}
            teacherTab={teacherTab}
            setTeacherTab={setTeacherTab}
            editingQuiz={editingQuiz}
            setEditingQuiz={setEditingQuiz}
            hostSession={hostSession}
            onLaunchQuiz={handleLaunchQuizSession}
            onRegeneratePin={handleRegenerateRoomPin}
            onAddBots={handleAddBotStudents}
            onStartOrNext={handleStartOrNextQuestion}
            onRevealResults={handleRevealQuestionResults}
            onEndSession={handleEndSession}
            onCloseRoom={handleCloseLiveRoom}
            onLogout={async () => {
              soundEngine.click();
              if (supabase && sbStatus === 'connected') {
                await supabase.auth.signOut().catch(() => {});
              }
              setTeacherAuthenticated(false);
              setEducatorEmail('');
              setPortalView('landing');
              showToast('Educator signed out.', 'info');
            }}
            onSwitchToStudentPreview={() => {
              soundEngine.click();
              setPortalView('student_join');
            }}
            showToast={showToast}
          />
        )}

        {portalView === 'student_join' && (
          <StudentJoinGate
            activeSession={sanitizedSession}
            onLookupRoomPin={handleLookupRoomPin}
            onJoin={(identity) => {
              soundEngine.joinChime();
              setStudentIdentity(identity);
              sendStudentAction('JOIN_ROOM', {
                pin: identity.pin,
                student: {
                  id: identity.id,
                  nickname: identity.nickname,
                  avatar: identity.avatar
                }
              });
              setPortalView('student_app');
              showToast(`Joined Room ${identity.pin} as ${identity.nickname}!`, 'success');
            }}
            onBack={() => {
              soundEngine.click();
              setPortalView('landing');
            }}
          />
        )}

        {portalView === 'student_app' && (
          <StudentPortal
            studentIdentity={studentIdentity}
            session={sanitizedSession}
            selectedOption={selectedOption}
            submittedAnswerForQ={submittedAnswerForQ}
            onSelectAnswer={(optionIdx) => {
              if (!sanitizedSession || sanitizedSession.phase !== 'question') return;
              if (submittedAnswerForQ === sanitizedSession.currentQuestionIndex) return;
              if (!studentIdentity) return;

              soundEngine.click();
              setSelectedOption(optionIdx);
              setSubmittedAnswerForQ(sanitizedSession.currentQuestionIndex);
              sendStudentAction('SUBMIT_ANSWER', {
                pin: sanitizedSession.pin,
                studentId: studentIdentity.id,
                questionIndex: sanitizedSession.currentQuestionIndex,
                optionIndex: optionIdx
              });
            }}
            onReportCheatIncident={(incidentType, label) => {
              if (!sanitizedSession || !studentIdentity) return;
              if (sanitizedSession.phase !== 'question' && sanitizedSession.phase !== 'question_results') {
                return;
              }
              sendStudentAction('CHEAT_ALERT', {
                pin: sanitizedSession.pin,
                studentId: studentIdentity.id,
                incidentType,
                label,
                timestamp: new Date().toLocaleTimeString()
              });
            }}
            onChangeAvatar={(newAvatar) => {
              if (!studentIdentity) return;
              soundEngine.click();
              const updated = { ...studentIdentity, avatar: newAvatar };
              setStudentIdentity(updated);
              sendStudentAction('JOIN_ROOM', {
                pin: updated.pin,
                student: {
                  id: updated.id,
                  nickname: updated.nickname,
                  avatar: updated.avatar
                }
              });
            }}
            onLeaveRoom={() => {
              soundEngine.click();
              setStudentIdentity(null);
              setSelectedOption(null);
              setSubmittedAnswerForQ(null);
              setPortalView('student_join');
            }}
          />
        )}
      </main>
    </div>
  );
}

// ============================================================================
// 1. LANDING / ROLE SELECTION GATE
// ============================================================================

function LandingGate({
  onSelectTeacher,
  onSelectStudent,
  activeRoomPin,
  teacherAuthenticated
}: {
  onSelectTeacher: () => void;
  onSelectStudent: () => void;
  activeRoomPin: string | null;
  teacherAuthenticated: boolean;
}) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-12 relative overflow-hidden">
      <div className="absolute top-1/4 -left-24 w-96 h-96 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-24 w-96 h-96 bg-fuchsia-600/20 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-5xl w-full relative z-10">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-500/15 border border-purple-400/35 text-purple-200 text-xs font-extrabold tracking-wide mb-5 shadow-md">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>WAYGROUND ARCADE • ANTI-CHEAT LIVE ASSESSMENTS</span>
          </div>
          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white mb-4 leading-tight">
            Play, Compete &{' '}
            <span className="bg-gradient-to-r from-amber-300 via-fuchsia-400 to-violet-400 bg-clip-text text-transparent">
              Level Up Live.
            </span>
          </h1>
          <p className="text-purple-200/75 text-base sm:text-lg font-medium">
            Host live classroom quizzes with real-time tab-switch anti-cheat detection, saved
            session reports, and instant CSV score exports.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          <div className="group relative rounded-3xl bg-gradient-to-b from-[#271344] to-[#1A0B30] border-2 border-purple-500/35 p-7 sm:p-8 shadow-2xl hover:border-purple-400 transition-all flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className="w-14 h-14 rounded-2xl bg-violet-500/20 border-2 border-violet-400/40 flex items-center justify-center text-violet-200 shadow-inner">
                  {teacherAuthenticated ? (
                    <Unlock className="w-7 h-7 text-emerald-400" />
                  ) : (
                    <Lock className="w-7 h-7" />
                  )}
                </div>
                <span className="px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-violet-500/20 text-violet-200 border border-violet-400/30">
                  {teacherAuthenticated ? 'Authenticated' : 'Educator Studio'}
                </span>
              </div>

              <h2 className="text-2xl font-black text-white mb-2">Teacher Portal</h2>
              <p className="text-purple-200/70 text-sm leading-relaxed mb-6">
                Save custom quizzes, monitor student integrity live, generate class reports, and
                export scores to Excel/CSV.
              </p>

              <ul className="space-y-2.5 text-xs font-semibold text-purple-100/90 mb-8">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Permanent quiz & student report storage</span>
                </li>
                <li className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>Live tab-switch, window-blur & copy anti-cheat monitor</span>
                </li>
                <li className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>1-click CSV score & integrity report export</span>
                </li>
              </ul>
            </div>

            <button
              onClick={onSelectTeacher}
              className="w-full py-4 px-6 rounded-2xl bg-gradient-to-b from-[#9333EA] to-[#6B21A8] hover:brightness-110 border-b-[5px] border-[#3B0764] active:border-b-0 active:translate-y-1 text-white font-black text-sm tracking-wide flex items-center justify-center gap-2 shadow-xl shadow-purple-900/50 transition-all cursor-pointer"
            >
              <span>
                {teacherAuthenticated ? 'Enter Teacher Studio' : 'Educator Sign In'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="group relative rounded-3xl bg-gradient-to-b from-[#331347] to-[#1E0B2E] border-2 border-fuchsia-500/35 p-7 sm:p-8 shadow-2xl hover:border-fuchsia-400 transition-all flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className="w-14 h-14 rounded-2xl bg-fuchsia-500/20 border-2 border-fuchsia-400/40 flex items-center justify-center text-fuchsia-200 shadow-inner">
                  <Users className="w-7 h-7" />
                </div>
                {activeRoomPin ? (
                  <span className="px-3.5 py-1 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 animate-pulse">
                    Live Room: {activeRoomPin}
                  </span>
                ) : (
                  <span className="px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-fuchsia-500/20 text-fuchsia-200 border border-fuchsia-400/30">
                    Player Arena
                  </span>
                )}
              </div>

              <h2 className="text-2xl font-black text-white mb-2">Student Portal</h2>
              <p className="text-purple-200/70 text-sm leading-relaxed mb-6">
                Enter the 6-digit Game PIN from any phone, tablet, or browser tab. Protected by
                active focus-monitoring and answer-key isolation.
              </p>

              <ul className="space-y-2.5 text-xs font-semibold text-purple-100/90 mb-8">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-fuchsia-400 shrink-0" />
                  <span>Zero answer key leakage before reveal</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-fuchsia-400 shrink-0" />
                  <span>Speed + Streak fire multipliers & live rank climbs</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-fuchsia-400 shrink-0" />
                  <span>Custom avatars & arcade reaction cards</span>
                </li>
              </ul>
            </div>

            <button
              onClick={onSelectStudent}
              className="w-full py-4 px-6 rounded-2xl bg-gradient-to-b from-[#EC4899] to-[#BE185D] hover:brightness-110 border-b-[5px] border-[#831843] active:border-b-0 active:translate-y-1 text-white font-black text-sm tracking-wide flex items-center justify-center gap-2 shadow-xl shadow-pink-900/50 transition-all cursor-pointer"
            >
              <span>Join with Game PIN</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. TEACHER AUTHENTICATION GATE (Educator Account Only)
// ============================================================================

function TeacherLoginGate({
  supabase,
  sbStatus,
  onSuccess,
  onBack
}: {
  supabase: any;
  sbStatus: string;
  onSuccess: (email: string) => void;
  onBack: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!supabase || sbStatus !== 'connected') {
      setError('Educator authentication requires your cloud backend to be connected.');
      return;
    }

    setLoading(true);
    try {
      const { data, error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password
      });
      if (signInErr) {
        setError(signInErr.message);
      } else {
        onSuccess(data?.user?.email || email.trim());
      }
    } catch (err: any) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full rounded-3xl bg-[#22103B] border-2 border-purple-500/35 p-7 sm:p-8 shadow-2xl">
        <button
          onClick={onBack}
          className="text-xs font-bold text-purple-300/75 hover:text-white mb-6 inline-flex items-center gap-1 cursor-pointer"
        >
          ← Back to Arena Gate
        </button>

        <div className="w-12 h-12 rounded-2xl bg-violet-500/20 border-2 border-violet-400/40 flex items-center justify-center text-violet-200 mb-5">
          <Shield className="w-6 h-6" />
        </div>

        <h2 className="text-2xl font-black text-white mb-1">Educator Sign In</h2>
        <p className="text-purple-200/70 text-sm mb-6">
          Sign in with your verified Educator account to manage quizzes, view saved reports,
          and monitor live integrity.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-purple-300 mb-1.5">
              Educator Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-[#130624] border-2 border-purple-500/30 text-white text-sm focus:outline-none focus:border-fuchsia-400"
              placeholder="teacher@school.edu"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-purple-300 mb-1.5">
              Account Password
            </label>
            <div className="relative">
              <input
                type={showSecret ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-[#130624] border-2 border-purple-500/30 text-white text-sm font-mono focus:outline-none focus:border-fuchsia-400 pr-11"
                placeholder="Enter password..."
              />
              <button
                type="button"
                onClick={() => setShowSecret(!showSecret)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-purple-300/70 hover:text-white cursor-pointer"
              >
                {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-b from-[#9333EA] to-[#6B21A8] hover:brightness-110 border-b-[5px] border-[#3B0764] active:border-b-0 active:translate-y-1 text-white font-black text-sm shadow-lg transition-all cursor-pointer"
          >
            {loading ? 'Signing In...' : 'Sign In to Educator Studio'}
          </button>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// 3. TEACHER PORTAL (QUIZZES, CREATOR, LIVE HOST + ANTI-CHEAT, SAVED REPORTS)
// ============================================================================

function TeacherPortal({
  educatorEmail,
  quizzes,
  setQuizzes,
  savedReports,
  setSavedReports,
  supabase,
  sbStatus,
  teacherTab,
  setTeacherTab,
  editingQuiz,
  setEditingQuiz,
  hostSession,
  onLaunchQuiz,
  onRegeneratePin,
  onAddBots,
  onStartOrNext,
  onRevealResults,
  onEndSession,
  onCloseRoom,
  onLogout,
  onSwitchToStudentPreview,
  showToast
}: {
  educatorEmail: string;
  quizzes: Quiz[];
  setQuizzes: React.Dispatch<React.SetStateAction<Quiz[]>>;
  savedReports: SavedSessionReport[];
  setSavedReports: React.Dispatch<React.SetStateAction<SavedSessionReport[]>>;
  supabase: any;
  sbStatus: string;
  teacherTab: TeacherTab;
  setTeacherTab: React.Dispatch<React.SetStateAction<TeacherTab>>;
  editingQuiz: Quiz | null;
  setEditingQuiz: React.Dispatch<React.SetStateAction<Quiz | null>>;
  hostSession: LiveHostSession | null;
  onLaunchQuiz: (quiz: Quiz) => void;
  onRegeneratePin: () => void;
  onAddBots: () => void;
  onStartOrNext: () => void;
  onRevealResults: () => void;
  onEndSession: () => void;
  onCloseRoom: () => void;
  onLogout: () => void;
  onSwitchToStudentPreview: () => void;
  showToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}) {
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  const handleCreateNewQuiz = () => {
    soundEngine.click();
    setEditingQuiz({
      id: generateId('quiz'),
      title: 'Untitled Interactive Quiz',
      subject: 'General Knowledge',
      description: 'Custom classroom challenge.',
      createdAt: new Date().toISOString().split('T')[0],
      questions: [
        {
          id: generateId('q'),
          text: 'What is the speed of light in a vacuum (approx.)?',
          options: ['300,000 km/s', '150,000 km/s', '3,000 km/s', '30,000 km/s'],
          correctIndex: 0,
          timeLimit: 20,
          points: 1000
        }
      ]
    });
    setTeacherTab('editor');
  };

  const handleSaveQuiz = async (quizToSave: Quiz) => {
    soundEngine.click();
    setQuizzes((prev) => {
      const exists = prev.some((q) => q.id === quizToSave.id);
      if (exists) {
        return prev.map((q) => (q.id === quizToSave.id ? quizToSave : q));
      }
      return [quizToSave, ...prev];
    });

    if (supabase && sbStatus === 'connected') {
      const { error } = await supabase.from('quizzes').upsert({
        id: quizToSave.id,
        title: quizToSave.title,
        subject: quizToSave.subject,
        description: quizToSave.description,
        questions: quizToSave.questions
      });
      if (error) {
        showToast(`Saved locally (cloud sync warning: ${error.message})`, 'error');
      } else {
        showToast(`Quiz "${quizToSave.title}" saved permanently!`, 'success');
      }
    } else {
      showToast(`Quiz "${quizToSave.title}" saved permanently!`, 'success');
    }

    setEditingQuiz(null);
    setTeacherTab('dashboard');
  };

  const handleDeleteQuiz = async (quizId: string) => {
    soundEngine.click();
    setQuizzes((prev) => prev.filter((q) => q.id !== quizId));
    if (supabase && sbStatus === 'connected') {
      await supabase.from('quizzes').delete().eq('id', quizId);
    }
    showToast('Quiz deleted.', 'info');
  };

  const handleDeleteReport = async (reportId: string) => {
    soundEngine.click();
    setSavedReports((prev) => prev.filter((r) => r.id !== reportId));
    if (selectedReportId === reportId) setSelectedReportId(null);
    if (supabase && sbStatus === 'connected') {
      await supabase.from('session_reports').delete().eq('id', reportId);
    }
    showToast('Session report deleted.', 'info');
  };

  const activeReport =
    savedReports.find((r) => r.id === selectedReportId) || savedReports[0] || null;

  return (
    <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex-1">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-8 border-b-2 border-purple-500/20">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-400 mb-1">
            <FolderCheck className="w-3.5 h-3.5" />
            <span>{educatorEmail || 'Authenticated Educator Workspace'} • Auto-Saved</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">Teacher Control Center</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              soundEngine.click();
              setTeacherTab('dashboard');
            }}
            className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold border-b-[3px] transition-all cursor-pointer active:translate-y-0.5 active:border-b-0 ${
              teacherTab === 'dashboard'
                ? 'bg-violet-600 border-violet-900 text-white shadow-md'
                : 'bg-[#251142] border-[#130624] text-purple-200 hover:bg-[#311757]'
            }`}
          >
            My Quizzes ({quizzes.length})
          </button>

          <button
            onClick={handleCreateNewQuiz}
            className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold border-b-[3px] flex items-center gap-1.5 transition-all cursor-pointer active:translate-y-0.5 active:border-b-0 ${
              teacherTab === 'editor'
                ? 'bg-fuchsia-600 border-fuchsia-950 text-white shadow-md'
                : 'bg-[#251142] border-[#130624] text-purple-200 hover:bg-[#311757]'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Quiz</span>
          </button>

          <button
            onClick={() => {
              soundEngine.click();
              setTeacherTab('reports');
            }}
            className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold border-b-[3px] flex items-center gap-1.5 transition-all cursor-pointer active:translate-y-0.5 active:border-b-0 ${
              teacherTab === 'reports'
                ? 'bg-amber-500 border-amber-800 text-slate-950 shadow-md'
                : 'bg-[#251142] border-[#130624] text-amber-300 hover:bg-[#311757]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Saved Reports ({savedReports.length})</span>
          </button>

          {hostSession && (
            <button
              onClick={() => {
                soundEngine.click();
                setTeacherTab('live_host');
              }}
              className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold border-b-[3px] flex items-center gap-1.5 transition-all cursor-pointer ${
                teacherTab === 'live_host'
                  ? 'bg-emerald-600 border-emerald-950 text-white shadow-md'
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 animate-pulse'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Live Room ({hostSession.pin})</span>
            </button>
          )}

          <button
            onClick={onLogout}
            className="px-4 py-2.5 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-b-[3px] border-rose-950/60 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* TAB 1: SAVED QUIZZES */}
      {teacherTab === 'dashboard' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {quizzes.map((quiz, qCardIdx) => {
            const bannerGradients = [
              'from-[#7E22CE] via-[#C026D3] to-[#F59E0B]',
              'from-[#0284C7] via-[#4F46E5] to-[#9333EA]',
              'from-[#059669] via-[#0D9488] to-[#2563EB]'
            ];
            const banner = bannerGradients[qCardIdx % bannerGradients.length];
            return (
              <div
                key={quiz.id}
                className="rounded-3xl bg-[#22103B] border-2 border-purple-500/25 hover:border-fuchsia-400/60 overflow-hidden flex flex-col justify-between transition-all shadow-xl group"
              >
                <div>
                  <div
                    className={`h-24 bg-gradient-to-r ${banner} p-4 flex items-start justify-between relative overflow-hidden`}
                  >
                    <span className="px-3 py-1 rounded-full bg-black/35 backdrop-blur-sm text-white text-[11px] font-black uppercase tracking-wider border border-white/20">
                      {quiz.subject}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-sm text-white text-xs font-extrabold">
                      {quiz.questions.length} Qs
                    </span>
                  </div>
                  <div className="p-5">
                    <h3 className="text-lg font-black text-white mb-1.5 group-hover:text-amber-300 transition-colors">
                      {quiz.title}
                    </h3>
                    <p className="text-xs text-purple-200/70 line-clamp-2">{quiz.description}</p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-purple-500/15 flex items-center gap-2">
                  <button
                    onClick={() => onLaunchQuiz(quiz)}
                    className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] hover:brightness-110 border-b-[4px] border-[#065F46] active:border-b-0 active:translate-y-0.5 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Host Live</span>
                  </button>

                  <button
                    onClick={() => {
                      soundEngine.click();
                      setEditingQuiz(JSON.parse(JSON.stringify(quiz)));
                      setTeacherTab('editor');
                    }}
                    className="p-3 rounded-2xl bg-[#2F1750] hover:bg-[#3C1E66] border-b-[3px] border-[#180A2B] text-purple-200 cursor-pointer"
                    title="Edit Quiz"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  {quizzes.length > 1 && (
                    <button
                      onClick={() => handleDeleteQuiz(quiz.id)}
                      className="p-3 rounded-2xl bg-[#2F1750] hover:bg-rose-900/60 border-b-[3px] border-[#180A2B] text-purple-300 hover:text-rose-200 cursor-pointer"
                      title="Delete Quiz"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: QUIZ CREATOR / EDITOR */}
      {teacherTab === 'editor' && editingQuiz && (
        <QuizEditor
          quiz={editingQuiz}
          onSave={handleSaveQuiz}
          onCancel={() => {
            soundEngine.click();
            setEditingQuiz(null);
            setTeacherTab('dashboard');
          }}
        />
      )}

      {/* TAB 3: LIVE HOST ARENA */}
      {teacherTab === 'live_host' && hostSession && (
        <LiveHostRoom
          session={hostSession}
          sbStatus={sbStatus}
          onRegeneratePin={onRegeneratePin}
          onAddBots={onAddBots}
          onStartOrNext={onStartOrNext}
          onRevealResults={onRevealResults}
          onEndSession={onEndSession}
          onCloseRoom={onCloseRoom}
          onSwitchToStudentPreview={onSwitchToStudentPreview}
          showToast={showToast}
        />
      )}

      {/* TAB 4: SAVED RESULTS, REPORTS, ANTI-CHEAT LOGS & CSV EXPORT */}
      {teacherTab === 'reports' && (
        <div className="space-y-6">
          {savedReports.length === 0 ? (
            <div className="rounded-3xl bg-[#22103B] border-2 border-dashed border-purple-500/30 p-12 text-center space-y-3">
              <BarChart3 className="w-12 h-12 text-amber-400 mx-auto" />
              <h3 className="text-xl font-black text-white">No Saved Session Reports Yet</h3>
              <p className="text-sm text-purple-200/75 max-w-md mx-auto">
                Host a live quiz and click <strong>End Game</strong> when finished. Student
                scores, accuracy stats, and anti-cheat logs will automatically appear here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Sidebar: Saved Sessions List */}
              <div className="space-y-3">
                <h2 className="text-sm font-black uppercase tracking-wider text-purple-300 px-1">
                  Completed Sessions ({savedReports.length})
                </h2>
                {savedReports.map((rep) => {
                  const isSelected = activeReport?.id === rep.id;
                  return (
                    <div
                      key={rep.id}
                      onClick={() => {
                        soundEngine.click();
                        setSelectedReportId(rep.id);
                      }}
                      className={`p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#2E1650] border-amber-400 shadow-lg'
                          : 'bg-[#22103B] border-purple-500/25 hover:border-purple-400/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h3 className="font-black text-white text-sm">{rep.quizTitle}</h3>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteReport(rep.id);
                          }}
                          className="text-purple-400 hover:text-rose-400 p-1"
                          title="Delete Report"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-purple-300/70 mb-3">
                        PIN <span className="font-mono font-bold text-white">{rep.pin}</span> •{' '}
                        {rep.playedAt}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
                        <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-200">
                          {rep.students.length} Students
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                          {rep.avgAccuracy}% Avg
                        </span>
                        {rep.totalCheatFlags > 0 ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40">
                            ⚠️ {rep.totalCheatFlags} Flags
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300">
                            ✓ Clean
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Right Panel: Detailed Student Scores, Integrity Audit & CSV Export */}
              {activeReport && (
                <div className="lg:col-span-2 rounded-3xl bg-[#22103B] border-2 border-purple-500/25 p-6 sm:p-8 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-purple-500/20">
                    <div>
                      <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                        Official Session Report • PIN {activeReport.pin}
                      </span>
                      <h2 className="text-2xl font-black text-white mt-0.5">
                        {activeReport.quizTitle}
                      </h2>
                      <p className="text-xs text-purple-300/75 mt-1">{activeReport.playedAt}</p>
                    </div>

                    <button
                      onClick={() => {
                        soundEngine.click();
                        exportReportToCSV(activeReport);
                        showToast('Exported student scores & integrity log to CSV!', 'success');
                      }}
                      className="px-5 py-3 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] hover:brightness-110 border-b-[4px] border-[#065F46] active:border-b-0 active:translate-y-0.5 text-white font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg cursor-pointer shrink-0"
                    >
                      <Download className="w-4 h-4" />
                      <span>Export Scores (CSV)</span>
                    </button>
                  </div>

                  {/* Summary KPI Cards */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-4 rounded-2xl bg-[#170A29] border border-purple-500/20">
                      <p className="text-[11px] font-bold uppercase text-purple-300/70">
                        Participants
                      </p>
                      <p className="text-2xl font-black text-white mt-1">
                        {activeReport.students.length}
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#170A29] border border-purple-500/20">
                      <p className="text-[11px] font-bold uppercase text-purple-300/70">
                        Class Accuracy
                      </p>
                      <p className="text-2xl font-black text-emerald-400 mt-1">
                        {activeReport.avgAccuracy}%
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#170A29] border border-purple-500/20">
                      <p className="text-[11px] font-bold uppercase text-purple-300/70">
                        Anti-Cheat Alerts
                      </p>
                      <p
                        className={`text-2xl font-black mt-1 ${
                          activeReport.totalCheatFlags > 0 ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {activeReport.totalCheatFlags}
                      </p>
                    </div>
                  </div>

                  {/* Student Results & Integrity Table */}
                  <div className="overflow-x-auto rounded-2xl border border-purple-500/20">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#150826] text-[11px] font-black uppercase tracking-wider text-purple-300 border-b border-purple-500/20">
                          <th className="py-3 px-4">Rank</th>
                          <th className="py-3 px-4">Student</th>
                          <th className="py-3 px-4">Score</th>
                          <th className="py-3 px-4">Correct</th>
                          <th className="py-3 px-4">Integrity Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-purple-500/15 text-xs">
                        {[...activeReport.students]
                          .sort((a, b) => b.score - a.score)
                          .map((st, idx) => (
                            <tr key={st.id} className="hover:bg-purple-500/5">
                              <td className="py-3 px-4 font-black text-amber-300">#{idx + 1}</td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2">
                                  <span className="text-lg">{st.avatar.emoji}</span>
                                  <div>
                                    <p className="font-bold text-white">{st.nickname}</p>
                                    {st.cheatLogs && st.cheatLogs.length > 0 && (
                                      <p className="text-[10px] text-rose-300 mt-0.5">
                                        {st.cheatLogs
                                          .map((l) => `Q${l.questionNumber}: ${l.label}`)
                                          .join(' • ')}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-4 font-mono font-black text-fuchsia-300">
                                {st.score.toLocaleString()}
                              </td>
                              <td className="py-3 px-4 font-bold text-purple-100">
                                {st.correctCount || 0} / {activeReport.totalQuestions}
                              </td>
                              <td className="py-3 px-4">
                                {st.cheatCount > 0 ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 font-black text-[10px]">
                                    <ShieldAlert className="w-3 h-3" />
                                    {st.cheatCount} Flag{st.cheatCount > 1 ? 's' : ''}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 font-bold text-[10px]">
                                    ✓ Verified Clean
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// QUIZ CREATOR & EDITOR COMPONENT
// ============================================================================

function QuizEditor({
  quiz,
  onSave,
  onCancel
}: {
  quiz: Quiz;
  onSave: (q: Quiz) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<Quiz>(quiz);

  const updateQuestion = (qIdx: number, field: keyof Question, value: any) => {
    const updated = draft.questions.map((q, idx) =>
      idx === qIdx ? { ...q, [field]: value } : q
    );
    setDraft({ ...draft, questions: updated });
  };

  const updateOption = (qIdx: number, optIdx: number, value: string) => {
    const updated = draft.questions.map((q, idx) => {
      if (idx !== qIdx) return q;
      const newOpts = [...q.options];
      newOpts[optIdx] = value;
      return { ...q, options: newOpts };
    });
    setDraft({ ...draft, questions: updated });
  };

  const addQuestion = () => {
    soundEngine.click();
    setDraft({
      ...draft,
      questions: [
        ...draft.questions,
        {
          id: generateId('q'),
          text: '',
          options: ['', '', '', ''],
          correctIndex: 0,
          timeLimit: 20,
          points: 1000
        }
      ]
    });
  };

  const removeQuestion = (qIdx: number) => {
    if (draft.questions.length <= 1) return;
    soundEngine.click();
    setDraft({
      ...draft,
      questions: draft.questions.filter((_, idx) => idx !== qIdx)
    });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
  };

  return (
    <form onSubmit={handleFormSubmit} className="space-y-6 max-w-4xl mx-auto">
      <div className="rounded-3xl bg-[#22103B] border-2 border-purple-500/25 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-white">Quiz Studio Settings</h2>
          <span className="text-xs font-bold text-amber-300 bg-amber-400/15 px-3 py-1 rounded-full border border-amber-400/30">
            Auto-saved to your library
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-purple-300 mb-1.5">
              Quiz Title
            </label>
            <input
              type="text"
              required
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#130624] border-2 border-purple-500/30 text-white text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-purple-300 mb-1.5">
              Subject / Tag
            </label>
            <input
              type="text"
              required
              value={draft.subject}
              onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#130624] border-2 border-purple-500/30 text-white text-sm"
            />
          </div>
        </div>
      </div>

      <div className="space-y-5">
        {draft.questions.map((q, qIdx) => (
          <div
            key={q.id}
            className="rounded-3xl bg-[#22103B] border-2 border-purple-500/25 p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-black text-amber-300">
                Question {qIdx + 1} of {draft.questions.length}
              </span>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs text-purple-200">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <select
                    value={q.timeLimit}
                    onChange={(e) => updateQuestion(qIdx, 'timeLimit', Number(e.target.value))}
                    className="bg-[#130624] border border-purple-500/30 rounded-xl px-2.5 py-1 text-xs font-bold"
                  >
                    <option value={10}>10 sec</option>
                    <option value={15}>15 sec</option>
                    <option value={20}>20 sec</option>
                    <option value={30}>30 sec</option>
                    <option value={45}>45 sec</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-purple-200">
                  <Award className="w-3.5 h-3.5 text-emerald-400" />
                  <select
                    value={q.points}
                    onChange={(e) => updateQuestion(qIdx, 'points', Number(e.target.value))}
                    className="bg-[#130624] border border-purple-500/30 rounded-xl px-2.5 py-1 text-xs font-bold"
                  >
                    <option value={500}>500 pts</option>
                    <option value={1000}>1000 pts</option>
                    <option value={2000}>2000 pts (Double)</option>
                  </select>
                </div>

                {draft.questions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeQuestion(qIdx)}
                    className="p-1.5 rounded-xl bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <input
              type="text"
              required
              placeholder="Enter question prompt..."
              value={q.text}
              onChange={(e) => updateQuestion(qIdx, 'text', e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-[#130624] border-2 border-purple-500/30 text-white text-sm font-semibold"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {q.options.map((opt, optIdx) => {
                const isCorrect = q.correctIndex === optIdx;
                return (
                  <div
                    key={optIdx}
                    className={`flex items-center gap-2.5 p-3 rounded-2xl border-2 transition-all ${
                      isCorrect
                        ? 'bg-emerald-950/50 border-emerald-400'
                        : 'bg-[#130624] border-purple-500/25'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => updateQuestion(qIdx, 'correctIndex', optIdx)}
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                        isCorrect
                          ? 'bg-emerald-500 text-white shadow-md'
                          : 'bg-[#251142] text-purple-300 hover:text-white'
                      }`}
                      title="Mark as correct answer"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <input
                      type="text"
                      required
                      placeholder={`Option ${OPTION_STYLES[optIdx].label}`}
                      value={opt}
                      onChange={(e) => updateOption(qIdx, optIdx, e.target.value)}
                      className="flex-1 bg-transparent text-sm text-white font-medium focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={addQuestion}
          className="px-4 py-3 rounded-2xl bg-[#251142] hover:bg-[#311757] text-purple-200 border-b-[3px] border-[#130624] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Another Question</span>
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-3 rounded-2xl bg-[#251142] text-purple-300 text-xs font-extrabold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-6 py-3 rounded-2xl bg-gradient-to-b from-[#9333EA] to-[#6B21A8] border-b-[4px] border-[#3B0764] text-white text-xs font-black uppercase tracking-wider shadow-lg cursor-pointer"
          >
            Save Quiz
          </button>
        </div>
      </div>
    </form>
  );
}

// ============================================================================
// LIVE HOST CONTROL ROOM (TEACHER VIEW + ANTI-CHEAT + CSV EXPORT)
// ============================================================================

function LiveHostRoom({
  session,
  sbStatus,
  onRegeneratePin,
  onAddBots,
  onStartOrNext,
  onRevealResults,
  onEndSession,
  onCloseRoom,
  onSwitchToStudentPreview,
  showToast
}: {
  session: LiveHostSession;
  sbStatus: string;
  onRegeneratePin: () => void;
  onAddBots: () => void;
  onStartOrNext: () => void;
  onRevealResults: () => void;
  onEndSession: () => void;
  onCloseRoom: () => void;
  onSwitchToStudentPreview: () => void;
  showToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}) {
  const [copied, setCopied] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const currentQ = session.questions[session.currentQuestionIndex];
  const sortedStudents = useMemo(
    () => [...session.students].sort((a, b) => b.score - a.score),
    [session.students]
  );

  const totalCheatAlerts = useMemo(
    () => session.students.reduce((acc, s) => acc + (s.cheatCount || 0), 0),
    [session.students]
  );

  useEffect(() => {
    if (session.phase !== 'question' || !currentQ) return;
    const updateTimer = () => {
      const startedAt = session.questionStartedAt || Date.now();
      const elapsed = (Date.now() - startedAt) / 1000;
      setSecondsLeft(Math.max(0, Math.ceil(currentQ.timeLimit - elapsed)));
    };
    updateTimer();
    const timer = setInterval(updateTimer, 250);
    return () => clearInterval(timer);
  }, [session.phase, session.questionStartedAt, currentQ]);

  const copyPin = async () => {
    soundEngine.click();
    const ok = await copyTextToClipboard(session.pin);
    setCopied(true);
    showToast(
      ok ? `Copied PIN ${session.pin} to clipboard!` : `Room PIN: ${session.pin}`,
      'success'
    );
    setTimeout(() => setCopied(false), 2000);
  };

  const answeredCount = session.students.filter(
    (s) => s.currentAnswer !== null && s.currentAnswer !== undefined
  ).length;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-[#281247] via-[#341659] to-[#230F3E] border-2 border-purple-400/35 p-6 shadow-2xl flex flex-col lg:flex-row items-center justify-between gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
              Live Arena • {session.quizTitle}
            </span>
            <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
              Anti-Cheat Guard Active
            </span>
            {totalCheatAlerts > 0 && (
              <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-rose-500/25 text-rose-200 border border-rose-500/50 animate-pulse">
                ⚠️ {totalCheatAlerts} Integrity Alert{totalCheatAlerts > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <div className="flex items-center gap-4 mt-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-purple-300/75">
                Game Room PIN
              </p>
              <div className="flex items-center gap-2.5">
                <span className="text-4xl sm:text-5xl font-black font-mono tracking-widest text-white">
                  {session.pin}
                </span>
                <button
                  onClick={copyPin}
                  className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border-b-[3px] border-black/30 text-white transition-all cursor-pointer"
                  title="Copy PIN"
                >
                  {copied ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />}
                </button>
                {session.phase === 'lobby' && (
                  <button
                    onClick={onRegeneratePin}
                    className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border-b-[3px] border-black/30 text-amber-300 transition-all cursor-pointer"
                    title="Generate New 6-Digit Room PIN"
                  >
                    <RefreshCw className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {session.phase === 'lobby' && (
            <>
              <button
                onClick={onAddBots}
                className="px-4 py-3 rounded-2xl bg-indigo-500/25 hover:bg-indigo-500/35 text-indigo-100 border-b-[3px] border-indigo-950 text-xs font-extrabold flex items-center gap-2 cursor-pointer"
              >
                <Bot className="w-4 h-4 text-amber-300" />
                <span>Simulate Bot Students</span>
              </button>

              <button
                onClick={onSwitchToStudentPreview}
                className="px-4 py-3 rounded-2xl bg-fuchsia-500/25 hover:bg-fuchsia-500/35 text-fuchsia-100 border-b-[3px] border-fuchsia-950 text-xs font-extrabold flex items-center gap-2 cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>Join as Student (Same Tab)</span>
              </button>

              <button
                onClick={onStartOrNext}
                disabled={session.students.length === 0}
                className={`px-6 py-3 rounded-2xl font-black text-sm flex items-center gap-2 shadow-lg transition-all ${
                  session.students.length === 0
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-gradient-to-b from-[#34D399] to-[#059669] border-b-[5px] border-[#065F46] active:border-b-0 active:translate-y-1 text-slate-950 cursor-pointer'
                }`}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Game ({session.students.length} Ready)</span>
              </button>
            </>
          )}

          {session.phase === 'question' && (
            <button
              onClick={onRevealResults}
              className="px-5 py-3 rounded-2xl bg-gradient-to-b from-[#FBBF24] to-[#D97706] border-b-[4px] border-[#92400E] text-slate-950 font-black text-xs flex items-center gap-2 shadow-lg cursor-pointer"
            >
              <span>End Timer & Reveal Answers</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}

          {session.phase === 'question_results' && (
            <button
              onClick={onStartOrNext}
              className="px-6 py-3 rounded-2xl bg-gradient-to-b from-[#A855F7] to-[#7E22CE] border-b-[4px] border-[#4C1D95] text-white font-black text-sm flex items-center gap-2 shadow-lg cursor-pointer"
            >
              <span>
                {session.currentQuestionIndex + 1 < session.questions.length
                  ? 'Next Question'
                  : 'View Final Podium & Save Report'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {session.phase !== 'ended' ? (
            <button
              onClick={onEndSession}
              className="px-4 py-3 rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border-b-[3px] border-rose-950 text-xs font-extrabold cursor-pointer"
            >
              End & Save Report
            </button>
          ) : (
            <>
              <button
                onClick={() => {
                  soundEngine.click();
                  exportReportToCSV({
                    quizTitle: session.quizTitle,
                    pin: session.pin,
                    totalQuestions: session.questions.length,
                    students: session.students
                  });
                  showToast('Exported CSV score & integrity report!', 'success');
                }}
                className="px-5 py-3 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] border-b-[4px] border-[#065F46] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>

              <button
                onClick={onCloseRoom}
                className="px-5 py-3 rounded-2xl bg-[#2F1750] hover:bg-[#3C1E66] border-b-[3px] border-[#130624] text-white text-xs font-extrabold cursor-pointer"
              >
                View Saved Reports →
              </button>
            </>
          )}
        </div>
      </div>

      {session.phase === 'lobby' && (
        <div className="rounded-3xl bg-[#22103B] border-2 border-purple-500/25 p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-black text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-fuchsia-400" />
              <span>Joined Players ({session.students.length})</span>
            </h3>
            <span className="text-xs font-semibold text-purple-200/75">
              {sbStatus === 'connected'
                ? `Players on any device can join with PIN ${session.pin}`
                : `Share PIN ${session.pin} in another tab or simulate bots`}
            </span>
          </div>

          {session.students.length === 0 ? (
            <div className="py-12 text-center border-2 border-dashed border-purple-500/30 rounded-3xl bg-[#170A29]/60">
              <p className="text-purple-200/80 text-sm mb-4">
                Waiting for players to enter Game PIN{' '}
                <strong className="text-amber-300 font-mono text-base">{session.pin}</strong>!
              </p>
              <button
                onClick={onAddBots}
                className="px-5 py-3 rounded-2xl bg-gradient-to-b from-[#9333EA] to-[#6B21A8] border-b-[4px] border-[#3B0764] text-white text-xs font-black inline-flex items-center gap-2 cursor-pointer"
              >
                <Bot className="w-4 h-4 text-amber-300" />
                <span>Add 3 Bot Players Now</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
              {session.students.map((student) => (
                <div
                  key={student.id}
                  className="p-3.5 rounded-2xl bg-[#170A29] border-2 border-purple-500/25 flex items-center gap-3 shadow-md"
                >
                  <div
                    className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${student.avatar.color} flex items-center justify-center text-2xl shrink-0 shadow`}
                  >
                    {student.avatar.emoji}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-white truncate">{student.nickname}</p>
                    <p className="text-[10px] font-bold text-purple-300/70 uppercase">
                      {student.isBot ? 'Bot Player' : 'Live Player'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {(session.phase === 'question' || session.phase === 'question_results') && currentQ && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-3xl bg-[#22103B] border-2 border-purple-500/25 p-6 space-y-6">
            <div className="flex items-center justify-between">
              <span className="px-3.5 py-1 rounded-full bg-purple-500/20 text-purple-200 text-xs font-extrabold">
                Question {session.currentQuestionIndex + 1} / {session.questions.length}
              </span>

              <div className="flex items-center gap-4">
                <span className="text-xs font-bold text-purple-200">
                  Answers: <strong className="text-emerald-400">{answeredCount}</strong> /{' '}
                  {session.students.length}
                </span>
                {session.phase === 'question' && (
                  <span className="px-3.5 py-1 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-300 font-mono font-black text-sm flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    {secondsLeft}s
                  </span>
                )}
              </div>
            </div>

            <h3 className="text-xl sm:text-2xl font-black text-white leading-snug">
              {currentQ.text}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {currentQ.options.map((opt, idx) => {
                const count = session.students.filter((s) => s.currentAnswer === idx).length;
                const pct =
                  session.students.length > 0
                    ? Math.round((count / session.students.length) * 100)
                    : 0;
                const isCorrect = idx === currentQ.correctIndex;

                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-2xl border-2 relative overflow-hidden ${
                      isCorrect
                        ? 'bg-emerald-950/50 border-emerald-400'
                        : 'bg-[#170A29] border-purple-500/25'
                    }`}
                  >
                    <div
                      className={`absolute inset-y-0 left-0 opacity-20 transition-all ${
                        isCorrect ? 'bg-emerald-400' : 'bg-fuchsia-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-xl bg-[#2B1549] flex items-center justify-center text-xs font-black text-white">
                          {OPTION_STYLES[idx].shape}
                        </span>
                        <span className="text-sm font-bold text-white">{opt}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {isCorrect && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-emerald-500/25 text-emerald-300">
                            Correct
                          </span>
                        )}
                        <span className="text-xs font-mono font-extrabold text-purple-200">
                          {count} ({pct}%)
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl bg-[#22103B] border-2 border-purple-500/25 p-6">
            <h3 className="text-base font-black text-white flex items-center gap-2 mb-4">
              <Trophy className="w-5 h-5 text-amber-400" />
              <span>Live Leaderboard & Integrity</span>
            </h3>
            <div className="space-y-2.5">
              {sortedStudents.map((st, rank) => (
                <div
                  key={st.id}
                  className={`p-3 rounded-2xl border flex items-center justify-between ${
                    st.cheatCount > 0
                      ? 'bg-rose-950/35 border-rose-500/50'
                      : 'bg-[#170A29] border-purple-500/20'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 text-xs font-black text-amber-300">#{rank + 1}</span>
                    <span className="text-xl">{st.avatar.emoji}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-extrabold text-white truncate">{st.nickname}</p>
                        {st.cheatCount > 0 && (
                          <span
                            title={st.cheatLogs.map((l) => l.label).join(', ')}
                            className="px-1.5 py-0.5 rounded bg-rose-500/30 text-rose-200 text-[9px] font-black"
                          >
                            ⚠️ {st.cheatCount}
                          </span>
                        )}
                      </div>
                      {st.streak > 1 && (
                        <span className="text-[10px] font-bold text-amber-400 flex items-center gap-0.5">
                          <Flame className="w-3 h-3 fill-current" /> {st.streak}x streak
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="font-mono font-black text-sm text-fuchsia-300">
                    {st.score.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {session.phase === 'ended' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-3xl bg-[#22103B] border-2 border-amber-400/35 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <h3 className="text-xl font-black text-white flex items-center gap-2 mb-6">
                <Trophy className="w-6 h-6 text-amber-400" />
                <span>Wayground Champions Podium</span>
              </h3>

              {sortedStudents.length > 0 && (
                <div className="grid grid-cols-3 gap-3 items-end pt-6 pb-6 px-2 mb-6 border-b border-purple-500/20">
                  <div className="flex flex-col items-center">
                    {sortedStudents[1] ? (
                      <>
                        <span className="text-3xl mb-1">{sortedStudents[1].avatar.emoji}</span>
                        <p className="text-xs font-extrabold text-white truncate max-w-full mb-1">
                          {sortedStudents[1].nickname}
                        </p>
                        <p className="text-[11px] font-mono font-bold text-slate-300 mb-2">
                          {sortedStudents[1].score.toLocaleString()}
                        </p>
                        <div className="w-full h-24 rounded-t-2xl bg-gradient-to-b from-slate-300 to-slate-500 border-t-4 border-white/60 flex items-center justify-center font-black text-2xl text-slate-900 shadow-lg">
                          2
                        </div>
                      </>
                    ) : (
                      <div className="w-full h-16 rounded-t-2xl bg-purple-950/40" />
                    )}
                  </div>

                  <div className="flex flex-col items-center">
                    <span className="text-4xl mb-1 animate-bounce">
                      {sortedStudents[0].avatar.emoji}
                    </span>
                    <p className="text-sm font-black text-amber-300 truncate max-w-full mb-1">
                      👑 {sortedStudents[0].nickname}
                    </p>
                    <p className="text-xs font-mono font-black text-white mb-2">
                      {sortedStudents[0].score.toLocaleString()}
                    </p>
                    <div className="w-full h-32 rounded-t-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 border-t-4 border-yellow-100 flex items-center justify-center font-black text-3xl text-amber-950 shadow-xl shadow-amber-500/25">
                      1
                    </div>
                  </div>

                  <div className="flex flex-col items-center">
                    {sortedStudents[2] ? (
                      <>
                        <span className="text-3xl mb-1">{sortedStudents[2].avatar.emoji}</span>
                        <p className="text-xs font-extrabold text-white truncate max-w-full mb-1">
                          {sortedStudents[2].nickname}
                        </p>
                        <p className="text-[11px] font-mono font-bold text-orange-200 mb-2">
                          {sortedStudents[2].score.toLocaleString()}
                        </p>
                        <div className="w-full h-20 rounded-t-2xl bg-gradient-to-b from-orange-400 to-amber-800 border-t-4 border-orange-200/60 flex items-center justify-center font-black text-2xl text-orange-950 shadow-lg">
                          3
                        </div>
                      </>
                    ) : (
                      <div className="w-full h-12 rounded-t-2xl bg-purple-950/40" />
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              {sortedStudents.map((st, idx) => (
                <div
                  key={st.id}
                  className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                    st.cheatCount > 0
                      ? 'bg-rose-950/35 border-rose-500/50'
                      : idx === 0
                      ? 'bg-amber-500/15 border-amber-400/50'
                      : 'bg-[#170A29] border-purple-500/20'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-base font-black w-7 text-amber-300">
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                    </span>
                    <span className="text-xl">{st.avatar.emoji}</span>
                    <div>
                      <span className="font-bold text-white text-sm">{st.nickname}</span>
                      {st.cheatCount > 0 && (
                        <span className="ml-2 px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-200 text-[10px] font-black">
                          ⚠️ {st.cheatCount} Integrity Flag{st.cheatCount > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="font-mono font-black text-sm text-amber-300">
                    {st.score.toLocaleString()} pts
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl bg-[#22103B] border-2 border-purple-500/25 p-6 sm:p-8">
            <h3 className="text-xl font-black text-white flex items-center gap-2 mb-5">
              <BarChart3 className="w-6 h-6 text-emerald-400" />
              <span>Question Accuracy Breakdown</span>
            </h3>
            <div className="space-y-4">
              {session.questionStats.map((stat, idx) => {
                const acc =
                  stat.totalStudents > 0
                    ? Math.round((stat.correctCount / stat.totalStudents) * 100)
                    : 0;
                return (
                  <div
                    key={stat.questionId}
                    className="p-4 rounded-2xl bg-[#170A29] border border-purple-500/20 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-purple-100">
                        Q{idx + 1}: {stat.text}
                      </span>
                      <span className="font-mono font-black text-emerald-400 shrink-0 ml-2">
                        {acc}%
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-[#110620] overflow-hidden p-0.5">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 via-violet-500 to-emerald-400"
                        style={{ width: `${acc}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 4. STUDENT JOIN GATE (PIN + NICKNAME + AVATAR)
// ============================================================================

function StudentJoinGate({
  activeSession,
  onLookupRoomPin,
  onJoin,
  onBack
}: {
  activeSession: SanitizedSession | null;
  onLookupRoomPin: (pin: string) => Promise<SanitizedSession | null>;
  onJoin: (identity: StudentIdentity) => void;
  onBack: () => void;
}) {
  const [pinInput, setPinInput] = useState(activeSession?.pin || '');
  const [nickname, setNickname] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState<AvatarOption>(AVATARS[0]);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (activeSession?.pin && !pinInput) {
      setPinInput(activeSession.pin);
    }
  }, [activeSession?.pin, pinInput]);

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pinInput.trim();
    const cleanName = nickname.trim();

    if (!cleanName) {
      setError('Please enter a nickname to join.');
      return;
    }

    setJoining(true);
    setError('');
    const foundRoom = await onLookupRoomPin(cleanPin);
    setJoining(false);

    if (!foundRoom || foundRoom.pin !== cleanPin) {
      setError('Room PIN not found. Check the 6-digit PIN on your teacher’s screen.');
      return;
    }

    onJoin({
      id: generateId('stu'),
      pin: cleanPin,
      nickname: cleanName,
      avatar: selectedAvatar
    });
  };

  return (
    <div className="flex-1 flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full rounded-3xl bg-[#22103B] border-2 border-fuchsia-500/35 p-7 sm:p-8 shadow-2xl">
        <button
          onClick={onBack}
          className="text-xs font-bold text-purple-300/75 hover:text-white mb-6 inline-flex items-center gap-1 cursor-pointer"
        >
          ← Back to Arena Gate
        </button>

        <div className="flex items-center justify-between mb-5">
          <div className="w-12 h-12 rounded-2xl bg-fuchsia-500/20 border-2 border-fuchsia-400/40 flex items-center justify-center text-fuchsia-200">
            <Users className="w-6 h-6" />
          </div>
          <span className="text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-fuchsia-500/20 text-fuchsia-200 border border-fuchsia-400/30">
            Monitored Arena
          </span>
        </div>

        <h2 className="text-2xl font-black text-white mb-1">Join a Live Quiz</h2>
        <p className="text-purple-200/70 text-sm mb-6">
          Enter the 6-digit Game PIN from your teacher’s screen. Stay on this tab during the
          quiz!
        </p>

        {activeSession && (
          <div className="mb-5 p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-200">
              Live Room: <strong className="font-mono text-sm">{activeSession.pin}</strong>
            </span>
            <button
              type="button"
              onClick={() => setPinInput(activeSession.pin)}
              className="text-xs font-black text-emerald-300 underline cursor-pointer"
            >
              Use PIN
            </button>
          </div>
        )}

        <form onSubmit={handleJoinSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-purple-300 mb-1.5">
              6-Digit Game PIN
            </label>
            <input
              type="text"
              maxLength={6}
              required
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              className="w-full px-4 py-3.5 rounded-2xl bg-[#130624] border-2 border-purple-500/30 text-white text-center font-mono text-2xl font-black tracking-[0.35em] focus:outline-none focus:border-fuchsia-400"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-purple-300 mb-1.5">
              Your Full Name / Nickname
            </label>
            <input
              type="text"
              maxLength={22}
              required
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Enter your name..."
              className="w-full px-4 py-3 rounded-2xl bg-[#130624] border-2 border-purple-500/30 text-white text-sm font-bold focus:outline-none focus:border-fuchsia-400"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-purple-300 mb-2">
              Choose Avatar
            </label>
            <div className="grid grid-cols-4 gap-2">
              {AVATARS.map((av) => (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => {
                    soundEngine.click();
                    setSelectedAvatar(av);
                  }}
                  className={`p-2.5 rounded-2xl border-2 flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    selectedAvatar.id === av.id
                      ? 'bg-fuchsia-600/30 border-fuchsia-400 scale-105 shadow-md'
                      : 'bg-[#130624] border-purple-500/20 hover:border-purple-400/50'
                  }`}
                >
                  <span className="text-2xl">{av.emoji}</span>
                  <span className="text-[10px] font-bold text-purple-200 truncate w-full text-center">
                    {av.name.split(' ')[0]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={joining}
            className="w-full py-4 px-5 rounded-2xl bg-gradient-to-b from-[#EC4899] to-[#BE185D] hover:brightness-110 border-b-[5px] border-[#831843] active:border-b-0 active:translate-y-1 text-white font-black text-sm shadow-xl shadow-pink-900/40 transition-all cursor-pointer"
          >
            {joining ? 'Joining Arena...' : 'Enter Game Lobby →'}
          </button>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// 5. SANDBOXED STUDENT QUIZ PLAYER WITH ANTI-CHEAT DETECTION
// ============================================================================

function StudentPortal({
  studentIdentity,
  session,
  selectedOption,
  submittedAnswerForQ,
  onSelectAnswer,
  onReportCheatIncident,
  onChangeAvatar,
  onLeaveRoom
}: {
  studentIdentity: StudentIdentity | null;
  session: SanitizedSession | null;
  selectedOption: number | null;
  submittedAnswerForQ: number | null;
  onSelectAnswer: (idx: number) => void;
  onReportCheatIncident: (
    type: 'tab_switch' | 'window_blur' | 'copy_attempt' | 'context_menu',
    label: string
  ) => void;
  onChangeAvatar: (av: AvatarOption) => void;
  onLeaveRoom: () => void;
}) {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [cheatWarningBanner, setCheatWarningBanner] = useState<string | null>(null);
  const lastCheatTsRef = useRef<number>(0);

  const triggerAntiCheat = (
    type: 'tab_switch' | 'window_blur' | 'copy_attempt' | 'context_menu',
    label: string
  ) => {
    const now = Date.now();
    // Debounce duplicate blur+visibilitychange events firing within 1.5s
    if (now - lastCheatTsRef.current < 1500) return;
    lastCheatTsRef.current = now;

    soundEngine.alertBeep();
    setCheatWarningBanner(
      `Anti-Cheat Alert: "${label}" detected and reported to your teacher!`
    );
    onReportCheatIncident(type, label);
    setTimeout(() => setCheatWarningBanner(null), 5000);
  };

  // Active Anti-Cheat Listeners during live questions
  useEffect(() => {
    if (!session || !studentIdentity) return;
    if (session.phase !== 'question' && session.phase !== 'question_results') return;

    const handleVisibility = () => {
      if (document.hidden) {
        triggerAntiCheat('tab_switch', 'Switched Browser Tab / Minimized');
      }
    };

    const handleWindowBlur = () => {
      triggerAntiCheat('window_blur', 'Left Quiz Window Focus');
    };

    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      triggerAntiCheat('copy_attempt', 'Attempted to Copy Question Text');
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      triggerAntiCheat('context_menu', 'Right-Click / Inspect Attempt');
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('contextmenu', handleContextMenu);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [session?.phase, session?.pin, studentIdentity?.id]);

  if (!session || !studentIdentity || session.pin !== studentIdentity.pin) {
    return (
      <div className="flex-1 flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-3xl bg-[#22103B] border-2 border-purple-500/30 p-8 text-center space-y-4">
          <h2 className="text-xl font-black text-white">Session Disconnected</h2>
          <p className="text-sm text-purple-200/75">
            This room is no longer active or was closed by the teacher.
          </p>
          <button
            onClick={onLeaveRoom}
            className="px-6 py-3 rounded-2xl bg-gradient-to-b from-[#EC4899] to-[#BE185D] border-b-[4px] border-[#831843] text-white text-sm font-black cursor-pointer"
          >
            Join Another Room
          </button>
        </div>
      </div>
    );
  }

  const me = session.students.find((s) => s.id === studentIdentity.id) || {
    ...studentIdentity,
    score: 0,
    streak: 0,
    isBot: false,
    hasAnsweredCurrent: false,
    lastCorrect: null,
    lastPointsEarned: 0,
    cheatCount: 0
  };

  const sortedPlayers = [...session.students].sort((a, b) => b.score - a.score);
  const myRank = sortedPlayers.findIndex((s) => s.id === studentIdentity.id) + 1;
  const activeQ = session.activeQuestion;
  const hasAnsweredCurrent = submittedAnswerForQ === session.currentQuestionIndex;

  useEffect(() => {
    if (session.phase !== 'question' || !activeQ) return;
    const tick = () => {
      const startedAt = session.questionStartedAt || Date.now();
      const elapsed = (Date.now() - startedAt) / 1000;
      setSecondsLeft(Math.max(0, Math.ceil(activeQ.timeLimit - elapsed)));
    };
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [session.phase, session.questionStartedAt, activeQ]);

  return (
    <div className="max-w-4xl w-full mx-auto px-4 py-6 flex-1 flex flex-col select-none">
      {/* Anti-Cheat Warning Banner */}
      {cheatWarningBanner && (
        <div className="mb-4 p-4 rounded-2xl bg-rose-950/95 border-2 border-rose-500 text-rose-100 text-xs sm:text-sm font-black flex items-center gap-3 shadow-xl animate-pulse">
          <ShieldAlert className="w-6 h-6 text-rose-400 shrink-0" />
          <span>{cheatWarningBanner}</span>
        </div>
      )}

      <div className="rounded-3xl bg-[#22103B] border-2 border-purple-500/30 p-4 mb-6 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div
            className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${me.avatar.color} flex items-center justify-center text-2xl shadow-md`}
          >
            {me.avatar.emoji}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-black text-white text-base">{me.nickname}</span>
              <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#130624] text-purple-200 border border-purple-500/25">
                PIN {session.pin}
              </span>
              {me.cheatCount > 0 && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-200 border border-rose-500/40">
                  ⚠️ {me.cheatCount} Flag{me.cheatCount > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <p className="text-xs font-medium text-purple-300/75">{session.quizTitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-5">
          {me.streak > 0 && (
            <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-black animate-pulse">
              <Flame className="w-4 h-4 fill-current" />
              <span>{me.streak}x Streak</span>
            </div>
          )}

          <div className="text-right">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-purple-300/70">
              Score
            </p>
            <p className="font-mono font-black text-xl text-amber-300">
              {me.score.toLocaleString()}
            </p>
          </div>

          {myRank > 0 && (
            <div className="text-right pl-3.5 border-l-2 border-purple-500/25">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-purple-300/70">
                Rank
              </p>
              <p className="font-mono font-black text-xl text-fuchsia-300">#{myRank}</p>
            </div>
          )}
        </div>
      </div>

      {session.phase === 'lobby' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center rounded-3xl bg-[#22103B] border-2 border-purple-500/30 p-8 shadow-2xl">
          <div
            className={`w-24 h-24 rounded-3xl bg-gradient-to-br ${me.avatar.color} flex items-center justify-center text-5xl shadow-2xl mb-5 animate-bounce`}
          >
            {me.avatar.emoji}
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">
            You’re in, {me.nickname}!
          </h2>
          <p className="text-purple-200/75 text-sm max-w-md mb-8 font-medium">
            Get ready! Keep this browser tab active once the quiz starts ({session.students.length}{' '}
            players connected).
          </p>

          <div className="max-w-md w-full">
            <p className="text-xs font-extrabold uppercase tracking-wider text-purple-300 mb-3">
              Customize Avatar
            </p>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {AVATARS.map((av) => (
                <button
                  key={av.id}
                  onClick={() => onChangeAvatar(av)}
                  className={`p-2 rounded-2xl border-2 text-xl transition-all cursor-pointer ${
                    me.avatar.id === av.id
                      ? 'bg-fuchsia-600/35 border-fuchsia-400 scale-110 shadow-lg'
                      : 'bg-[#130624] border-purple-500/20 hover:border-purple-400/50'
                  }`}
                >
                  {av.emoji}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {session.phase === 'question' && activeQ && (
        <div className="flex-1 flex flex-col justify-between space-y-6">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="px-3 py-1 rounded-full bg-purple-500/20 text-purple-200">
                Question {session.currentQuestionIndex + 1} of {session.totalQuestions}
              </span>
              <span
                className={`font-mono text-base flex items-center gap-1.5 ${
                  secondsLeft <= 5 ? 'text-rose-400 animate-pulse' : 'text-amber-300'
                }`}
              >
                <Clock className="w-4 h-4" />
                {secondsLeft}s
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-[#110620] overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 via-amber-400 to-emerald-400 transition-all duration-300"
                style={{
                  width: `${Math.min(100, (secondsLeft / activeQ.timeLimit) * 100)}%`
                }}
              />
            </div>
          </div>

          <div className="rounded-3xl bg-[#22103B] border-2 border-purple-500/30 p-6 sm:p-10 text-center shadow-2xl">
            <h2 className="text-xl sm:text-3xl font-black text-white leading-snug">
              {activeQ.text}
            </h2>
          </div>

          {hasAnsweredCurrent ? (
            <div className="rounded-3xl bg-gradient-to-b from-[#2B1549] to-[#1A0B30] border-2 border-fuchsia-400/40 p-8 text-center space-y-2.5 shadow-xl">
              <div className="w-14 h-14 rounded-2xl bg-fuchsia-500/20 text-fuchsia-300 flex items-center justify-center mx-auto mb-2 animate-pulse">
                <Lock className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-black text-white">Answer Locked In!</h3>
              <p className="text-xs font-medium text-purple-200/75">
                Hang tight while classmates finish answering...
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {activeQ.options.map((opt, idx) => {
                const style = OPTION_STYLES[idx];
                return (
                  <button
                    key={idx}
                    onClick={() => onSelectAnswer(idx)}
                    className={`p-5 sm:p-6 rounded-2xl text-left text-white font-extrabold text-base sm:text-lg flex items-center gap-4 shadow-xl transition-all cursor-pointer ${style.bg}`}
                  >
                    <span
                      className={`w-11 h-11 rounded-xl flex items-center justify-center text-base font-black shrink-0 ${style.badge}`}
                    >
                      {style.shape}
                    </span>
                    <span className="leading-snug drop-shadow-sm">{opt}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {session.phase === 'question_results' && activeQ && (() => {
        const memePool = me.lastCorrect ? WAYGROUND_MEMES.correct : WAYGROUND_MEMES.wrong;
        const meme = memePool[(session.currentQuestionIndex + me.score) % memePool.length];
        return (
          <div className="flex-1 flex flex-col items-center justify-center text-center rounded-3xl bg-gradient-to-b from-[#291347] to-[#1A0B30] border-2 border-purple-500/35 p-8 space-y-6 shadow-2xl">
            <div className="w-24 h-24 rounded-3xl bg-white/10 border-2 border-white/20 flex items-center justify-center text-5xl shadow-xl animate-bounce">
              {meme.emoji}
            </div>

            {me.lastCorrect ? (
              <div className="space-y-2">
                <span className="inline-block px-3.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-black uppercase tracking-widest">
                  {meme.title}
                </span>
                <h2 className="text-3xl sm:text-4xl font-black text-white">
                  +{me.lastPointsEarned.toLocaleString()} PTS
                </h2>
                <p className="text-sm text-purple-200/80 font-medium">{meme.sub}</p>
              </div>
            ) : (
              <div className="space-y-2">
                <span className="inline-block px-3.5 py-1 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 text-xs font-black uppercase tracking-widest">
                  {selectedOption === null ? "TIME'S UP!" : meme.title}
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-white">{meme.sub}</h2>
                <div className="mt-3 inline-block px-4 py-2 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-sm text-purple-100">
                  Correct Answer:{' '}
                  <strong className="text-emerald-300 font-black">
                    {activeQ.correctIndex !== null ? activeQ.options[activeQ.correctIndex] : ''}
                  </strong>
                </div>
              </div>
            )}

            <div className="px-6 py-3.5 rounded-2xl bg-[#130624] border border-purple-500/30 text-xs font-bold text-purple-200 flex items-center gap-3">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>
                You are ranked <strong className="text-amber-300 text-sm">#{myRank}</strong> of{' '}
                {session.students.length} players
              </span>
            </div>
          </div>
        );
      })()}

      {session.phase === 'ended' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center rounded-3xl bg-gradient-to-b from-[#2B1549] to-[#1A0B30] border-2 border-amber-400/40 p-8 space-y-6 shadow-2xl">
          <div className="w-20 h-20 rounded-3xl bg-amber-400/20 border-2 border-amber-400 flex items-center justify-center text-4xl shadow-lg">
            🏆
          </div>
          <div>
            <p className="text-xs font-black uppercase tracking-widest text-amber-300 mb-1">
              Arena Complete
            </p>
            <h2 className="text-3xl sm:text-4xl font-black text-white">
              You Finished #{myRank}!
            </h2>
            <p className="text-lg font-mono font-black text-fuchsia-300 mt-1">
              Final Score: {me.score.toLocaleString()} pts
            </p>
          </div>

          <div className="w-full max-w-md space-y-2.5 text-left">
            {sortedPlayers.slice(0, 5).map((p, idx) => (
              <div
                key={p.id}
                className={`p-3.5 rounded-2xl border-2 flex items-center justify-between ${
                  p.id === me.id
                    ? 'bg-fuchsia-600/25 border-fuchsia-400 shadow-md'
                    : 'bg-[#130624] border-purple-500/20'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-black text-sm w-7 text-amber-300">
                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                  </span>
                  <span className="text-xl">{p.avatar.emoji}</span>
                  <span className="text-sm font-extrabold text-white">
                    {p.nickname} {p.id === me.id && '(You)'}
                  </span>
                </div>
                <span className="font-mono text-xs font-black text-amber-300">
                  {p.score.toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          <button
            onClick={onLeaveRoom}
            className="px-7 py-3.5 rounded-2xl bg-gradient-to-b from-[#EC4899] to-[#BE185D] border-b-[4px] border-[#831843] text-white text-sm font-black cursor-pointer"
          >
            Join Another Quiz
          </button>
        </div>
      )}
    </div>
  );
}