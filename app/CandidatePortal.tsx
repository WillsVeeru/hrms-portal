"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import type { CandidateApplication, CandidateFile, PostInterviewProcess } from "./CandidateWorkspace";
import { FileLink, readDemoFile } from "./candidateFiles";
import SignaturePad from "./SignaturePad";
import { DOCUMENT_NAMES, documentSpec, normalizeDetail, validateDetail } from "./recruitmentConfig";
import { createSignature, offerLetterFile, renderOfferLetter, type SignatureMethod } from "./offerLetter";
import { HR_TEAM, queueEmail } from "./notifications";

type Draft = { basicDetails: NonNullable<PostInterviewProcess["basicDetails"]>; documents: Record<string, CandidateFile>; documentDetails: Record<string, string> };
const required = <b className="required-mark" aria-label="required"> *</b>;
const storageKey = "tekreant-candidates";
const previewStages: PostInterviewProcess["status"][] = ["Requested", "Submitted", "Correction requested", "Verified", "Offer sent", "Signed submitted", "Signed correction requested", "Completed"];

function previewCandidate(): CandidateApplication {
  const sampleFile: CandidateFile = { name: "sample-document.pdf", size: 1024, type: "application/pdf", dataUrl: "data:text/plain;charset=utf-8,Sample%20document%20for%20journey%20preview" };
  return { name: "Demo Candidate", email: "candidate@example.com", req: "DEMO-ROLE", stage: "Offer", status: "Active", postInterview: { token: "preview", requestedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), requestedDocuments: DOCUMENT_NAMES, status: "Requested", basicDetails: { fullName: "Demo Candidate", email: "candidate@example.com", phone: "+91 90000 00000", address: "Hyderabad, India" }, documentDetails: { "Aadhaar Card": "123412341234", "PAN Card": "ABCDE1234F" }, documents: Object.fromEntries(DOCUMENT_NAMES.map(name => [name, { ...sampleFile, name: `sample-${name.toLowerCase().replaceAll(" ", "-")}.pdf` }])), submittedAt: new Date().toISOString(), correctionNote: "Please replace the bank statement with a clearer copy.", verifiedAt: new Date().toISOString(), compensation: { currency: "INR", base: 1200000, allowance: 300000, bonus: 150000, startDate: "2027-01-15", offerDocuments: [{ ...sampleFile, name: "sample-offer.pdf" }], sentAt: new Date().toISOString() }, signedDocuments: [{ ...sampleFile, name: "sample-signed-offer.pdf" }], acceptedAt: new Date().toISOString() } };
}

