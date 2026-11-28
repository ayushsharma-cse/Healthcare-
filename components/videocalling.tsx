"use client";

import React from "react";
import { LiveKitRoom, VideoConference, RoomAudioRenderer } from "@livekit/components-react";
import "@livekit/components-styles";

export interface VideoCallProps {
  /** ws(s):// address of the LiveKit server */
  serverUrl: string;
  /** JWT issued by /api/consultation/[appointmentId]/token */
  token: string;
  onLeave?: () => void;
  onError?: (message: string) => void;
  /** Called when the connection drops before it was ever established. */
  onConnectFailed?: () => void;
}

/**
 * One-to-one video room powered by LiveKit.
 * The token is generated on the server; no secret is ever shipped to the browser.
 * VideoConference provides camera/mic toggles, screen share, chat and a leave button.
 */
export default function VideoCall({ serverUrl, token, onLeave, onError, onConnectFailed }: VideoCallProps) {
  // Distinguish "user left the call" from "never managed to connect".
  const connectedRef = React.useRef(false);

  return (
    <LiveKitRoom
      serverUrl={serverUrl}
      token={token}
      connect={true}
      video={true}
      audio={true}
      onConnected={() => {
        connectedRef.current = true;
      }}
      onDisconnected={() => {
        if (connectedRef.current) onLeave?.();
        else onConnectFailed?.();
      }}
      onError={(err) => onError?.(err.message)}
      onMediaDeviceFailure={() => onError?.("Could not access your camera or microphone. Please allow access in the browser.")}
      data-lk-theme="default"
      style={{ height: "100%" }}
    >
      <VideoConference />
      <RoomAudioRenderer />
    </LiveKitRoom>
  );
}
