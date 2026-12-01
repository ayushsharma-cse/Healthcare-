"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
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
  MapPin,
  Navigation,
  FileText,
  Pill,
  X,
  CheckCircle2,
  Search,
  Plus,
  Trash2,
  PanelLeft,
  MessageSquare,
  Camera,
} from "lucide-react";
import { Button } from "@/components/ui/button";

type SupportedLanguage = "en" | "hi" | "garhwali" | "kumaoni";
type UrgencyLevel = "LOW" | "MODERATE" | "EMERGENCY";
type SuggestedAction = "HOME_CARE" | "BOOK_DOCTOR" | "CALL_108" | "FIND_HOSPITAL";

interface NearbyHospitalItem {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string | null;
  emergencyServices: boolean;
  isGovernment: boolean;
  latitude: number | null;
  longitude: number | null;
  distance: number | null;
  specialties: string[];
}

interface SosBookingResult {
  id: string;
  bookingCode: string;
  etaMinutes?: number | null;
  status: string;
  ambulance?: {
    driverName: string;
    licensePlate: string;
    contactNumber: string;
  } | null;
}

interface PrescriptionRecord {
  id: string;
  createdAt: string;
  notes?: string | null;
  medications: {
    name: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions?: string;
  }[];
  doctor?: { name: string; specialty?: string } | null;
  appointment?: {
    hospital?: { id: string; name: string; city?: string } | null;
    service?: { name: string } | null;
  } | null;
}

interface ChatMessageItem {
  id: string;
  sender: "user" | "bot";
  text: string;
  heardText?: string;
  urgency?: UrgencyLevel;
  assessmentType?: string;
  severityLabel?: "LOW" | "MODERATE" | "SEVERE";
  actionChecklist?: string[];
  safeHomeRemedies?: string[];
  medicineOptions?: string[];
  symptoms?: string[];
  possibleConditions?: string[];
  action?: SuggestedAction;
  isVoice?: boolean;
  imageUrl?: string;
  hospitals?: NearbyHospitalItem[];
  hospitalsLoading?: boolean;
  sosBooking?: SosBookingResult;
}

interface TriageSummary {
  symptoms: string[];
  possibleConditions: string[];
  isEmergency: boolean;
}

interface ChatSessionListItem {
  id: string;
  title: string;
  language: SupportedLanguage;
  startedAt: string;
  messageCount: number;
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
  rxButton: string;
  hospitalButton: string;
  chips: { label: string; prompt: string; isEmergency?: boolean; isHospital?: boolean }[];
}

const LOCALIZED_COPY: Record<SupportedLanguage, LocalizedCopy> = {
  en: {
    title: "Sanjeevani Swasthya AI",
    subtitle: "Voice triage, 108 SOS, nearby hospitals & Rx explainer in 4 languages",
    disclaimer:
      "AI guidance is for initial triage & awareness only. For emergencies, dispatch 108 immediately.",
    welcome:
      "Namaste! Speak or type your symptoms in English, Hindi, Garhwali, or Kumaoni—or ask for nearest hospitals and prescription explanations.",
    placeholder: "Type symptoms, ask for nearest hospital, or press Mic...",
    listeningText: "Dictating... speak clearly",
    recordingText: "Recording voice note... tap Send when done",
    thinkingText: "Analyzing...",
    rxButton: "My Prescriptions",
    hospitalButton: "Nearby Hospitals",
    chips: [
      { label: "Fever & chills", prompt: "I have had fever and chills for two days." },
      { label: "Headache", prompt: "I have a strong headache since morning." },
      { label: "Stomach pain / vomiting", prompt: "I have stomach cramps and vomiting." },
      { label: "Nearest Hospital / PHC", prompt: "Where is the nearest hospital near me?", isHospital: true },
      { label: "Chest pain (108 SOS)", prompt: "I have severe chest pain and shortness of breath.", isEmergency: true },
    ],
  },
  hi: {
    title: "संजीवनी स्वास्थ्य AI सहायक",
    subtitle: "4 भाषाओं में आवाज़ से लक्षण जांच, 108 SOS, नजदीकी अस्पताल व पर्चा व्याख्या",
    disclaimer:
      "यह AI केवल प्राथमिक स्वास्थ्य मार्गदर्शन के लिए है। आपात स्थिति में तुरंत 108 एम्बुलेंस बुलाएं।",
    welcome:
      "नमस्कार! अपने लक्षण लिखें या माइक से बोलें। आप नजदीकी अस्पताल ढूँढ सकते हैं या अपने पर्चे की दवाइयाँ भी समझ सकते हैं।",
    placeholder: "लक्षण लिखें, नजदीकी अस्पताल पूछें या माइक दबाएं...",
    listeningText: "सुन रहा हूँ... स्पष्ट बोलें",
    recordingText: "आवाज़ रिकॉर्ड हो रही है... भेजने के लिए दबाएं",
    thinkingText: "जांच कर रहा हूँ...",
    rxButton: "मेरे पर्चे (दवाई)",
    hospitalButton: "नजदीकी अस्पताल",
    chips: [
      { label: "बुखार और ठंड", prompt: "मुझे दो दिन से बुखार और ठंड लग रही है।" },
      { label: "सिर दर्द", prompt: "मेरे सिर में सुबह से बहुत दर्द हो रहा है।" },
      { label: "पेट दर्द / उल्टी", prompt: "मेरे पेट में मरोड़ है और उल्टी हो रही है।" },
      { label: "नजदीकी अस्पताल कहाँ है?", prompt: "मेरे पास सबसे नजदीकी अस्पताल कहाँ है?", isHospital: true },
      { label: "छाती दर्द / सांस (108 SOS)", prompt: "मेरी छाती में तेज दर्द है और सांस फूल रही है।", isEmergency: true },
    ],
  },
  garhwali: {
    title: "संजीवनी स्वास्थ्य AI (गढ़वाली)",
    subtitle: "गढ़वाली मा लक्षण जांच, 108 SOS, नजदीकी अस्पताल अर दवाई की जानकारी",
    disclaimer:
      "यो AI केवल शुरुआती सलाह खातिर छ। इमरजेंसी मा बिल्कुल देर नी करिया—तुरंत 108 एम्बुलेंस बुलावा।",
    welcome:
      "नमस्कार भैजी/दीदी! तुम गढ़वाली मा बोलिक या लिखिक अपणी तकलीफ पूछ सकदा छन, नजदीकी अस्पताल देख सकदा छन अर अपणा पर्चा की दवाई भी सुण सकदा छन।",
    placeholder: "तकलीफ लिखिया, अस्पताल पूछिया या माइक दबावा...",
    listeningText: "सुणणु छौ... साफ बोलिया",
    recordingText: "आवाज़ रिकॉर्ड हुणी छ... भेजण खातिर दबावा",
    thinkingText: "समझणु छौ...",
    rxButton: "मेरो पर्चा (दवाई)",
    hospitalButton: "नजदीकी अस्पताल",
    chips: [
      { label: "बुखार अर थंड", prompt: "मेरा शरीर में द्वी दिन बटी बुखार अर थंड लगणी छौ।" },
      { label: "ख्वार दुखण", prompt: "मेरो ख्वार भौत दुखणु छौ, काम नी करि सकणु।" },
      { label: "पेट पीर / उल्टी", prompt: "मेरा पेट में पीर हुणु छ अर उल्टी लगि गिन।" },
      { label: "नजदीकी अस्पताल कख छ?", prompt: "मेरा नजदीक सबसे पास को अस्पताल कख छौ?", isHospital: true },
      { label: "छाती पीर / साँस (108 SOS)", prompt: "मेरी छाती में तेज पीर छौ अर साँस फूलणी छ।", isEmergency: true },
    ],
  },
  kumaoni: {
    title: "संजीवनी स्वास्थ्य AI (कुमाऊँनी)",
    subtitle: "कुमाऊँनी में लक्षण जांच, 108 SOS, नजदीकी अस्पताल अर दवाई को समय",
    disclaimer:
      "यो AI केवल शुरुआती सलाह खातिर छ। गंभीर हालत में बिल्कुल देर नी करिया—तुरंत 108 एम्बुलेंस बुलावा।",
    welcome:
      "नमस्कार! तुम कुमाऊँनी में बोलिक या लिखिक अपण बीमारी पूछ सकछा, नजदीकी अस्पताल देख सकछा अर डॉक्टर के पर्चे की दवाई भी सुण सकछा।",
    placeholder: "लक्षण लिखिया, अस्पताल पूछिया या माइक दबावा...",
    listeningText: "सुणणो छू... साफ बोलिया",
    recordingText: "आवाज़ रिकॉर्ड हुणी छ... भेजण खातिर दबावा",
    thinkingText: "समझणो छू...",
    rxButton: "म्यर पर्चा (दवाई)",
    hospitalButton: "नजदीकी अस्पताल",
    chips: [
      { label: "तातो / बुखार", prompt: "म्यर शरीर तातो छ अर जाड़ लगणो छ द्वी दिन बटी।" },
      { label: "मूड़ पीर", prompt: "म्यर मूड़ भौत दुखणो छ, सुबह बटी पीर छ।" },
      { label: "पेट ब्यथा / उल्टी", prompt: "म्यर पेट में मरोड़ छ अर द्वी बार उल्टी है गे।" },
      { label: "नजदीकी अस्पताल काँ छ?", prompt: "म्यर पास में सबसे नजदीकी अस्पताल काँ छ?", isHospital: true },
      { label: "हिया में पीर / साँस (108 SOS)", prompt: "म्यर हिया में भौत पीर हुणो छ अर साँस नी आणी।", isEmergency: true },
    ],
  },
};

