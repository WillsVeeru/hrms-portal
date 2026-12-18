import type { CandidateFile } from "./CandidateWorkspace";

export const MAX_DEMO_FILE_SIZE = 400 * 1024;

export async function readDemoFile(file: File): Promise<CandidateFile> {
  if (file.size > MAX_DEMO_FILE_SIZE) throw new Error("Use a sample PDF or image under 400 KB for this browser demo.");
  if (!["application/pdf", "image/png", "image/jpeg"].includes(file.type)) throw new Error("Choose a PDF, PNG, or JPG file.");
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("The file could not be read."));
    reader.readAsDataURL(file);
  });
  return { name: file.name, size: file.size, type: file.type, dataUrl };
}
