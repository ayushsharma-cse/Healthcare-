import { GoogleGenerativeAI, SchemaType, type Part, type ResponseSchema } from "@google/generative-ai";
import prisma from "@/lib/prisma";
import kb from "@/backend/data/regional-medical-kb.json";

export type SupportedLanguage = "en" | "hi" | "garhwali" | "kumaoni";
export type UrgencyLevel = "LOW" | "MODERATE" | "EMERGENCY";
export type SuggestedAction = "HOME_CARE" | "BOOK_DOCTOR" | "CALL_108" | "FIND_HOSPITAL";

export interface PrescriptionMedItem {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

export interface PrescriptionExplainInput {
  id?: string;
  doctorName?: string;
  hospitalName?: string;
  medications: PrescriptionMedItem[];
  notes?: string | null;
}

export interface ChatTurnInput {
  sender: "user" | "bot";
  text: string;
}

export interface AssistantStructuredResult {
  heardText: string;
  reply: string;
  urgency: UrgencyLevel;
  assessmentType?: string;
  severityLabel?: "LOW" | "MODERATE" | "SEVERE";
  actionChecklist?: string[];
  safeHomeRemedies?: string[];
  medicineOptions?: string[];
  symptoms: string[];
  possibleConditions: string[];
  action: SuggestedAction;
  clarificationNeeded: boolean;
  matchedTopics: string[];
  usedFallback?: boolean;
}

interface LexiconEntry {
  id: string;
  concept: string;
  urgencyHint: UrgencyLevel;
  keywords: string[];
  kumaoniTerms: string[];
  garhwaliTerms: string[];
  clinicalMeaning: string;
}

interface ExamplePair {
  topic: string;
  urgency: UrgencyLevel;
  kumaoni: { user: string; assistant: string };
  garhwali: { user: string; assistant: string };
  hindi: { user: string; assistant: string };
  english: { user: string; assistant: string };
}

const LEXICON = kb.lexicon as LexiconEntry[];
const EXAMPLES = kb.examples as ExamplePair[];
const GEMINI_MODEL_CANDIDATES = [
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.8-flash",
  "gemini-3.1-flash-lite-preview",
] as const;

async function generateWithModelFallback(params: {
  apiKey: string;
  systemInstruction: string;
  generationConfig: Record<string, unknown>;
  contents: Part[] | string;
}) {
  const genAI = new GoogleGenerativeAI(params.apiKey);
  let lastError: unknown = null;

  for (const modelName of GEMINI_MODEL_CANDIDATES) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction: params.systemInstruction,
        generationConfig: params.generationConfig,
      });
      return await model.generateContent(params.contents);
    } catch (err) {
      lastError = err;
      console.warn(`Gemini model ${modelName} failed, trying fallback:`, (err as Error)?.message);
    }
  }

  throw lastError || new Error("All Gemini models failed");
}

const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  en: "English",
  hi: "Hindi (हिन्दी)",
  garhwali: "Garhwali (गढ़वाली)",
  kumaoni: "Kumaoni (कुमाऊँनी)",
};

const DIALECT_GUIDANCE: Record<SupportedLanguage, string> = {
  en: "Reply in clear, empathetic, simple English suitable for patients.",
  hi: "Reply strictly in natural Hindi using Devanagari script. Avoid English words unless it is a common medical term like ORS or BP.",
  garhwali: [
    "Reply strictly in natural Garhwali (गढ़वाली) using Devanagari script.",
    "Use authentic Garhwali grammar, pronouns, and auxiliaries (such as: छ/छौ/छन, तै, बटी, कख, केम, मेरो/मेरी, तुम, करिया, रखिया, मिललो, हुणु छ).",
    "Do NOT drift into standard Hindi verb endings like है, हूँ, रहा है, कीजिए, करें.",
    "Only keep essential medical terms like ORS, BP, या 108 if needed; keep everything else simple village-friendly Garhwali.",
  ].join(" "),
  kumaoni: [
    "Reply strictly in natural Kumaoni (कुमाऊँनी) using Devanagari script.",
    "Use authentic Kumaoni grammar, pronouns, and auxiliaries (such as: छ/छू/छन, तै, बटी, काँ, क्ये, म्यर/मेरो, त्वील/तुम, करिया, रखिया, भल, हुणो छ).",
    "Do NOT drift into standard Hindi verb endings like है, हूँ, रहा है, कीजिए, करें.",
    "Only keep essential medical terms like ORS, BP, या 108 if needed; keep everything else simple village-friendly Kumaoni.",
  ].join(" "),
};

