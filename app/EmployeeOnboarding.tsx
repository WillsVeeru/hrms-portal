"use client";

import Image from "next/image";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { CandidateApplication } from "./CandidateWorkspace";
import { createEmployeeProfile, employeeProfileId } from "./employeeProfile";
import OnboardingScreen from "./OnboardingScreen";
import ProfileDetails from "./ProfileDetails";
import EmploymentHistory from "./EmploymentHistory";
import { BankDetails, EmergencyContacts, FamilyDetails, StatutoryDetails } from "./ProfileSections";
import "./UserProfile.css";
import "./EmployeeOnboarding.css";

export default function EmployeeOnboarding({ token }: { token: string }) {
  const raw = useSyncExternalStore(
    callback => { window.addEventListener("storage", callback); return () => window.removeEventListener("storage", callback); },
    () => { try { return window.localStorage.getItem("tekreant-candidates") ?? "[]"; } catch { return "[]"; } },
    () => "[]",
  );
  const candidate = useMemo(() => {
    try { const saved: unknown = JSON.parse(raw); return Array.isArray(saved) ? saved.find((item: CandidateApplication) => item.postInterview?.onboardingToken === token) as CandidateApplication | undefined : undefined; }
    catch { return undefined; }
  }, [raw, token]);
  const [tab, setTab] = useState<"Overview" | "Profile" | "Job">("Overview");
  const process = candidate?.postInterview;
  const valid = !!candidate && candidate.status === "Hired" && !!process?.submittedAt;
  const id = candidate ? employeeProfileId(candidate) : "";
  const name = process?.basicDetails?.fullName ?? candidate?.name ?? "";

  useEffect(() => { if (candidate?.postInterview?.submittedAt) createEmployeeProfile(candidate, candidate.postInterview); }, [candidate]);

  return <main className="employee-onboarding"><header className="employee-onboarding-header"><Image src="/logo.svg" width={153} height={32} alt="Tekreant"/><span>Employee onboarding</span></header><div className="employee-onboarding-shell">
    {!valid ? <section className="employee-onboarding-unavailable"><h1>Link unavailable</h1><p>This onboarding link is invalid or the employee profile is not ready. Please contact your HR representative.</p></section> : <>
      <div className="employee-onboarding-heading"><span>WELCOME TO TEKREANT</span><h1>Your details, all in one place.</h1><p>Hi {name}. Complete the sections below so your employee profile is ready for your first day. Your changes are saved as you finish each section.</p></div>
      <nav className="employee-onboarding-tabs" aria-label="Onboarding sections">{(["Overview", "Profile", "Job"] as const).map(item => <button type="button" key={item} className={tab === item ? "active" : ""} aria-current={tab === item ? "page" : undefined} onClick={() => setTab(item)}>{item}</button>)}</nav>
      {tab === "Overview" && <OnboardingScreen profileId={id} name={name} onNavigate={setTab} />}
      {tab === "Profile" && <div className="user-profile-grid employee-onboarding-grid"><ProfileDetails profileId={id} name={name} isHr={false}/><FamilyDetails profileId={id}/><EmergencyContacts profileId={id}/><BankDetails profileId={id}/><StatutoryDetails profileId={id}/></div>}
      {tab === "Job" && <div className="user-profile-grid employee-onboarding-grid"><EmploymentHistory profileId={id}/></div>}
      <p className="employee-onboarding-note">Your completed details appear on your Tekreant profile. This preview stores them in this browser.</p>
    </>}
  </div></main>;
}
