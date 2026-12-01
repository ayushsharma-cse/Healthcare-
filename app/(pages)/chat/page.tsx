"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Send,
  Bot,
  Mic,
  Square,
  Volume2,
  VolumeX,
  Globe,
  Ambulance,
  Stethoscope,
  Video,
  AlertTriangle,
  Sparkles,
  RotateCcw,
  Keyboard,
  ShieldAlert,
  Loader2,
  PhoneCall,
} from "lucide-react";
import { Button } from "@/components/ui/button";

type SupportedLanguage = "en" | "hi" | "garhwali" | "kumaoni";
type UrgencyLevel = "LOW" | "MODERATE" | "EMERGENCY";
type SuggestedAction = "HOME_CARE" | "BOOK_DOCTOR" | "CALL_108";

interface ChatMessageItem {
  id: string;
  sender: "user" | "bot";
  text: string;
  heardText?: string;
  urgency?: UrgencyLevel;
  symptoms?: string[];
  possibleConditions?: string[];
  action?: SuggestedAction;
  isVoice?: boolean;
}

interface TriageSummary {
  symptoms: string[];
  possibleConditions: string[];
  isEmergency: boolean;
}

interface LocalizedCopy {
  title: string;
  subtitle: string;
  disclaimer: string;
  welcome: string;
  placeholder: string;
  listeningText: string;
  recordingText: string;
  thinkingText: string;
  chips: { label: string; prompt: string; isEmergency?: boolean }[];
}