const RESPONSE_SCHEMA: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    heardText: {
      type: SchemaType.STRING,
      description:
        "If audio was provided, accurate transcription/summary of what the user said in its original language/script. If text was provided, return the user text cleanly.",
    },
    reply: {
      type: SchemaType.STRING,
      description:
        "Detailed, warm, empathetic, medically safe explanation written strictly in the requested target language and script (3-6 helpful sentences explaining what it may be, rest/care advice, and when to seek doctor/hospital care).",
    },
    assessmentType: {
      type: SchemaType.STRING,
      description: "Short 1-4 word detected condition or injury type (e.g., 'Weakness & Fatigue', 'Headache', 'Severe Cut / Bleeding').",
    },
    severityLabel: {
      type: SchemaType.STRING,
      format: "enum",
      enum: ["LOW", "MODERATE", "SEVERE"],
      description: "Overall clinical severity label for the assessment card.",
    },
    actionChecklist: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description:
        "3 to 4 concrete, step-by-step first-aid or care actions written strictly in the target language (clear, actionable sentences).",
    },
    safeHomeRemedies: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description:
        "2 to 4 safe home-care remedies in the target language; for SEVERE emergencies, give 1 clear warning in the target language stating home remedies are not safe and immediate hospital/108 care is required.",
    },
    medicineOptions: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description:
        "Up to 3 safe OTC / supportive options (such as ORS, Paracetamol, Vitamin C, hydration) phrased gently in the target language (e.g., 'Oral Rehydration Solution (ORS) — पानी की कमी खातिर एक ठीक विकल्प छ।'); return empty [] for critical trauma/emergencies or prescription-only scenarios.",
    },
    urgency: {
      type: SchemaType.STRING,
      format: "enum",
      enum: ["LOW", "MODERATE", "EMERGENCY"],
      description:
        "EMERGENCY for chest pain, breathing trouble, heavy bleeding, unconsciousness, stroke signs, snakebite, or severe pregnancy emergency; MODERATE for persistent fever >2 days, repeated vomiting, dizziness; LOW for mild symptoms.",
    },
    symptoms: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description: "Extracted clinical symptoms in concise English (e.g., ['fever', 'headache']).",
    },
    possibleConditions: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description: "Up to 3 possible general non-diagnostic causes in concise English.",
    },
    action: {
      type: SchemaType.STRING,
      format: "enum",
      enum: ["HOME_CARE", "BOOK_DOCTOR", "CALL_108", "FIND_HOSPITAL"],
      description:
        "Recommended next action aligned with urgency; use FIND_HOSPITAL when the user asks for nearby hospitals, clinics, or PHCs.",
    },
    clarificationNeeded: {
      type: SchemaType.BOOLEAN,
      description: "True if audio was unclear or symptoms were too vague and a follow-up question was asked.",
    },
  },
  required: [
    "heardText",
    "reply",
    "urgency",
    "symptoms",
    "possibleConditions",
    "action",
    "assessmentType",
    "severityLabel",
    "actionChecklist",
    "safeHomeRemedies",
    "medicineOptions",
    "clarificationNeeded",
  ],
};

function getExampleByLang(ex: ExamplePair, language: SupportedLanguage) {
  if (language === "kumaoni") return ex.kumaoni;
  if (language === "garhwali") return ex.garhwali;
  if (language === "hi") return ex.hindi;
  return ex.english;
}

/**
 * Retrieve matching lexicon concepts and dialect examples using keyword & substring scoring.
 */
