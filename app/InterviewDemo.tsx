"use client";

import { useEffect, useRef, useState } from "react";

export function InterviewDemo({ roomId, mode }: { roomId: string; mode: "audio" | "video" }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);

  useEffect(() => () => { stream.current?.getTracks().forEach(track => track.stop()); }, []);

  async function join() {
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true, video: mode === "video" });
      stream.current = media;
      if (video.current) video.current.srcObject = media;
      setJoined(true);
      setError("");
    } catch {
      setError("Microphone or camera access was denied. Allow access in your browser and try again.");
    }
  }

  function leave() {
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setJoined(false);
  }

  return <main className="interview-demo"><section className="panel"><h1>Interview room</h1><p>Room {roomId} · {mode === "video" ? "Video" : "Audio"} interview demo</p><div className="interview-demo-preview">{mode === "video" ? <video ref={video} autoPlay muted playsInline /> : <span>Audio preview</span>}</div>{error && <p role="alert">{error}</p>}<div className="interview-demo-actions">{!joined ? <button className="primary" onClick={join}>Join demo room</button> : <><button className="secondary" onClick={() => { const next = !muted; stream.current?.getAudioTracks().forEach(track => track.enabled = !next); setMuted(next); }}>{muted ? "Unmute" : "Mute"}</button>{mode === "video" && <button className="secondary" onClick={() => { const next = !cameraOff; stream.current?.getVideoTracks().forEach(track => track.enabled = !next); setCameraOff(next); }}>{cameraOff ? "Turn camera on" : "Turn camera off"}</button>}<button className="secondary" onClick={leave}>Leave room</button></>}</div><p className="form-hint">Demo preview only. A shared call service is required for another person to connect.</p></section></main>;
}
