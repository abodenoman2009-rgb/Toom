import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isLikelyMaleVoiceName,
  selectPreferredMaleVoice,
} from '../lib/rafiqLogic';
import type {
  BrowserVoiceOption,
  CompanionState,
  PreferredLanguage,
} from '../lib/types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface WindowWithSpeech extends Window {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
}

interface UseFreeVoiceParams {
  preferredLanguage: PreferredLanguage;
  voiceUri: string;
  voiceSpeed: number;
  voicePitch: number;
  voiceVolume: number;
  autoReadReplies: boolean;
  onTranscriptFinalized: (text: string) => void;
  onVoiceSecondsRecorded?: (seconds: number) => void;
}

export function useFreeVoiceEngine(params: UseFreeVoiceParams) {
  const [state, setState] = useState<CompanionState>('idle');
  const [micActive, setMicActive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [availableVoices, setAvailableVoices] = useState<BrowserVoiceOption[]>([]);
  const [audioLevel, setAudioLevel] = useState(0);

  const sttSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as WindowWithSpeech).SpeechRecognition ||
        (window as unknown as WindowWithSpeech).webkitSpeechRecognition,
    );
  const ttsSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const micDesiredRef = useRef(false);
  const mutedRef = useRef(false);
  const hadSpeechStartRef = useRef(false);
  const sessionStartMsRef = useRef<number | null>(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  // Load device/browser SpeechSynthesis voices cleanly
  const refreshBrowserVoices = useCallback(() => {
    if (!ttsSupported) return;
    const raw = window.speechSynthesis.getVoices();
    const mapped: BrowserVoiceOption[] = raw.map((v) => ({
      voiceURI: v.voiceURI,
      name: v.name,
      lang: v.lang,
      localService: v.localService,
      default: v.default,
      isMaleHeuristic: isLikelyMaleVoiceName(v.name),
    }));
    setAvailableVoices(mapped);
  }, [ttsSupported]);

  useEffect(() => {
    if (!ttsSupported) return;
    refreshBrowserVoices();
    const prevHandler = window.speechSynthesis.onvoiceschanged;
    window.speechSynthesis.onvoiceschanged = refreshBrowserVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = prevHandler ?? null;
    };
  }, [refreshBrowserVoices, ttsSupported]);

  // Subtle meter pulse while listening or speaking
  useEffect(() => {
    if (state !== 'listening' && state !== 'speaking') {
      setAudioLevel(0);
      return;
    }
    const timer = window.setInterval(() => {
      setAudioLevel(state === 'speaking' ? 0.55 + Math.random() * 0.35 : 0.25 + Math.random() * 0.25);
    }, 160);
    return () => window.clearInterval(timer);
  }, [state]);

  const stopSpeaking = useCallback(() => {
    if (ttsSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore cancel errors
      }
    }
    setSpeakingMessageId(null);
    if (micDesiredRef.current && !mutedRef.current) {
      setState('listening');
    } else {
      setState('idle');
    }
  }, [ttsSupported]);

  const speakText = useCallback(
    (rawText: string, messageId?: string) => {
      if (!ttsSupported) {
        setVoiceError('Browser SpeechSynthesis is unavailable in this environment.');
        return;
      }

      const cleanText = rawText
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/[*_`#>]/g, '')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 2200);

      if (!cleanText) return;

      if (messageId && speakingMessageId === messageId) {
        stopSpeaking();
        return;
      }

      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }

      const utter = new SpeechSynthesisUtterance(cleanText);
      const selected = selectPreferredMaleVoice(
        availableVoices,
        paramsRef.current.preferredLanguage,
        paramsRef.current.voiceUri,
      );

      if (selected) {
        const nativeVoice = window.speechSynthesis
          .getVoices()
          .find((v) => v.voiceURI === selected.voiceURI);
        if (nativeVoice) utter.voice = nativeVoice;
        utter.lang = selected.lang;
      } else {
        utter.lang = paramsRef.current.preferredLanguage === 'en' ? 'en-US' : 'ar-SA';
      }

      utter.rate = paramsRef.current.voiceSpeed;
      utter.pitch = paramsRef.current.voicePitch;
      utter.volume = paramsRef.current.voiceVolume;

      utter.onstart = () => {
        setSpeakingMessageId(messageId || '__live__');
        setState('speaking');
      };
      utter.onend = () => {
        setSpeakingMessageId(null);
        if (micDesiredRef.current && !mutedRef.current) {
          setState('listening');
        } else {
          setState('idle');
        }
      };
      utter.onerror = () => {
        setSpeakingMessageId(null);
        setState(micDesiredRef.current && !mutedRef.current ? 'listening' : 'idle');
      };

      window.speechSynthesis.speak(utter);
    },
    [availableVoices, speakingMessageId, stopSpeaking, ttsSupported],
  );

  const startRecognitionInstance = useCallback(() => {
    if (!sttSupported) {
      micDesiredRef.current = false;
      setMicActive(false);
      setVoiceError('Web Speech Recognition is not supported in this browser. Use text input below.');
      setState('error');
      return;
    }

    const SpeechCtor =
      (window as unknown as WindowWithSpeech).SpeechRecognition ||
      (window as unknown as WindowWithSpeech).webkitSpeechRecognition;

    if (!SpeechCtor) return;

    hadSpeechStartRef.current = false;
    const rec = new SpeechCtor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.lang =
      paramsRef.current.preferredLanguage === 'en' ? 'en-US' : 'ar-SA';

    rec.onstart = () => {
      hadSpeechStartRef.current = true;
      setMicActive(true);
      setVoiceError(null);
      setState('listening');
      if (!sessionStartMsRef.current) {
        sessionStartMsRef.current = Date.now();
      }
    };

    rec.onresult = (event) => {
      let interim = '';
      let finalChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript || '';
        if (result.isFinal) {
          finalChunk += `${transcript} `;
        } else {
          interim += transcript;
        }
      }

      if (interim.trim()) {
        // Barge-in: if user starts speaking while Rafiq speaks, interrupt TTS immediately
        if (ttsSupported && window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
          setSpeakingMessageId(null);
        }
        setInterimTranscript(interim.trim());
      }

      if (finalChunk.trim()) {
        if (ttsSupported && window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
          setSpeakingMessageId(null);
        }
        setInterimTranscript('');
        paramsRef.current.onTranscriptFinalized(finalChunk.trim());
      }
    };

    rec.onerror = (ev) => {
      const code = ev.error || 'unknown';
      const fatalErrors = new Set([
        'not-allowed',
        'service-not-allowed',
        'audio-capture',
        'language-not-supported',
        'network',
      ]);

      if (fatalErrors.has(code)) {
        micDesiredRef.current = false;
        setMicActive(false);
        setState('error');
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setVoiceError('Microphone permission denied. Please enable mic access or type below.');
        } else if (code === 'audio-capture') {
          setVoiceError('No microphone input device detected. You can type below and listen to replies.');
        } else {
          setVoiceError(`Browser speech service unavailable (${code}). You can type below and listen to replies.`);
        }
      } else if (code !== 'no-speech' && code !== 'aborted') {
        setVoiceError(`Voice input notice: ${code}`);
      }
    };

    rec.onend = () => {
      if (micDesiredRef.current && !mutedRef.current && hadSpeechStartRef.current) {
        // Keep listening continuously until user clicks stop/mute
        try {
          rec.start();
        } catch {
          micDesiredRef.current = false;
          setMicActive(false);
          setState('idle');
        }
      } else {
        setMicActive(false);
        if (!hadSpeechStartRef.current && micDesiredRef.current) {
          micDesiredRef.current = false;
          setVoiceError('Live microphone recognition could not start in this browser. Type below and Rafiq can still speak replies.');
          setState('error');
        } else if (!window.speechSynthesis?.speaking) {
          setState((prev) => (prev === 'error' ? 'error' : 'idle'));
        }
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      micDesiredRef.current = false;
      setMicActive(false);
      setVoiceError('Unable to start browser speech recognition. Type below instead.');
      setState('error');
    }
  }, [sttSupported, ttsSupported]);

  const startVoiceSession = useCallback(() => {
    setVoiceError(null);
    micDesiredRef.current = true;
    mutedRef.current = false;
    setMuted(false);
    startRecognitionInstance();
  }, [startRecognitionInstance]);

  const toggleMuteMic = useCallback(() => {
    if (!micDesiredRef.current) return;
    const nextMuted = !mutedRef.current;
    mutedRef.current = nextMuted;
    setMuted(nextMuted);

    if (nextMuted) {
      recognitionRef.current?.stop();
      setMicActive(false);
      setInterimTranscript('');
      setState(window.speechSynthesis?.speaking ? 'speaking' : 'idle');
    } else {
      startRecognitionInstance();
    }
  }, [startRecognitionInstance]);

  const endVoiceSession = useCallback(() => {
    micDesiredRef.current = false;
    mutedRef.current = false;
    setMuted(false);
    setMicActive(false);
    setInterimTranscript('');

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore abort errors
      }
      recognitionRef.current = null;
    }

    if (sessionStartMsRef.current) {
      const elapsedSec = Math.max(1, Math.round((Date.now() - sessionStartMsRef.current) / 1000));
      sessionStartMsRef.current = null;
      paramsRef.current.onVoiceSecondsRecorded?.(elapsedSec);
    }

    stopSpeaking();
    setState('idle');
  }, [stopSpeaking]);

  useEffect(() => {
    return () => {
      micDesiredRef.current = false;
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore cleanup
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return {
    sttSupported,
    ttsSupported,
    state,
    setState,
    micActive,
    muted,
    interimTranscript,
    voiceError,
    setVoiceError,
    speakingMessageId,
    availableVoices,
    audioLevel,
    startVoiceSession,
    toggleMuteMic,
    endVoiceSession,
    speakText,
    stopSpeaking,
  };
}
