"use client";

import { useRef, useState, type ChangeEvent } from "react";
import type { CandidateFile } from "./CandidateWorkspace";
import { MAX_DEMO_FILE_SIZE, MAX_FILES_PER_DOCUMENT } from "./candidateFiles";

const TYPES = ["application/pdf", "image/png", "image/jpeg"];
const sizeText = (bytes: number) => bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

// File list with per-file Replace and Remove. Newly chosen files post under `name`; kept earlier uploads post their index under `keep:<name>`.
export default function MultiFileUpload({ name, saved, maxFiles = MAX_FILES_PER_DOCUMENT }: { name: string; saved: CandidateFile[]; maxFiles?: number }) {
  const [kept, setKept] = useState(saved.map((_, index) => index));
  const [added, setAdded] = useState<File[]>([]);
  const [message, setMessage] = useState("");
  const formInput = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const replacing = useRef<{ kind: "saved" | "added"; index: number } | null>(null);
  const total = kept.length + added.length;

  function commit(next: File[]) {
    setAdded(next);
    const transfer = new DataTransfer();
    next.forEach(file => transfer.items.add(file));
    if (formInput.current) formInput.current.files = transfer.files;
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    const target = replacing.current;
    replacing.current = null;
    setMessage("");
    for (const file of picked) {
      if (!TYPES.includes(file.type)) { setMessage(`${file.name}: choose a PDF, PNG or JPG file.`); return; }
      if (file.size > MAX_DEMO_FILE_SIZE) { setMessage(`${file.name} is over 5 MB.`); return; }
    }
    let nextKept = kept, nextAdded = added;
    if (target?.kind === "saved") nextKept = kept.filter(index => index !== target.index);
    if (target?.kind === "added") nextAdded = added.filter((_, index) => index !== target.index);
    const merged = [...nextAdded, ...picked.filter(file => !nextAdded.some(item => item.name === file.name && item.size === file.size))];
    if (nextKept.length + merged.length > maxFiles) { setMessage(`You can attach at most ${maxFiles} ${maxFiles === 1 ? "file" : "files"}.`); return; }
    setKept(nextKept);
    commit(merged);
  }

  function open(replace?: { kind: "saved" | "added"; index: number }) {
    replacing.current = replace ?? null;
    if (picker.current) { picker.current.multiple = !replace && maxFiles > 1; picker.current.click(); }
  }

  return <div className="multi-upload">
    <input ref={formInput} className="multi-upload-form" type="file" name={name} tabIndex={-1} aria-hidden="true" />
    {kept.map(index => <input key={index} type="hidden" name={`keep:${name}`} value={index} />)}
    <input ref={picker} type="file" accept=".pdf,.png,.jpg,.jpeg" multiple hidden onChange={choose} />
    {total > 0 ? <ul className="multi-upload-list">
      {kept.map(index => <li key={`saved-${index}`}><span className="multi-upload-icon">{saved[index].type === "application/pdf" ? "PDF" : "IMG"}</span><div><strong title={saved[index].name}>{saved[index].name}</strong><small>{sizeText(saved[index].size)} · <em>Uploaded</em></small></div><button type="button" className="text-button" onClick={() => open({ kind: "saved", index })}>Replace</button><button type="button" className="text-button danger-text" onClick={() => setKept(items => items.filter(item => item !== index))}>Remove</button></li>)}
      {added.map((file, index) => <li key={`new-${file.name}-${file.size}`}><span className="multi-upload-icon">{file.type === "application/pdf" ? "PDF" : "IMG"}</span><div><strong title={file.name}>{file.name}</strong><small>{sizeText(file.size)} · <em className="new">New</em></small></div><button type="button" className="text-button" onClick={() => open({ kind: "added", index })}>Replace</button><button type="button" className="text-button danger-text" onClick={() => commit(added.filter((_, position) => position !== index))}>Remove</button></li>)}
    </ul> : <p className="multi-upload-empty">No files attached yet.</p>}
    <div className="multi-upload-actions">
      <button type="button" className="secondary" onClick={() => open()} disabled={total >= maxFiles}>{total ? "+ Add more files" : "Choose files"}</button>
      {total > 1 && <button type="button" className="text-button danger-text" onClick={() => { setKept([]); commit([]); }}>Remove all</button>}
      <small>{total} of {maxFiles} {maxFiles === 1 ? "file" : "files"} · PDF, PNG or JPG, 5 MB each</small>
    </div>
    {message && <p className="candidate-edit-error" role="alert">{message}</p>}
  </div>;
}
