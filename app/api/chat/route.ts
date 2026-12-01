import { NextResponse } from "next/server";
import { getServerSession, type NextAuthOptions } from "next-auth";
import prisma from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import {
  deleteChatSession,
  explainPrescriptionInDialect,
  generateRegionalAssistantReply,
  getChatSessionData,
  listChatSessions,
  persistChatTurn,
  type ChatTurnInput,
  type PrescriptionMedItem,
  type SupportedLanguage,
} from "@/backend/services/ai-assistant.service";

export const dynamic = "force-dynamic";

const ALLOWED_LANGUAGES = new Set<SupportedLanguage>(["en", "hi", "garhwali", "kumaoni"]);
const MAX_AUDIO_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB
const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/gif",
]);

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
    const listMode = searchParams.get("list") === "1";
    const sessionIdsParam = searchParams.get("sessionIds") || "";
    const sessionIds = sessionIdsParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (listMode) {
      const sessions = await listChatSessions({ userEmail, sessionIds });
      return NextResponse.json({ sessions });
    }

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

export async function DELETE(req: Request) {
  try {
    const { userEmail } = await getAuthenticatedUser();
    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get("sessionId");

    if (!sessionId) {
      return NextResponse.json({ message: "sessionId is required" }, { status: 400 });
    }

    const deleted = await deleteChatSession({ sessionId, userEmail });
    return NextResponse.json({ deleted });
  } catch (error) {
    console.error("DELETE /api/chat error:", error);
    return NextResponse.json({ message: "Failed to delete chat" }, { status: 500 });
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
    let imageBase64: string | undefined;
    let imageMimeType: string | undefined;
    let sessionId: string | null = null;
    let history: ChatTurnInput[] = [];
    let mode: string | undefined;
    let prescriptionId: string | undefined;
    let inlinePrescription: any = null;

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

      const imageFile = formData.get("image");
      if (imageFile instanceof File) {
        if (imageFile.size > MAX_IMAGE_BYTES) {
          return NextResponse.json(
            { message: "Image is too large. Please upload a photo under 6 MB." },
            { status: 400 }
          );
        }
        const rawMime = (imageFile.type || "image/jpeg").toLowerCase().split(";")[0];
        if (!ALLOWED_IMAGE_TYPES.has(rawMime)) {
          return NextResponse.json(
            { message: "Unsupported image format. Please upload JPG, PNG, or WEBP." },
            { status: 400 }
          );
        }
        const arrayBuffer = await imageFile.arrayBuffer();
        imageBase64 = Buffer.from(arrayBuffer).toString("base64");
        imageMimeType = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
      }
    } else {
      const body = await req.json();
      language = normalizeLanguage(body?.language);
      sessionId = body?.sessionId ? String(body.sessionId) : null;
      text = typeof body?.text === "string" ? body.text : "";
      history = Array.isArray(body?.history) ? body.history : [];
      mode = typeof body?.mode === "string" ? body.mode : undefined;
      prescriptionId = typeof body?.prescriptionId === "string" ? body.prescriptionId : undefined;
      inlinePrescription = body?.prescription || null;
    }

    if (mode === "explain_prescription") {
      let rxData = inlinePrescription;

      if (prescriptionId) {
        const dbRx = await prisma.prescription.findFirst({
          where: { OR: [{ id: prescriptionId }, { appointmentId: prescriptionId }] },
          include: {
            doctor: { select: { name: true } },
            appointment: { include: { hospital: { select: { name: true } } } },
          },
        });

        if (!dbRx) {
          return NextResponse.json({ message: "Prescription not found." }, { status: 404 });
        }

        rxData = {
          id: dbRx.id,
          doctorName: dbRx.doctor?.name,
          hospitalName: dbRx.appointment?.hospital?.name,
          medications: Array.isArray(dbRx.medications)
            ? (dbRx.medications as unknown as PrescriptionMedItem[])
            : [],
          notes: dbRx.notes,
        };
      }

      if (!rxData || !Array.isArray(rxData.medications)) {
        return NextResponse.json(
          { message: "Valid prescription data or prescriptionId is required." },
          { status: 400 }
        );
      }

      const rxResult = await explainPrescriptionInDialect({
        prescription: rxData,
        language,
      });

      const savedSessionId = await persistChatTurn({
        sessionId,
        userEmail,
        userName,
        language,
        userText: rxResult.heardText || "Explain my prescription",
        result: rxResult,
      });

      return NextResponse.json({
        sessionId: savedSessionId,
        ...rxResult,
      });
    }

    if (!text.trim() && !audioBase64 && !imageBase64) {
      return NextResponse.json(
        { message: "Please enter a message, upload a photo, or record a voice note." },
        { status: 400 }
      );
    }

    const result = await generateRegionalAssistantReply({
      text,
      audioBase64,
      audioMimeType,
      imageBase64,
      imageMimeType,
      language,
      history,
    });

    const userHistoryText = imageBase64
      ? `[Photo${text.trim() ? `: ${text.trim()}` : result.assessmentType ? `: ${result.assessmentType}` : ""}]`
      : result.heardText || text.trim();

    const savedSessionId = await persistChatTurn({
      sessionId,
      userEmail,
      userName,
      language,
      userText: userHistoryText,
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
