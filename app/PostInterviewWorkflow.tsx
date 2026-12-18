"use client";

import { useState, type FormEvent } from "react";
import type { CandidateApplication, PostInterviewProcess } from "./CandidateWorkspace";
import { readDemoFile } from "./candidateFiles";

const documentChoices = ["Aadhaar", "PAN", "Payslips", "Bank statements"];

export default function PostInterviewWorkflow({ candidate, jobTitle, reviewer, onChange }: {
  candidate: CandidateApplication;
  jobTitle: string;
  reviewer: string;
  onChange: (changes: Partial<CandidateApplication>, event: string) => void;
}) {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const process = candidate.postInterview;
  const portalUrl = process && typeof window !== "undefined" ? `${window.location.origin}/candidate/${process.token}` : "";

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

  async function sendOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (process?.status !== "Verified") return;
    const data = new FormData(event.currentTarget);
    const base = Number(data.get("base"));
    const allowance = Number(data.get("allowance"));
    const bonus = Number(data.get("bonus"));
    const currency = String(data.get("currency") ?? "INR");
    const startDate = String(data.get("startDate") ?? "");
    const offerFiles = data.getAll("offerDocuments").filter((file): file is File => file instanceof File && file.size > 0);
    if (base <= 0 || allowance < 0 || bonus < 0 || !startDate || !offerFiles.length) { setError("Complete the salary breakup, start date, and offer documents."); return; }
    try {
      const offerDocuments = await Promise.all(offerFiles.map(readDemoFile));
      const sentAt = new Date().toISOString();
      save({ status: "Offer sent", expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(), compensation: { currency, base, allowance, bonus, startDate, offerDocuments, sentAt } }, "Offer and salary breakup shared with candidate", { stage: "Offer", offer: { salary: String(base + allowance + bonus), currency, startDate, note: "Salary breakup and offer documents available in candidate portal", status: "Sent", updatedAt: sentAt } });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to attach offer document."); }
  }

  if (!process) return <section className="post-interview-card" aria-label="Document collection"><div className="post-interview-title"><span className="post-interview-step">01</span><div><h3>Document collection</h3><p>Interview rounds are complete. Choose what the candidate should submit.</p></div></div><form onSubmit={requestDocuments}><div className="document-choice-grid">{documentChoices.map(name => <label key={name}><input type="checkbox" name="document" value={name} defaultChecked/> {name}</label>)}</div><button className="primary" type="submit">Create candidate link</button></form><p className="demo-note">Demo preview: use sample files only. The link and files are stored in this browser.</p>{error && <p className="candidate-edit-error" role="alert">{error}</p>}</section>;

  const mailSubject = encodeURIComponent(`Next steps for ${jobTitle}`);
  const requestMessage = process.status === "Correction requested" || process.status === "Signed correction requested" ? `Please update your submission: ${process.correctionNote}` : process.status === "Offer sent" ? "Your offer and salary breakup are ready for review. Please submit the signed documents when you are ready." : "Please review and submit the requested information.";
  const mailBody = encodeURIComponent(`Hi ${candidate.name},\n\n${requestMessage}\n\nUse this link:\n${portalUrl}\n\nThe link expires on ${new Date(process.expiresAt).toLocaleDateString()}.\n\nRegards,\nRecruitment team`);
  return <section className="post-interview-card" aria-label="Document and offer workflow"><div className="post-interview-title"><span className="post-interview-step">02</span><div><h3>Documents, compensation & offer</h3><p>Candidate status: <strong>{process.status}</strong></p></div></div>
    <div className="post-interview-link"><div><small>CANDIDATE ACCESS</small><p>{portalUrl}</p><span>Expires {new Date(process.expiresAt).toLocaleString()}</span></div><div className="post-interview-actions"><button type="button" className="secondary" onClick={async () => { try { await navigator.clipboard.writeText(portalUrl); setNotice("Link copied"); } catch { setNotice("Copy the link shown here."); } }}>Copy link</button><a className="secondary" href={`mailto:${encodeURIComponent(candidate.email)}?subject=${mailSubject}&body=${mailBody}`}>Prepare email</a><a className="secondary" href={portalUrl} target="_blank" rel="noopener noreferrer">Preview journey</a>{process.status !== "Completed" && <button className="secondary" type="button" onClick={renewLink}>Renew link</button>}</div></div>
    {notice && <p className="form-hint" role="status">{notice}</p>}
    {process.basicDetails && <div className="post-interview-review"><h4>Submitted details</h4><dl><div><dt>Name</dt><dd>{process.basicDetails.fullName}</dd></div><div><dt>Email</dt><dd>{process.basicDetails.email}</dd></div><div><dt>Phone</dt><dd>{process.basicDetails.phone}</dd></div><div><dt>Address</dt><dd>{process.basicDetails.address}</dd></div></dl><h4>Documents</h4><div className="post-interview-files">{process.requestedDocuments.map(name => <div key={name}><span>{name}</span>{process.documents?.[name] ? <a href={process.documents[name].dataUrl} download={process.documents[name].name}>Review {process.documents[name].name}</a> : <strong>Missing</strong>}</div>)}</div>{process.submittedAt && <p className="form-hint">Submitted {new Date(process.submittedAt).toLocaleString()}</p>}</div>}
    {process.status === "Submitted" && <div className="post-interview-review"><h4>HR document review</h4><p>Check the details and sample documents before proceeding.</p><form className="post-interview-correction" onSubmit={requestCorrection}><label>Correction request<textarea name="correctionNote" placeholder="Explain what needs updating"/></label><button className="secondary" type="submit">Request correction</button></form><button className="primary" type="button" onClick={() => save({ status: "Verified", verifiedAt: new Date().toISOString(), verifiedBy: reviewer, correctionNote: undefined }, `Documents verified by ${reviewer}`)}>Verify documents</button></div>}
    {process.status === "Correction requested" && <p className="post-interview-alert">Awaiting candidate update: {process.correctionNote}</p>}
    {process.status === "Verified" && <div className="post-interview-review"><h4>Prepare compensation & offer</h4><p>Enter annual amounts and attach the offer documents for the candidate to review.</p><form className="post-interview-form" onSubmit={sendOffer}><label>Currency<select name="currency" defaultValue="INR"><option value="INR">INR</option><option value="USD">USD</option><option value="EUR">EUR</option></select></label><label>Base salary<input name="base" type="number" min="1" required/></label><label>Allowances<input name="allowance" type="number" min="0" defaultValue="0" required/></label><label>Bonus<input name="bonus" type="number" min="0" defaultValue="0" required/></label><label>Proposed start date<input name="startDate" type="date" required/></label><label>Offer documents<input name="offerDocuments" type="file" accept=".pdf,.png,.jpg,.jpeg" multiple required/></label><button className="primary" type="submit">Share offer with candidate</button></form></div>}
    {process.compensation && <div className="post-interview-review"><h4>Offer shared</h4><p>{process.compensation.currency} {(process.compensation.base + process.compensation.allowance + process.compensation.bonus).toLocaleString()} annually · Start {process.compensation.startDate}</p><div className="post-interview-files">{process.compensation.offerDocuments.map((file, index) => <div key={`${file.name}:${index}`}><span>Offer document {index + 1}</span><a href={file.dataUrl} download={file.name}>Review {file.name}</a></div>)}</div></div>}
    {process.status === "Signed submitted" && <div className="post-interview-review"><h4>Signed documents received</h4><div className="post-interview-files">{process.signedDocuments?.map((file, index) => <div key={`${file.name}:${index}`}><span>Signed document {index + 1}</span><a href={file.dataUrl} download={file.name}>Review {file.name}</a></div>)}</div><p>Confirm the signed documents before completing the offer.</p><form className="post-interview-correction" onSubmit={requestSignedCorrection}><label>Correction request<textarea name="correctionNote" placeholder="Explain what needs to be corrected"/></label><button className="secondary" type="submit">Request signed update</button></form><button className="primary" type="button" onClick={() => { const at = new Date().toISOString(); save({ status: "Completed", completedAt: at }, `Signed offer verified by ${reviewer}`, { offer: candidate.offer ? { ...candidate.offer, status: "Accepted", updatedAt: at } : undefined }); }}>Verify signed offer</button></div>}
    {process.status === "Signed correction requested" && <p className="post-interview-alert">Awaiting corrected signed documents: {process.correctionNote}</p>}
    {process.status === "Completed" && <p className="post-interview-success">Signed offer verified. HR can mark the candidate Hired and begin onboarding.</p>}
    {error && <p className="candidate-edit-error" role="alert">{error}</p>}
    <p className="demo-note">Demo preview only: email opens your mail app. Sample files are saved in this browser, and the link cannot open on another device.</p>
  </section>;
}
