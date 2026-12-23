"use client";

import { useRef, useState, type ChangeEvent } from "react";
import type { SignatureMethod } from "./offerLetter";

// Signature capture by image upload only. Reports a PNG data URL (or null when cleared) through onChange.
export default function SignaturePad({ onChange }: { onChange: (image: string | null, method: SignatureMethod) => void; signerName?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");

  function clear() {
    const element = canvas.current;
    element?.getContext("2d")?.clearRect(0, 0, element.width, element.height);
    setFileName("");
    setError("");
    onChange(null, "uploaded");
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
    <label className="signature-pad-upload"><span>Upload digital signature</span><small>PNG or JPG, under 1 MB</small><input type="file" accept="image/png,image/jpeg" onChange={upload} /></label>
    <canvas ref={canvas} width={560} height={150} hidden={!fileName} className="signature-pad-canvas typed" aria-label="Signature preview" />
    <div className="signature-pad-actions">
      <small>{error ? <span className="candidate-edit-error" role="alert">{error}</span> : fileName ? `Uploaded: ${fileName}` : "Use a clear photo or scan of the signature on a plain background."}</small>
      {fileName && <button type="button" className="text-button" onClick={clear}>Remove</button>}
    </div>
  </div>;
}