export function retrieveRegionalContext(queryText: string, language: SupportedLanguage) {
  const normalized = queryText.toLowerCase().trim();

  const scoredLexicon = LEXICON.map((entry) => {
    let score = 0;
    for (const kw of entry.keywords) {
      if (normalized && normalized.includes(kw.toLowerCase())) {
        score += kw.length > 4 ? 3 : 2;
      }
    }
    return { entry, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  const matchedEntries = scoredLexicon.map((s) => s.entry);
  const matchedTopicIds = matchedEntries.map((m) => m.id);

  // Pick examples matching detected topics, plus baseline examples to anchor dialect grammar
  const topicMatchedExamples = EXAMPLES.filter((ex) => matchedTopicIds.includes(ex.topic));
  const fallbackExamples = EXAMPLES.filter((ex) => !matchedTopicIds.includes(ex.topic)).slice(
    0,
    Math.max(0, 4 - topicMatchedExamples.length)
  );
  const selectedExamples = [...topicMatchedExamples, ...fallbackExamples].slice(0, 4);

  // For audio-only requests (empty text), include the full concise lexicon so Gemini recognizes all regional idioms
  const lexiconForPrompt = matchedEntries.length > 0 ? matchedEntries.slice(0, 4) : LEXICON;

  const lexiconText = lexiconForPrompt
    .map(
      (item) =>
        `- ${item.concept} [${item.urgencyHint}]: Kumaoni (${item.kumaoniTerms.join(", ")}) | Garhwali (${item.garhwaliTerms.join(", ")}) -> ${item.clinicalMeaning}`
    )
    .join("\n");

  const examplesText = selectedExamples
    .map((ex, idx) => {
      const pair = getExampleByLang(ex, language);
      return `Example ${idx + 1} (${ex.topic}, ${ex.urgency}):\nUser: ${pair.user}\nAssistant: ${pair.assistant}`;
    })
    .join("\n\n");

  const hasEmergencyKeyword = matchedEntries.some((m) => m.urgencyHint === "EMERGENCY");

  return {
    matchedTopicIds,
    hasEmergencyKeyword,
    lexiconText,
    examplesText,
  };
}

function buildSystemInstruction(
  language: SupportedLanguage,
  lexiconText: string,
  examplesText: string
): string {
  return [
    "You are Sanjeevani AI Swasthya Sahayak, an empathetic rural healthcare triage assistant for Uttarakhand, India.",
    `Target Language: ${LANGUAGE_LABELS[language]}.`,
    DIALECT_GUIDANCE[language],
    "",
    "CLINICAL & SAFETY RULES:",
    "1. Understand the user's message whether it arrives as text (Devanagari or Romanized) OR spoken audio in Kumaoni, Garhwali, Hindi, or English.",
    "2. If audio is noisy, unclear, or the symptom is too vague (e.g., 'I feel unwell'), set clarificationNeeded=true and ask 1 polite follow-up question in the target language instead of guessing.",
    "3. Write rich, helpful, reassuring answers in 'reply' (3-6 clear sentences in the target language) — NOT one-liners. Also fill 'assessmentType', 'severityLabel', 'actionChecklist' (3-4 actionable steps), 'safeHomeRemedies' (2-4 safe remedies or clear no-home-remedy warning if severe), and 'medicineOptions' (only safe supportive OTC/ORS/nutritional options when mild/moderate; leave empty [] for severe emergencies).",
    "4. For mild symptoms (LOW urgency): explain possible simple causes (like fatigue, dehydration, mild viral), give safe home care (rest, hydration, ORS, warm water/steam, balanced food), and mention warning signs.",
    "5. For moderate/persistent symptoms (MODERATE urgency): give detailed comfort guidance AND clearly advise consulting a doctor or booking a video consultation (action='BOOK_DOCTOR').",
    "6. For RED FLAG emergencies (chest pain, difficulty breathing, heavy bleeding, unconsciousness, stroke signs, snakebite, severe pregnancy pain/bleeding): set urgency='EMERGENCY', severityLabel='SEVERE', action='CALL_108', put immediate first-aid steps in 'actionChecklist', warn clearly in 'safeHomeRemedies' that no home remedy can replace urgent hospital care, and leave 'medicineOptions' empty [].",
    "7. If the user asks where the nearest hospital, clinic, PHC, or CHC is, set action='FIND_HOSPITAL' and tell them in the target language that nearby hospitals are shown below.",
    "8. IMAGE / PHOTO ANALYSIS RULES (when a photo is attached):",
    "   - Medicine strip/bottle/backside: identify visible medicine names, active composition/salt, what it is commonly used for, dosage/precautions printed on the pack, and put key guidance in 'actionChecklist' & 'medicineOptions'.",
    "   - Paper prescription (handwritten or printed): read every clearly visible medicine name, dose, timing (morning/afternoon/night, before/after food), and duration, and explain them step-by-step in simple target-language sentences. If any handwriting is blurry or unreadable, explicitly state what cannot be read clearly and advise confirming with a pharmacist or doctor (action='BOOK_DOCTOR').",
    "   - Wound, cut, burn, swelling, or skin rash: assess visual severity carefully; provide clean first-aid steps in 'actionChecklist' and safe care in 'safeHomeRemedies'. If deep cut, heavy bleeding, severe burn, or signs of severe infection, set urgency='EMERGENCY', severityLabel='SEVERE', and action='CALL_108'.",
    "   - Lab/BP/sugar report: explain what visible readings mean in plain language and advise doctor review if abnormal.",
    "   - Blurry or non-medical photo: set clarificationNeeded=true and politely ask the user to upload a clearer photo.",
    "9. Never prescribe prescription-only drugs or antibiotics by name as a new recommendation (only explain ones already written/printed in the user's photo). Keep text free of markdown symbols like ** or # so text-to-speech reads cleanly.",
    "",
    "REGIONAL MEDICAL LEXICON (Kumaoni / Garhwali -> Clinical Meaning):",
    lexiconText,
    "",
    `AUTHENTIC ${LANGUAGE_LABELS[language].toUpperCase()} RESPONSE EXAMPLES (Match this exact dialect style):`,
    examplesText,
  ].join("\n");
}

function getEmergencyLocalizedReply(language: SupportedLanguage): string {
  switch (language) {
    case "kumaoni":
      return "यो गंभीर आपातकाल हो सकुं छ। कृपा करिक बिल्कुल देर नी करिया, आराम से बैठ जावा अर अभी नीचे दिया बटन से मुफ्त 108 एम्बुलेंस बुलाइक नजदीकी अस्पताल जावा।";
    case "garhwali":
      return "यो गंभीर लक्षण छौ, बिल्कुल इंतजार नी करिया। शांति से बैठ जावा अर अभी नीचे दिया बटन से मुफ्त 108 एम्बुलेंस बुलाइक नजदीकी अस्पताल जावा।";
    case "hi":
      return "यह एक गंभीर मेडिकल इमरजेंसी हो सकती है। कृपया बिल्कुल देरी न करें, आराम से बैठ जाएं और तुरंत नीचे दिए गए बटन से मुफ्त 108 एम्बुलेंस बुलाकर अस्पताल जाएं।";
    default:
      return "This sounds like a potential medical emergency. Please stay calm, rest safely, and immediately dispatch a free 108 ambulance using the button below.";
  }
}

function getHospitalFinderLocalizedReply(language: SupportedLanguage): string {
  switch (language) {
    case "kumaoni":
      return "तुमर लोकेशन के हिसाब से सबसे नजदीकी अस्पताल अर स्वास्थ्य केंद्र नीचे दिखाए गए छन।";
    case "garhwali":
      return "तुमारी लोकेशन के हिसाब से नजदीकी अस्पताल की सूची नीचे दिखाई गे छौ।";
    case "hi":
      return "आपकी लोकेशन के आधार पर सबसे नजदीकी अस्पताल और स्वास्थ्य केंद्र नीचे दिखाए गए हैं।";
    default:
      return "Here are the nearest verified hospitals and PHCs based on your location below.";
  }
}

export function getMissingKeyMessage(language: SupportedLanguage): string {
  switch (language) {
    case "kumaoni":
      return "AI सेवा अभी कॉन्फ़िगर नी छ (GEMINI_API_KEY सेट नी छ)। आपातकाल में तुरंत 108 एम्बुलेंस बुलावा या डॉक्टर से परामर्श लिया।";
    case "garhwali":
      return "AI सेवा अभी चालू नी छ (GEMINI_API_KEY सेट नी छ)। किसी भी परेशानी में तुरंत 108 एम्बुलेंस या डॉक्टर से संपर्क करा।";
    case "hi":
      return "AI सेवा अभी कॉन्फ़िगर नहीं है (सर्वर पर GEMINI_API_KEY सेट करें)। आपात स्थिति में तुरंत 108 एम्बुलेंस या डॉक्टर से संपर्क करें।";
    default:
      return "AI service is not configured yet (please set GEMINI_API_KEY in .env). For urgent care, use 108 Ambulance SOS or book a doctor consultation.";
  }
}

export async function generateRegionalAssistantReply(params: {
  text?: string;
  audioBase64?: string;
  audioMimeType?: string;
  imageBase64?: string;
  imageMimeType?: string;
  language: SupportedLanguage;
  history?: ChatTurnInput[];
}): Promise<AssistantStructuredResult> {
  const {
    text = "",
    audioBase64,
    audioMimeType,
    imageBase64,
    imageMimeType,
    language,
    history = [],
  } = params;
  const trimmedText = text.trim();

  const context = retrieveRegionalContext(trimmedText, language);
  const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;

  if (!apiKey) {
    if (context.hasEmergencyKeyword) {
      return {
        heardText: trimmedText,
        reply: getEmergencyLocalizedReply(language),
        urgency: "EMERGENCY",
        symptoms: context.matchedTopicIds,
        possibleConditions: ["Potential acute emergency"],
        action: "CALL_108",
        clarificationNeeded: false,
        matchedTopics: context.matchedTopicIds,
        usedFallback: true,
      };
    }

    if (context.matchedTopicIds.includes("nearest_hospital")) {
      return {
        heardText: trimmedText,
        reply: getHospitalFinderLocalizedReply(language),
        urgency: "MODERATE",
        symptoms: [],
        possibleConditions: [],
        action: "FIND_HOSPITAL",
        clarificationNeeded: false,
        matchedTopics: context.matchedTopicIds,
        usedFallback: true,
      };
    }

    return {
      heardText: trimmedText,
      reply: getMissingKeyMessage(language),
      urgency: "LOW",
      symptoms: context.matchedTopicIds,
      possibleConditions: [],
      action: "BOOK_DOCTOR",
      clarificationNeeded: false,
      matchedTopics: context.matchedTopicIds,
      usedFallback: true,
    };
  }

  const historySnippet = history
    .slice(-6)
    .map((h) => `${h.sender === "user" ? "Patient" : "Assistant"}: ${h.text}`)
    .join("\n");

  const parts: Part[] = [];
  const hasAudio = Boolean(audioBase64 && audioMimeType);
  const hasImage = Boolean(imageBase64 && imageMimeType);

  if (hasImage) {
    parts.push({
      inlineData: {
        data: imageBase64!,
        mimeType: imageMimeType!,
      },
    });
  }

  if (hasAudio) {
    parts.push({
      inlineData: {
        data: audioBase64!,
        mimeType: audioMimeType!,
      },
    });
  }

  const promptLines: string[] = [];
  if (historySnippet) {
    promptLines.push(`Recent conversation:\n${historySnippet}`);
  }
  if (hasImage) {
    promptLines.push(
      "The patient uploaded the attached medical photo (it may be the backside/front of a medicine strip/bottle, a handwritten or printed prescription, a wound/rash/injury, or a lab report)."
    );
    promptLines.push(
      "Inspect the photo thoroughly, identify what it is in 'assessmentType', read any visible text/composition/dosage, and explain everything clearly and safely in the target language in 'reply', 'actionChecklist', 'safeHomeRemedies', and 'medicineOptions'."
    );
  }
  if (hasAudio) {
    promptLines.push(
      `The patient also spoke in the attached audio (expected language/dialect: ${LANGUAGE_LABELS[language]}, though they may mix Hindi/English). Transcribe what they said in 'heardText'.`
    );
  }
  if (trimmedText) {
    promptLines.push(`Patient message: ${trimmedText}`);
  } else if (hasImage && !hasAudio) {
    promptLines.push(
      "Patient did not add text; set 'heardText' to a short description of what the uploaded photo shows, and provide a full explanation in the target language."
    );
  }

  parts.push({
    text: promptLines.join("\n\n"),
  });

  const response = await generateWithModelFallback({
    apiKey,
    systemInstruction: buildSystemInstruction(language, context.lexiconText, context.examplesText),
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.35,
    },
    contents: parts,
  });
  const rawJson = response.response.text().trim();
  const parsed = JSON.parse(rawJson) as Omit<AssistantStructuredResult, "matchedTopics">;

  // Deterministic safety guardrail: also inspect AI-transcribed heardText against red-flag lexicon
  const postContext = retrieveRegionalContext(`${trimmedText} ${parsed.heardText || ""}`, language);
  const isEmergency = parsed.urgency === "EMERGENCY" || postContext.hasEmergencyKeyword;

  const urgency: UrgencyLevel = isEmergency
    ? "EMERGENCY"
    : parsed.urgency === "MODERATE"
    ? "MODERATE"
    : "LOW";

  const isHospitalQuery =
    parsed.action === "FIND_HOSPITAL" ||
    postContext.matchedTopicIds.includes("nearest_hospital");

  const action: SuggestedAction = isEmergency
    ? "CALL_108"
    : isHospitalQuery
    ? "FIND_HOSPITAL"
    : urgency === "MODERATE" && parsed.action === "HOME_CARE"
    ? "BOOK_DOCTOR"
    : parsed.action || "HOME_CARE";

  // Ensure emergency replies always reinforce urgent 108 action if overridden deterministically
  const finalReply =
    isEmergency && parsed.urgency !== "EMERGENCY"
      ? `${parsed.reply} ${getEmergencyLocalizedReply(language)}`
      : parsed.reply;

  return {
    heardText: parsed.heardText || trimmedText,
    reply: finalReply.replace(/[*#`]/g, "").trim(),
    urgency,
    assessmentType: parsed.assessmentType || "Health Assessment",
    severityLabel:
      urgency === "EMERGENCY"
        ? "SEVERE"
        : parsed.severityLabel === "SEVERE"
        ? "SEVERE"
        : parsed.severityLabel === "MODERATE" || urgency === "MODERATE"
        ? "MODERATE"
        : "LOW",
    actionChecklist: Array.isArray(parsed.actionChecklist)
      ? parsed.actionChecklist.slice(0, 5)
      : [],
    safeHomeRemedies: Array.isArray(parsed.safeHomeRemedies)
      ? parsed.safeHomeRemedies.slice(0, 5)
      : [],
    medicineOptions: isEmergency
      ? []
      : Array.isArray(parsed.medicineOptions)
      ? parsed.medicineOptions.slice(0, 4)
      : [],
    symptoms: Array.isArray(parsed.symptoms) ? parsed.symptoms.slice(0, 6) : [],
    possibleConditions: Array.isArray(parsed.possibleConditions)
      ? parsed.possibleConditions.slice(0, 3)
      : [],
    action,
    clarificationNeeded: Boolean(parsed.clarificationNeeded),
    matchedTopics: Array.from(new Set([...context.matchedTopicIds, ...postContext.matchedTopicIds])),
  };
}

/**
 * Persist conversation turns and clinical triage report to MongoDB via Prisma.
 * Non-fatal if persistence fails so patient triage is never blocked.
 */
export async function persistChatTurn(params: {
  sessionId?: string | null;
  userEmail?: string | null;
  userName?: string | null;
  language: SupportedLanguage;
  userText: string;
  result: AssistantStructuredResult;
}): Promise<string | null> {
  const { sessionId, userEmail, userName, language, userText, result } = params;
  const effectiveEmail = userEmail?.trim().toLowerCase() || "guest@sanjeevani.local";

  try {
    let activeSessionId = sessionId || null;

    if (activeSessionId) {
      const existing = await prisma.chatSession.findUnique({
        where: { id: activeSessionId },
        select: { id: true, userEmail: true },
      });
      if (!existing || (userEmail && existing.userEmail !== effectiveEmail)) {
        activeSessionId = null;
      }
    }

    if (!activeSessionId) {
      const created = await prisma.chatSession.create({
        data: {
          userEmail: effectiveEmail,
          userName: userName || "Guest Patient",
          language,
        },
        select: { id: true },
      });
      activeSessionId = created.id;
    }

    await prisma.chatMessage.createMany({
      data: [
        {
          sessionId: activeSessionId,
          sender: "user",
          message: userText || "[Voice message]",
        },
        {
          sessionId: activeSessionId,
          sender: "bot",
          message: result.reply,
        },
      ],
    });

    // Upsert rolling ChatReport for this session whenever symptoms or emergency flags exist
    if (result.symptoms.length > 0 || result.urgency !== "LOW") {
      const existingReport = await prisma.chatReport.findUnique({
        where: { sessionId: activeSessionId },
      });

      const mergedSymptoms = Array.from(
        new Set([...(existingReport?.symptoms || []), ...result.symptoms])
      );
      const mergedConditions = Array.from(
        new Set([...(existingReport?.possibleDiseases || []), ...result.possibleConditions])
      );

      await prisma.chatReport.upsert({
        where: { sessionId: activeSessionId },
        create: {
          sessionId: activeSessionId,
          userEmail: effectiveEmail,
          userName: userName || "Guest Patient",
          symptoms: mergedSymptoms,
          possibleDiseases: mergedConditions,
          aiAssessment: result.reply,
          language,
          isEmergency: result.urgency === "EMERGENCY",
        },
        update: {
          symptoms: mergedSymptoms,
          possibleDiseases: mergedConditions,
          aiAssessment: result.reply,
          language,
          isEmergency: existingReport?.isEmergency || result.urgency === "EMERGENCY",
        },
      });
    }

    return activeSessionId;
  } catch (error) {
    console.error("persistChatTurn warning (non-fatal):", error);
    return sessionId || null;
  }
}

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export async function getChatSessionData(params: {
  sessionId?: string | null;
  userEmail?: string | null;
}) {
  const { sessionId, userEmail } = params;

  if (sessionId) {
    if (!OBJECT_ID_REGEX.test(sessionId)) return null;
    const session = await prisma.chatSession.findUnique({
      where: { id: sessionId },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
        report: true,
      },
    });
    if (!session) return null;
    if (
      userEmail &&
      session.userEmail !== userEmail.trim().toLowerCase() &&
      session.userEmail !== "guest@sanjeevani.local"
    ) {
      return null;
    }
    return session;
  }

  if (!userEmail) return null;

  return prisma.chatSession.findFirst({
    where: { userEmail: userEmail.trim().toLowerCase() },
    orderBy: { startedAt: "desc" },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      report: true,
    },
  });
}

export async function listChatSessions(params: {
  userEmail?: string | null;
  sessionIds?: string[];
}) {
  const validIds = (params.sessionIds || []).filter((id) => OBJECT_ID_REGEX.test(id));
  const email = params.userEmail?.trim().toLowerCase() || null;

  if (!email && validIds.length === 0) {
    return [];
  }

  const whereClause = email
    ? validIds.length > 0
      ? {
          OR: [
            { userEmail: email },
            { id: { in: validIds }, userEmail: "guest@sanjeevani.local" },
          ],
        }
      : { userEmail: email }
    : { id: { in: validIds }, userEmail: "guest@sanjeevani.local" };

  const sessions = await prisma.chatSession.findMany({
    where: whereClause,
    orderBy: { startedAt: "desc" },
    take: 25,
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { message: true, sender: true },
      },
      report: {
        select: { isEmergency: true, symptoms: true },
      },
      _count: {
        select: { messages: true },
      },
    },
  });

  return sessions.map((s) => ({
    id: s.id,
    title: s.messages[0]?.message || "New Health Chat",
    language: (s.language as SupportedLanguage) || "kumaoni",
    startedAt: s.startedAt,
    messageCount: s._count.messages,
    isEmergency: Boolean(s.report?.isEmergency),
  }));
}

