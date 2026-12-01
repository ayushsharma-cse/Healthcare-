import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const TTS_MODEL_CANDIDATES = [
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
  "gemini-3.1-flash-tts-preview",
] as const;

function cleanSpeechText(raw: string): string {
  return String(raw || "")
    .replace(/[*#_`~>]/g, " ")
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

/**
 * Wrap raw 16-bit mono PCM (L16) into a playable RIFF/WAV buffer if a model returns audio/l16.
 */
function wrapPcmAsWav(pcmBuffer: Buffer, sampleRate = 24000, channels = 1): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34); // bits per sample
  header.write("data", 36);
  header.writeUInt32LE(pcmBuffer.length, 40);

  return Buffer.concat([header, pcmBuffer]);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const text = cleanSpeechText(body?.text);
    const language = String(body?.language || "kumaoni");

    if (!text) {
      return NextResponse.json({ message: "Text is required for speech." }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ message: "GEMINI_API_KEY not configured." }, { status: 503 });
    }

    // Warm clear voice: 'Aoede' / 'Kore' for regional clarity, 'Puck' / 'Kore' for English
    const voiceName = language === "en" ? "Kore" : "Aoede";

    for (const modelName of TTS_MODEL_CANDIDATES) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text }] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
              },
            }),
          }
        );

        if (!res.ok) {
          console.warn(`TTS model ${modelName} HTTP ${res.status}`);
          continue;
        }

        const data = await res.json();
        const inline = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        if (!inline?.data) continue;

        const rawBuffer = Buffer.from(inline.data, "base64");
        const mime = String(inline.mimeType || "audio/wav").toLowerCase();

        const wavBuffer = mime.includes("l16") || mime.includes("pcm")
          ? wrapPcmAsWav(rawBuffer, 24000, 1)
          : rawBuffer;

        const contentType = mime.includes("l16") || mime.includes("pcm") ? "audio/wav" : mime;

        return new Response(new Uint8Array(wavBuffer), {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Cache-Control": "no-store",
          },
        });
      } catch (err) {
        console.warn(`TTS model ${modelName} error:`, err);
      }
    }

    return NextResponse.json({ message: "TTS unavailable right now" }, { status: 503 });
  } catch (error) {
    console.error("POST /api/chat/tts error:", error);
    return NextResponse.json({ message: "TTS failed" }, { status: 500 });
  }
}
