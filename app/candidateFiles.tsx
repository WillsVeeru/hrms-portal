"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { CandidateFile } from "./CandidateWorkspace";

// Uploaded document contents live in IndexedDB (localStorage is limited to ~5 MB).
// The candidate record keeps only a small reference (`fileId`).
export const MAX_DEMO_FILE_SIZE = 5 * 1024 * 1024;
const DB_NAME = "tekreant-files";
const STORE = "files";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function putBlob(id: string, blob: Blob) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  db.close();
}
async function getBlob(id: string): Promise<Blob | undefined> {
  const db = await openDb();
  const blob = await new Promise<Blob | undefined>((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).get(id);
    request.onsuccess = () => resolve(request.result as Blob | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return blob;
}

export type DocumentStamp = { image: string; caption: string };

const dataUrlBytes = async (dataUrl: string) => new Uint8Array(await (await fetch(dataUrl)).arrayBuffer());

// Places the signature image and a caption at the bottom-right of every page (PDF) or of the image itself.
async function stampDocument(file: File, stamp: DocumentStamp): Promise<Blob> {
  if (file.type === "application/pdf") {
    const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
    let pdf;
    try { pdf = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true }); } catch { throw new Error(`${file.name} could not be read as a PDF. Upload an unprotected PDF.`); }
    const signature = await pdf.embedPng(await dataUrlBytes(stamp.image));
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    for (const page of pdf.getPages()) {
      const { width } = page.getSize();
      const w = Math.min(110, width * 0.25), h = (w * signature.height) / signature.width, x = width - w - 24;
      page.drawImage(signature, { x, y: 32, width: w, height: h });
      page.drawText(stamp.caption, { x: Math.max(12, width - font.widthOfTextAtSize(stamp.caption, 6) - 24), y: 22, size: 6, font, color: rgb(0.3, 0.3, 0.35) });
    }
    return new Blob([new Uint8Array(await pdf.save())], { type: "application/pdf" });
  }
  const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error(`${file.name} could not be read as an image.`)); image.src = src; });
  const url = URL.createObjectURL(file);
  try {
    const [base, signature] = await Promise.all([load(url), load(stamp.image)]);
    const canvas = document.createElement("canvas");
    canvas.width = base.width; canvas.height = base.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(base, 0, 0);
    const w = Math.max(90, base.width * 0.22), h = (w * signature.height) / signature.width, pad = base.width * 0.02;
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.fillRect(base.width - w - pad * 1.5, base.height - h - pad * 3.2, w + pad, h + pad * 2.4);
    ctx.drawImage(signature, base.width - w - pad, base.height - h - pad * 2.4, w, h);
    ctx.fillStyle = "#4d4560";
    ctx.font = `${Math.max(9, Math.round(base.width * 0.012))}px sans-serif`;
    ctx.textAlign = "right";
    ctx.fillText(stamp.caption, base.width - pad, base.height - pad * 0.9);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("The image could not be signed.")), file.type, 0.92));
  } finally { URL.revokeObjectURL(url); }
}

// Saves an upload. With a stamp, the candidate's signature is added to the stored copy and the untouched original is kept alongside.
export async function readDemoFile(file: File, stamp?: DocumentStamp): Promise<CandidateFile> {
  if (file.size > MAX_DEMO_FILE_SIZE) throw new Error("Each file must be under 5 MB.");
  if (!["application/pdf", "image/png", "image/jpeg"].includes(file.type)) throw new Error("Choose a PDF, PNG, or JPG file.");
  const stamped = stamp ? await stampDocument(file, stamp) : file;
  const fileId = `FILE-${Date.now()}-${crypto.randomUUID()}`;
  const originalFileId = stamp ? `${fileId}-original` : undefined;
  try {
    await putBlob(fileId, stamped);
    if (originalFileId) await putBlob(originalFileId, file);
  } catch { throw new Error("The file could not be saved in this browser. Free some browser storage and try again."); }
  return { name: file.name, size: stamped.size, type: file.type, fileId, originalFileId };
}

