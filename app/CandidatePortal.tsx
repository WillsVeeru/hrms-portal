"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import type { CandidateApplication, CandidateFile, PostInterviewProcess } from "./CandidateWorkspace";
import { FileLink, MAX_FILES_PER_DOCUMENT, filesOf, readDemoFile, restampDocument } from "./candidateFiles";
import SignaturePad from "./SignaturePad";
import DetailInput from "./DetailInput";
import MultiFileUpload from "./MultiFileUpload";
import EmploymentFields from "./EmploymentFields";
import { EducationFields } from "./EducationFields";
import { educationFromForm, educationSummary, employmentFromForm, employmentSummary, type EducationDetails } from "./recruitmentConfig";
import { DOCUMENT_NAMES, documentSpec, normalizeDetail, validateDetail } from "./recruitmentConfig";
import { createSignature, offerLetterFile, renderOfferLetter, type SignatureMethod, type SignatureStamp } from "./offerLetter";
import { HR_TEAM, queueEmail } from "./notifications";
import { createEmployeeProfile } from "./employeeProfile";
import CandidateDeclaration from "./CandidateDeclaration";

type Draft = { employmentDocuments?: PostInterviewProcess["employmentDocuments"]; basicDetails: NonNullable<PostInterviewProcess["basicDetails"]>; documents: Record<string, CandidateFile>; documentFiles: Record<string, CandidateFile[]>; documentDetails: Record<string, string>; signature: SignatureStamp; profile?: Record<string, string>; education?: EducationDetails };
const required = <b className="required-mark" aria-label="required"> *</b>;
const storageKey = "tekreant-candidates";
const previewStages: PostInterviewProcess["status"][] = ["Requested", "Submitted", "Correction requested", "Verified", "Offer sent", "Signed submitted", "Signed correction requested", "Completed"];


function previewCandidate(): CandidateApplication {
  const sampleFile: CandidateFile = { name: "sample-document.pdf", size: 1024, type: "application/pdf", dataUrl: "data:text/plain;charset=utf-8,Sample%20document%20for%20journey%20preview" };
  return { name: "Demo Candidate", email: "candidate@example.com", req: "DEMO-ROLE", stage: "Offer", status: "Active", postInterview: { token: "preview", requestedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), requestedDocuments: DOCUMENT_NAMES, status: "Requested", basicDetails: { fullName: "Demo Candidate", email: "candidate@example.com", phone: "+91 90000 00000", address: "Hyderabad, India" }, documentDetails: { "Aadhaar Card": "123412341234", "PAN Card": "ABCDE1234F", "Educational Documents": "3 qualifications, 1 certification" }, education: { rows: [{ level: "Graduation", institution: "Osmania University", specialization: "Computer Science", year: "2020", score: "8.2 CGPA" }, { level: "Intermediate", institution: "Narayana Junior College", specialization: "MPC", year: "2016", score: "94%" }, { level: "SSC / 10th", institution: "Little Flower High School", specialization: "General", year: "2014", score: "9.5 CGPA" }], certifications: [{ name: "AWS Solutions Architect", organization: "Amazon Web Services", validTill: "2027-06" }] }, documents: Object.fromEntries(DOCUMENT_NAMES.map(name => [name, { ...sampleFile, name: `sample-${name.toLowerCase().replaceAll(" ", "-")}.pdf` }])), submittedAt: new Date().toISOString(), correctionNote: "Please replace the bank statement with a clearer copy.", verifiedAt: new Date().toISOString(), compensation: { currency: "INR", base: 1200000, allowance: 300000, bonus: 150000, startDate: "2027-01-15", offerDocuments: [{ ...sampleFile, name: "sample-offer.pdf" }], sentAt: new Date().toISOString() }, signedDocuments: [{ ...sampleFile, name: "sample-signed-offer.pdf" }], acceptedAt: new Date().toISOString() } };
}