export async function deleteChatSession(params: {
  sessionId: string;
  userEmail?: string | null;
}) {
  if (!OBJECT_ID_REGEX.test(params.sessionId)) return false;

  const existing = await prisma.chatSession.findUnique({
    where: { id: params.sessionId },
    select: { id: true, userEmail: true },
  });
  if (!existing) return false;

  const email = params.userEmail?.trim().toLowerCase() || null;
  if (existing.userEmail !== "guest@sanjeevani.local" && existing.userEmail !== email) {
    return false;
  }

  await prisma.chatSession.delete({ where: { id: params.sessionId } });
  return true;
}

function buildFallbackPrescriptionExplanation(
  prescription: PrescriptionExplainInput,
  language: SupportedLanguage
): string {
  const meds = Array.isArray(prescription.medications) ? prescription.medications : [];
  if (meds.length === 0) {
    return language === "en"
      ? "No medications were listed in this prescription. Please review the doctor notes or contact your hospital."
      : "इस पर्चे में कोई दवाई दर्ज नहीं है। कृपया डॉक्टर के नोट्स देखें या अस्पताल से संपर्क करें।";
  }

  const lines = meds.map((m, idx) => {
    const instr = m.instructions ? ` (${m.instructions})` : "";
    if (language === "kumaoni") {
      return `${idx + 1}. ${m.name} (${m.dosage}): ${m.frequency}, ${m.duration} तक लिया${instr}।`;
    }
    if (language === "garhwali") {
      return `${idx + 1}. ${m.name} (${m.dosage}): ${m.frequency}, ${m.duration} तक खाया${instr}।`;
    }
    if (language === "hi") {
      return `${idx + 1}. ${m.name} (${m.dosage}): ${m.frequency}, ${m.duration} तक लें${instr}।`;
    }
    return `${idx + 1}. ${m.name} (${m.dosage}): take ${m.frequency} for ${m.duration}${instr}.`;
  });

  const noteLine = prescription.notes ? ` Note: ${prescription.notes}` : "";
  if (language === "kumaoni") {
    return `डॉक्टर की बताई दवाई को समय इस प्रकार छ: ${lines.join(" ")}${noteLine}`;
  }
  if (language === "garhwali") {
    return `डॉक्टर साहब की बताई दवाई ऐसे लेणी छ: ${lines.join(" ")}${noteLine}`;
  }
  if (language === "hi") {
    return `डॉक्टर द्वारा दी गई दवाइयों का समय इस प्रकार है: ${lines.join(" ")}${noteLine}`;
  }
  return `Here is your medication schedule: ${lines.join(" ")}${noteLine}`;
}

