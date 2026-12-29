"use client";

import { useEffect, useState } from "react";
import SignaturePad from "./SignaturePad";
import type { SignatureMethod } from "./offerLetter";
import "./OfferSignatureSelector.css";

export type OfferSignatureSelection = { image: string; method: SignatureMethod; name: string; title: string; source: "manual" | "template" | "default" };
type Slot = "template" | "default";
type SavedSignature = { image: string; name: string; title: string };
type SavedSignatures = Partial<Record<Slot, SavedSignature>>;
const STORAGE_KEY = "tekreant-offer-signatures";

function validSignature(value: unknown): value is SavedSignature {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.name === "string" && typeof item.title === "string" && typeof item.image === "string" && item.image.startsWith("data:image/png;base64,");
}

export default function OfferSignatureSelector({ reviewer, onChange }: { reviewer: string; onChange: (value: OfferSignatureSelection | null) => void }) {
  const [saved, setSaved] = useState<SavedSignatures>({});
  const [selected, setSelected] = useState<"manual" | Slot>("manual");
  const [configuring, setConfiguring] = useState<Slot | null>(null);
  const [name, setName] = useState(reviewer);
  const [title, setTitle] = useState("HR");
  const [newImage, setNewImage] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
      if (!parsed || typeof parsed !== "object") return;
      const stored = parsed as Record<string, unknown>;
      const loaded: SavedSignatures = {
        ...(validSignature(stored.template) ? { template: stored.template } : {}),
        ...(validSignature(stored.default) ? { default: stored.default } : {}),
      };
      setSaved(loaded);
      const preferred = loaded.template ? "template" : loaded.default ? "default" : null;
      if (preferred) {
        setSelected(preferred);
        onChange({ ...loaded[preferred]!, method: "uploaded", source: preferred });
      }
    } catch { setError("Saved signatures could not be loaded. You can sign this offer directly."); }
  }, [onChange]);

  function choose(slot: "manual" | Slot) {
    if (slot !== "manual" && !saved[slot]) { configure(slot); return; }
    setConfiguring(null);
    setSelected(slot);
    setError("");
    onChange(slot === "manual" ? null : { ...saved[slot]!, method: "uploaded", source: slot });
  }

  function configure(slot: Slot) {
    setConfiguring(slot);
    onChange(null);
    setName(saved[slot]?.name ?? reviewer);
    setTitle(saved[slot]?.title ?? "HR");
    setNewImage(null);
    setError("");
  }

  function cancelConfiguration() {
    setConfiguring(null);
    onChange(selected === "manual" ? null : { ...saved[selected]!, method: "uploaded", source: selected });
  }

  function saveSignature() {
    if (!configuring) return;
    const image = newImage ?? saved[configuring]?.image;
    if (!name.trim() || !title.trim() || !image) { setError("Enter the authority name and title, then upload a signature image."); return; }
    const signature = { image, name: name.trim(), title: title.trim() };
    const next = { ...saved, [configuring]: signature };
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); }
    catch { setError("Unable to save the signature in this browser."); return; }
    setSaved(next);
    setSelected(configuring);
    onChange({ ...signature, method: "uploaded", source: configuring });
    setConfiguring(null);
    setError("");
  }

  function removeSignature(slot: Slot) {
    const next = { ...saved };
    delete next[slot];
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); }
    catch { setError("Unable to remove the saved signature."); return; }
    setSaved(next);
    if (selected === slot) { setSelected("manual"); onChange(null); }
    if (configuring === slot) setConfiguring(null);
  }

  return <section className="offer-signature-selector" aria-label="Offer signature source">
    <div className="offer-signature-choices" role="group" aria-label="Choose offer signature">
      <button type="button" className={selected === "template" ? "selected" : ""} aria-pressed={selected === "template"} onClick={() => choose("template")}>Template signature<small>{saved.template ? saved.template.name : "Set up upload"}</small></button>
      <button type="button" className={selected === "default" ? "selected" : ""} aria-pressed={selected === "default"} onClick={() => choose("default")}>Default signature<small>{saved.default ? saved.default.name : "Optional fallback"}</small></button>
      <button type="button" className={selected === "manual" ? "selected" : ""} aria-pressed={selected === "manual"} onClick={() => choose("manual")}>Sign this offer<small>Upload or draw now</small></button>
    </div>
    {!configuring && (selected === "manual" ? <SignaturePad signerName={reviewer} onChange={(image, method) => onChange(image ? { image, method, name: reviewer, title: "HR", source: "manual" } : null)}/> : saved[selected] && <div className="offer-saved-signature"><img src={saved[selected].image} alt={`Signature of ${saved[selected].name}`} /><div><strong>{saved[selected].name}</strong><span>{saved[selected].title} · {selected === "template" ? "Template signature" : "Default signature"}</span></div></div>)}
    <div className="offer-signature-manage"><button type="button" onClick={() => configure("template")}>{saved.template ? "Change template signature" : "Upload template signature"}</button><button type="button" onClick={() => configure("default")}>{saved.default ? "Change default signature" : "Set up default signature"}</button>{selected !== "manual" && saved[selected] && <button type="button" className="danger" onClick={() => removeSignature(selected)}>Remove {selected} signature</button>}</div>
    {configuring && <div className="offer-signature-config"><h5>{configuring === "template" ? "Template signature" : "Default signature"}</h5><p>Upload the signed authority&apos;s image once for reuse on future offers in this browser.</p><div className="offer-signature-fields"><label>Authority name<input value={name} onChange={event => setName(event.target.value)} /></label><label>Authority title<input value={title} onChange={event => setTitle(event.target.value)} /></label></div>{saved[configuring] && !newImage && <div className="offer-saved-signature"><img src={saved[configuring].image} alt="Saved signature"/><span>Saved image in use. Upload a new image to replace it.</span></div>}<SignaturePad key={configuring} uploadOnly onChange={image => setNewImage(image)}/><div className="offer-signature-config-actions"><button type="button" className="primary" onClick={saveSignature}>Save {configuring} signature</button><button type="button" className="secondary" onClick={cancelConfiguration}>Cancel</button></div></div>}
    {error && <p className="candidate-edit-error" role="alert">{error}</p>}
  </section>;
}
