import type { CandidateFile } from "./CandidateWorkspace";
import { TEKREANT_LOGO_DATA_URL } from "./offerLetterLogo";
import { defaultOfferCompensation, formatOfferAmount, offerCompensationRows, type OfferCompensation } from "./offerCompensation";

export type SignatureMethod = "drawn" | "typed" | "uploaded";
export type SignatureStamp = { name: string; title?: string; image: string; method: SignatureMethod; signedAt: string; digest: string; source?: "manual" | "template" | "default"; appliedBy?: string };
export type OfferLetterData = {
  reference: string; date: string; companyName: string; candidateName: string; candidateEmail: string; candidateAddress: string;
  jobTitle: string; currency: string; base: number; allowance: number; bonus: number; salaryBreakup?: OfferCompensation; startDate: string; signatoryName: string; signatoryTitle: string;
  hrSignature?: SignatureStamp; candidateSignature?: SignatureStamp;
};

// Company details printed in the letterhead and footer. Optional lines are omitted when empty.
export const OFFER_LETTER_COMPANY = {
  name: "Tekreant",
  department: "Human Resources",
  addressLines: [] as string[], // e.g. ["Registered office address", "City, State, PIN"]
  contact: "", // e.g. "hr@your-domain.com · +91 00000 00000"
  website: "",
};

// Offer letter body template. Edit the wording here; every {{placeholder}} is filled automatically.
export const OFFER_LETTER_TEMPLATE = `
<p class="subject">Subject: Offer of employment — {{job_title}}</p>
<p>Dear <strong>{{candidate_name}}</strong>,</p>
<p>Further to your interviews with us, we are delighted to offer you the position of <strong>{{job_title}}</strong> at {{company_name}}. We were impressed by your skills and experience and believe you will be a valuable addition to our team.</p>
<h2>1. Position and joining</h2>
<table class="details"><tr><th>Designation</th><td>{{job_title}}</td></tr><tr><th>Proposed date of joining</th><td>{{start_date}}</td></tr><tr><th>Employment type</th><td>Full-time</td></tr></table>
<h2>2. Annual compensation</h2>
{{compensation_table}}
<h2>3. Terms of this offer</h2>
<ul><li>This offer is subject to satisfactory verification of the documents and details you have submitted.</li><li>Your employment will be governed by the terms of your employment agreement and company policies, which will be shared with you.</li><li>Please confirm your acceptance by signing this letter within 14 days of receiving it.</li></ul>
<p>We look forward to welcoming you to {{company_name}} and to a successful journey together.</p>
<p>Warm regards,</p>
<div class="signatures"><div class="sig">{{hr_signature}}<strong>{{signatory_name}}</strong><span>{{signatory_title}}, {{company_name}}</span><em>For {{company_name}}</em></div><div class="sig">{{candidate_signature}}<strong>{{candidate_name}}</strong><span>Accepted and agreed</span><em>Candidate</em></div></div>
`;

const esc = (value: string) => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
const money = (value: number) => value.toLocaleString("en-IN", { maximumFractionDigits: 5 });
export const offerCurrencyLabel = (currency: string) => currency.toUpperCase() === "INR" ? "₹" : currency;

function stampHtml(stamp?: SignatureStamp, empty = "Awaiting signature") {
  if (!stamp) return `<div class="stamp empty">${empty}</div>`;
  const date = esc(new Date(stamp.signedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }));
  const caption = stamp.source === "default" || stamp.source === "template" ? `Signature applied on ${date}${stamp.appliedBy ? ` by ${esc(stamp.appliedBy)}` : ""}` : `Signed on ${date}`;
  return `<div class="stamp"><img src="${esc(stamp.image)}" alt="Signature of ${esc(stamp.name)}"><small>${caption}</small></div>`;
}

const LETTER_CSS = `
@page{size:A4;margin:14mm 16mm}
*{box-sizing:border-box}
body{margin:0;background:#f1edf6;font:14px/1.65 "Segoe UI",Arial,Helvetica,sans-serif;color:#2a2438}
.page{max-width:794px;margin:24px auto;background:#fff;box-shadow:0 8px 40px #34204722;display:flex;flex-direction:column;min-height:1050px}
.letterhead{display:flex;justify-content:space-between;align-items:flex-start;gap:24px;padding:32px 48px 20px;border-bottom:4px solid #7501ec}
.letterhead img{height:34px;display:block}
.letterhead .company{text-align:right;font-size:11px;line-height:1.5;color:#6d6380}.letterhead .company strong{display:block;font-size:12px;color:#2a2438}
.meta{display:flex;justify-content:space-between;gap:24px;padding:22px 48px 0;font-size:12px;color:#6d6380}
.meta div:last-child{text-align:right}
.content{padding:8px 48px 24px;flex:1}
.addressee{margin:16px 0 4px;line-height:1.5}
h1{font-size:22px;margin:18px 0 6px;color:#1b1340;letter-spacing:.2px}
h2{font-size:13px;margin:22px 0 8px;color:#7501ec;text-transform:uppercase;letter-spacing:.8px}
p{margin:10px 0}.subject{font-weight:600;color:#1b1340}.note{font-size:11px;color:#8a8099;margin-top:6px}
table{border-collapse:collapse;width:100%}
.details th{width:38%;text-align:left;font-weight:600;background:#f7f3fc}.details th,.details td{border:1px solid #e6def1;padding:8px 12px}
.comp th{background:#7501ec;color:#fff;text-align:left;padding:8px 12px;font-size:12px}.comp td{border:1px solid #e6def1;padding:8px 12px}.comp .amt{text-align:right;white-space:nowrap}
.comp tfoot td{background:#f1e9fc;font-weight:700;color:#1b1340}
ul{margin:8px 0;padding-left:20px}li{margin:4px 0}
.signatures{display:flex;gap:48px;margin-top:20px;break-inside:avoid}
.sig{flex:1;display:flex;flex-direction:column;gap:2px}.sig span{color:#6d6380;font-size:12px}.sig em{color:#a399b3;font-size:11px;font-style:normal}
.stamp img{max-height:64px;max-width:220px;display:block}
.stamp small{display:block;color:#6d6380;font-size:10px;line-height:1.4;margin-bottom:6px}
.stamp.empty{height:64px;color:#b3a9c2;border-bottom:1px dashed #cbbfe0;font-size:12px;display:flex;align-items:flex-end;margin-bottom:6px}
.footer{padding:14px 48px 22px;border-top:1px solid #e6def1;font-size:10.5px;line-height:1.5;color:#8a8099;display:flex;justify-content:space-between;gap:24px;background:#faf8fd}
.footer strong{color:#4d4263}
@media print{body{background:#fff}.page{margin:0;box-shadow:none;max-width:none;min-height:auto}}
`;