// Assignment briefs use the same browser file store, with common office document formats.
export async function readAssignmentBrief(file: File): Promise<CandidateFile> {
  if (file.size > MAX_DEMO_FILE_SIZE) throw new Error("The task brief must be under 5 MB.");
  if (!/\.(pdf|docx?|pptx?|xlsx?|txt)$/i.test(file.name)) throw new Error("Choose a PDF, Word, PowerPoint, Excel, or TXT file.");
  const fileId = `TASK-${Date.now()}-${crypto.randomUUID()}`;
  try { await putBlob(fileId, file); }
  catch { throw new Error("The task brief could not be saved in this browser. Free some browser storage and try again."); }
  return { name: file.name, size: file.size, type: file.type, fileId };
}

// Re-applies a (new) signature to a document that was submitted earlier, using its stored original.
export async function restampDocument(file: CandidateFile, stamp: DocumentStamp): Promise<CandidateFile> {
  const original = file.originalFileId ? await getBlob(file.originalFileId) : undefined;
  return original ? readDemoFile(new File([original], file.name, { type: file.type }), stamp) : file;
}

// Resolves a stored file to a URL usable in a link. Files with an inline dataUrl (generated letters) resolve immediately.
export function useFileUrl(file?: CandidateFile): string | undefined {
  const [loaded, setLoaded] = useState<{ id: string; url: string } | null>(null);
  const id = file?.fileId;
  useEffect(() => {
    if (!id) return;
    let url = "";
    let cancelled = false;
    getBlob(id).then(blob => { if (blob && !cancelled) { url = URL.createObjectURL(blob); setLoaded({ id, url }); } }).catch(() => {});
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [id]);
  return file?.dataUrl ?? (loaded?.id === id ? loaded?.url : undefined);
}

export function FileLink({ file, className, children }: { file: CandidateFile; className?: string; children: ReactNode }) {
  const href = useFileUrl(file);
  return href ? <a className={className} href={href} download={file.name}>{children}</a> : <span className={className}>{children}</span>;
}

// Content used when hashing a file for a digital signature.
export async function fileSignatureContent(file: CandidateFile): Promise<string> {
  if (file.dataUrl) return file.dataUrl;
  const blob = file.fileId ? await getBlob(file.fileId) : undefined;
  return blob ? `${file.name}:${file.size}:${Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer())), b => b.toString(16).padStart(2, "0")).join("")}` : `${file.name}:${file.size}`;
}

export const MAX_FILES_PER_DOCUMENT = 10;

// All files uploaded for one requested document (older records stored a single file).
export function filesOf(documents: Record<string, CandidateFile> | undefined, documentFiles: Record<string, CandidateFile[]> | undefined, name: string): CandidateFile[] {
  return documentFiles?.[name]?.length ? documentFiles[name] : documents?.[name] ? [documents[name]] : [];
}

// "View" opens the file in a new tab; "Download" saves it. Both resolve stored (IndexedDB) and inline files.
export function FileActions({ file, className = "doc-file-link" }: { file: CandidateFile; className?: string }) {
  const href = useFileUrl(file);
  async function view() {
    if (!href) return;
    if (!href.startsWith("data:")) { window.open(href, "_blank", "noopener"); return; }
    const blob = await (await fetch(href)).blob();
    window.open(URL.createObjectURL(blob), "_blank", "noopener");
  }
  return <span className="file-actions">
    <button type="button" className={className} onClick={view} disabled={!href}>View</button>
    {href ? <a className={className} href={href} download={file.name}>Download</a> : <span className={`${className} disabled`}>Download</span>}
  </span>;
}

async function fileBlob(file: CandidateFile): Promise<Blob | undefined> {
  if (file.dataUrl) return (await fetch(file.dataUrl)).blob();
  return file.fileId ? getBlob(file.fileId) : undefined;
}

// Saves every file one after another (browsers may ask to allow multiple downloads). Returns how many were saved.
export async function downloadAll(files: CandidateFile[]): Promise<number> {
  let saved = 0;
  for (const file of files) {
    const blob = await fileBlob(file);
    if (!blob) continue;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = file.name;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    saved += 1;
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  return saved;
}