export default function CandidatePortal({ token }: { token: string }) {
  const [candidate, setCandidate] = useState<CandidateApplication | null>(null);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [signature, setSignature] = useState<{ image: string; method: SignatureMethod } | null>(null);
  const process = candidate?.postInterview;

  useEffect(() => {
    if (token === "preview") { setCandidate(previewCandidate()); setReady(true); return; }
    function load() {
      try {
        const saved: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]");
        const found = Array.isArray(saved) ? saved.find((item: CandidateApplication) => item.postInterview?.token === token) : undefined;
        setCandidate(found ?? null);
      } catch { setCandidate(null); }
      setReady(true);
    }
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [token]);

  function update(patch: Partial<PostInterviewProcess>, event: string, mail?: { event: string; subject: string; body: string }) {
    if (token === "preview") { setCandidate(previous => previous?.postInterview ? { ...previous, postInterview: { ...previous.postInterview, ...patch } } : previous); setDraft(null); setError(""); return; }
    try {
      const saved: CandidateApplication[] = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]");
      const index = saved.findIndex(item => item.postInterview?.token === token);
      if (index < 0 || !saved[index].postInterview || Date.now() > Date.parse(saved[index].postInterview.expiresAt) || !["Active", "Hired"].includes(saved[index].status)) throw new Error("This link is no longer available. Please contact HR.");
      const updated: CandidateApplication = { ...saved[index], postInterview: { ...saved[index].postInterview, ...patch }, events: [...(saved[index].events ?? []), `${new Date().toLocaleString()} · Candidate: ${event}`] };
      saved[index] = updated;
      window.localStorage.setItem(storageKey, JSON.stringify(saved));
      setCandidate(updated);
      setDraft(null);
      setError("");
      if (mail) {
        queueEmail({ ...mail, to: [HR_TEAM], candidateEmail: updated.email, req: updated.req });
        queueEmail({ ...mail, to: [updated.email], subject: `We received your ${mail.event.toLowerCase()}`, body: `Hi ${updated.name},\n\nThank you. We have received your ${mail.event.toLowerCase()} and HR will review it shortly.\n\nRegards,\nTekreant Recruitment Team`, candidateEmail: updated.email, req: updated.req });
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save your response. Please contact HR."); }
  }

  async function reviewDocuments(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!process || !["Requested", "Correction requested"].includes(process.status)) return;
    const data = new FormData(event.currentTarget);
    const basicDetails = { fullName: String(data.get("fullName") ?? "").trim(), email: String(data.get("email") ?? "").trim(), phone: String(data.get("phone") ?? "").trim(), address: String(data.get("address") ?? "").trim() };
    if (Object.values(basicDetails).some(value => !value)) { setError("Complete all basic details."); return; }
    const documents = { ...(process.documents ?? {}) };
    const documentDetails = { ...(process.documentDetails ?? {}) };
    try {
      for (const name of process.requestedDocuments) {
        const detail = documentSpec(name)?.detail;
        if (detail) {
          const value = normalizeDetail(detail.kind, String(data.get(`detail:${name}`) ?? ""));
          const problem = validateDetail(detail.kind, value);
          if (problem) throw new Error(`${name}: ${detail.label} — ${problem}`);
          documentDetails[name] = value;
        }
        const file = data.get(`document:${name}`);
        if (file instanceof File && file.size) documents[name] = await readDemoFile(file);
        if (!documents[name]) throw new Error(`Upload ${name} before continuing.`);
      }
      setDraft({ basicDetails, documents, documentDetails });
      setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to read the document."); }
  }

  async function submitSigned(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!process || !["Offer sent", "Signed correction requested"].includes(process.status)) return;
    const data = new FormData(event.currentTarget);
    const files = data.getAll("signedDocuments").filter((file): file is File => file instanceof File && file.size > 0);
    const letter = process.offerLetter;
    if (data.get("accept") !== "yes" || (!files.length && !(signature && letter))) { setError("Confirm your acceptance, then sign the offer letter or attach a signed copy."); return; }
    try {
      let signedDocuments: CandidateFile[];
      let offerLetter = letter;
      if (signature && letter && !files.length) {
        const candidateSignature = await createSignature(renderOfferLetter(letter), { name: candidate?.name ?? letter.candidateName, title: "Candidate" }, signature.image, signature.method);
        offerLetter = { ...letter, candidateSignature };
        signedDocuments = [offerLetterFile(offerLetter, "-signed")];
      } else signedDocuments = await Promise.all(files.map(readDemoFile));
      update({ status: "Signed submitted", signedDocuments, offerLetter, acceptedAt: new Date().toISOString() }, "Signed offer submitted for HR review", { event: "Signed offer", subject: `Signed offer received: ${candidate?.name ?? "Candidate"}`, body: `${candidate?.name ?? "The candidate"} accepted and signed the offer letter. HR can now verify it.` });
      setSignature(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to read the signed document."); }
  }

  const expired = process && Date.now() > Date.parse(process.expiresAt);
  const unavailable = !process || expired || !["Active", "Hired"].includes(candidate?.status ?? "");
  return <main className="candidate-portal"><header className="candidate-portal-header"><Image src="/logo.svg" width={153} height={32} alt="Tekreant"/><span>Candidate journey</span></header><div className="candidate-portal-shell">
    {!ready ? <p>Loading your invitation…</p> : unavailable || !process ? <section className="candidate-portal-card"><h1>Link unavailable</h1><p>This link is invalid or has expired. Please contact your HR representative for a new link.</p></section> : <>
      {token === "preview" && <div className="candidate-preview-toolbar"><span>Screen preview · sample data only</span><label>View step <select value={process.status} onChange={event => setCandidate(previous => previous?.postInterview ? { ...previous, postInterview: { ...previous.postInterview, status: event.target.value as PostInterviewProcess["status"] } } : previous)}>{previewStages.map(stage => <option key={stage} value={stage}>{stage}</option>)}</select></label></div>}
      <div className="candidate-portal-hero"><span>NEXT STEPS · {candidate?.name}</span><h1>Your hiring journey</h1><p>Review requests, share sample documents, and respond to your offer in one place.</p></div>
      <nav className="candidate-journey-steps" aria-label="Your progress"><span className="done">1. Access</span><span className={["Requested", "Correction requested", "Submitted"].includes(process.status) ? "current" : "done"}>2. Documents</span><span className={process.status === "Verified" ? "current" : ["Offer sent", "Signed submitted", "Completed"].includes(process.status) ? "done" : ""}>3. HR review</span><span className={["Offer sent", "Signed correction requested"].includes(process.status) ? "current" : ["Signed submitted", "Completed"].includes(process.status) ? "done" : ""}>4. Offer</span><span className={process.status === "Completed" ? "done" : ""}>5. Next steps</span></nav>
      {["Correction requested", "Signed correction requested"].includes(process.status) && <div className="candidate-portal-alert"><strong>Update requested by HR</strong><p>{process.correctionNote}</p></div>}
      {["Requested", "Correction requested"].includes(process.status) && !draft && <section className="candidate-portal-card"><div className="candidate-portal-section-title"><span>01</span><div><h2>Basic details & documents</h2><p>Complete the details and attach each requested document.</p></div></div><form className="candidate-portal-form" onSubmit={reviewDocuments}><label><span>Full name{required}</span><input name="fullName" required defaultValue={process.basicDetails?.fullName ?? candidate?.name}/></label><label><span>Email{required}</span><input name="email" type="email" required defaultValue={process.basicDetails?.email ?? candidate?.email}/></label><label><span>Phone{required}</span><input name="phone" type="tel" required defaultValue={process.basicDetails?.phone ?? ""}/></label><label><span>Address{required}</span><textarea name="address" required defaultValue={process.basicDetails?.address ?? ""}/></label><div className="candidate-portal-documents"><h3>Requested documents</h3><p className="form-hint">Fields marked * are mandatory. You cannot submit until every item is complete.</p>{process.requestedDocuments.map(name => { const detail = documentSpec(name)?.detail; return <div className="candidate-portal-document" key={name}><strong>{name}{required}</strong>{detail && <label><span>{detail.label}{required}</span>{detail.multiline ? <textarea name={`detail:${name}`} required placeholder={detail.placeholder} defaultValue={process.documentDetails?.[name] ?? ""}/> : <input name={`detail:${name}`} required placeholder={detail.placeholder} inputMode={detail.kind === "aadhaar" ? "numeric" : undefined} maxLength={detail.kind === "aadhaar" ? 14 : detail.kind === "pan" ? 10 : undefined} defaultValue={process.documentDetails?.[name] ?? ""}/>}</label>}<label><span>Upload {name}{required}</span>{process.documents?.[name] && <small>Current: {process.documents[name].name}</small>}<input name={`document:${name}`} type="file" accept=".pdf,.png,.jpg,.jpeg" required={!process.documents?.[name]}/></label></div>; })}</div><button className="primary" type="submit">Review before submitting</button></form><p className="demo-note">Demo preview: files up to 5 MB each are saved only in this browser.</p></section>}
      {draft && <section className="candidate-portal-card"><div className="candidate-portal-section-title"><span>02</span><div><h2>Review your submission</h2><p>Check everything before sending it to HR.</p></div></div><dl className="candidate-portal-summary"><div><dt>Name</dt><dd>{draft.basicDetails.fullName}</dd></div><div><dt>Email</dt><dd>{draft.basicDetails.email}</dd></div><div><dt>Phone</dt><dd>{draft.basicDetails.phone}</dd></div><div><dt>Address</dt><dd>{draft.basicDetails.address}</dd></div></dl><div className="candidate-portal-file-list">{process.requestedDocuments.map(name => <div key={name}><span>{name}{draft.documentDetails[name] ? ` · ${draft.documentDetails[name]}` : ""}</span><strong>{draft.documents[name].name}</strong></div>)}</div><div className="candidate-portal-actions"><button className="secondary" onClick={() => setDraft(null)}>Edit details</button><button className="primary" onClick={() => update({ basicDetails: draft.basicDetails, documents: draft.documents, documentDetails: draft.documentDetails, submittedAt: new Date().toISOString(), status: "Submitted", correctionNote: undefined }, "Documents submitted for HR review", { event: "Document submission", subject: `Documents submitted: ${candidate?.name ?? "Candidate"}`, body: `${candidate?.name ?? "The candidate"} submitted all mandatory details and documents. HR can start the review.` })}>Submit</button></div></section>}
      {process.status === "Submitted" && <section className="candidate-portal-card candidate-portal-status"><span className="candidate-portal-status-icon">✓</span><h2>Documents submitted</h2><p>HR is reviewing your details and documents. If a correction is needed, it will appear here.</p><small>Submitted {process.submittedAt && new Date(process.submittedAt).toLocaleString()}</small></section>}
      {process.status === "Verified" && <section className="candidate-portal-card candidate-portal-status"><span className="candidate-portal-status-icon">✓</span><h2>Documents verified</h2><p>HR is preparing your compensation and offer documents. Please check this page for the next step.</p></section>}
      {["Offer sent", "Signed correction requested"].includes(process.status) && process.compensation && <section className="candidate-portal-card"><div className="candidate-portal-section-title"><span>03</span><div><h2>Review your offer</h2><p>Review the salary breakup and offer documents before accepting.</p></div></div><div className="candidate-offer-breakup"><div><span>Base salary</span><strong>{process.compensation.currency} {process.compensation.base.toLocaleString()}</strong></div><div><span>Allowances</span><strong>{process.compensation.currency} {process.compensation.allowance.toLocaleString()}</strong></div><div><span>Bonus</span><strong>{process.compensation.currency} {process.compensation.bonus.toLocaleString()}</strong></div><div className="total"><span>Annual total</span><strong>{process.compensation.currency} {(process.compensation.base + process.compensation.allowance + process.compensation.bonus).toLocaleString()}</strong></div></div><p className="candidate-portal-start">Proposed start date: <strong>{process.compensation.startDate}</strong></p><div className="candidate-portal-offer-files">{process.compensation.offerDocuments.map((file,index)=><FileLink className="secondary" key={`${file.name}:${index}`} file={file}>Download {file.name}</FileLink>)}</div>{process.offerLetter && <iframe className="offer-preview" title="Your offer letter" sandbox="" srcDoc={renderOfferLetter(process.offerLetter)}/>}<form className="candidate-portal-form candidate-sign-form" onSubmit={submitSigned}>{process.offerLetter && <div><h3>Sign digitally</h3><SignaturePad signerName={candidate?.name ?? "Candidate"} onChange={(image, method) => setSignature(image ? { image, method } : null)}/></div>}<label>{process.offerLetter ? "Or upload a signed copy instead" : "Signed documents"}<input name="signedDocuments" type="file" accept=".pdf,.png,.jpg,.jpeg" multiple required={!process.offerLetter}/></label><label className="candidate-portal-check"><input name="accept" type="checkbox" value="yes" required/> I have reviewed the offer and salary breakup, and I accept the proposed terms.</label><button className="primary" type="submit">Submit signed offer</button></form></section>}
      {process.status === "Signed submitted" && <section className="candidate-portal-card candidate-portal-status"><span className="candidate-portal-status-icon">✓</span><h2>Signed offer submitted</h2><p>HR is reviewing your signed document. We will confirm the final hiring and onboarding steps shortly.</p></section>}
      {process.status === "Completed" && <section className="candidate-portal-card candidate-portal-status"><span className="candidate-portal-status-icon">✓</span><h2>Offer confirmed</h2><p>HR has verified your signed offer. The team will contact you with your onboarding details and next steps.</p></section>}
      {error && <p className="candidate-portal-error" role="alert">{error}</p>}
      <p className="candidate-portal-footnote">This is a same-browser demo. Use sample documents only; the link does not provide production-grade security or email delivery.</p>
    </>}
  </div></main>;
}