/**
 * Explain a digital prescription step-by-step in Kumaoni, Garhwali, Hindi, or English
 */
export async function explainPrescriptionInDialect(params: {
  prescription: PrescriptionExplainInput;
  language: SupportedLanguage;
}): Promise<AssistantStructuredResult> {
  const { prescription, language } = params;
  const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  const medsList = Array.isArray(prescription.medications) ? prescription.medications : [];

  const summaryLabel = prescription.doctorName
    ? `Prescription from Dr. ${prescription.doctorName}${prescription.hospitalName ? ` (${prescription.hospitalName})` : ""}`
    : "Digital Prescription Explanation";

  if (!apiKey || medsList.length === 0) {
    return {
      heardText: summaryLabel,
      reply: buildFallbackPrescriptionExplanation(prescription, language),
      urgency: "LOW",
      symptoms: [],
      possibleConditions: [],
      action: "HOME_CARE",
      clarificationNeeded: false,
      matchedTopics: [],
      usedFallback: true,
    };
  }

  const medText = medsList
    .map(
      (m, idx) =>
        `${idx + 1}. Name: ${m.name} | Dosage: ${m.dosage} | Frequency: ${m.frequency} | Duration: ${m.duration} | Instructions: ${m.instructions || "None"}`
    )
    .join("\n");

  const prompt = [
    `Doctor: ${prescription.doctorName || "Hospital Doctor"}`,
    `Hospital: ${prescription.hospitalName || "Sanjeevani Partner Hospital"}`,
    `Medications:\n${medText}`,
    `Doctor Clinical Notes: ${prescription.notes || "None"}`,
    `Please explain this complete prescription clearly in ${LANGUAGE_LABELS[language]} in 3-6 short spoken-friendly sentences.`,
  ].join("\n\n");

  const result = await generateWithModelFallback({
    apiKey,
    systemInstruction: [
      "You are Sanjeevani AI Pharmacist & Health Guide.",
      `Target Language: ${LANGUAGE_LABELS[language]}.`,
      DIALECT_GUIDANCE[language],
      "Explain each prescribed medicine clearly in simple, warm language so an elderly or rural patient knows: (1) medicine name & dose, (2) when to take it (morning/afternoon/night, before or after food if mentioned), and (3) for how many days.",
      "Do NOT invent any new medicines, doses, or timings that are not in the prescription.",
      "Do NOT use markdown characters like ** or # so text-to-speech reads smoothly.",
    ].join("\n"),
    generationConfig: {
      temperature: 0.25,
    },
    contents: prompt,
  });
  const reply = result.response.text().replace(/[*#`]/g, "").trim();

  return {
    heardText: summaryLabel,
    reply,
    urgency: "LOW",
    symptoms: [],
    possibleConditions: [],
    action: "HOME_CARE",
    clarificationNeeded: false,
    matchedTopics: [],
  };
}