const LOCALIZED_COPY: Record<SupportedLanguage, LocalizedCopy> = {
  en: {
    title: "Sanjeevani Swasthya AI",
    subtitle: "Voice & text health triage in English, Hindi, Garhwali & Kumaoni",
    disclaimer:
      "AI guidance is for initial triage & self-care awareness only. For emergencies, call/book 108 immediately.",
    welcome:
      "Namaste! I am your Sanjeevani Health Assistant. Type or press the mic to speak your symptoms in English, Hindi, Garhwali, or Kumaoni.",
    placeholder: "Type symptoms or press the mic to speak...",
    listeningText: "Dictating... speak clearly",
    recordingText: "Recording voice note... tap Stop to send",
    thinkingText: "Analyzing symptoms...",
    chips: [
      { label: "Fever & chills", prompt: "I have had fever and chills for two days." },
      { label: "Headache", prompt: "I have a strong headache since morning." },
      { label: "Cough & sore throat", prompt: "I have a cough and sore throat." },
      { label: "Stomach pain / vomiting", prompt: "I have stomach cramps and vomiting." },
      { label: "Chest pain (Urgent)", prompt: "I have severe chest pain and shortness of breath.", isEmergency: true },
    ],
  },
  hi: {
    title: "संजीवनी स्वास्थ्य AI सहायक",
    subtitle: "हिन्दी, गढ़वाली, कुमाऊँनी और English में बोलकर या लिखकर स्वास्थ्य सलाह",
    disclaimer:
      "यह AI केवल प्राथमिक स्वास्थ्य मार्गदर्शन के लिए है। आपात स्थिति में तुरंत 108 एम्बुलेंस या डॉक्टर से संपर्क करें।",
    welcome:
      "नमस्कार! मैं संजीवनी स्वास्थ्य सहायक हूँ। आप अपने लक्षण लिख सकते हैं या माइक दबाकर सीधे बोल सकते हैं।",
    placeholder: "अपने लक्षण लिखें या माइक दबाकर बोलें...",
    listeningText: "सुन रहा हूँ... स्पष्ट बोलें",
    recordingText: "आवाज़ रिकॉर्ड हो रही है... भेजने के लिए Stop दबाएं",
    thinkingText: "आपके लक्षण समझ रहा हूँ...",
    chips: [
      { label: "बुखार और ठंड", prompt: "मुझे दो दिन से बुखार और ठंड लग रही है।" },
      { label: "सिर दर्द", prompt: "मेरे सिर में सुबह से बहुत दर्द हो रहा है।" },
      { label: "खांसी व गला खराब", prompt: "मेरा गला बैठा हुआ है और खांसी आ रही है।" },
      { label: "पेट दर्द / उल्टी", prompt: "मेरे पेट में मरोड़ है और उल्टी हो रही है।" },
      { label: "छाती दर्द / सांस (आपातकाल)", prompt: "मेरी छाती में तेज दर्द है और सांस फूल रही है।", isEmergency: true },
    ],
  },
  garhwali: {
    title: "संजीवनी स्वास्थ्य AI (गढ़वाली)",
    subtitle: "गढ़वाली मा बोलिक या लिखिक अपणा स्वास्थ्य की सलाह पावा",
    disclaimer:
      "यो AI केवल प्राथमिक सलाह खातिर छ। ज्यादा तकलीफ या आपातकाल मा तुरंत 108 एम्बुलेंस या डॉक्टर से मिलिया।",
    welcome:
      "नमस्कार भैजी/दीदी! मैं संजीवनी स्वास्थ्य सहायक छौ। तुम अपणा लक्षण गढ़वाली मा लिखि सकदा छन या माइक दबाइक बोलि सकदा छन।",
    placeholder: "अपणी तकलीफ लिखिया या माइक मा बोलिया...",
    listeningText: "सुणणु छौ... साफ बोलिया",
    recordingText: "आवाज़ रिकॉर्ड हुणी छ... भेजण खातिर Stop दबावा",
    thinkingText: "तुमारी बात समझणु छौ...",
    chips: [
      { label: "बुखार अर थंड", prompt: "मेरा शरीर में द्वी दिन बटी बुखार अर थंड लगणी छौ।" },
      { label: "ख्वार दुखण", prompt: "मेरो ख्वार भौत दुखणु छौ, काम नी करि सकणु।" },
      { label: "खांसि अर गळु", prompt: "मेरो गळु दुखणु छ अर खांसि आणी छौ।" },
      { label: "पेट पीर / उल्टी", prompt: "मेरा पेट में पीर हुणु छ अर उल्टी लगि गिन।" },
      { label: "छाती पीर / साँस (इमरजेंसी)", prompt: "मेरी छाती में तेज पीर छौ अर साँस फूलणी छ।", isEmergency: true },
    ],
  },
  kumaoni: {
    title: "संजीवनी स्वास्थ्य AI (कुमाऊँनी)",
    subtitle: "कुमाऊँनी में बोलिक या लिखिक अपण स्वास्थ्य की सलाह लिया",
    disclaimer:
      "यो AI केवल शुरुआती सलाह खातिर छ। गंभीर हालत में बिल्कुल देर नी करिया—तुरंत 108 एम्बुलेंस या डॉक्टर बुलाव।",
    welcome:
      "नमस्कार! मैं संजीवनी स्वास्थ्य सहायक छू। तुम अपण लक्षण कुमाऊँनी में लिखि सकछा या माइक दबाइक सीधे बोलि सकछा।",
    placeholder: "अपण लक्षण लिखिया या माइक दबाइक बोलिया...",
    listeningText: "सुणणो छू... साफ बोलिया",
    recordingText: "आवाज़ रिकॉर्ड हुणी छ... भेजण खातिर Stop दबावा",
    thinkingText: "तुमर बात समझणो छू...",
    chips: [
      { label: "तातो / बुखार", prompt: "म्यर शरीर तातो छ अर जाड़ लगणो छ द्वी दिन बटी।" },
      { label: "मूड़ पीर", prompt: "म्यर मूड़ भौत दुखणो छ, सुबह बटी पीर छ।" },
      { label: "कास अर गळो", prompt: "म्यर गळो बैठ गयो छ अर कास आणी छ।" },
      { label: "पेट ब्यथा / उल्टी", prompt: "म्यर पेट में मरोड़ छ अर द्वी बार उल्टी है गे।" },
      { label: "हिया में पीर / साँस (आपातकाल)", prompt: "म्यर हिया में भौत पीर हुणो छ अर साँस नी आणी।", isEmergency: true },
    ],
  },
};

const STORAGE_KEY = "sanjeevani_chat_session_id";

