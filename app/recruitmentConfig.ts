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

// True when an HR user is on the interview panel. HR then records the decision; otherwise a unanimous Proceed completes the round.
export function panelHasHr(round: Pick<CandidateRound, "interviewer">): boolean {
  return names(round.interviewer).some(name => HR_USERS.some(hr => hr.toLowerCase() === name.toLowerCase()));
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

// Formats what the candidate types: Aadhaar as "1234 5678 9012", PAN in capitals. Other kinds are left alone.
export function formatDetailInput(kind: DocumentDetailKind, value: string): string {
  if (kind === "aadhaar") return value.replace(/\D/g, "").slice(0, 12).replace(/(\d{4})(?=\d)/g, "$1 ");
  if (kind === "pan") return value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 10);
  return value;
}

// Educational details, laid out like the HR form: highest qualification first, then optional certifications.
export type EducationRow = { level: string; institution: string; specialization: string; year: string; score: string };
export type Certification = { name: string; organization: string; validTill: string };
export type EducationDetails = { rows: EducationRow[]; certifications: Certification[] };
export const EDUCATION_LEVELS = ["Post Graduation", "Graduation", "Intermediate", "SSC / 10th"];
export const EDUCATION_REQUIRED_LEVELS = ["SSC / 10th"];

export function educationScoreError(score: string): string | null {
  const value = score.trim();
  if (!value) return null;
  const match = /^(\d+(?:\.\d+)?)\s*(%|CGPA)?$/i.exec(value);
  if (!match) return "Enter a percentage (up to 100%) or CGPA (up to 10).";
  const amount = Number(match[1]);
  const maximum = match[2]?.toUpperCase() === "CGPA" ? 10 : 100;
  return amount <= maximum ? null : maximum === 10 ? "CGPA cannot exceed 10." : "Percentage cannot exceed 100%.";
}

export function educationFromForm(data: FormData): { education?: EducationDetails; error?: string } {
  const get = (key: string) => String(data.get(key) ?? "").trim();
  const rows: EducationRow[] = [];
  for (const level of EDUCATION_LEVELS) {
    const row: EducationRow = { level, institution: get(`edu:${level}:institution`), specialization: get(`edu:${level}:specialization`), year: get(`edu:${level}:year`), score: get(`edu:${level}:score`) };
    const filled = [row.institution, row.specialization, row.year, row.score].filter(Boolean).length;
    if (!filled) { if (EDUCATION_REQUIRED_LEVELS.includes(level)) return { error: `${level} is mandatory. Enter the institution, specialization, year of passing and percentage/CGPA.` }; continue; }
    if (filled < 4) return { error: `Complete every field for ${level}, or leave the whole row empty.` };
    const scoreError = educationScoreError(row.score);
    if (scoreError) return { error: `${level}: ${scoreError}` };
    const year = Number(row.year);
    if (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear() + 1) return { error: `${level}: enter a valid year of passing.` };
    rows.push(row);
  }
  const names = data.getAll("cert:name").map(String), orgs = data.getAll("cert:organization").map(String), until = data.getAll("cert:validTill").map(String);
  const certifications: Certification[] = [];
  for (let index = 0; index < names.length; index++) {
    const item = { name: names[index].trim(), organization: (orgs[index] ?? "").trim(), validTill: (until[index] ?? "").trim() };
    const filled = [item.name, item.organization, item.validTill].filter(Boolean).length;
    if (!filled) continue;
    if (!item.name || !item.organization) return { error: `Certification ${index + 1}: enter the certification name and issuing organization.` };
    certifications.push(item);
  }
  return { education: { rows, certifications } };
}
export const educationSummary = (education: EducationDetails) => `${education.rows.length} qualification${education.rows.length === 1 ? "" : "s"}${education.certifications.length ? `, ${education.certifications.length} certification${education.certifications.length === 1 ? "" : "s"}` : ""}`;

// Previous employment details. Keys match the candidate profile written by Add candidate.
export const EMPLOYMENT_FIELDS: { key: string; label: string; required?: boolean; type?: string; placeholder: string; wide?: boolean }[] = [
  { key: "Current company", label: "Current company name", required: true, placeholder: "e.g. Razorpay" },
  { key: "Current designation", label: "Current designation", required: true, placeholder: "e.g. Senior Designer" },
  { key: "Notice period", label: "Notice period", required: true, placeholder: "e.g. 30 days" },
  { key: "Current CTC", label: "Current CTC", required: true, placeholder: "Annual amount" },
  { key: "Expected salary", label: "Expected CTC", required: true, placeholder: "Annual amount" },
  { key: "Skills", label: "Relevant skills", wide: true, placeholder: "e.g. React, TypeScript, SQL" },
];

export function employmentFromForm(data: FormData): { profile: Record<string, string>; error?: string } {
  const profile: Record<string, string> = {};
  for (const field of EMPLOYMENT_FIELDS) {
    const value = field.key === "Skills" ? data.getAll("emp:Skills").map(item => String(item).trim()).filter(Boolean).join(", ") : String(data.get(`emp:${field.key}`) ?? "").trim();
    if (field.required && !value) return { profile, error: `${field.label} is required.` };
    if (value) profile[field.key] = value;
  }
  const currentFrom = String(data.get("emp:Current from") ?? "");
  const currentTo = String(data.get("emp:Current to") ?? "");
  if (!currentFrom || !currentTo || currentFrom > currentTo) return { profile, error: "Enter valid current company dates." };
  profile["Current from"] = currentFrom;
  profile["Current to"] = currentTo;
  const months = (Number(currentTo.slice(0, 4)) - Number(currentFrom.slice(0, 4))) * 12 + Number(currentTo.slice(5)) - Number(currentFrom.slice(5)) + 1;
  profile["Experience (years)"] = (months / 12).toFixed(1);
  const companies = data.getAll("previous:company").map(String);
  const ids = data.getAll("previous:id").map(String);
  const designations = data.getAll("previous:designation").map(String);
  const from = data.getAll("previous:from").map(String);
  const to = data.getAll("previous:to").map(String);
  const ctc = data.getAll("previous:ctc").map(String);
  const previous = companies.map((company, index) => ({ id: ids[index] ?? `legacy-${index}`, company: company.trim(), designation: (designations[index] ?? "").trim(), from: (from[index] ?? "").trim(), to: (to[index] ?? "").trim(), ctc: (ctc[index] ?? "").trim(), skills: data.getAll(`previous:skills:${index}`).map(item => String(item).trim()).filter(Boolean).join(", ") }));
  for (const [index, company] of previous.entries()) {
    if (!company.company || !company.designation || !company.from || !company.to || !company.ctc) return { profile, error: `Previous company ${index + 1}: complete all required fields.` };
    if (company.from > company.to) return { profile, error: `Previous company ${index + 1}: the end date must follow the start date.` };
  }
  profile["Previous companies"] = JSON.stringify(previous);
  return { profile };
}

export function employmentSummary(profile: Record<string, string>): string {
  const details = EMPLOYMENT_FIELDS.filter(field => profile[field.key]).map(field => `${field.label}: ${profile[field.key]}`);
  try {
    const previous = JSON.parse(profile["Previous companies"] ?? "[]") as { company: string; designation: string; from: string; to: string }[];
    details.push(...previous.map(item => `${item.company}: ${item.designation} (${item.from}–${item.to})`));
  } catch { /* Older profiles have no previous-company entries. */ }
  return details.join(" · ");
}
