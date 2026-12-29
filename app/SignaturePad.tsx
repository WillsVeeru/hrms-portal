"use client";

import { useRef, useState, type ChangeEvent, type PointerEvent } from "react";
import type { SignatureMethod } from "./offerLetter";

// Capture a signature by drawing or uploading an image.
export default function SignaturePad({ onChange, uploadOnly = false }: { onChange: (image: string | null, method: SignatureMethod) => void; signerName?: string; uploadOnly?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [mode, setMode] = useState<"drawn" | "uploaded">("uploaded");
  const [hasInk, setHasInk] = useState(false);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");

  function clear() {
    const element = canvas.current;
    const ctx = element?.getContext("2d");
    if (element && ctx) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, element.width, element.height); }
    drawing.current = false;
    setHasInk(false);
    setFileName("");
    setError("");
    onChange(null, mode);
  }

  function position(event: PointerEvent<HTMLCanvasElement>) {
    const element = event.currentTarget;
    const rect = element.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * element.width / rect.width, y: (event.clientY - rect.top) * element.height / rect.height };
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    if (mode !== "drawn") return;
    const element = event.currentTarget;
    const ctx = element.getContext("2d");
    if (!ctx) return;
    if (!hasInk) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, element.width, element.height); }
    const point = position(event);
    ctx.strokeStyle = "#24183d";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    ctx.lineTo(point.x + 0.01, point.y + 0.01);
    ctx.stroke();
    drawing.current = true;
    element.setPointerCapture(event.pointerId);
    setHasInk(true);
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = event.currentTarget.getContext("2d");
    if (!ctx) return;
    const point = position(event);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
  }

  function finish(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    drawing.current = false;
    event.currentTarget.getContext("2d")?.closePath();
    onChange(event.currentTarget.toDataURL("image/png"), "drawn");
  }

  // The image is scaled onto a fixed-size white canvas so every stored signature has a consistent size.
  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    if (!["image/png", "image/jpeg"].includes(file.type)) { setError("Upload your signature as a PNG or JPG image."); return; }
    if (file.size > 1024 * 1024) { setError("The signature image must be under 1 MB."); return; }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const element = canvas.current;
      const ctx = element?.getContext("2d");
      if (element && ctx) {
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, element.width, element.height);
        const scale = Math.min((element.width - 24) / image.width, (element.height - 24) / image.height, 1);
        const w = image.width * scale, h = image.height * scale;
        ctx.drawImage(image, (element.width - w) / 2, (element.height - h) / 2, w, h);
        setFileName(file.name);
        onChange(element.toDataURL("image/png"), "uploaded");
      }
      URL.revokeObjectURL(url);
    };
    image.onerror = () => { URL.revokeObjectURL(url); setError("That image could not be read."); };
    image.src = url;
  }

  return <div className="signature-pad">
    {!uploadOnly && <div className="signature-pad-tabs" role="tablist" aria-label="Signature method"><button type="button" role="tab" aria-selected={mode === "uploaded"} className={mode === "uploaded" ? "active" : ""} onClick={() => { if (mode !== "uploaded") { clear(); setMode("uploaded"); } }}>Upload</button><button type="button" role="tab" aria-selected={mode === "drawn"} className={mode === "drawn" ? "active" : ""} onClick={() => { if (mode !== "drawn") { clear(); setMode("drawn"); } }}>Draw</button></div>}
    {mode === "uploaded" && <label className="signature-pad-upload"><span>Upload digital signature</span><small>PNG or JPG, under 1 MB</small><input type="file" accept="image/png,image/jpeg" onChange={upload} /></label>}
    <canvas ref={canvas} width={560} height={150} hidden={mode === "uploaded" && !fileName} className={`signature-pad-canvas${mode === "uploaded" ? " typed" : ""}`} aria-label={mode === "drawn" ? "Draw your signature" : "Signature preview"} onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} />
    <div className="signature-pad-actions">
      {(error || mode === "drawn" || fileName) && <small>{error ? <span className="candidate-edit-error" role="alert">{error}</span> : mode === "drawn" ? "Draw inside the box using a mouse or touch." : `Uploaded: ${fileName}`}</small>}
      {(fileName || hasInk) && <button type="button" className="text-button" onClick={clear}>{mode === "drawn" ? "Clear drawing" : "Remove"}</button>}
    </div>
  </div>;
}