function cleanTextForSpeech(text: string): string {
  return text
    .replace(/[*#_`~>]/g, " ")
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export default function ChatAssistantPage() {
  const [language, setLanguage] = useState<SupportedLanguage>("kumaoni");
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [triageSummary, setTriageSummary] = useState<TriageSummary | null>(null);

  // Voice states
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isDictating, setIsDictating] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const recognitionRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const copy = LOCALIZED_COPY[language];

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Pre-load TTS voices & restore previous chat session
  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }

    const restoreSession = async () => {
      try {
        const storedId = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
        const url = storedId ? `/api/chat?sessionId=${encodeURIComponent(storedId)}` : "/api/chat";
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();

        if (data?.session && Array.isArray(data.session.messages) && data.session.messages.length > 0) {
          setSessionId(data.session.id);
          if (data.session.language) {
            setLanguage(data.session.language);
          }
          setMessages(
            data.session.messages.map((m: any) => ({
              id: m.id,
              sender: m.sender,
              text: m.text,
            }))
          );
          if (data.session.report) {
            setTriageSummary({
              symptoms: data.session.report.symptoms || [],
              possibleConditions: data.session.report.possibleDiseases || [],
              isEmergency: Boolean(data.session.report.isEmergency),
            });
          }
        }
      } catch (err) {
        console.error("Failed to restore chat session:", err);
      }
    };

    restoreSession();

    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speak = (text: string, msgId?: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const cleaned = cleanTextForSpeech(text);
    if (!cleaned) return;

    // Toggle off if already speaking this exact message
    if (msgId && speakingMsgId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    const targetLang = language === "en" ? "en-IN" : "hi-IN";
    utterance.lang = targetLang;
    utterance.rate = 0.96;
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(language === "en" ? "en" : "hi"));

    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onstart = () => setSpeakingMsgId(msgId || "auto");
    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);

    window.speechSynthesis.speak(utterance);
  };

  const applyAssistantResponse = (data: any, userMsgId: string, isVoiceMessage: boolean) => {
    if (data.sessionId) {
      setSessionId(data.sessionId);
      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEY, data.sessionId);
      }
    }

    // Update voice bubble with what the AI heard
    if (isVoiceMessage && data.heardText) {
      setMessages((prev) =>
        prev.map((m) => (m.id === userMsgId ? { ...m, heardText: data.heardText } : m))
      );
    }

    const botMsgId = `bot-${Date.now()}`;
    const botItem: ChatMessageItem = {
      id: botMsgId,
      sender: "bot",
      text: data.reply || data.message,
      urgency: data.urgency || "LOW",
      symptoms: data.symptoms || [],
      possibleConditions: data.possibleConditions || [],
      action: data.action || "HOME_CARE",
    };

    setMessages((prev) => [...prev, botItem]);

    if ((data.symptoms && data.symptoms.length > 0) || data.urgency === "EMERGENCY") {
      setTriageSummary((prev) => ({
        symptoms: Array.from(new Set([...(prev?.symptoms || []), ...(data.symptoms || [])])),
        possibleConditions: Array.from(
          new Set([...(prev?.possibleConditions || []), ...(data.possibleConditions || [])])
        ),
        isEmergency: Boolean(prev?.isEmergency || data.urgency === "EMERGENCY"),
      }));
    }

    if (autoSpeak && botItem.text) {
      speak(botItem.text, botMsgId);
    }
  };

  const sendTextMessage = async (overrideText?: string) => {
    const textToSend = (overrideText ?? input).trim();
    if (!textToSend || loading) return;

    const userMsgId = `user-${Date.now()}`;
    const userItem: ChatMessageItem = {
      id: userMsgId,
      sender: "user",
      text: textToSend,
    };

    const historyPayload = messages.slice(-6).map((m) => ({
      sender: m.sender,
      text: m.heardText || m.text,
    }));

    setMessages((prev) => [...prev, userItem]);
    if (!overrideText) setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textToSend,
          language,
          sessionId,
          history: historyPayload,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Chat request failed");
      }

      applyAssistantResponse(data, userMsgId, false);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: "bot",
          text:
            err?.message ||
            "Unable to connect right now. Please try again or use 108 Ambulance SOS for emergencies.",
          urgency: "LOW",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const sendAudioBlob = async (blob: Blob) => {
    const userMsgId = `voice-${Date.now()}`;
    const userItem: ChatMessageItem = {
      id: userMsgId,
      sender: "user",
      text: "🎤 Voice message",
      isVoice: true,
    };

    const historyPayload = messages.slice(-6).map((m) => ({
      sender: m.sender,
      text: m.heardText || m.text,
    }));

    setMessages((prev) => [...prev, userItem]);
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("audio", blob, "voice-note.webm");
      formData.append("language", language);
      if (sessionId) formData.append("sessionId", sessionId);
      formData.append("history", JSON.stringify(historyPayload));

      const res = await fetch("/api/chat", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Voice processing failed");
      }

      applyAssistantResponse(data, userMsgId, true);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: "bot",
          text:
            err?.message ||
            "Could not process voice note. Please try speaking again or typing your symptoms.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Primary Mic: Record raw audio & send directly to Gemini Multimodal
  const toggleVoiceRecording = async () => {
    if (loading) return;

    if (isRecordingAudio && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingAudio(false);
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      return;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      alert("Microphone recording is not supported in this browser. Please use Dictate or type.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
        setRecordingSeconds(0);

        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });

        if (audioBlob.size > 500) {
          await sendAudioBlob(audioBlob);
        }
      };

      recorder.start();
      setIsRecordingAudio(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      console.error("Mic permission error:", err);
      alert("Please allow microphone access to speak in Kumaoni, Garhwali, Hindi, or English.");
    }
  };

  // Secondary Dictation (Browser STT with dynamic language update)
  const toggleLiveDictation = () => {
    if (typeof window === "undefined") return;
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Live browser dictation is not supported here. Use the primary Mic button instead.");
      return;
    }

    if (isDictating && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsDictating(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    // Always use latest selected language!
    recognition.lang = language === "en" ? "en-IN" : "hi-IN";

    recognition.onstart = () => setIsDictating(true);
    recognition.onend = () => setIsDictating(false);
    recognition.onerror = () => setIsDictating(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleNewChat = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEY);
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    }
    setSessionId(null);
    setMessages([]);
    setTriageSummary(null);
    setSpeakingMsgId(null);
  };

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${rem < 10 ? "0" : ""}${rem}`;
  };

  return (
    <section className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-teal-50/40 py-6 sm:py-10 px-3 sm:px-6 flex flex-col items-center">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="w-full max-w-4xl bg-white rounded-3xl shadow-xl border border-emerald-100 overflow-hidden flex flex-col min-h-[82vh]"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-700 to-teal-700 text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center shrink-0">
              <Bot className="h-6 w-6 text-emerald-100" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight flex items-center gap-2">
                {copy.title}
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-500/30 border border-white/25">
                  Voice + AI
                </span>
              </h1>
              <p className="text-xs text-emerald-100/90">{copy.subtitle}</p>
            </div>
          </div>

          {/* Controls: Language, Auto-Speak, New Chat */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white/15 rounded-full px-3 py-1.5 border border-white/20">
              <Globe className="h-4 w-4 text-emerald-100" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                aria-label="Select Assistant Language"
                className="bg-transparent text-xs sm:text-sm font-semibold text-white outline-none cursor-pointer [&>option]:text-slate-900"
              >
                <option value="kumaoni">कुमाऊँनी (Kumaoni)</option>
                <option value="garhwali">गढ़वाली (Garhwali)</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="en">English</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setAutoSpeak((prev) => !prev);
                if (typeof window !== "undefined" && "speechSynthesis" in window) {
                  window.speechSynthesis.cancel();
                }
                setSpeakingMsgId(null);
              }}
              title={autoSpeak ? "Mute auto voice reply" : "Enable auto voice reply"}
              className="inline-flex items-center gap-1 text-xs font-medium bg-white/15 hover:bg-white/25 border border-white/20 px-3 py-1.5 rounded-full transition"
            >
              {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{autoSpeak ? "Voice On" : "Muted"}</span>
            </button>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex items-center gap-1 text-xs font-medium bg-white/15 hover:bg-white/25 border border-white/20 px-3 py-1.5 rounded-full transition"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>New</span>
              </button>
            )}
          </div>
        </div>

        {/* Medical Safety Banner */}
        <div className="bg-amber-50 border-b border-amber-200/70 px-4 py-2 flex items-center justify-between gap-2 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0" />
            <span>{copy.disclaimer}</span>
          </div>
          <Link
            href="/ambulances"
            className="shrink-0 font-bold text-red-700 hover:text-red-800 underline underline-offset-2"
          >
            108 SOS →
          </Link>
        </div>

        {/* Optional Rolling Clinical Triage Summary */}
        {triageSummary && (triageSummary.symptoms.length > 0 || triageSummary.isEmergency) && (
          <div
            className={`px-4 py-2 border-b text-xs flex flex-wrap items-center justify-between gap-2 ${
              triageSummary.isEmergency
                ? "bg-red-50 border-red-200 text-red-900"
                : "bg-emerald-50/70 border-emerald-100 text-emerald-900"
            }`}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5" />
                Triage Summary:
              </span>
              {triageSummary.symptoms.map((sym, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-full bg-white border border-slate-200 font-medium text-slate-700"
                >
                  {sym}
                </span>
              ))}
            </div>
            {triageSummary.isEmergency && (
              <span className="font-bold text-red-700 flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5" />
                Emergency Flagged
              </span>
            )}
          </div>
        )}

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/40">
          {/* Welcome Card & Quick Symptom Chips */}
          {messages.length === 0 && (
            <div className="space-y-4">
              <div className="bg-white border border-emerald-100 rounded-2xl p-4 sm:p-5 shadow-sm flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="h-5 w-5" />
                </div>
                <div className="space-y-2">
                  <p className="text-sm sm:text-base text-slate-800 leading-relaxed">{copy.welcome}</p>
                  <button
                    type="button"
                    onClick={() => speak(copy.welcome, "welcome")}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Listen
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 px-1">
                  Quick Symptom Tap
                </p>
                <div className="flex flex-wrap gap-2">
                  {copy.chips.map((chip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={loading}
                      onClick={() => sendTextMessage(chip.prompt)}
                      className={`text-xs sm:text-sm font-medium px-3.5 py-2 rounded-full border transition shadow-xs ${
                        chip.isEmergency
                          ? "bg-red-50 border-red-200 text-red-700 hover:bg-red-100"
                          : "bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-50"
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Conversation History */}
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
            >
              <div className={`max-w-[88%] sm:max-w-[78%] space-y-2`}>
                <div
                  className={`px-4 py-3 rounded-2xl text-sm shadow-sm whitespace-pre-wrap leading-relaxed ${
                    msg.sender === "user"
                      ? "bg-emerald-600 text-white rounded-br-none"
                      : msg.urgency === "EMERGENCY"
                      ? "bg-red-50 border-2 border-red-300 text-red-950 rounded-bl-none"
                      : "bg-white border border-slate-200 text-slate-800 rounded-bl-none"
                  }`}
                >
                  <p>{msg.text}</p>

                  {msg.heardText && msg.isVoice && (
                    <p className="mt-1.5 pt-1.5 border-t border-white/25 text-xs text-emerald-100">
                      Heard: &ldquo;{msg.heardText}&rdquo;
                    </p>
                  )}

                  {msg.sender === "bot" && (
                    <div className="mt-2 pt-2 border-t border-slate-200/70 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => speak(msg.text, msg.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                      >
                        {speakingMsgId === msg.id ? (
                          <>
                            <VolumeX className="h-3.5 w-3.5" /> Stop
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5" /> Listen
                          </>
                        )}
                      </button>

                      {msg.urgency && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            msg.urgency === "EMERGENCY"
                              ? "bg-red-600 text-white"
                              : msg.urgency === "MODERATE"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {msg.urgency}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Action CTAs for Emergency or Doctor Consultation */}
                {msg.sender === "bot" && (msg.action === "CALL_108" || msg.urgency === "EMERGENCY") && (
                  <div className="bg-red-600 text-white rounded-2xl p-3.5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Ambulance className="h-6 w-6 shrink-0" />
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide">
                          Free 108 Emergency Dispatch
                        </p>
                        <p className="text-xs text-red-100">
                          Nearest ambulance + live GPS tracking &amp; CPR guide
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        href="/ambulances"
                        className="px-3.5 py-2 rounded-xl bg-white text-red-700 font-bold text-xs hover:bg-red-50 transition text-center"
                      >
                        Book 108 SOS
                      </Link>
                      <a
                        href="tel:108"
                        className="px-3 py-2 rounded-xl bg-red-800 text-white font-bold text-xs hover:bg-red-900 transition inline-flex items-center gap-1"
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                        Call 108
                      </a>
                    </div>
                  </div>
                )}

                {msg.sender === "bot" &&
                  msg.urgency !== "EMERGENCY" &&
                  msg.action === "BOOK_DOCTOR" && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-emerald-900 flex items-center gap-1.5">
                        <Stethoscope className="h-4 w-4 text-emerald-700" />
                        Recommended: Consult a verified doctor
                      </span>
                      <div className="flex items-center gap-2">
                        <Link
                          href="/appointments/hospitals"
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                        >
                          Book OPD / Video
                        </Link>
                        <Link
                          href="/consultation"
                          className="px-3 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 transition inline-flex items-center gap-1"
                        >
                          <Video className="h-3.5 w-3.5" />
                          Telehealth
                        </Link>
                      </div>
                    </div>
                  )}
              </div>
            </motion.div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-white border border-emerald-100 px-4 py-3 rounded-2xl text-sm text-slate-600 flex items-center gap-2 shadow-xs">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                <span>{copy.thinkingText}</span>
              </div>
            </div>
          )}

          {isRecordingAudio && (
            <div className="flex justify-center">
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-2 animate-pulse">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
                {copy.recordingText} ({formatDuration(recordingSeconds)})
              </div>
            </div>
          )}

          {isDictating && (
            <div className="flex justify-center">
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-2 rounded-full text-xs font-semibold animate-pulse">
                {copy.listeningText}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input & Voice Toolbar */}
        <div className="border-t border-slate-200 bg-white p-3 sm:p-4">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              placeholder={copy.placeholder}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !loading) sendTextMessage();
              }}
              disabled={loading || isRecordingAudio}
              className="flex-1 border border-slate-300 rounded-full px-4 sm:px-5 py-2.5 sm:py-3 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:outline-none disabled:bg-slate-100"
            />

            {/* Primary Voice Note Mic (Direct Audio -> Gemini) */}
            <Button
              type="button"
              onClick={toggleVoiceRecording}
              disabled={loading}
              title={
                isRecordingAudio
                  ? "Stop & send voice note"
                  : "Speak in Kumaoni, Garhwali, Hindi or English"
              }
              className={`rounded-full h-11 px-4 font-semibold transition ${
                isRecordingAudio
                  ? "bg-red-600 hover:bg-red-700 text-white animate-pulse"
                  : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300"
              }`}
            >
              {isRecordingAudio ? (
                <span className="flex items-center gap-1.5 text-xs">
                  <Square className="h-4 w-4 fill-current" />
                  Send ({formatDuration(recordingSeconds)})
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-xs">
                  <Mic className="h-4 w-4" />
                  <span className="hidden sm:inline">Speak</span>
                </span>
              )}
            </Button>

            {/* Dictation to Text Input (Browser STT) */}
            <Button
              type="button"
              variant="outline"
              onClick={toggleLiveDictation}
              disabled={loading || isRecordingAudio}
              title="Dictate into text box"
              className={`rounded-full h-11 w-11 p-0 border-slate-300 ${
                isDictating ? "bg-emerald-100 text-emerald-700 border-emerald-400" : "text-slate-600"
              }`}
            >
              <Keyboard className="h-4 w-4" />
            </Button>

            {/* Send Text */}
            <Button
              type="button"
              onClick={() => sendTextMessage()}
              disabled={loading || !input.trim() || isRecordingAudio}
              className="rounded-full h-11 w-11 p-0 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
