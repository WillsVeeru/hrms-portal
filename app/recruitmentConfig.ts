import type { CandidateRound } from "./CandidateWorkspace";
import type { InterviewStage } from "./InterviewProcess";

// HR users. Their feedback is mandatory only for the HR interview round.
export const HR_USERS = ["Priya Nair"];

export function isHrRound(stage?: Pick<InterviewStage, "name" | "interviewer">): boolean {
  return !!stage && /\bhr\b/i.test(`${stage.name} ${stage.interviewer}`);
}

const names = (value: string) => value.split(",").map(name => name.trim()).filter(Boolean);

// Panel members who must submit feedback before HR can decide on a round.
export function requiredReviewers(round: Pick<CandidateRound, "interviewer">, stage?: Pick<InterviewStage, "name" | "interviewer">): string[] {
  const panel = names(round.interviewer);
  return isHrRound(stage) ? panel : panel.filter(name => !HR_USERS.some(hr => hr.toLowerCase() === name.toLowerCase()));
}

export function feedbackComplete(round: CandidateRound | undefined, stage?: Pick<InterviewStage, "name" | "interviewer">): boolean {
  if (!round || round.cancelledAt) return false;
  const required = requiredReviewers(round, stage);
  if (!required.length) return new Date(round.scheduledAt).getTime() <= Date.now();
  return required.every(name => round.feedbacks?.some(feedback => feedback.submittedBy.toLowerCase() === name.toLowerCase()));
}

export type DocumentDetailKind = "aadhaar" | "pan" | "text";
export type DocumentSpec = { name: string; detail?: { label: string; kind: DocumentDetailKind; placeholder: string; multiline?: boolean } };

export const DOCUMENT_SPECS: DocumentSpec[] = [
  { name: "Aadhaar Card", detail: { label: "Aadhaar number", kind: "aadhaar", placeholder: "12-digit Aadhaar number" } },
  { name: "PAN Card", detail: { label: "PAN number", kind: "pan", placeholder: "e.g. ABCDE1234F" } },
  { name: "Educational Documents", detail: { label: "Educational details", kind: "text", multiline: true, placeholder: "Highest qualification, institution, year of passing, grade" } },
  { name: "Previous Employment Experience Details", detail: { label: "Employment details", kind: "text", multiline: true, placeholder: "Employer, designation, tenure, last drawn salary" } },
  { name: "Latest Company Offer Letter / Hike Letter" },
  { name: "Relieving Letters" },
  { name: "EPF Service History" },
  { name: "Bank Statement" },
];
export const DOCUMENT_NAMES = DOCUMENT_SPECS.map(spec => spec.name);
export const documentSpec = (name: string) => DOCUMENT_SPECS.find(spec => spec.name === name);

// Returns an error message, or null when the value is valid. Callers store `normalizeDetail(...)`.
export function validateDetail(kind: DocumentDetailKind, value: string): string | null {
  const text = normalizeDetail(kind, value);
  if (!text) return "This field is required.";
  if (kind === "aadhaar" && !/^\d{12}$/.test(text)) return "Aadhaar number must be exactly 12 digits.";
  if (kind === "pan" && !/^[A-Z]{5}\d{4}[A-Z]$/.test(text)) return "PAN must look like ABCDE1234F.";
  return null;
}
export function normalizeDetail(kind: DocumentDetailKind, value: string): string {
  const text = value.trim();
  return kind === "aadhaar" ? text.replace(/[\s-]/g, "") : kind === "pan" ? text.toUpperCase() : text;
}