export default function CandidatePortal({ token }: { token: string }) {
  const [candidate, setCandidate] = useState<CandidateApplication | null>(null);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [candidateId, setCandidateId] = useState("");
  const [error, setError] = useState("");
  const [docSignature, setDocSignature] = useState<{ image: string; method: SignatureMethod } | null>(null);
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

  function update(patch: Partial<PostInterviewProcess>, event: string, mail?: { event: string; subject: string; body: string }, profilePatch?: Record<string, string>) {
    if (token === "preview") { setCandidate(previous => previous?.postInterview ? { ...previous, postInterview: { ...previous.postInterview, ...patch } } : previous); setDraft(null); setError(""); return; }
    try {
      const saved: CandidateApplication[] = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]");
      const index = saved.findIndex(item => item.postInterview?.token === token);
      if (index < 0 || !saved[index].postInterview || Date.now() > Date.parse(saved[index].postInterview.expiresAt) || !["Active", "Hired"].includes(saved[index].status)) throw new Error("This link is no longer available. Please contact HR.");
      const updated: CandidateApplication = { ...saved[index], profile: profilePatch ? { ...(saved[index].profile ?? {}), ...profilePatch } : saved[index].profile, postInterview: { ...saved[index].postInterview, ...patch }, events: [...(saved[index].events ?? []), `${new Date().toLocaleString()} · Candidate: ${event}`] };
      saved[index] = updated;
      window.localStorage.setItem(storageKey, JSON.stringify(saved));
      if (updated.postInterview?.submittedAt) createEmployeeProfile(updated, updated.postInterview);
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
    const firstName = String(data.get("firstName") ?? "").trim();
    const middleName = String(data.get("middleName") ?? "").trim();
    const lastName = String(data.get("lastName") ?? "").trim();
    const basicDetails = { firstName, middleName, lastName, fullName: [firstName, middleName, lastName].filter(Boolean).join(" "), email: String(data.get("email") ?? "").trim(), phone: String(data.get("phone") ?? "").trim(), address: String(data.get("address") ?? "").trim() };
    if (!firstName || !lastName || !basicDetails.email || !basicDetails.phone || !basicDetails.address) { setError("Complete all basic details."); return; }
    const documents = { ...(process.documents ?? {}) };
    const documentFiles = { ...(process.documentFiles ?? {}) };
    const documentDetails = { ...(process.documentDetails ?? {}) };
    let education = process.education;
    let employmentDocuments = process.employmentDocuments;
    let profile: Record<string, string> | undefined;
    const signing = docSignature ?? (process.candidateSignature ? { image: process.candidateSignature.image, method: process.candidateSignature.method } : null);
    if (!signing) { setError("Upload your signature. It is added to every document you submit."); return; }
    const stamp = { image: signing.image, caption: `Signed by ${basicDetails.fullName} · ${new Date().toLocaleDateString("en-GB")}` };
    try {
      async function companyFiles(key: string, saved: CandidateFile[]): Promise<CandidateFile[]> {
        const field = `document:employment:${key}`;
        const keep = data.getAll(`keep:${field}`).map(value => Number(value));
        const kept = saved.filter((_, index) => keep.includes(index));
        const uploads = data.getAll(field).filter((item): item is File => item instanceof File && item.size > 0);
        if (kept.length + uploads.length > MAX_FILES_PER_DOCUMENT) throw new Error(`Attach at most ${MAX_FILES_PER_DOCUMENT} files per company.`);
        const files = [...(docSignature ? await Promise.all(kept.map(item => restampDocument(item, stamp))) : kept), ...await Promise.all(uploads.map(item => readDemoFile(item, stamp)))];
        if (!files.length) throw new Error("Upload documents for each company before continuing.");
        return files;
      }
      for (const name of process.requestedDocuments) {
        const detail = documentSpec(name)?.detail;
        if (name === "Educational Documents") {
          const parsed = educationFromForm(data);
          if (parsed.error || !parsed.education) throw new Error(parsed.error ?? "Complete your educational details.");
          education = parsed.education;
          documentDetails[name] = educationSummary(parsed.education);
        } else if (name === "Previous Employment Experience Details") {
          const parsed = employmentFromForm(data);
          if (parsed.error) throw new Error(`${name}: ${parsed.error}`);
          profile = parsed.profile;
          documentDetails[name] = employmentSummary(parsed.profile);
          const previous = JSON.parse(parsed.profile["Previous companies"] ?? "[]") as { id: string }[];
          const legacy = !process.employmentDocuments ? filesOf(process.documents, process.documentFiles, name) : [];
          const legacyKept = data.getAll("keep:document:employment:legacy").length;
          const legacyAdded = data.getAll("document:employment:legacy").some(item => item instanceof File && item.size > 0);
          const companyAdded = ["document:employment:current", ...previous.map(company => `document:employment:previous:${company.id}`)].some(field => data.getAll(field).some(item => item instanceof File && item.size > 0));
          if (legacy.length && !companyAdded && (legacyKept || legacyAdded)) {
            const files = await companyFiles("legacy", legacy);
            documents[name] = files[0];
            documentFiles[name] = files;
            employmentDocuments = undefined;
            continue;
          }
          const currentFiles = await companyFiles("current", process.employmentDocuments?.current ?? []);
          const previousFiles: Record<string, CandidateFile[]> = {};
          for (const company of previous) previousFiles[company.id] = await companyFiles(`previous:${company.id}`, process.employmentDocuments?.previous[company.id] ?? []);
          employmentDocuments = { current: currentFiles, previous: previousFiles };
          const files = [...currentFiles, ...Object.values(previousFiles).flat()];
          documents[name] = files[0];
          documentFiles[name] = files;
          continue;
        } else if (detail) {
          const value = normalizeDetail(detail.kind, String(data.get(`detail:${name}`) ?? ""));
          const problem = validateDetail(detail.kind, value);
          if (problem) throw new Error(`${name}: ${detail.label} — ${problem}`);
          documentDetails[name] = value;
        }
        const field = `document:${name}`;
        const limit = name === "Educational Documents" ? MAX_FILES_PER_DOCUMENT : 1;
        const keep = data.getAll(`keep:${field}`).map(value => Number(value));
        const earlier = filesOf(process.documents, process.documentFiles, name).filter((_, index) => keep.includes(index));
        const uploads = data.getAll(field).filter((item): item is File => item instanceof File && item.size > 0);
        if (earlier.length + uploads.length > limit) throw new Error(`${name}: attach at most ${limit} ${limit === 1 ? "file" : "files"}.`);
        const kept = docSignature ? await Promise.all(earlier.map(item => restampDocument(item, stamp))) : earlier;
        const fresh = await Promise.all(uploads.map(item => readDemoFile(item, stamp)));
        const files = [...kept, ...fresh];
        if (!files.length) throw new Error(`Upload ${name} before continuing.`);
        documents[name] = files[0];
        documentFiles[name] = files;
      }
      const signatureStamp = docSignature || !process.candidateSignature ? await createSignature(`${basicDetails.fullName}|${Object.keys(documents).join(",")}`, { name: basicDetails.fullName, title: "Candidate" }, signing.image, signing.method) : process.candidateSignature;
      setConsentChecked(false);
      setDraft({ basicDetails, documents, documentFiles, documentDetails, signature: signatureStamp, education, employmentDocuments, profile });
      setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to read the document."); }
  }

  function submitReviewedDocuments() {
    if (!draft || !consentChecked) { setError("Read and agree to the candidate declaration before submitting."); return; }
    update({ basicDetails: draft.basicDetails, documents: draft.documents, documentFiles: draft.documentFiles, employmentDocuments: draft.employmentDocuments, documentDetails: draft.documentDetails, education: draft.education, candidateSignature: draft.signature, declarationConsent: { acceptedAt: new Date().toISOString(), candidateName: draft.basicDetails.fullName, candidateId: candidateId.trim(), version: "1" }, submittedAt: new Date().toISOString(), status: "Submitted", correctionNote: undefined }, "Documents submitted for HR review", { event: "Document submission", subject: `Documents submitted: ${candidate?.name ?? "Candidate"}`, body: `${candidate?.name ?? "The candidate"} submitted all mandatory details and documents. HR can start the review.` }, draft.profile);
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
      } else signedDocuments = await Promise.all(files.map(file => readDemoFile(file)));
      update({ status: "Signed submitted", signedDocuments, offerLetter, acceptedAt: new Date().toISOString() }, "Signed offer submitted for HR review", { event: "Signed offer", subject: `Signed offer received: ${candidate?.name ?? "Candidate"}`, body: `${candidate?.name ?? "The candidate"} accepted and signed the offer letter. HR can now verify it.` });
      setSignature(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to read the signed document."); }
  }

  const savedNameParts = (process?.basicDetails?.fullName ?? "").trim().split(/\s+/).filter(Boolean);
  const savedFirstName = process?.basicDetails?.firstName ?? savedNameParts[0] ?? "";
  const savedLastName = process?.basicDetails?.lastName ?? (savedNameParts.length > 1 ? savedNameParts[savedNameParts.length - 1] : "");
  const savedMiddleName = process?.basicDetails?.middleName ?? savedNameParts.slice(1, -1).join(" ");
  const expired = process && Date.now() > Date.parse(process.expiresAt);
  const unavailable = !process || expired || !["Active", "Hired"].includes(candidate?.status ?? "");
  return <main className="candidate-portal"><header className="candidate-portal-header"><Image src="/logo.svg" width={153} height={32} alt="Tekreant"/><span>Candidate journey</span></header><div className="candidate-portal-shell">
    {!ready ? <p>Loading your invitation…</p> : unavailable || !process ? <section className="candidate-portal-card"><h1>Link unavailable</h1><p>This link is invalid or has expired. Please contact your HR representative for a new link.</p></section> : <>
      {token === "preview" && <div className="candidate-preview-toolbar"><span>Screen preview · sample data only</span><label>View step <select value={process.status} onChange={event => setCandidate(previous => previous?.postInterview ? { ...previous, postInterview: { ...previous.postInterview, status: event.target.value as PostInterviewProcess["status"] } } : previous)}>{previewStages.map(stage => <option key={stage} value={stage}>{stage}</option>)}</select></label></div>}
      <div className="candidate-portal-hero"><span>NEXT STEPS · {candidate?.name}</span><h1>Your hiring journey</h1><p>Review requests, share sample documents, and respond to your offer in one place.</p></div>
      <nav className="candidate-journey-steps" aria-label="Your progress"><span className="done">1. Access</span><span className={["Requested", "Correction requested", "Submitted"].includes(process.status) ? "current" : "done"}>2. Documents</span><span className={process.status === "Verified" ? "current" : ["Offer sent", "Signed submitted", "Completed"].includes(process.status) ? "done" : ""}>3. HR review</span><span className={["Offer sent", "Signed correction requested"].includes(process.status) ? "current" : ["Signed submitted", "Completed"].includes(process.status) ? "done" : ""}>4. Offer</span><span className={process.status === "Completed" ? "done" : ""}>5. Next steps</span></nav>
      {["Correction requested", "Signed correction requested"].includes(process.status) && <div className="candidate-portal-alert"><strong>Update requested by HR</strong><p>{process.correctionNote}</p></div>}
      {["Requested", "Correction requested"].includes(process.status) && !draft && <section className="candidate-portal-card"><div className="candidate-portal-section-title"><div><h2>Complete your submission</h2><p>Three quick steps: your details, requested documents, then your signature.</p></div></div><form className="candidate-portal-form portal-form" onSubmit={reviewDocuments}>
        <section className="portal-block"><header><div><h3>Your details</h3><p>Confirm how we can reach you.</p></div></header><div className="portal-fields"><label><span>First name (as per Aadhaar){required}</span><input name="firstName" required autoComplete="given-name" defaultValue={savedFirstName}/></label><label><span>Middle name (as per Aadhaar)</span><input name="middleName" autoComplete="additional-name" defaultValue={savedMiddleName}/></label><label><span>Last name (as per Aadhaar){required}</span><input name="lastName" required autoComplete="family-name" defaultValue={savedLastName}/></label><label><span>Email{required}</span><input name="email" type="email" required defaultValue={process.basicDetails?.email ?? candidate?.email}/></label><label><span>Phone{required}</span><input name="phone" type="tel" required defaultValue={process.basicDetails?.phone ?? ""}/></label><label className="portal-wide"><span>Address{required}</span><textarea name="address" required rows={2} defaultValue={process.basicDetails?.address ?? ""}/></label></div></section>
        <section className="portal-block"><header><div><h3>Requested documents</h3><p>{process.requestedDocuments.length} items · fields marked * are mandatory. You cannot submit until every item is complete.</p></div></header><div className="portal-doc-grid">{process.requestedDocuments.map(name => { const detail = documentSpec(name)?.detail; const uploadField = <div className="portal-upload"><span>Upload file{required}</span><MultiFileUpload name={`document:${name}`} saved={filesOf(process.documents, process.documentFiles, name)} maxFiles={name === "Educational Documents" ? MAX_FILES_PER_DOCUMENT : 1}/></div>; return <div className={`portal-doc-card ${["Educational Documents", "Previous Employment Experience Details"].includes(name) ? "portal-doc-wide" : ""}`} key={name}><div className="portal-doc-title"><strong>{name}{required}</strong></div>{name === "Educational Documents" ? <EducationFields defaultValue={process.education}/> : name === "Previous Employment Experience Details" ? <EmploymentFields profile={candidate?.profile} savedUploads={process.employmentDocuments} legacyUploads={!process.employmentDocuments ? filesOf(process.documents, process.documentFiles, name) : []}/> : detail && <label><span>{detail.label}{required}</span>{detail.multiline ? <textarea name={`detail:${name}`} required rows={2} placeholder={detail.placeholder} defaultValue={process.documentDetails?.[name] ?? ""}/> : detail.kind === "text" ? <input name={`detail:${name}`} required placeholder={detail.placeholder} defaultValue={process.documentDetails?.[name] ?? ""}/> : <DetailInput name={`detail:${name}`} kind={detail.kind} placeholder={detail.placeholder} defaultValue={process.documentDetails?.[name] ?? ""}/>}</label>}{name !== "Previous Employment Experience Details" && uploadField}</div>; })}</div></section>
        <section className="portal-block"><header><div><h3>Your signature {required}</h3><p>Draw or upload your signature once. It is added to every document you attach, and HR sees it when opening each one.</p></div></header><div className="portal-signature"><SignaturePad signerName={candidate?.name ?? "Candidate"} onChange={(image, method) => setDocSignature(image ? { image, method } : null)}/>{!(process.candidateSignature && !docSignature) && <div className="portal-tips"><strong>For a clear signature</strong><ul><li>Draw inside the box with a mouse or touch, or upload a photo</li><li>For uploads, use dark ink on plain white paper</li><li>Crop the photo close to the signature; PNG or JPG under 1 MB</li><li>The same signature is stamped on all your documents</li></ul></div>}{process.candidateSignature && !docSignature && <div className="portal-saved-signature"><img src={process.candidateSignature.image} alt="Your saved signature"/><strong>Saved signature in use</strong><small>Upload a new one to replace it.</small></div>}</div></section>
        <button className="primary" type="submit">Review before submitting</button></form></section>}
      {draft && <section className="candidate-portal-card"><div className="candidate-portal-section-title"><div><h2>Review your submission</h2><p>Check everything before sending it to HR.</p></div></div><dl className="candidate-portal-summary"><div><dt>Name as per Aadhaar</dt><dd>{draft.basicDetails.fullName}</dd></div><div><dt>Email</dt><dd>{draft.basicDetails.email}</dd></div><div><dt>Phone</dt><dd>{draft.basicDetails.phone}</dd></div><div><dt>Address</dt><dd>{draft.basicDetails.address}</dd></div></dl><p className="signature-stamp-line"><img src={draft.signature.image} alt="Your signature"/>Your signature will be added to all {process.requestedDocuments.length} documents.</p><div className="candidate-portal-file-list">{process.requestedDocuments.map(name => <div key={name}><span>{name}{draft.documentDetails[name] ? ` · ${draft.documentDetails[name]}` : ""}</span><strong>{filesOf(draft.documents, draft.documentFiles, name).map(item => item.name).join(", ")}</strong></div>)}</div><CandidateDeclaration candidateName={draft.basicDetails.fullName} candidateId={candidateId} onCandidateIdChange={setCandidateId} accepted={consentChecked} onAcceptedChange={setConsentChecked}/><div className="candidate-portal-actions"><button className="secondary" onClick={() => { setDraft(null); setConsentChecked(false); }}>Edit details</button><button className="primary" disabled={!consentChecked} onClick={submitReviewedDocuments}>Submit</button></div></section>}
      {process.status === "Submitted" && <section className="candidate-portal-card candidate-portal-status"><span className="candidate-portal-status-icon">✓</span><h2>Documents submitted</h2><p>HR is reviewing your details and documents. If a correction is needed, it will appear here.</p><small>Submitted {process.submittedAt && new Date(process.submittedAt).toLocaleString()}</small></section>}
      {process.status === "Verified" && <section className="candidate-portal-card candidate-portal-status"><span className="candidate-portal-status-icon">✓</span><h2>Documents verified</h2><p>HR is preparing your compensation and offer documents. Please check this page for the next step.</p></section>}
      {["Offer sent", "Signed correction requested"].includes(process.status) && process.compensation && <section className="candidate-portal-card"><div className="candidate-portal-section-title"><div><h2>Review your offer</h2><p>Review the offer letter below before accepting.</p></div></div><div className="candidate-portal-offer-files">{process.compensation.offerDocuments.map((file,index)=><FileLink className="secondary" key={`${file.name}:${index}`} file={process.offerLetter && file.type === "text/html" ? offerLetterFile(process.offerLetter) : file}>Download {file.name}</FileLink>)}</div>{process.offerLetter && <iframe className="offer-preview" title="Your offer letter" sandbox="" srcDoc={renderOfferLetter(process.offerLetter)}/>}<form className="candidate-portal-form candidate-sign-form" onSubmit={submitSigned}>{process.offerLetter && <div><h3>Sign digitally</h3><SignaturePad signerName={candidate?.name ?? "Candidate"} onChange={(image, method) => setSignature(image ? { image, method } : null)}/></div>}<label>{process.offerLetter ? "Or upload a signed copy instead" : "Signed documents"}<input name="signedDocuments" type="file" accept=".pdf,.png,.jpg,.jpeg" multiple required={!process.offerLetter}/></label><label className="candidate-portal-check"><input name="accept" type="checkbox" value="yes" required/> I have reviewed the offer and salary breakup, and I accept the proposed terms.</label><button className="primary" type="submit">Submit signed offer</button></form></section>}
      {process.status === "Signed submitted" && <section className="candidate-portal-card candidate-portal-status"><span className="candidate-portal-status-icon">✓</span><h2>Signed offer submitted</h2><p>HR is reviewing your signed document. We will confirm the final hiring and onboarding steps shortly.</p></section>}
      {process.status === "Completed" && <section className="candidate-portal-card candidate-portal-status"><span className="candidate-portal-status-icon">✓</span><h2>Offer confirmed</h2><p>HR has verified your signed offer. We will confirm your joining and share the next steps.</p></section>}
      {error && <p className="candidate-portal-error" role="alert">{error}</p>}
      <p className="candidate-portal-footnote">This is a same-browser demo. Use sample documents only; the link does not provide production-grade security or email delivery.</p>
    </>}
  </div></main>;
}