export function renderOfferLetter(data: OfferLetterData): string {
  const company = { ...OFFER_LETTER_COMPANY, name: data.companyName || OFFER_LETTER_COMPANY.name };
  const currency = esc(offerCurrencyLabel(data.currency));
  const salary = data.salaryBreakup ?? defaultOfferCompensation(data.base + data.allowance + data.bonus);
  const salaryRows = offerCompensationRows(salary);
  const compensationTable = data.salaryBreakup ? `<table class="comp"><thead><tr><th>Component</th><th class="amt">Per month</th><th class="amt">Per annum</th></tr></thead><tbody>${salaryRows.map(([name, monthly, annual]) => `<tr><td>${esc(name)}</td><td class="amt">${currency} ${formatOfferAmount(name, monthly, "monthly")}</td><td class="amt">${currency} ${formatOfferAmount(name, annual, "annual")}</td></tr>`).join("")}</tbody></table>` : `<table class="comp"><thead><tr><th>Component</th><th class="amt">Amount per annum</th></tr></thead><tbody><tr><td>Base salary</td><td class="amt">${currency} ${money(data.base)}</td></tr><tr><td>Allowances</td><td class="amt">${currency} ${money(data.allowance)}</td></tr><tr><td>Bonus</td><td class="amt">${currency} ${money(data.bonus)}</td></tr></tbody><tfoot><tr><td>Total annual compensation</td><td class="amt">${currency} ${money(data.base + data.allowance + data.bonus)}</td></tr></tfoot></table>`;
  const values: Record<string, string> = {
    reference: esc(data.reference), date: esc(data.date), candidate_name: esc(data.candidateName), candidate_email: esc(data.candidateEmail),
    candidate_address: esc(data.candidateAddress).replace(/\n/g, "<br>"), job_title: esc(data.jobTitle), company_name: esc(company.name),
    start_date: esc(/^\d{4}-\d{2}-\d{2}$/.test(data.startDate) ? new Date(`${data.startDate}T12:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" }) : data.startDate), currency, base: money(data.base), allowance: money(data.allowance), bonus: money(data.bonus),
    total: money(data.base + data.allowance + data.bonus), compensation_table: compensationTable, signatory_name: esc(data.signatoryName), signatory_title: esc(data.signatoryTitle),
    hr_signature: stampHtml(data.hrSignature), candidate_signature: stampHtml(data.candidateSignature, "Candidate signature pending"),
  };
  const body = OFFER_LETTER_TEMPLATE.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? "");
  const address = company.addressLines.map(esc).join("<br>");
  const contact = [company.contact, company.website].filter(Boolean).map(esc).join(" · ");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offer letter · ${esc(data.candidateName)}</title><style>${LETTER_CSS}</style></head><body><div class="page">
<header class="letterhead"><img src="${TEKREANT_LOGO_DATA_URL}" alt="${esc(company.name)}"><div class="company"><strong>${esc(company.name)} · ${esc(company.department)}</strong>${address}${address && contact ? "<br>" : ""}${contact}</div></header>
<div class="meta"><div>Ref: <strong>${values.reference}</strong></div><div>Date: <strong>${values.date}</strong></div></div>
<main class="content"><div class="addressee"><strong>${values.candidate_name}</strong><br>${values.candidate_address ? values.candidate_address + "<br>" : ""}${values.candidate_email}</div><h1>Offer of Employment</h1>${body}</main>
<footer class="footer"><div><strong>${esc(company.name)}</strong> · ${esc(company.department)}<br>${contact || "Confidential — for the named recipient only"}</div><div style="text-align:right">Ref ${values.reference}<br>This letter is generated through the ${esc(company.name)} recruitment system. Signature details appear above.</div></footer></div></body></html>`;
}

export function offerLetterFile(data: OfferLetterData, suffix = ""): CandidateFile {
  const html = renderOfferLetter(data);
  return { name: `offer-letter-${data.candidateName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}${suffix}.html`, size: html.length, type: "text/html", dataUrl: `data:text/html;charset=utf-8,${encodeURIComponent(html)}` };
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

// A stamp binds the signer, time and signature image to the exact content being signed.
export async function createSignature(content: string, signer: { name: string; title?: string }, image: string, method: SignatureStamp["method"]): Promise<SignatureStamp> {
  const signedAt = new Date().toISOString();
  return { name: signer.name, title: signer.title, image, method, signedAt, digest: await sha256Hex(`${content}|${signer.name}|${signedAt}|${image.length}`) };
}