const STORAGE_KEY = "sanjeevani_chat_session_id";
const STORAGE_IDS_KEY = "sanjeevani_chat_session_ids";
const DEFAULT_UK_COORDS = { lat: 30.0668, lng: 79.0193 }; // Uttarakhand fallback center

function cleanTextForSpeech(text: string): string {
  return text
    .replace(/[*#_`~>]/g, " ")
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function safeReadJson(res: Response): Promise<any> {
  const raw = await res.text();
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error(
      "Server returned an HTML error page instead of JSON. Please restart `npm run dev` (and refresh this page)."
    );
  }
}

function getBrowserCoords(): Promise<{ lat: number; lng: number; fromGps: boolean }> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve({ ...DEFAULT_UK_COORDS, fromGps: false });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          fromGps: true,
        }),
      () => resolve({ ...DEFAULT_UK_COORDS, fromGps: false }),
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 }
    );
  });
}

function ChatAssistantInner() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const initialRxParam = searchParams.get("prescriptionId");

  const [language, setLanguage] = useState<SupportedLanguage>("kumaoni");
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [triageSummary, setTriageSummary] = useState<TriageSummary | null>(null);

  // Chat history sidebar states
  const [chatSessions, setChatSessions] = useState<ChatSessionListItem[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [triageExpanded, setTriageExpanded] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  // Voice states
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isDictating, setIsDictating] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  // Feature 2: Inline 108 SOS states
  const [sosOpenMsgId, setSosOpenMsgId] = useState<string | null>(null);
  const [sosName, setSosName] = useState("");
  const [sosPhone, setSosPhone] = useState("");
  const [sosLandmark, setSosLandmark] = useState("");
  const [sosLoadingMsgId, setSosLoadingMsgId] = useState<string | null>(null);
  const [sosError, setSosError] = useState<string | null>(null);

  // Feature 4: Prescription Voice Explainer drawer states
  const [rxPanelOpen, setRxPanelOpen] = useState(false);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [rxLoading, setRxLoading] = useState(false);
  const [rxAuthenticated, setRxAuthenticated] = useState<boolean>(true);
  const [rxLookupId, setRxLookupId] = useState("");
  const [rxExplainingId, setRxExplainingId] = useState<string | null>(null);
  const [rxError, setRxError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const recognitionRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const autoExplainedRef = useRef(false);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());

  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [selectedImagePreview, setSelectedImagePreview] = useState<string | null>(null);

  const copy = LOCALIZED_COPY[language];

  useEffect(() => {
    if (session?.user?.name && !sosName) {
      setSosName(session.user.name);
    }
  }, [session?.user?.name, sosName]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const getStoredSessionIds = (): string[] => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(STORAGE_IDS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const rememberSessionId = (id: string) => {
    if (typeof window === "undefined" || !id) return;
    localStorage.setItem(STORAGE_KEY, id);
    const current = getStoredSessionIds();
    const updated = [id, ...current.filter((item) => item !== id)].slice(0, 25);
    localStorage.setItem(STORAGE_IDS_KEY, JSON.stringify(updated));
  };

  const fetchChatSessions = async () => {
    try {
      setSessionsLoading(true);
      const ids = getStoredSessionIds().join(",");
      const res = await fetch(`/api/chat?list=1&sessionIds=${encodeURIComponent(ids)}`);
      if (!res.ok) return;
      const data = await safeReadJson(res);
      if (Array.isArray(data?.sessions)) {
        setChatSessions(data.sessions);
      }
    } catch (err) {
      console.error("Failed to fetch chat sessions:", err);
    } finally {
      setSessionsLoading(false);
    }
  };

  const stopSpeaking = () => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (ttsAudioRef.current) {
      ttsAudioRef.current.pause();
      ttsAudioRef.current.currentTime = 0;
      ttsAudioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
  };

  const loadChatSession = async (targetSessionId: string) => {
    stopSpeaking();
    setSosOpenMsgId(null);
    setSidebarOpen(false);
    try {
      const res = await fetch(`/api/chat?sessionId=${encodeURIComponent(targetSessionId)}`);
      if (!res.ok) return;
      const data = await safeReadJson(res);

      if (data?.session) {
        setSessionId(data.session.id);
        rememberSessionId(data.session.id);
        if (data.session.language) {
          setLanguage(data.session.language);
        }
        setMessages(
          (data.session.messages || []).map((m: any) => ({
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
        } else {
          setTriageSummary(null);
        }
      }
    } catch (err) {
      console.error("Failed to load chat session:", err);
    }
  };

  const deleteSavedSession = async (targetId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`/api/chat?sessionId=${encodeURIComponent(targetId)}`, {
        method: "DELETE",
      });
      if (typeof window !== "undefined") {
        const remaining = getStoredSessionIds().filter((id) => id !== targetId);
        localStorage.setItem(STORAGE_IDS_KEY, JSON.stringify(remaining));
      }
      setChatSessions((prev) => prev.filter((s) => s.id !== targetId));
      if (sessionId === targetId) {
        handleNewChat();
      }
    } catch (err) {
      console.error("Failed to delete chat session:", err);
    }
  };

  useEffect(() => {
    let handleVoicesChanged: (() => void) | null = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
      handleVoicesChanged = () => window.speechSynthesis.getVoices();
      window.speechSynthesis.addEventListener?.("voiceschanged", handleVoicesChanged);
    }

    const restoreSession = async () => {
      try {
        await fetchChatSessions();
        const storedId = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
        const url = storedId ? `/api/chat?sessionId=${encodeURIComponent(storedId)}` : "/api/chat";
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await safeReadJson(res);

        if (data?.session && Array.isArray(data.session.messages) && data.session.messages.length > 0) {
          setSessionId(data.session.id);
          rememberSessionId(data.session.id);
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
      ttsAbortRef.current?.abort();
      if (ttsAudioRef.current) {
        ttsAudioRef.current.pause();
        ttsAudioRef.current = null;
      }
      ttsCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      ttsCacheRef.current.clear();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        if (handleVoicesChanged) {
          window.speechSynthesis.removeEventListener?.("voiceschanged", handleVoicesChanged);
        }
        window.speechSynthesis.cancel();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-explain if navigated via /chat?prescriptionId=...
  useEffect(() => {
    if (initialRxParam && !autoExplainedRef.current) {
      autoExplainedRef.current = true;
      explainPrescription({ prescriptionId: initialRxParam });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRxParam]);

  const speakWithBrowserFallback = (cleaned: string, activeId: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeakingMsgId(null);
      return;
    }
    const targetLang = language === "en" ? "en-IN" : "hi-IN";
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(language === "en" ? "en" : "hi"));

    const chunks = cleaned
      .split(/(?<=[।.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const parts = chunks.length > 0 ? chunks : [cleaned];

    let index = 0;
    const speakNext = () => {
      if (index >= parts.length) {
        setSpeakingMsgId(null);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(parts[index]);
      utterance.lang = targetLang;
      utterance.rate = 0.96;
      utterance.pitch = 1;
      if (preferredVoice) utterance.voice = preferredVoice;
      utterance.onend = () => {
        index += 1;
        speakNext();
      };
      utterance.onerror = () => setSpeakingMsgId(null);
      window.speechSynthesis.speak(utterance);
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    };

    speakNext();
  };

  const playAudioUrl = async (audioUrl: string, activeId: string, fallbackText: string) => {
    try {
      const audio = new Audio(audioUrl);
      ttsAudioRef.current = audio;
      audio.onended = () => {
        if (ttsAudioRef.current === audio) ttsAudioRef.current = null;
        setSpeakingMsgId(null);
      };
      audio.onerror = () => {
        if (ttsAudioRef.current === audio) ttsAudioRef.current = null;
        speakWithBrowserFallback(fallbackText, activeId);
      };
      await audio.play();
    } catch {
      speakWithBrowserFallback(fallbackText, activeId);
    }
  };

  const speak = async (text: string, msgId?: string) => {
    if (typeof window === "undefined") return;
    const cleaned = cleanTextForSpeech(text);
    if (!cleaned) return;

    if (msgId && speakingMsgId === msgId) {
      stopSpeaking();
      return;
    }

    stopSpeaking();
    const activeId = msgId || "auto";
    setSpeakingMsgId(activeId);

    const cacheKey = `${activeId}:${language}:${cleaned.slice(0, 60)}`;
    const cachedUrl = ttsCacheRef.current.get(cacheKey);
    if (cachedUrl) {
      await playAudioUrl(cachedUrl, activeId, cleaned);
      return;
    }

    const controller = new AbortController();
    ttsAbortRef.current = controller;

    try {
      const res = await fetch("/api/chat/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cleaned, language }),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`TTS HTTP ${res.status}`);
      }

      const blob = await res.blob();
      if (controller.signal.aborted) return;

      const blobUrl = URL.createObjectURL(blob);
      ttsCacheRef.current.set(cacheKey, blobUrl);
      await playAudioUrl(blobUrl, activeId, cleaned);
    } catch (err: any) {
      if (err?.name === "AbortError") {
        setSpeakingMsgId(null);
        return;
      }
      speakWithBrowserFallback(cleaned, activeId);
    }
  };

  // Feature 3: Fetch top 3 nearest hospitals & attach to the bot message
  const loadNearbyHospitalsForMessage = async (botMsgId: string) => {
    try {
      const coords = await getBrowserCoords();
      const res = await fetch(
        `/api/hospitals/nearby?lat=${coords.lat}&lng=${coords.lng}&governmentOnly=false`
      );
      if (!res.ok) throw new Error("Failed to fetch hospitals");
      const data = await safeReadJson(res);
      const topHospitals: NearbyHospitalItem[] = (data.hospitals || []).slice(0, 3);

      setMessages((prev) =>
        prev.map((m) =>
          m.id === botMsgId
            ? { ...m, hospitals: topHospitals, hospitalsLoading: false }
            : m
        )
      );
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === botMsgId ? { ...m, hospitals: [], hospitalsLoading: false } : m
        )
      );
    }
  };

  const applyAssistantResponse = (data: any, userMsgId: string, isVoiceMessage: boolean) => {
    if (data.sessionId) {
      setSessionId(data.sessionId);
      rememberSessionId(data.sessionId);
      fetchChatSessions();
    }

    if (isVoiceMessage && data.heardText) {
      setMessages((prev) =>
        prev.map((m) => (m.id === userMsgId ? { ...m, heardText: data.heardText } : m))
      );
    }

    const botMsgId = `bot-${Date.now()}`;
    const wantsHospitals = data.action === "FIND_HOSPITAL";

    const botItem: ChatMessageItem = {
      id: botMsgId,
      sender: "bot",
      text: data.reply || data.message,
      urgency: data.urgency || "LOW",
      assessmentType: data.assessmentType,
      severityLabel: data.severityLabel,
      actionChecklist: Array.isArray(data.actionChecklist) ? data.actionChecklist : [],
      safeHomeRemedies: Array.isArray(data.safeHomeRemedies) ? data.safeHomeRemedies : [],
      medicineOptions: Array.isArray(data.medicineOptions) ? data.medicineOptions : [],
      symptoms: data.symptoms || [],
      possibleConditions: data.possibleConditions || [],
      action: data.action || "HOME_CARE",
      hospitalsLoading: wantsHospitals,
    };

    setMessages((prev) => [...prev, botItem]);

    if (wantsHospitals) {
      loadNearbyHospitalsForMessage(botMsgId);
    }

    if ((data.symptoms && data.symptoms.length > 0) || data.urgency === "EMERGENCY") {
      setTriageSummary((prev) => ({
        symptoms: Array.from(new Set([...(prev?.symptoms || []), ...(data.symptoms || [])])),
        possibleConditions: Array.from(
          new Set([...(prev?.possibleConditions || []), ...(data.possibleConditions || [])])
        ),
        isEmergency: Boolean(prev?.isEmergency || data.urgency === "EMERGENCY"),
      }));
    }

    const spokenParts = [botItem.text];
    if (botItem.actionChecklist && botItem.actionChecklist.length > 0) {
      spokenParts.push(botItem.actionChecklist.join(" "));
    }
    if (autoSpeak && botItem.text) {
      speak(spokenParts.join(" "), botMsgId);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Please choose an image file (JPG, PNG, WEBP).");
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      alert("Photo is too large. Please select an image under 6 MB.");
      return;
    }
    if (selectedImagePreview) {
      URL.revokeObjectURL(selectedImagePreview);
    }
    setSelectedImageFile(file);
    setSelectedImagePreview(URL.createObjectURL(file));
    if (imageInputRef.current) {
      imageInputRef.current.value = "";
    }
  };

  const clearSelectedImage = () => {
    setSelectedImageFile(null);
    setSelectedImagePreview(null);
  };

  const sendTextMessage = async (overrideText?: string) => {
    const textToSend = (overrideText ?? input).trim();
    const imageToSend = overrideText ? null : selectedImageFile;
    const previewToShow = overrideText ? null : selectedImagePreview;

    if ((!textToSend && !imageToSend) || loading) return;

    const userMsgId = `user-${Date.now()}`;
    const userItem: ChatMessageItem = {
      id: userMsgId,
      sender: "user",
      text: textToSend || "📷 Uploaded medical photo",
      imageUrl: previewToShow || undefined,
    };

    const historyPayload = messages.slice(-6).map((m) => ({
      sender: m.sender,
      text: m.heardText || m.text,
    }));

    setMessages((prev) => [...prev, userItem]);
    if (!overrideText) {
      setInput("");
      clearSelectedImage();
    }
    setLoading(true);

    try {
      let res: Response;
      if (imageToSend) {
        const formData = new FormData();
        formData.append("image", imageToSend);
        formData.append("language", language);
        if (textToSend) formData.append("text", textToSend);
        if (sessionId) formData.append("sessionId", sessionId);
        formData.append("history", JSON.stringify(historyPayload));

        res = await fetch("/api/chat", {
          method: "POST",
          body: formData,
        });
      } else {
        res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: textToSend,
            language,
            sessionId,
            history: historyPayload,
          }),
        });
      }

      const data = await safeReadJson(res);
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
    const imageToSend = selectedImageFile;
    const previewToShow = selectedImagePreview;

    const userMsgId = `voice-${Date.now()}`;
    const userItem: ChatMessageItem = {
      id: userMsgId,
      sender: "user",
      text: imageToSend ? "🎤 Voice note + Photo" : "🎤 Voice message",
      isVoice: true,
      imageUrl: previewToShow || undefined,
    };

    const historyPayload = messages.slice(-6).map((m) => ({
      sender: m.sender,
      text: m.heardText || m.text,
    }));

    setMessages((prev) => [...prev, userItem]);
    if (imageToSend) clearSelectedImage();
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("audio", blob, "voice-note.webm");
      if (imageToSend) formData.append("image", imageToSend);
      formData.append("language", language);
      if (sessionId) formData.append("sessionId", sessionId);
      formData.append("history", JSON.stringify(historyPayload));

      const res = await fetch("/api/chat", {
        method: "POST",
        body: formData,
      });

      const data = await safeReadJson(res);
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

  // Feature 2: Inline One-Tap 108 Ambulance Dispatch
  const handleInlineSosDispatch = async (msg: ChatMessageItem) => {
    setSosError(null);
    const cleanName = sosName.trim();
    const cleanPhone = sosPhone.trim();

    if (!cleanName || cleanPhone.length < 8) {
      setSosOpenMsgId(msg.id);
      if (cleanName || cleanPhone) {
        setSosError("Please enter patient name and valid phone number.");
      }
      return;
    }

    setSosLoadingMsgId(msg.id);
    try {
      const coords = await getBrowserCoords();
      const addressText = sosLandmark.trim()
        ? `${sosLandmark.trim()} (${coords.fromGps ? "GPS" : "Approx"}: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
        : coords.fromGps
        ? `Live GPS Location (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
        : "Uttarakhand Emergency Pickup (GPS fallback — driver will call)";

      const emergencyType =
        msg.symptoms && msg.symptoms.length > 0
          ? `AI SOS: ${msg.symptoms.slice(0, 3).join(", ")}`
          : "Critical Medical Emergency (AI Chat SOS)";

      const res = await fetch("/api/ambulances/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientName: cleanName,
          patientPhone: cleanPhone,
          pickupAddress: addressText,
          pickupLat: coords.lat,
          pickupLng: coords.lng,
          emergencyType,
          severity: "CRITICAL",
          patientNotes: msg.text.slice(0, 200),
        }),
      });

      const data = await safeReadJson(res);
      if (!res.ok || !data?.booking) {
        throw new Error(data?.message || "Failed to dispatch 108 ambulance");
      }

      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, sosBooking: data.booking } : m))
      );
      setSosOpenMsgId(null);
    } catch (err: any) {
      setSosError(err?.message || "Could not dispatch ambulance. Please call 108 directly.");
    } finally {
      setSosLoadingMsgId(null);
    }
  };

  // Feature 4: Load Patient Prescriptions & Explain in Chosen Language
  const openPrescriptionPanel = async () => {
    setRxPanelOpen((prev) => !prev);
    setRxError(null);
    if (prescriptions.length > 0) return;

    setRxLoading(true);
    try {
      const res = await fetch("/api/prescriptions");
      const data = await safeReadJson(res);
      setRxAuthenticated(Boolean(data.authenticated));
      setPrescriptions(Array.isArray(data.prescriptions) ? data.prescriptions : []);
    } catch {
      setRxError("Could not load your prescriptions.");
    } finally {
      setRxLoading(false);
    }
  };

  const explainPrescription = async (opts: {
    prescriptionId?: string;
    prescription?: PrescriptionRecord;
  }) => {
    if (loading) return;
    setRxError(null);

    const targetId = opts.prescriptionId || opts.prescription?.id || "lookup";
    setRxExplainingId(targetId);

    const userMsgId = `rx-${Date.now()}`;
    const labelText = opts.prescription?.doctor?.name
      ? `💊 Explain Prescription (Dr. ${opts.prescription.doctor.name})`
      : `💊 Explain Prescription (${opts.prescriptionId})`;

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, sender: "user", text: labelText },
    ]);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "explain_prescription",
          prescriptionId: opts.prescriptionId || opts.prescription?.id,
          language,
          sessionId,
        }),
      });

      const data = await safeReadJson(res);
      if (!res.ok) {
        throw new Error(data.message || "Could not explain prescription.");
      }

      setRxPanelOpen(false);
      applyAssistantResponse(data, userMsgId, false);
    } catch (err: any) {
      setRxError(err?.message || "Prescription not found or could not be explained.");
      setMessages((prev) => prev.filter((m) => m.id !== userMsgId));
    } finally {
      setRxExplainingId(null);
      setLoading(false);
    }
  };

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
    }
    stopSpeaking();
    setSessionId(null);
    setMessages([]);
    setTriageSummary(null);
    setSosOpenMsgId(null);
    setSidebarOpen(false);
  };

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${rem < 10 ? "0" : ""}${rem}`;
  };

  return (
    <section className="min-h-screen bg-gradient-to-br from-slate-100 via-emerald-50/40 to-teal-50/50 py-3 sm:py-6 px-2 sm:px-5 flex flex-col items-center">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-7xl bg-white rounded-3xl shadow-2xl ring-1 ring-emerald-950/10 overflow-hidden flex h-[calc(100vh-2.5rem)] min-h-[600px] relative"
      >
        {/* Mobile Sidebar Backdrop */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-20 lg:hidden"
          />
        )}

        {/* Chat History Sidebar */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-30 w-72 bg-slate-50/90 border-r border-slate-200/80 flex flex-col transition-transform duration-200 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          }`}
        >
          <div className="p-4 border-b border-slate-200/80 bg-white space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                  <Bot className="h-4 w-4" />
                </div>
                <span className="text-sm font-bold text-slate-900">Sanjeevani AI</span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close sidebar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <Button
              type="button"
              onClick={handleNewChat}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold h-10 gap-1.5 shadow-sm"
            >
              <Plus className="h-4 w-4" />
              New Chat
            </Button>
          </div>

          <div className="px-4 pt-3 pb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <span>Saved Chats</span>
            <span className="px-1.5 py-0.5 rounded-md bg-slate-200/70 text-slate-600">
              {chatSessions.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1.5">
            {sessionsLoading && chatSessions.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-slate-500 p-3">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                Loading chats...
              </div>
            ) : chatSessions.length === 0 ? (
              <div className="text-xs text-slate-500 p-4 mt-4 rounded-2xl bg-white border border-dashed border-slate-200 text-center space-y-1.5">
                <MessageSquare className="h-6 w-6 text-slate-300 mx-auto" />
                <p className="font-semibold text-slate-600">No saved chats yet</p>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Type, speak, or upload a photo to start your first saved consultation.
                </p>
              </div>
            ) : (
              chatSessions.map((item) => {
                const isActive = item.id === sessionId;
                return (
                  <div
                    key={item.id}
                    onClick={() => loadChatSession(item.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") loadChatSession(item.id);
                    }}
                    className={`group w-full text-left px-3 py-2.5 rounded-xl border transition cursor-pointer flex items-start justify-between gap-2 ${
                      isActive
                        ? "bg-white border-emerald-300 border-l-4 border-l-emerald-600 shadow-sm"
                        : "bg-white/70 border-slate-200/70 hover:bg-white hover:border-emerald-200"
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-semibold text-slate-800 truncate flex items-center gap-1.5">
                        {item.isEmergency && (
                          <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" title="Emergency flagged" />
                        )}
                        <span className="truncate">{item.title}</span>
                      </p>
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold uppercase">
                          {item.language}
                        </span>
                        <span>
                          {item.startedAt
                            ? new Date(item.startedAt).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                              })
                            : ""}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => deleteSavedSession(item.id, e)}
                      title="Delete chat"
                      className="opacity-70 lg:opacity-0 lg:group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Main Chat Column */}
        <div className="flex-1 flex flex-col min-w-0 bg-white">
          {/* Clean Single-Row Top Header */}
          <header className="bg-gradient-to-r from-emerald-700 via-emerald-700 to-teal-700 text-white px-4 sm:px-6 py-3 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 shrink-0"
                aria-label="Open chat history"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
              <div className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center shrink-0">
                <Bot className="h-5 w-5 text-emerald-100" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-sm sm:text-base font-bold tracking-tight truncate">
                    {copy.title}
                  </h1>
                  <span className="hidden sm:inline-flex text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-white/15 border border-white/20 shrink-0">
                    Voice + Vision
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Language Switcher */}
              <div className="flex items-center gap-1.5 bg-white/15 hover:bg-white/20 rounded-full px-3 py-1.5 border border-white/20 transition">
                <Globe className="h-3.5 w-3.5 text-emerald-100 shrink-0" />
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                  aria-label="Select Assistant Language"
                  className="bg-transparent text-xs font-semibold text-white outline-none cursor-pointer [&>option]:text-slate-900"
                >
                  <option value="kumaoni">कुमाऊँनी (Kumaoni)</option>
                  <option value="garhwali">गढ़वाली (Garhwali)</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="en">English</option>
                </select>
              </div>

              {speakingMsgId && (
                <button
                  type="button"
                  onClick={stopSpeaking}
                  className="inline-flex items-center gap-1 text-xs font-bold bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-full shadow animate-pulse"
                >
                  <VolumeX className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Stop</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const next = !autoSpeak;
                  setAutoSpeak(next);
                  if (!next) stopSpeaking();
                }}
                title={autoSpeak ? "Auto voice read-aloud ON" : "Auto voice read-aloud OFF"}
                className="inline-flex items-center gap-1 text-xs font-medium bg-white/15 hover:bg-white/25 border border-white/20 p-2 rounded-full transition"
              >
                {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              </button>

              <Link
                href="/ambulances"
                className="inline-flex items-center gap-1 text-xs font-bold bg-red-500 hover:bg-red-600 text-white px-3 py-1.5 rounded-full shadow-sm transition"
              >
                <Ambulance className="h-3.5 w-3.5" />
                <span>108 SOS</span>
              </Link>
            </div>
          </header>

          {/* Slim Quick Tools & Disclaimer Sub-Bar */}
          <div className="bg-slate-50/90 border-b border-slate-200/80 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openPrescriptionPanel}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border transition ${
                  rxPanelOpen
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                    : "bg-white hover:bg-emerald-50 text-slate-700 border-slate-200"
                }`}
              >
                <Pill className="h-3.5 w-3.5 text-emerald-600" />
                <span className={rxPanelOpen ? "text-white" : ""}>{copy.rxButton}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  sendTextMessage(copy.chips.find((c) => c.isHospital)?.prompt || "Nearest hospital")
                }
                disabled={loading}
                className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white hover:bg-teal-50 text-slate-700 border border-slate-200 px-3 py-1 rounded-full transition"
              >
                <MapPin className="h-3.5 w-3.5 text-teal-600" />
                <span>{copy.hospitalButton}</span>
              </button>

              {triageSummary && (triageSummary.symptoms.length > 0 || triageSummary.isEmergency) && (
                <button
                  type="button"
                  onClick={() => setTriageExpanded((v) => !v)}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border transition ${
                    triageSummary.isEmergency
                      ? "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
                      : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>
                    {triageSummary.isEmergency
                      ? "Emergency Flagged"
                      : `${triageSummary.symptoms.length} Symptom${triageSummary.symptoms.length === 1 ? "" : "s"}`}
                  </span>
                </button>
              )}
            </div>

            <div className="hidden md:flex items-center gap-1.5 text-[11px] text-slate-500">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-500 shrink-0" />
              <span className="truncate max-w-md">{copy.disclaimer}</span>
            </div>
          </div>

          {/* Expandable Triage Summary Drawer (only when clicked) */}
          <AnimatePresence>
            {triageExpanded &&
              triageSummary &&
              (triageSummary.symptoms.length > 0 || triageSummary.isEmergency) && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="border-b border-slate-200 bg-slate-50 px-4 sm:px-6 py-2.5 overflow-hidden"
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-bold text-slate-600 mr-1">Tracked Symptoms:</span>
                    {triageSummary.symptoms.map((sym, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 font-medium text-slate-700"
                      >
                        {sym}
                      </span>
                    ))}
                  </div>
                </motion.div>
              )}
          </AnimatePresence>

        {/* Feature 4: E-Prescription Voice Explainer Drawer */}
        <AnimatePresence>
          {rxPanelOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-b border-emerald-200 bg-emerald-50/70 overflow-hidden"
            >
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-emerald-700" />
                    <h2 className="text-sm font-bold text-emerald-950">
                      E-Prescription Voice Explainer ({language.toUpperCase()})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRxPanelOpen(false)}
                    className="text-slate-500 hover:text-slate-800 p-1"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Lookup by ID */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1 relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={rxLookupId}
                      onChange={(e) => setRxLookupId(e.target.value)}
                      placeholder="Enter Prescription ID or Appointment ID..."
                      className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-emerald-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={!rxLookupId.trim() || loading}
                    onClick={() => explainPrescription({ prescriptionId: rxLookupId.trim() })}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs rounded-xl"
                  >
                    {rxExplainingId === rxLookupId.trim() ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 mr-1" />
                    )}
                    Explain &amp; Listen
                  </Button>
                </div>

                {rxError && <p className="text-xs text-red-600 font-medium">{rxError}</p>}

                {/* Logged-in Patient Prescriptions */}
                {rxLoading ? (
                  <div className="flex items-center gap-2 text-xs text-slate-600 py-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                    Loading your prescriptions...
                  </div>
                ) : !rxAuthenticated ? (
                  <p className="text-xs text-slate-600">
                    <Link href="/login" className="text-emerald-700 font-semibold underline">
                      Sign in
                    </Link>{" "}
                    to see your saved prescriptions automatically, or enter any Prescription ID above.
                  </p>
                ) : prescriptions.length === 0 ? (
                  <p className="text-xs text-slate-600">
                    No saved prescriptions found yet for your account.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                    {prescriptions.map((rx) => (
                      <div
                        key={rx.id}
                        className="bg-white border border-emerald-200 rounded-xl p-3 flex items-center justify-between gap-2 shadow-xs"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 truncate">
                            Dr. {rx.doctor?.name || "Hospital Doctor"}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {rx.appointment?.hospital?.name || "Sanjeevani Clinic"} •{" "}
                            {Array.isArray(rx.medications) ? rx.medications.length : 0} medicine(s)
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {new Date(rx.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          disabled={loading}
                          onClick={() => explainPrescription({ prescription: rx })}
                          className="shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] h-8 px-2.5 rounded-lg"
                        >
                          {rxExplainingId === rx.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <>
                              <Volume2 className="h-3 w-3 mr-1" />
                              Explain
                            </>
                          )}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-5 bg-gradient-to-b from-slate-50/70 to-white">
          <div className="max-w-3xl mx-auto space-y-5">
          {messages.length === 0 && (
            <div className="space-y-4">
              <div className="bg-white border border-emerald-100 rounded-2xl p-4 sm:p-5 shadow-sm flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="h-5 w-5" />
                </div>
                <div className="space-y-2">
                  <p className="text-sm sm:text-base text-slate-800 leading-relaxed">{copy.welcome}</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => speak(copy.welcome, "welcome")}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Listen
                    </button>
                    <button
                      type="button"
                      onClick={openPrescriptionPanel}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900"
                    >
                      <Pill className="h-3.5 w-3.5" />
                      {copy.rxButton}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 px-1">
                  Quick Tap
                </p>
                <div className="flex flex-wrap gap-2">
                  {copy.chips.map((chip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={loading}
                      onClick={() => sendTextMessage(chip.prompt)}
                      className={`text-xs sm:text-sm font-medium px-3.5 py-2 rounded-full border transition shadow-xs inline-flex items-center gap-1.5 ${
                        chip.isEmergency
                          ? "bg-red-50 border-red-200 text-red-700 hover:bg-red-100"
                          : chip.isHospital
                          ? "bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100"
                          : "bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-50"
                      }`}
                    >
                      {chip.isHospital && <MapPin className="h-3.5 w-3.5" />}
                      {chip.isEmergency && <Ambulance className="h-3.5 w-3.5" />}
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
              transition={{ duration: 0.22 }}
              className={`flex items-start gap-2.5 ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
            >
              {msg.sender === "bot" && (
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-1 shadow-xs ${
                    msg.urgency === "EMERGENCY"
                      ? "bg-red-100 text-red-700 border border-red-200"
                      : "bg-emerald-100 text-emerald-700 border border-emerald-200"
                  }`}
                >
                  <Bot className="h-4 w-4" />
                </div>
              )}
              <div className="max-w-[88%] sm:max-w-[82%] space-y-2">
                <div
                  className={`px-4 py-3.5 rounded-2xl text-[13.5px] sm:text-sm shadow-sm whitespace-pre-wrap leading-relaxed ${
                    msg.sender === "user"
                      ? "bg-gradient-to-br from-emerald-600 to-teal-600 text-white rounded-br-sm"
                      : msg.urgency === "EMERGENCY"
                      ? "bg-red-50 border-2 border-red-300 text-red-950 rounded-tl-sm"
                      : "bg-white border border-slate-200/90 text-slate-800 rounded-tl-sm"
                  }`}
                >
                  {msg.imageUrl && (
                    <img
                      src={msg.imageUrl}
                      alt="Uploaded medical photo"
                      className="mb-2 rounded-xl max-h-52 w-auto object-contain border border-white/30 bg-black/10"
                    />
                  )}
                  <p>{msg.text}</p>

                  {msg.heardText && msg.isVoice && (
                    <p className="mt-1.5 pt-1.5 border-t border-white/25 text-xs text-emerald-100">
                      Heard: &ldquo;{msg.heardText}&rdquo;
                    </p>
                  )}

                  {/* Rich First-Aid / Clinical Assessment Card */}
                  {msg.sender === "bot" &&
                    ((msg.actionChecklist && msg.actionChecklist.length > 0) ||
                      (msg.safeHomeRemedies && msg.safeHomeRemedies.length > 0)) && (
                      <div className="mt-3 bg-slate-50 border border-slate-200 rounded-2xl p-3.5 sm:p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                            FIRST-AID ASSESSMENT
                          </span>
                          <span
                            className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${
                              msg.severityLabel === "SEVERE" || msg.urgency === "EMERGENCY"
                                ? "bg-red-50 text-red-700 border-red-200"
                                : msg.severityLabel === "MODERATE" || msg.urgency === "MODERATE"
                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            {msg.severityLabel || (msg.urgency === "EMERGENCY" ? "SEVERE" : msg.urgency || "LOW")} SEVERITY
                          </span>
                        </div>

                        {msg.assessmentType && (
                          <p className="text-xs text-slate-600">
                            Detected Type:{" "}
                            <span className="font-bold text-slate-900">{msg.assessmentType}</span>
                          </p>
                        )}

                        {msg.actionChecklist && msg.actionChecklist.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              ACTION CHECKLIST:
                            </p>
                            <div className="space-y-1.5">
                              {msg.actionChecklist.map((step, idx) => {
                                const checkKey = `${msg.id}-step-${idx}`;
                                const checked = Boolean(checkedSteps[checkKey]);
                                return (
                                  <label
                                    key={checkKey}
                                    className="flex items-start gap-2 text-xs text-slate-800 cursor-pointer select-none"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        setCheckedSteps((prev) => ({
                                          ...prev,
                                          [checkKey]: !prev[checkKey],
                                        }))
                                      }
                                      className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                    />
                                    <span className={checked ? "line-through text-slate-400" : ""}>
                                      {step}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {msg.safeHomeRemedies && msg.safeHomeRemedies.length > 0 && (
                          <div className="pt-2.5 border-t border-slate-200 space-y-1.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              SAFE HOME REMEDIES:
                            </p>
                            <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700">
                              {msg.safeHomeRemedies.map((rem, idx) => (
                                <li key={idx}>{rem}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                  {/* Supportive Advice / OTC Care Option Cards */}
                  {msg.sender === "bot" && msg.medicineOptions && msg.medicineOptions.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {msg.medicineOptions.map((opt, idx) => (
                        <div
                          key={idx}
                          className="bg-emerald-50/70 border border-emerald-200 rounded-xl px-3 py-2 flex items-center gap-2.5 text-xs text-slate-800"
                        >
                          <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-md bg-white border border-emerald-300 text-emerald-700">
                            {language === "en" ? "Advice" : "सलाह"}
                          </span>
                          <span className="font-medium">{opt}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {msg.sender === "bot" && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200/70 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          const fullSpeech = [
                            msg.text,
                            ...(msg.actionChecklist || []),
                            ...(msg.safeHomeRemedies || []),
                          ].join(" ");
                          speak(fullSpeech, msg.id);
                        }}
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

                {/* Feature 3: Inline Top-3 Nearest Hospitals Card */}
                {msg.sender === "bot" && msg.hospitalsLoading && (
                  <div className="bg-white border border-teal-200 rounded-2xl p-3.5 flex items-center gap-2 text-xs text-teal-800 shadow-xs">
                    <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                    Detecting location &amp; finding nearest hospitals / PHCs...
                  </div>
                )}

                {msg.sender === "bot" && !msg.hospitalsLoading && msg.hospitals && (
                  <div className="bg-teal-50/80 border border-teal-200 rounded-2xl p-3 space-y-2.5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-teal-900 flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-teal-700" />
                        Nearest Verified Hospitals &amp; PHCs
                      </span>
                      <Link
                        href="/hospitals-near-me"
                        className="text-[11px] font-semibold text-teal-700 hover:underline"
                      >
                        Full Map →
                      </Link>
                    </div>

                    {msg.hospitals.length === 0 ? (
                      <p className="text-xs text-slate-600">
                        No hospitals returned right now. View all facilities on{" "}
                        <Link href="/hospitals-near-me" className="underline font-semibold">
                          Hospitals Near Me
                        </Link>
                        .
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {msg.hospitals.map((h) => (
                          <div
                            key={h.id}
                            className="bg-white border border-teal-100 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="text-xs font-bold text-slate-900">{h.name}</p>
                                {h.distance !== null && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                    {h.distance} km
                                  </span>
                                )}
                                {h.emergencyServices && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                                    24×7 Emergency
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500">
                                {h.address}, {h.city}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              {h.phone && (
                                <a
                                  href={`tel:${h.phone}`}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  <PhoneCall className="h-3 w-3" />
                                  Call
                                </a>
                              )}
                              {h.latitude && h.longitude && (
                                <a
                                  href={`https://www.google.com/maps/dir/?api=1&destination=${h.latitude},${h.longitude}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  <Navigation className="h-3 w-3" />
                                  Directions
                                </a>
                              )}
                              <Link
                                href={`/appointments/hospitals/${h.id}/departments`}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                              >
                                Book OPD
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Feature 2: One-Tap Inline 108 Ambulance SOS Card */}
                {msg.sender === "bot" &&
                  (msg.action === "CALL_108" || msg.urgency === "EMERGENCY") &&
                  (msg.sosBooking ? (
                    <div className="bg-emerald-700 text-white rounded-2xl p-4 shadow-md space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-5 w-5 text-emerald-200 shrink-0" />
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wide">
                              108 Ambulance Dispatched • {msg.sosBooking.bookingCode}
                            </p>
                            <p className="text-xs text-emerald-100">
                              ETA ~{msg.sosBooking.etaMinutes || 8} mins • ₹0 Free Service
                            </p>
                          </div>
                        </div>
                        <Link
                          href={`/ambulances/tracking/${msg.sosBooking.id}`}
                          className="px-3.5 py-2 rounded-xl bg-white text-emerald-800 font-bold text-xs hover:bg-emerald-50 transition shrink-0"
                        >
                          Track Live →
                        </Link>
                      </div>
                      {msg.sosBooking.ambulance && (
                        <p className="text-xs text-emerald-100 border-t border-white/20 pt-2">
                          Driver: {msg.sosBooking.ambulance.driverName} (
                          {msg.sosBooking.ambulance.licensePlate}) •{" "}
                          <a
                            href={`tel:${msg.sosBooking.ambulance.contactNumber}`}
                            className="underline font-semibold"
                          >
                            {msg.sosBooking.ambulance.contactNumber}
                          </a>
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="bg-red-600 text-white rounded-2xl p-3.5 shadow-md space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <Ambulance className="h-6 w-6 shrink-0" />
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wide">
                              Free 108 Emergency Dispatch
                            </p>
                            <p className="text-xs text-red-100">
                              One-tap GPS dispatch or call 108 immediately
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={sosLoadingMsgId === msg.id}
                            onClick={() => handleInlineSosDispatch(msg)}
                            className="px-3.5 py-2 rounded-xl bg-white text-red-700 font-bold text-xs hover:bg-red-50 transition inline-flex items-center gap-1.5"
                          >
                            {sosLoadingMsgId === msg.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <MapPin className="h-3.5 w-3.5" />
                            )}
                            Dispatch 108 Now (GPS)
                          </button>
                          <a
                            href="tel:108"
                            className="px-3 py-2 rounded-xl bg-red-800 text-white font-bold text-xs hover:bg-red-900 transition inline-flex items-center gap-1"
                          >
                            <PhoneCall className="h-3.5 w-3.5" />
                            Call 108
                          </a>
                        </div>
                      </div>

                      {/* Quick inline patient phone/name prompt if needed */}
                      {sosOpenMsgId === msg.id && (
                        <div className="bg-red-700/80 border border-red-400/40 rounded-xl p-3 space-y-2">
                          <p className="text-[11px] font-semibold text-red-50">
                            Enter patient contact to share GPS &amp; dispatch nearest 108 unit:
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={sosName}
                              onChange={(e) => setSosName(e.target.value)}
                              placeholder="Patient Name *"
                              className="px-3 py-1.5 rounded-lg text-xs text-slate-900 bg-white focus:outline-none"
                            />
                            <input
                              type="tel"
                              value={sosPhone}
                              onChange={(e) => setSosPhone(e.target.value)}
                              placeholder="Mobile Number *"
                              className="px-3 py-1.5 rounded-lg text-xs text-slate-900 bg-white focus:outline-none"
                            />
                            <input
                              type="text"
                              value={sosLandmark}
                              onChange={(e) => setSosLandmark(e.target.value)}
                              placeholder="Village / Landmark (optional)"
                              className="px-3 py-1.5 rounded-lg text-xs text-slate-900 bg-white focus:outline-none"
                            />
                          </div>
                          {sosError && <p className="text-[11px] text-amber-200">{sosError}</p>}
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setSosOpenMsgId(null)}
                              className="text-[11px] text-red-100 hover:underline px-2 py-1"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={sosLoadingMsgId === msg.id}
                              onClick={() => handleInlineSosDispatch(msg)}
                              className="px-3.5 py-1.5 rounded-lg bg-white text-red-700 font-bold text-xs hover:bg-red-50 inline-flex items-center gap-1"
                            >
                              {sosLoadingMsgId === msg.id && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              Confirm &amp; Dispatch 108
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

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
            <div className="flex items-start gap-2.5 justify-start">
              <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="h-4 w-4" />
              </div>
              <div className="bg-white border border-emerald-100 px-4 py-3 rounded-2xl rounded-tl-sm text-sm text-slate-600 flex items-center gap-2 shadow-sm">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                <span>{copy.thinkingText}</span>
              </div>
            </div>
          )}

          {isRecordingAudio && (
            <div className="flex justify-center">
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-2 animate-pulse shadow-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
                {copy.recordingText} ({formatDuration(recordingSeconds)})
              </div>
            </div>
          )}

          {isDictating && (
            <div className="flex justify-center">
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-2 rounded-full text-xs font-semibold animate-pulse shadow-xs">
                {copy.listeningText}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Live Speaking Bar + Modern Composer */}
        {speakingMsgId && (
          <div className="border-t border-emerald-200 bg-emerald-50/90 px-4 sm:px-6 py-2">
            <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-900 flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-emerald-600 animate-pulse" />
                Reading response aloud...
              </span>
              <Button
                type="button"
                size="sm"
                onClick={stopSpeaking}
                className="h-7 px-3 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold gap-1 shadow-xs"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop Speaking
              </Button>
            </div>
          </div>
        )}

        <div className="border-t border-slate-200/80 bg-slate-50/70 px-3 sm:px-6 py-3 shrink-0">
          <div className="max-w-3xl mx-auto space-y-2.5">
          {/* Selected Photo Preview Strip */}
          {selectedImagePreview && (
            <div className="flex items-center justify-between gap-3 bg-white border border-emerald-200 rounded-2xl px-3 py-2 shadow-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={selectedImagePreview}
                  alt="Preview"
                  className="w-12 h-12 rounded-xl object-cover border border-emerald-200 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-900 truncate">
                    {selectedImageFile?.name || "Photo attached"}
                  </p>
                  <p className="text-[11px] text-emerald-700">
                    Add a question, speak, or tap Send to inspect this photo
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearSelectedImage}
                className="p-1.5 rounded-full hover:bg-emerald-100 text-emerald-800 shrink-0"
                aria-label="Remove photo"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 bg-white border border-slate-200/90 rounded-full p-1.5 shadow-sm focus-within:ring-2 focus-within:ring-emerald-500/40 focus-within:border-emerald-400 transition">
            {/* Hidden Image Picker (supports Camera on Mobile & File Picker on Desktop) */}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
            />

            <Button
              type="button"
              variant="ghost"
              onClick={() => imageInputRef.current?.click()}
              disabled={loading || isRecordingAudio}
              title="Upload photo of medicine strip, prescription, or injury"
              className={`rounded-full h-10 w-10 p-0 shrink-0 ${
                selectedImageFile
                  ? "bg-emerald-100 text-emerald-800"
                  : "text-slate-500 hover:text-emerald-700 hover:bg-emerald-50"
              }`}
            >
              <Camera className="h-4 w-4" />
            </Button>

            <input
              type="text"
              value={input}
              placeholder={copy.placeholder}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !loading) sendTextMessage();
              }}
              disabled={loading || isRecordingAudio}
              className="flex-1 bg-transparent px-2 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none disabled:opacity-60 min-w-0"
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
              className={`rounded-full h-10 px-3.5 font-semibold transition shrink-0 ${
                isRecordingAudio
                  ? "bg-red-600 hover:bg-red-700 text-white animate-pulse"
                  : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200"
              }`}
            >
              {isRecordingAudio ? (
                <span className="flex items-center gap-1.5 text-xs">
                  <Square className="h-3.5 w-3.5 fill-current" />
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
              variant="ghost"
              onClick={toggleLiveDictation}
              disabled={loading || isRecordingAudio}
              title="Dictate into text box"
              className={`rounded-full h-10 w-10 p-0 shrink-0 ${
                isDictating
                  ? "bg-emerald-100 text-emerald-700"
                  : "text-slate-500 hover:text-emerald-700 hover:bg-slate-100"
              }`}
            >
              <Keyboard className="h-4 w-4" />
            </Button>

            {/* Send Text / Photo */}
            <Button
              type="button"
              onClick={() => sendTextMessage()}
              disabled={loading || (!input.trim() && !selectedImageFile) || isRecordingAudio}
              className="rounded-full h-10 w-10 p-0 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs shrink-0 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
          </div>
        </div>
        </div>
      </motion.div>
    </section>
  );
}

export default function ChatAssistantPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-emerald-50 flex items-center justify-center text-emerald-800 text-sm">
          Loading Sanjeevani Swasthya AI...
        </div>
      }
    >
      <ChatAssistantInner />
    </Suspense>
  );
}
