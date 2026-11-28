import { AccessToken } from "livekit-server-sdk";

/**
 * LiveKit helpers (server-side only).
 *
 * The API secret never leaves the server; the browser only receives a
 * short-lived JWT that allows one user to join one room.
 *
 * Env vars:
 *   LIVEKIT_URL         ws(s):// address of the LiveKit server, e.g. ws://localhost:7880 (local)
 *                       or wss://<project>.livekit.cloud (LiveKit Cloud)
 *   LIVEKIT_API_KEY     API key
 *   LIVEKIT_API_SECRET  API secret
 */

export function getLiveKitConfig(): { url: string; apiKey: string; apiSecret: string } | null {
  const url = process.env.LIVEKIT_URL;
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  if (!url || !apiKey || !apiSecret) return null;
  return { url, apiKey, apiSecret };
}

/** Demo rooms skip the database checks. Never enabled in production. */
export function isVideoDemoMode(): boolean {
  return process.env.VIDEO_DEMO_MODE === "true" && process.env.NODE_ENV !== "production";
}

export async function createRoomToken(opts: {
  identity: string;
  name: string;
  roomName: string;
  ttlSeconds: number;
  metadata?: Record<string, unknown>;
}): Promise<string> {
  const config = getLiveKitConfig();
  if (!config) throw new Error("LiveKit is not configured (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET)");

  const at = new AccessToken(config.apiKey, config.apiSecret, {
    identity: opts.identity,
    name: opts.name,
    ttl: opts.ttlSeconds,
    metadata: opts.metadata ? JSON.stringify(opts.metadata) : undefined,
  });

  at.addGrant({
    room: opts.roomName,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true, // in-call chat
  });

  return at.toJwt();
}
