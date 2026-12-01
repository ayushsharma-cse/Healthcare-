import { NextResponse } from "next/server";
import { getServerSession, type NextAuthOptions } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  generateRegionalAssistantReply,
  getChatSessionData,
  persistChatTurn,
  type ChatTurnInput,
  type SupportedLanguage,
} from "@/backend/services/ai-assistant.service";

export const dynamic = "force-dynamic";

const ALLOWED_LANGUAGES = new Set<SupportedLanguage>(["en", "hi", "garhwali", "kumaoni"]);
const MAX_AUDIO_BYTES = 8 * 1024 * 1024; // 8 MB

function normalizeLanguage(val: unknown): SupportedLanguage {
  const s = String(val || "hi").toLowerCase() as SupportedLanguage;
  return ALLOWED_LANGUAGES.has(s) ? s : "hi";
}

function getFriendlyErrorMessage(language: SupportedLanguage): string {
  switch (language) {
    case "kumaoni":
      return "माफ़ करिया, अभी नेटवर्क या AI सर्वर में कुछ परेशानी छ। कृपया फिर से कोशिश करिया, अर आपातकाल में 108 दबावा।";
    case "garhwali":
      return "माफ़ करिया, अभी सर्वर में कुछ दिक्कत छौ। दुबारा कोशिश करा, अर इमरजेंसी में तुरंत 108 पर संपर्क करा।";
    case "hi":
      return "क्षमा करें, अभी सर्वर से जुड़ने में समस्या आ रही है। कृपया पुनः प्रयास करें या आपात स्थिति में 108 एम्बुलेंस का उपयोग करें।";
    default:
      return "Sorry, there was a temporary issue connecting to the AI assistant. Please try again, or use 108 Ambulance SOS in an emergency.";
  }
}

async function getAuthenticatedUser() {
  const session = await getServerSession(authOptions as NextAuthOptions);
  return {
    userEmail: session?.user?.email || null,
    userName: session?.user?.name || null,
  };
}

export async function GET(req: Request) {
  try {
    const { userEmail } = await getAuthenticatedUser();
    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get("sessionId");

    const chatSession = await getChatSessionData({ sessionId, userEmail });
    if (!chatSession) {
      return NextResponse.json({ session: null });
    }

    return NextResponse.json({
      session: {
        id: chatSession.id,
        language: normalizeLanguage(chatSession.language),
        messages: chatSession.messages.map((m) => ({
          id: m.id,
          sender: m.sender === "user" ? "user" : "bot",
          text: m.message,
          createdAt: m.createdAt,
        })),
        report: chatSession.report,
      },
    });
  } catch (error) {
    console.error("GET /api/chat error:", error);
    return NextResponse.json({ message: "Failed to load chat history" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  let language: SupportedLanguage = "hi";

  try {
    const { userEmail, userName } = await getAuthenticatedUser();

    const contentType = req.headers.get("content-type") || "";
    let text = "";
    let audioBase64: string | undefined;
    let audioMimeType: string | undefined;
    let sessionId: string | null = null;
    let history: ChatTurnInput[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      language = normalizeLanguage(formData.get("language"));
      sessionId = formData.get("sessionId") ? String(formData.get("sessionId")) : null;
      text = formData.get("text") ? String(formData.get("text")) : "";

      const rawHistory = formData.get("history");
      if (typeof rawHistory === "string" && rawHistory.trim()) {
        try {
          history = JSON.parse(rawHistory);
        } catch {
          history = [];
        }
      }

      const audioFile = formData.get("audio");
      if (audioFile instanceof File) {
        if (audioFile.size > MAX_AUDIO_BYTES) {
          return NextResponse.json(
            { message: "Audio recording is too large. Please keep voice messages under 1 minute." },
            { status: 400 }
          );
        }
        const arrayBuffer = await audioFile.arrayBuffer();
        audioBase64 = Buffer.from(arrayBuffer).toString("base64");
        audioMimeType = (audioFile.type || "audio/webm").split(";")[0];
      }
    } else {
      const body = await req.json();
      language = normalizeLanguage(body?.language);
      sessionId = body?.sessionId ? String(body.sessionId) : null;
      text = typeof body?.text === "string" ? body.text : "";
      history = Array.isArray(body?.history) ? body.history : [];
    }

    if (!text.trim() && !audioBase64) {
      return NextResponse.json(
        { message: "Please enter a message or record a voice note." },
        { status: 400 }
      );
    }

    const result = await generateRegionalAssistantReply({
      text,
      audioBase64,
      audioMimeType,
      language,
      history,
    });

    const savedSessionId = await persistChatTurn({
      sessionId,
      userEmail,
      userName,
      language,
      userText: result.heardText || text.trim(),
      result,
    });

    return NextResponse.json({
      sessionId: savedSessionId,
      ...result,
    });
  } catch (error) {
    console.error("POST /api/chat error:", error);
    return NextResponse.json(
      {
        message: getFriendlyErrorMessage(language),
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
