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

export async function readDemoFile(file: File): Promise<CandidateFile> {
  if (file.size > MAX_DEMO_FILE_SIZE) throw new Error("Each file must be under 5 MB.");
  if (!["application/pdf", "image/png", "image/jpeg"].includes(file.type)) throw new Error("Choose a PDF, PNG, or JPG file.");
  const fileId = `FILE-${Date.now()}-${crypto.randomUUID()}`;
  try { await putBlob(fileId, file); } catch { throw new Error("The file could not be saved in this browser. Free some browser storage and try again."); }
  return { name: file.name, size: file.size, type: file.type, fileId };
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
