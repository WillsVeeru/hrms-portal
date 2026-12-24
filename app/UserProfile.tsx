"use client";

import { useState, useSyncExternalStore } from "react";
import type { CandidateApplication } from "./CandidateWorkspace";
import "./UserProfile.css";
import ActivityManager from "./ActivityManager";
import ProfileDetails from "./ProfileDetails";
import EmploymentHistory from "./EmploymentHistory";
import { BankDetails, EmergencyContacts, FamilyDetails, StatutoryDetails } from "./ProfileSections";
import OnboardingScreen from "./OnboardingScreen";
import { samplePersonal } from "./profileSamples";

type Profile = { id: string; name: string; initials: string; role: string; tone: string; joinedOn?: string; jobTitle?: string; department?: string };
type Requisition = { id: string; title: string; department: string; manager: string; reviewer?: string; approval: string; hiringReason?: "New position" | "Replacement"; history: string[] };
type AboutKey = "about" | "job" | "interests";
type AboutResponses = Record<AboutKey, string>;

const questions: { key: AboutKey; label: string }[] = [
  { key: "about", label: "About" },
  { key: "job", label: "What I love about my job" },
  { key: "interests", label: "My interests and hobbies" },
];

const emptyResponses: AboutResponses = { about: "", job: "", interests: "" };

function parseResponses(raw: string | null): AboutResponses {
  try {
    const saved = JSON.parse(raw ?? "null");
    return {
      about: typeof saved?.about === "string" ? saved.about : "",
      job: typeof saved?.job === "string" ? saved.job : "",
      interests: typeof saved?.interests === "string" ? saved.interests : "",
    };
  } catch {
    return emptyResponses;
  }
}

function parsePersonal(raw: string | null, name: string, employee: boolean): Record<string, string> {
  if (raw === null) return employee ? {} : samplePersonal(name);
  try { const value: unknown = JSON.parse(raw); return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, string> : {}; } catch { return {}; }
}

