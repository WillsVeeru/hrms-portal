"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { CandidateApplication, PostInterviewProcess } from "./CandidateWorkspace";
import SignaturePad from "./SignaturePad";
import OfferSignatureSelector, { type OfferSignatureSelection } from "./OfferSignatureSelector";
import OfferCompensationForm from "./OfferCompensationForm";
import { calculateOfferCompensation, defaultOfferCompensation, type OfferCompensation } from "./offerCompensation";
import CustomSelect from "./CustomSelect";
import { EducationTable } from "./EducationFields";
import { FileActions, downloadAllAsZip, fileSignatureContent, filesOf } from "./candidateFiles";
import { DOCUMENT_NAMES, documentSpec, formatDetailInput } from "./recruitmentConfig";
import { createSignature, offerCurrencyLabel, offerLetterFile, renderOfferLetter, type OfferLetterData, type SignatureMethod, type SignatureStamp } from "./offerLetter";

type PendingSignature = { image: string; method: SignatureMethod };

function DocumentTypeIcon({ name }: { name: string }) {
  const kind = ({
    "Aadhaar Card": "identity",
    "PAN Card": "tax",
    "Educational Documents": "education",
    "Previous Employment Experience Details": "employment",
    "Latest Company Offer Letter / Hike Letter": "offer",
    "Relieving Letters": "relieving",
    "EPF Service History": "history",
    "Bank Statement": "bank",
  } as Record<string, string>)[name] ?? "document";
  const shapes: Record<string, ReactNode> = {
    identity: <><rect x="2.5" y="4" width="19" height="16" rx="2"/><circle cx="8" cy="10" r="2"/><path d="M5 16c.5-2 5.5-2 6 0M14 9h5M14 13h5"/></>,
    tax: <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 8h10M7 12h6M7 16h10"/><circle cx="17" cy="12" r="1"/></>,
    education: <><path d="m2 9 10-5 10 5-10 5L2 9ZM6 11v5c3 3 9 3 12 0v-5M22 9v7"/></>,
    employment: <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13c5 3 13 3 18 0M10 14h4"/></>,
    offer: <><path d="M5 2h10l4 4v16H5V2ZM15 2v4h4M8 10h7M8 13h5"/><circle cx="15" cy="17" r="2"/></>,
    relieving: <><path d="M4 3h11v18H4V3ZM8 12h.01M13 12h9m-4-4 4 4-4 4"/></>,
    history: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2M7 4.5 5 3"/></>,
    bank: <><path d="m2 9 10-6 10 6M3 9h18M5 10v9m4-9v9m6-9v9m4-9v9M2 21h20M3 19h18"/></>,
    document: <><path d="M6 2h8l5 5v15H6V2ZM14 2v5h5M9 12h7M9 16h7"/></>,
  };
  return <span className={`doc-card-icon doc-card-icon-${kind}`} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">{shapes[kind]}</svg></span>;
}

function OfferSharedSummary({ process }: { process: PostInterviewProcess }) {
  const compensation = process.compensation;
  if (!compensation) return null;
  const salary = process.offerLetter?.salaryBreakup;
  const totals = salary ? calculateOfferCompensation(salary) : null;
  const currency = process.offerLetter?.currency ?? compensation.currency;
  const amount = (value: number) => `${offerCurrencyLabel(currency)} ${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
  const ctc = salary?.ctcAnnual ?? compensation.base + compensation.allowance + compensation.bonus;
  return <div className="offer-tiles"><div className="total"><small>Annual CTC</small><strong>{amount(ctc)}</strong></div>{totals && <><div><small>Gross per month</small><strong>{amount(totals.grossMonthly)}</strong></div><div><small>Take home per month</small><strong>{amount(totals.takeHomeMonthly)}</strong></div></>}<div><small>Joining date</small><strong>{process.offerLetter?.startDate ?? compensation.startDate}</strong></div></div>;
}

function DocumentRow({ name, process, reviewer, profile, onSign }: { name: string; process: PostInterviewProcess; reviewer: string; profile?: Record<string,string>; onSign: (name: string, stamp: SignatureStamp) => void }) {
  const [signing, setSigning] = useState(false);
  const [pending, setPending] = useState<PendingSignature | null>(null);
  const files = filesOf(process.documents, process.documentFiles, name);
  let employmentLabels: string[] = [];
  if (name === "Previous Employment Experience Details" && process.employmentDocuments) {
    let companies: { id: string; company: string }[] = [];
    try { companies = JSON.parse(profile?.["Previous companies"] ?? "[]"); } catch { /* Older profiles may have no company list. */ }
    employmentLabels = [
      ...process.employmentDocuments.current.map(() => profile?.["Current company"] || "Current company"),
      ...Object.entries(process.employmentDocuments.previous).flatMap(([id, companyFiles], index) => companyFiles.map(() => companies.find(company => company.id === id)?.company || `Previous company ${index + 1}`)),
    ];
  }
  const file = files[0];
  const detail = process.documentDetails?.[name];
  const stamp = process.documentSignatures?.[name];
  async function sign() {
    if (!file || !pending) return;
    onSign(name, await createSignature((await Promise.all(files.map(fileSignatureContent))).join("|") + (detail ?? ""), { name: reviewer, title: "HR" }, pending.image, pending.method));
    setSigning(false);
    setPending(null);
  }
  const spec = documentSpec(name);
  const status = !file ? "Missing" : stamp ? "Signed" : "Received";
  const sizeOf = (item: { size: number }) => item.size >= 1024 * 1024 ? `${(item.size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(item.size / 1024))} KB`;
  return <article className={`doc-card ${status.toLowerCase()} ${name === "Educational Documents" && process.education ? "doc-card-wide" : ""}`}>
    <header><DocumentTypeIcon name={name}/><h5>{name}</h5><span className={`doc-chip ${status.toLowerCase()}`}>{status}</span></header>
    {name === "Educational Documents" && process.education ? <EducationTable education={process.education}/> : detail && <div className="doc-card-detail"><small>{spec?.detail?.label ?? "Details"}</small><strong>{spec?.detail ? formatDetailInput(spec.detail.kind, detail) : detail}</strong></div>}
    {files.length ? files.map((item, index) => <div className="doc-card-file" key={`${item.name}:${index}`}><span className={`doc-file-icon ${item.type === "application/pdf" ? "pdf" : "img"}`} aria-hidden="true">{item.type === "application/pdf" ? "PDF" : "IMG"}</span><div>{employmentLabels[index] && <small className="employment-file-label">{employmentLabels[index]}</small>}<strong title={item.name}>{item.name}</strong><small>{sizeOf(item)}{item.originalFileId ? " \u00b7 candidate signature on document" : ""}</small></div><FileActions file={item}/></div>) : <p className="doc-card-missing">Not submitted by the candidate.</p>}
    {stamp ? <div className="doc-card-signed"><img src={stamp.image} alt={`Signature of ${stamp.name}`}/><div><strong>Signed by {stamp.name}</strong><small>{new Date(stamp.signedAt).toLocaleString()} {"\u00b7"} digest {stamp.digest.slice(0, 12)}{"\u2026"}</small></div></div> : file && (signing ? <div className="doc-card-sign"><SignaturePad signerName={reviewer} onChange={(image, method) => setPending(image ? { image, method } : null)}/><div className="post-interview-actions"><button className="primary" type="button" disabled={!pending} onClick={sign}>Apply signature</button><button className="secondary" type="button" onClick={() => { setSigning(false); setPending(null); }}>Cancel</button></div></div> : null)}
  </article>;
}

export default function PostInterviewWorkflow({ candidate, jobTitle, reviewer, onChange }: {
  candidate: CandidateApplication;
  jobTitle: string;
  reviewer: string;
  onChange: (changes: Partial<CandidateApplication>, event: string) => void;
}) {
  const [error, setError] = useState("");
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [notice, setNotice] = useState("");
  const [offerDraft, setOfferDraft] = useState<OfferLetterData | null>(null);
  const [offerSignature, setOfferSignature] = useState<OfferSignatureSelection | null>(null);
  // Show the selected authority signature in the offer preview before release.
  const offerPreview = useMemo(() => offerDraft && offerSignature ? { ...offerDraft, signatoryName: offerSignature.name, signatoryTitle: offerSignature.title, hrSignature: { name: offerSignature.name, title: offerSignature.title, image: offerSignature.image, method: offerSignature.method, source: offerSignature.source, appliedBy: reviewer, signedAt: new Date().toISOString(), digest: "preview-not-yet-released" } } : offerDraft, [offerDraft, offerSignature, reviewer]);
  const [editingOffer, setEditingOffer] = useState(false);
  const [terms, setTerms] = useState<{ currency: string; salary: OfferCompensation; startDate: string } | null>(null);
  const process = candidate.postInterview;
  const portalUrl = process && typeof window !== "undefined" ? `${window.location.origin}/candidate/${process.token}` : "";
  const onboardingUrl = process?.onboardingToken && typeof window !== "undefined" ? `${window.location.origin}/onboarding/${process.onboardingToken}` : "";

  function save(patch: Partial<PostInterviewProcess>, event: string, extra: Partial<CandidateApplication> = {}) {
    if (!process) return;
    onChange({ postInterview: { ...process, ...patch }, ...extra }, event);
    setError("");
  }

  function requestDocuments(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requestedDocuments = new FormData(event.currentTarget).getAll("document").map(String);
    if (!requestedDocuments.length) { setError("Choose at least one document."); return; }
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
    onChange({ postInterview: { token, requestedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), requestedDocuments, status: "Requested" } }, "Candidate document link prepared after all interview rounds");
    setError("");
  }

  function renewLink() {
    if (!process || process.status === "Completed") return;
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
    save({ token, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() }, "Candidate access link renewed");
    setNotice("A new link is ready. Prepare a new email for the candidate.");
  }

  function prepareOnboardingLink() {
    if (!process?.submittedAt || candidate.status !== "Hired" || process.onboardingToken) return;
    save({ onboardingToken: crypto.randomUUID() }, "Employee onboarding link prepared");
  }

  function recordJoining(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!process || process.status !== "Completed" || candidate.status === "Hired") return;
    const data = new FormData(event.currentTarget);
    const outcome = String(data.get("joiningOutcome")) as NonNullable<PostInterviewProcess["joiningOutcome"]>;
    const reason = String(data.get("joiningReason") ?? "").trim();
    if (!["Awaiting joining", "Unresponsive", "Withdrawn", "No-show", "Joined"].includes(outcome)) return;
    if (["Unresponsive", "Withdrawn", "No-show"].includes(outcome) && !reason) { setError("Record the reason or contact attempts before updating the joining status."); return; }
    const at = new Date().toISOString();
    save({ joiningOutcome: outcome, joiningReason: reason, joiningUpdatedAt: at }, `Joining outcome: ${outcome}${reason ? ` - ${reason}` : ""}`, outcome === "Joined" ? { stage: "Hired", status: "Hired" } : ["Withdrawn", "No-show"].includes(outcome) ? { stage: "Awaiting joining", status: "Withdrawn" } : { stage: "Awaiting joining", status: "Active" });
  }

  function requestCorrection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const correctionNote = String(new FormData(event.currentTarget).get("correctionNote") ?? "").trim();
    if (!correctionNote) { setError("Describe the documents or details that need correction."); return; }
    save({ status: "Correction requested", correctionNote, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() }, `HR requested document corrections: ${correctionNote}`);
  }

  function requestSignedCorrection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const correctionNote = String(new FormData(event.currentTarget).get("correctionNote") ?? "").trim();
    if (!correctionNote) { setError("Explain what needs to change in the signed documents."); return; }
    save({ status: "Signed correction requested", correctionNote, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() }, `HR requested corrected signed documents: ${correctionNote}`);
  }

  const offerEditable = !!process && ["Offer sent", "Signed correction requested"].includes(process.status) && !!process.offerLetter;
  const offerFormOpen = process?.status === "Verified" || (editingOffer && offerEditable);

  function startEditingOffer() {
    const letter = process?.offerLetter;
    if (!offerEditable || !letter) return;
    setTerms({ currency: letter.currency, salary: letter.salaryBreakup ?? defaultOfferCompensation(letter.base + letter.allowance + letter.bonus), startDate: letter.startDate });
    setOfferDraft(null);
    setOfferSignature(null);
    setEditingOffer(true);
    setError("");
  }

  function cancelEditingOffer() {
    setEditingOffer(false);
    setOfferDraft(null);
    setOfferSignature(null);
    setTerms(null);
  }

  function generateOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!process || !offerFormOpen) return;
    const data = new FormData(event.currentTarget);
    const salary: OfferCompensation = { ctcAnnual: Number(data.get("ctcAnnual")), basicMonthly: Number(data.get("basicMonthly")), hraMonthly: Number(data.get("hraMonthly")), employerPfMonthly: Number(data.get("employerPfMonthly")), employeePfMonthly: Number(data.get("employeePfMonthly")), professionalTaxMonthly: Number(data.get("professionalTaxMonthly")) };
    const amounts = Object.values(salary);
    const calculated = calculateOfferCompensation(salary);
    const base = salary.basicMonthly * 12;
    const allowance = salary.ctcAnnual - base;
    const bonus = 0;
    const startDate = String(data.get("startDate") ?? "");
    if (!amounts.every(Number.isFinite) || salary.ctcAnnual <= 0 || amounts.slice(1).some(value => value < 0) || calculated.othersMonthly < 0 || calculated.takeHomeMonthly < 0 || !startDate) { setError("Check the salary breakup and start date. Others and take home cannot be negative."); return; }
    if (candidate.finalTerms && salary.ctcAnnual !== candidate.finalTerms.ctc) { setError(`CTC must match the approved amount: ${candidate.finalTerms.currency} ${candidate.finalTerms.ctc.toLocaleString("en-IN")}.`); return; }
    if (candidate.finalTerms && startDate !== candidate.finalTerms.joiningDate) { setError(`Joining date must match the approved date: ${candidate.finalTerms.joiningDate}.`); return; }
    if (candidate.finalTerms && String(data.get("currency") ?? "INR") !== candidate.finalTerms.currency) { setError(`Currency must match the approved currency: ${candidate.finalTerms.currency}.`); return; }
    const previous = editingOffer ? process.offerLetter : undefined;
    const revision = previous ? Number(/-R(\d+)$/.exec(previous.reference)?.[1] ?? 1) + 1 : 0;
    setTerms({ currency: String(data.get("currency") ?? "INR"), salary, startDate });
    setOfferDraft({ reference: previous ? `${previous.reference.replace(/-R\d+$/, "")}-R${revision}` : `TEK-OFR-${new Date().getFullYear()}-${process.token.slice(0, 6).toUpperCase()}`, date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" }), companyName: "Tekreant", candidateName: process.basicDetails?.fullName ?? candidate.name, candidateEmail: process.basicDetails?.email ?? candidate.email, candidateAddress: process.basicDetails?.address ?? "", jobTitle, currency: String(data.get("currency") ?? "INR"), base, allowance, bonus, salaryBreakup: salary, startDate, signatoryName: reviewer, signatoryTitle: "HR" });
    setOfferSignature(null);
    setError("");
  }

  async function releaseOffer() {
    if (!process || !offerFormOpen || !offerDraft) return;
    if (!offerSignature) { setError("Sign the offer letter before releasing it."); return; }
    const unsigned = { ...offerDraft, signatoryName: offerSignature.name, signatoryTitle: offerSignature.title };
    const stamp = await createSignature(renderOfferLetter(unsigned), { name: offerSignature.name, title: offerSignature.title }, offerSignature.image, offerSignature.method);
    const hrSignature = { ...stamp, source: offerSignature.source, appliedBy: reviewer };
    const signed: OfferLetterData = { ...unsigned, hrSignature };
    const sentAt = new Date().toISOString();
    const { currency, base, allowance, bonus, startDate } = signed;
    save({ status: "Offer sent", expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(), offerLetter: signed, signedDocuments: undefined, acceptedAt: undefined, correctionNote: undefined, compensation: { currency, base, allowance, bonus, startDate, offerDocuments: [offerLetterFile(signed)], sentAt } }, editingOffer ? `Offer letter revised and signature of ${offerSignature.name} applied by ${reviewer} before resending` : `Offer letter generated and signature of ${offerSignature.name} applied by ${reviewer} before release`, { stage: "Offer", offer: { salary: String(base + allowance + bonus), currency, startDate, note: "Generated offer letter with authority signature available in candidate portal", status: "Sent", updatedAt: sentAt } });
    setOfferDraft(null);
    setOfferSignature(null);
    setEditingOffer(false);
    setTerms(null);
  }

  async function downloadDocumentsZip() {
    if (!process || downloadingZip) return;
    setDownloadingZip(true);
    setError("");
    try {
      const entries = process.requestedDocuments.flatMap(name => filesOf(process.documents, process.documentFiles, name).map(file => ({ name: `${name}/${file.name}`, file })));
      const archiveName = `${candidate.name}-${candidate.req}-documents`.replace(/[^a-z0-9._-]+/gi, "-");
      await downloadAllAsZip(entries, archiveName);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create the ZIP archive.");
    } finally {
      setDownloadingZip(false);
    }
  }

  async function signDocument(name: string, stamp: SignatureStamp) {
    save({ documentSignatures: { ...(process?.documentSignatures ?? {}), [name]: stamp } }, `${name} digitally signed by ${reviewer}`);
  }

  if (!process) return <section className="post-interview-card" id="candidate-documents" aria-label="Document collection"><div className="post-interview-title"><span className="post-interview-step">01</span><div><h3>Document collection</h3><p>Final approval is confirmed. Choose what the candidate should submit; every requested item is mandatory.</p></div></div><form onSubmit={requestDocuments}><div className="document-choice-grid">{DOCUMENT_NAMES.map(name => <label key={name}><input type="checkbox" name="document" value={name} defaultChecked/> {name}{documentSpec(name)?.detail ? <small> Â· number/details + upload</small> : <small> Â· upload</small>} <b className="required-mark" aria-label="mandatory">*</b></label>)}</div><button className="primary" type="submit">Create candidate link</button></form><p className="demo-note">Demo preview: use sample files only. The link and files are stored in this browser.</p>{error && <p className="candidate-edit-error" role="alert">{error}</p>}</section>;

  const mailSubject = encodeURIComponent(`Next steps for ${jobTitle}`);
  const requestMessage = process.status === "Correction requested" || process.status === "Signed correction requested" ? `Please update your submission: ${process.correctionNote}` : process.status === "Offer sent" ? "Your offer and salary breakup are ready for review. Please submit the signed documents when you are ready." : "Please review and submit the requested information.";
  const mailBody = encodeURIComponent(`Hi ${candidate.name},\n\n${requestMessage}\n\nUse this link:\n${portalUrl}\n\nThe link expires on ${new Date(process.expiresAt).toLocaleDateString()}.\n\nRegards,\nRecruitment team`);
  return <section className="post-interview-card" aria-label="Document and offer workflow"><div className="post-interview-title"><div><h3>Hiring handoff</h3><p>Review documents, prepare the offer, and confirm joining.</p></div></div>
    <div className="handoff-status"><span>Current step</span><strong>{process.status === "Completed" ? process.joiningOutcome ?? "Awaiting joining" : process.status}</strong></div>
    <details className="handoff-group" id="candidate-documents" open={["Requested", "Submitted", "Correction requested"].includes(process.status)}><summary><span><strong>Documents</strong><small>{process.submittedAt ? "Submitted for HR review" : "Awaiting candidate submission"}</small></span></summary><div className="handoff-group-body">
    <div className="post-interview-link"><div><small>CANDIDATE ACCESS</small><p>{portalUrl}</p><span>Expires {new Date(process.expiresAt).toLocaleString()}</span></div><div className="post-interview-actions"><button type="button" className="secondary" onClick={async () => { try { await navigator.clipboard.writeText(portalUrl); setNotice("Link copied"); } catch { setNotice("Copy the link shown here."); } }}>Copy link</button><a className="secondary" href={`mailto:${encodeURIComponent(candidate.email)}?subject=${mailSubject}&body=${mailBody}`}>Prepare email</a><a className="secondary" href={portalUrl} target="_blank" rel="noopener noreferrer">Preview journey</a>{process.status !== "Completed" && <button className="secondary" type="button" onClick={renewLink}>Renew link</button>}</div></div>
    {notice && <p className="form-hint" role="status">{notice}</p>}
    {process.basicDetails && <div className="post-interview-review"><div className="pi-section-head"><h4>Submitted details</h4></div><div className="pi-person"><span className="pi-avatar" aria-hidden="true">{process.basicDetails.fullName.split(" ").map(part => part[0]).slice(0, 2).join("").toUpperCase()}</span><dl><div><dt>Name</dt><dd>{process.basicDetails.fullName}</dd></div><div><dt>Email</dt><dd>{process.basicDetails.email}</dd></div><div><dt>Phone</dt><dd>{process.basicDetails.phone}</dd></div><div><dt>Address</dt><dd>{process.basicDetails.address}</dd></div></dl></div>{process.declarationConsent && <div className="candidate-declaration-receipt"><strong>Candidate declaration accepted</strong><span>{process.declarationConsent.candidateName}{process.declarationConsent.candidateId ? ` ï¿½ ID: ${process.declarationConsent.candidateId}` : ""} ï¿½ {new Date(process.declarationConsent.acceptedAt).toLocaleString()}</span></div>}{process.candidateSignature && <div className="doc-card-signed review-signature"><img src={process.candidateSignature.image} alt="Candidate signature"/><div><strong>Candidate signature Â· stamped on every document below</strong><small>{process.candidateSignature.name} Â· {new Date(process.candidateSignature.signedAt).toLocaleString()} Â· digest {process.candidateSignature.digest.slice(0, 12)}â€¦</small></div></div>}<div className="pi-section-head"><h4>Documents</h4><span className="doc-head-meta"><button className="secondary download-all" type="button" disabled={downloadingZip || !process.requestedDocuments.some(name => filesOf(process.documents, process.documentFiles, name).length > 0)} onClick={() => void downloadDocumentsZip()}>{downloadingZip ? "Preparing ZIPï¿½" : "Download ZIP"}</button>{process.requestedDocuments.filter(name => process.documents?.[name]).length} of {process.requestedDocuments.length} received Â· {process.requestedDocuments.filter(name => process.documentSignatures?.[name]).length} signed</span></div><div className="doc-card-grid">{process.requestedDocuments.map(name => <DocumentRow key={name} name={name} process={process} reviewer={reviewer} profile={candidate.profile} onSign={signDocument}/>)}</div>{process.submittedAt && <p className="form-hint">Submitted {new Date(process.submittedAt).toLocaleString()}</p>}</div>}
    {process.status === "Submitted" && <div className="post-interview-review"><div className="pi-section-head"><h4>HR document review</h4><span className="doc-chip">Awaiting your review</span></div><p className="review-intro">Check the details and documents above, then verify them or ask the candidate for a correction.</p><div className="review-decision"><section className="review-option approve"><h5>Everything looks right</h5><p>Verifying unlocks offer letter generation.</p><button className="primary" type="button" onClick={() => save({ status: "Verified", verifiedAt: new Date().toISOString(), verifiedBy: reviewer, correctionNote: undefined }, `Documents verified by ${reviewer}`)}>Verify documents</button></section><form className="review-option" onSubmit={requestCorrection}><h5>Something needs fixing</h5><label><span>Correction request</span><textarea name="correctionNote" placeholder="Explain what needs updating"/></label><button className="secondary" type="submit">Request correction</button></form></div></div>}
    {process.status === "Correction requested" && <p className="post-interview-alert">Awaiting candidate update: {process.correctionNote}</p>}
    </div></details>
    <details className="handoff-group" id="candidate-offer" open={["Verified", "Offer sent", "Signed submitted", "Signed correction requested"].includes(process.status)}><summary><span><strong>Compensation & offer</strong><small>{process.compensation ? "Offer prepared" : "Next after documents"}</small></span></summary><div className="handoff-group-body">
    {offerFormOpen && <div className="post-interview-review"><h4>{editingOffer ? "Edit offer letter" : "Generate offer letter"}</h4><p>Enter the salary breakup. The approved offer letter template is filled automatically with the candidate&apos;s details, then the selected authority signature is applied before release.</p>{!offerDraft ? <OfferCompensationForm key={editingOffer ? "edit" : "new"} initial={terms?.salary && (!candidate.finalTerms || terms.salary.ctcAnnual === candidate.finalTerms.ctc) ? terms.salary : defaultOfferCompensation(candidate.finalTerms?.ctc ?? 500000)} currency={candidate.finalTerms?.currency ?? terms?.currency ?? "INR"} startDate={candidate.finalTerms?.joiningDate ?? terms?.startDate ?? ""} editing={editingOffer} onSubmit={generateOffer} onCancel={cancelEditingOffer}/> : <div><iframe className="offer-preview" title="Offer letter preview" sandbox="" srcDoc={renderOfferLetter(offerPreview ?? offerDraft)}/><h4>Choose signatory signature <b className="required-mark">*</b></h4><OfferSignatureSelector reviewer={reviewer} onChange={setOfferSignature}/><div className="post-interview-actions"><button className="secondary" type="button" onClick={() => setOfferDraft(null)}>Edit terms</button><button className="primary" type="button" disabled={!offerSignature} onClick={releaseOffer}>{offerSignature?.source === "manual" ? editingOffer ? "Sign & resend offer" : "Sign & release offer" : editingOffer ? "Apply signature & resend offer" : "Apply signature & release offer"}</button>{editingOffer && <button className="secondary" type="button" onClick={cancelEditingOffer}>Cancel edit</button>}</div></div>}</div>}
    {process.compensation && <div className="post-interview-review"><div className="pi-section-head"><h4>Offer shared</h4>{process.offerLetter && <span>{process.offerLetter.reference}</span>}</div><OfferSharedSummary process={process}/><div className="doc-card-grid">{process.compensation.offerDocuments.map((file, index) => <article className="doc-card received" key={`${file.name}:${index}`}><div className="doc-card-file"><span className="doc-file-icon" aria-hidden="true">DOC</span><div><strong title={file.name}>{file.name}</strong><small>Offer letter {index + 1}</small></div><FileActions file={process.offerLetter && file.type === "text/html" ? offerLetterFile(process.offerLetter) : file}/></div></article>)}</div>{offerEditable && !editingOffer && <div className="post-interview-actions"><button className="secondary" type="button" onClick={startEditingOffer}>Edit & resend offer</button></div>}</div>}
    {process.status === "Signed submitted" && <div className="post-interview-review"><div className="pi-section-head"><h4>Signed documents received</h4><span className="doc-chip">Awaiting your review</span></div>{process.acceptedAt && <p className="review-intro">Candidate accepted the offer on {new Date(process.acceptedAt).toLocaleString()}.</p>}{process.offerLetter?.candidateSignature && <div className="doc-card-signed review-signature"><img src={process.offerLetter.candidateSignature.image} alt="Candidate signature"/><div><strong>Signed by {process.offerLetter.candidateSignature.name} ({process.offerLetter.candidateSignature.method})</strong><small>{new Date(process.offerLetter.candidateSignature.signedAt).toLocaleString()} Â· digest {process.offerLetter.candidateSignature.digest.slice(0, 12)}â€¦</small></div></div>}<div className="doc-card-grid">{process.signedDocuments?.map((file, index) => <article className="doc-card received" key={`${file.name}:${index}`}><div className="doc-card-file"><span className="doc-file-icon" aria-hidden="true">DOC</span><div><strong title={file.name}>{file.name}</strong><small>Signed document {index + 1}</small></div><FileActions file={file}/></div></article>)}</div>{process.offerLetter?.candidateSignature && <iframe className="offer-preview" title="Signed offer letter" sandbox="" srcDoc={renderOfferLetter(process.offerLetter)}/>}<div className="review-decision"><section className="review-option approve"><h5>Signed offer is correct</h5><p>Verifying moves the candidate to Awaiting joining. Confirm Hired after they join.</p><button className="primary" type="button" onClick={() => { const at = new Date().toISOString(); save({ status: "Completed", completedAt: at, joiningOutcome: "Awaiting joining", joiningUpdatedAt: at }, `Signed offer verified by ${reviewer}`, { stage: "Awaiting joining", offer: candidate.offer ? { ...candidate.offer, status: "Accepted", updatedAt: at } : undefined }); }}>Verify signed offer</button></section><form className="review-option" onSubmit={requestSignedCorrection}><h5>Needs a correction</h5><label><span>Correction request</span><textarea name="correctionNote" placeholder="Explain what needs to be corrected"/></label><button className="secondary" type="submit">Request signed update</button></form></div></div>}
    {process.status === "Signed correction requested" && <p className="post-interview-alert">Awaiting corrected signed documents: {process.correctionNote}</p>}
    </div></details>
    <details className="handoff-group" id="candidate-joining" open={process.status === "Completed"}><summary><span><strong>Joining</strong><small>{process.joiningOutcome ?? "After offer acceptance"}</small></span></summary><div className="handoff-group-body">
    {process.status === "Completed" && <div className="joining-content"><p>Signed offer verified. Confirm the candidate joined before marking them Hired.</p><p>Current outcome: <strong>{process.joiningOutcome ?? "Awaiting joining"}</strong>{process.joiningReason ? ` Â· ${process.joiningReason}` : ""}</p>{candidate.status !== "Hired" && <form onSubmit={recordJoining} className="review-option joining-decision"><label><span>Outcome</span><CustomSelect name="joiningOutcome" aria-label="Joining outcome" defaultValue={process.joiningOutcome ?? "Awaiting joining"} options={["Awaiting joining", "Unresponsive", "Withdrawn", "No-show", "Joined"].map(value => ({ value, label: value }))}/></label><label><span>Reason or contact attempts</span><textarea name="joiningReason" defaultValue={process.joiningReason ?? ""} placeholder="Record the candidate response, follow-up dates, or reason"/></label><button className="primary" type="submit">Save joining outcome</button></form>}</div>}
    {candidate.status === "Hired" && process.submittedAt && !process.onboardingToken && <div className="post-interview-link" id="candidate-hired"><div><small>EMPLOYEE ONBOARDING</small><p>The employee profile is ready. Prepare the onboarding form link for {candidate.name}.</p></div><button type="button" className="primary" onClick={prepareOnboardingLink}>Prepare onboarding link</button></div>}
    {process.onboardingToken && candidate.status === "Hired" && <div className="post-interview-link" id="candidate-hired"><div><small>EMPLOYEE ONBOARDING</small><p>{onboardingUrl}</p><span>Prepared for {candidate.email} when the candidate was marked Hired</span></div><div className="post-interview-actions"><button type="button" className="secondary" onClick={async () => { try { await navigator.clipboard.writeText(onboardingUrl); setNotice("Onboarding link copied"); } catch { setNotice("Copy the link shown here."); } }}>Copy link</button><a className="secondary" href={`mailto:${encodeURIComponent(candidate.email)}?subject=${encodeURIComponent("Complete your Tekreant onboarding")}&body=${encodeURIComponent(`Hi ${candidate.name},\n\nWelcome to Tekreant. Please complete your employee onboarding form:\n${onboardingUrl}\n\nRegards,\nTekreant HR`)}`}>Prepare email</a><a className="secondary" href={`/onboarding/${process.onboardingToken}`} target="_blank" rel="noopener noreferrer">Preview form</a></div></div>}
    </div></details>
    {error && <p className="candidate-edit-error" role="alert">{error}</p>}
  </section>;
}