export default function UserProfile({ profile, requisitions, candidates, onOpenRequisition, onOpenDocuments, onOpenRecruitment, onOpenCandidate, onScheduleInterview, onOpenInterviews, section, onSectionChange }: {
  section: string;
  onSectionChange: (section: string) => void;
  profile: Profile;
  requisitions: Requisition[];
  candidates: CandidateApplication[];
  onOpenRequisition: (id: string) => void;
  onOpenDocuments: () => void;
  onOpenRecruitment?: () => void;
  onOpenCandidate?: (req: string, email: string) => void;
  onScheduleInterview?: () => void;
  onOpenInterviews?: () => void;
}) {
  const setSection = onSectionChange;
  const storedResponses = useSyncExternalStore(
    callback => { window.addEventListener("storage", callback); window.addEventListener("tekreant-profile-update", callback); return () => { window.removeEventListener("storage", callback); window.removeEventListener("tekreant-profile-update", callback); }; },
    () => { try { return window.localStorage.getItem(`tekreant-profile-about-${profile.id}`); } catch { return null; } },
    () => null,
  );
  const responses = parseResponses(storedResponses);
  const rawPersonal = useSyncExternalStore(
    callback => { window.addEventListener("storage", callback); window.addEventListener("tekreant-profile-update", callback); return () => { window.removeEventListener("storage", callback); window.removeEventListener("tekreant-profile-update", callback); }; },
    () => { try { return window.localStorage.getItem(`tekreant-profile-details-${profile.id}`); } catch { return null; } },
    () => null,
  );
  const personal = parsePersonal(rawPersonal, profile.name, profile.role === "Employee");
  const [editing, setEditing] = useState<AboutKey | null>(null);
  const [draft, setDraft] = useState("");
  const nameParts = profile.name.trim().split(/\s+/);
  const firstName = nameParts[0] ?? "";
  const lastName = nameParts.slice(1).join(" ");
  const isHr = profile.role === "HR Admin";
  const isEmployee = profile.role === "Employee";
  const isLevelTwo = profile.role === "Level 2 Manager";
  const mine = requisitions.filter(req => req.manager === profile.name);
  const reviews = requisitions.filter(req => (req.reviewer ?? "Ananya Rao") === profile.name && req.manager !== profile.name);
  const interviews = candidates.filter(candidate => candidate.status === "Active" && candidate.interviewAt);
  const documentCases = candidates.filter(candidate => candidate.postInterview);
  const department = profile.department ?? (isHr ? "Human Resources" : mine.length && new Set(mine.map(req => req.department)).size === 1 ? mine[0].department : "Not provided");
  const requisitionScope = isEmployee ? "No access" : isHr ? "All requisitions" : isLevelTwo ? "Assigned approvals and own requests" : "Own requests";
  const candidateScope = isEmployee ? "No access" : isHr ? "All candidate applications" : isLevelTwo ? "Candidates on assigned reviews or interviews" : "Candidates on own requests or interviews";

  function saveResponse(key: AboutKey) {
    const next = { ...responses, [key]: draft.trim() };
    setEditing(null);
    try { window.localStorage.setItem(`tekreant-profile-about-${profile.id}`, JSON.stringify(next)); window.dispatchEvent(new Event("tekreant-profile-update")); } catch { /* Browser storage is optional in this preview. */ }
  }

  function openRecruitment() {
    if (onOpenRecruitment) {
      onOpenRecruitment();
      return;
    }
    const recruitmentButton = Array.from(document.querySelectorAll(".sidebar nav button")).find(button => button.textContent?.trim().startsWith("Recruitment"));
    if (recruitmentButton instanceof HTMLButtonElement) recruitmentButton.click();
  }

  return <section className="user-profile" aria-label={`${profile.name} profile`}>
    <div className={`user-profile-cover profile-${profile.tone}`}>
      <span className="user-profile-avatar" aria-hidden="true">{profile.initials}</span>
      <div><span className="user-profile-eyebrow">TEKREANT · PEOPLE PROFILE</span><h1>{profile.name}</h1><p>{profile.jobTitle ?? profile.role}</p></div>
    </div>

    <div className="user-profile-meta" aria-label="Profile details">
      <div><span>Business unit</span><strong>Tekreant</strong></div>
      <div><span>Role</span><strong>{profile.jobTitle ?? profile.role}</strong></div>
      <div><span>Department</span><strong>{department}</strong></div>
      <div><span>Reporting manager</span><strong>Not provided</strong></div>
    </div>

    <nav className="user-profile-nav" aria-label="Profile sections">
      {(isEmployee ? ["About", "Onboarding", "Profile", "Job", "Documents"] : ["About", "Onboarding", "Profile", "Job", "Documents", "Activities", "Recruitment"]).map(item => <button type="button" key={item} className={section === item ? "active" : ""} aria-current={section === item ? "page" : undefined} onClick={() => item === "Recruitment" ? openRecruitment() : setSection(item)}>{item}{item === "Activities" && <svg className="user-profile-nav-chevron" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>}</button>)}
    </nav>

    {section === "About" && <>
      <div className="user-profile-grid">
        <div className="user-profile-card"><h2>About</h2>{questions.map(question => <div className="user-profile-question" key={question.key}><h3>{question.label}</h3>{editing === question.key ? <div className="user-profile-editor"><textarea aria-label={question.label} value={draft} maxLength={500} onChange={event => setDraft(event.target.value)} placeholder="Write a short response" rows={3}/><div><button type="button" className="primary" onClick={() => saveResponse(question.key)}>Save</button><button type="button" className="secondary" onClick={() => setEditing(null)}>Cancel</button></div></div> : <>{responses[question.key] ? <p>{responses[question.key]}</p> : <p className="user-profile-muted">No response added yet.</p>}<button type="button" className="user-profile-edit" onClick={() => { setDraft(responses[question.key]); setEditing(question.key); }}>{responses[question.key] ? "Edit response" : "Add your response"}</button></>}</div>)}</div>
        <div className="user-profile-card"><h2>Primary details</h2><div className="user-profile-facts"><div><span>First name</span><strong>{firstName}</strong></div><div><span>Last name</span><strong>{lastName || "Not provided"}</strong></div><div><span>Employee ID</span><strong>{personal.employeeId || "Not provided"}</strong></div><div><span>Address</span><strong>{personal.currentAddress || "Not provided"}</strong></div></div></div>
        <div className="user-profile-card"><h2>Contact details</h2><div className="user-profile-facts"><div><span>Personal email</span><strong>{personal.personalEmail || "Not provided"}</strong></div><div><span>Phone</span><strong>{personal.mobile || "Not provided"}</strong></div></div></div>
        <div className="user-profile-card"><h2>Timeline</h2>{profile.joinedOn ? <div className="user-profile-join"><span className="user-profile-join-year">{new Date(`${profile.joinedOn}T12:00:00`).getFullYear()}</span><div className="user-profile-join-event"><span className="user-profile-join-icon" aria-hidden="true">✓</span><div><strong>Joined Tekreant</strong><small>{new Date(`${profile.joinedOn}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</small></div></div></div> : <p className="user-profile-muted">Joining date not provided.</p>}</div>
      </div>
    </>}
    {!isEmployee && section === "Activities" && <ActivityManager profile={profile} candidates={candidates} requisitionTitles={Object.fromEntries(requisitions.map(req => [req.id, req.title]))} onOpenCandidate={onOpenCandidate} onScheduleInterview={onScheduleInterview} onOpenInterviews={onOpenInterviews} availablePeople={["Priya Nair", "Aditi Sharma", "Rahul Mehta", "Ananya Rao"]} />}

    {section === "Onboarding" && <OnboardingScreen profileId={profile.id} name={profile.name} onNavigate={setSection} />}

    {section === "Profile" && <div className="user-profile-grid"><ProfileDetails profileId={profile.id} name={profile.name} isHr={isHr} /><FamilyDetails profileId={profile.id} /><EmergencyContacts profileId={profile.id} /><BankDetails profileId={profile.id} /><StatutoryDetails profileId={profile.id} /><div className="user-profile-card access-level-card"><h2>Access level</h2><div className="user-profile-facts access-level-facts"><div><span>Role</span><strong>{profile.jobTitle ?? profile.role}</strong></div><div><span>My profile</span><strong>View and update</strong></div><div><span>Onboarding</span><strong>View and update</strong></div><div><span>Requisitions</span><strong>{requisitionScope}</strong></div><div><span>Candidates</span><strong>{candidateScope}</strong></div><div><span>Candidate documents</span><strong>{isHr ? "Manage and verify" : isEmployee ? "No access" : "HR only"}</strong></div></div></div></div>}

    {section === "Job" && <div className="user-profile-grid"><EmploymentHistory profileId={profile.id} /></div>}

    {section === "Documents" && <div className="user-profile-grid profile-document-grid"><div className="user-profile-card"><h2>My documents</h2><p className="user-profile-muted">No employee documents are available for this demo profile.</p></div>{isHr && <div className="user-profile-card"><h2>Candidate documents</h2><p className="doc-summary-lead">{documentCases.length} candidate {documentCases.length === 1 ? "case" : "cases"} in the document workflow.</p><div className="doc-summary-tiles">{([["Awaiting candidate", ["Requested", "Correction requested"], "amber"], ["Needs HR review", ["Submitted", "Signed submitted"], "purple"], ["Offer stage", ["Verified", "Offer sent", "Signed correction requested"], "blue"], ["Completed", ["Completed"], "green"]] as const).map(([label, statuses, tone]) => <div key={label} className={`doc-summary-tile ${tone}`}><strong>{documentCases.filter(candidate => (statuses as readonly string[]).includes(candidate.postInterview?.status ?? "")).length}</strong><span>{label}</span></div>)}</div><button type="button" className="user-profile-edit doc-summary-cta" onClick={onOpenDocuments}>Open candidate documents <span aria-hidden="true">→</span></button></div>}</div>}
  </section>;
}
