"use client";

import { useSyncExternalStore } from "react";
import "./OnboardingScreen.css";

type Section = "Profile" | "Job";
type Step = { title: string; description: string; section: Section; complete: boolean; optional?: boolean };

const EVENT = "tekreant-profile-update";

function readSaved(profileId: string) {
  if (typeof window === "undefined") return "";
  const keys = ["details", "family", "emergency", "bank", "statutory", "employment"];
  return keys.map(part => {
    const key = part === "details" ? `tekreant-profile-details-${profileId}` : part === "employment" ? `tekreant-profile-employment-${profileId}` : `tekreant-profile-${part}-${profileId}`;
    try { return window.localStorage.getItem(key) ?? ""; } catch { return ""; }
  }).join("\u001f");
}

function object(value: string): Record<string, unknown> {
  try { const parsed: unknown = JSON.parse(value); return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {}; } catch { return {}; }
}

const filled = (data: Record<string, unknown>, keys: string[]) => keys.every(key => typeof data[key] === "string" && (data[key] as string).trim().length > 0);

function ArrowIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>;
}

export default function OnboardingScreen({ profileId, name, onNavigate }: { profileId: string; name: string; onNavigate: (section: Section) => void }) {
  const saved = useSyncExternalStore(
    callback => { window.addEventListener("storage", callback); window.addEventListener(EVENT, callback); return () => { window.removeEventListener("storage", callback); window.removeEventListener(EVENT, callback); }; },
    () => readSaved(profileId),
    () => "",
  ).split("\u001f");
  const [personal, family, emergency, bank, statutory, employment] = saved.map(value => object(value ?? ""));
  const currentJob = employment.current && typeof employment.current === "object" ? employment.current as Record<string, unknown> : {};
  const steps: Step[] = [
    { title: "Personal details", description: "Your identity, contact information, and addresses.", section: "Profile", complete: filled(personal, ["fullName", "gender", "dob", "marital", "nationality", "mobile", "personalEmail", "currentAddress", "permanentAddress"]) },
    { title: "Emergency contacts", description: "A primary contact we can reach when needed.", section: "Profile", complete: filled(emergency, ["primary.name", "primary.relationship", "primary.contact"]) },
    { title: "Bank account", description: "The account details used for salary payments.", section: "Profile", complete: filled(bank, ["bank.holder", "bank.bank", "bank.branch", "bank.account", "bank.ifsc"]) },
    { title: "Statutory details", description: "Your PF and ESIC membership information.", section: "Profile", complete: filled(statutory, ["stat.pf", "stat.esicMember"]) },
    { title: "Employment history", description: "Your current or most recent role and experience.", section: "Job", complete: filled(currentJob, ["company", "designation", "from"]) },
    { title: "Family details", description: "Add family members if you would like them on file.", section: "Profile", complete: Object.entries(family).some(([key, value]) => key.endsWith(".name") && typeof value === "string" && value.trim().length > 0), optional: true },
  ];
  const required = steps.filter(step => !step.optional);
  const done = required.filter(step => step.complete).length;
  const percent = Math.round(done / required.length * 100);
  const firstPending = required.find(step => !step.complete);

  return <div className="onboarding-screen">
    <section className="onboarding-hero" aria-labelledby="onboarding-title">
      <div className="onboarding-hero-copy"><span className="onboarding-eyebrow">TEKREANT PEOPLE · GETTING STARTED</span><h2 id="onboarding-title">Make your first days feel effortless, {name.split(" ")[0]}.</h2><p>Bring your profile and work history together in one place. Complete each step using your Profile and Job tabs.</p><button type="button" className="onboarding-primary" onClick={() => onNavigate(firstPending?.section ?? "Profile")}>{firstPending ? `Continue in ${firstPending.section}` : "Review your profile"}<ArrowIcon /></button></div>
      <div className="onboarding-hero-progress"><span className="onboarding-progress-number">{percent}<small>%</small></span><span>Onboarding complete</span><div className="onboarding-track" role="progressbar" aria-label="Onboarding progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${percent}%` }} /></div><strong>{done} of {required.length} essential steps saved</strong></div>
    </section>

    <div className="onboarding-intro"><div><span className="onboarding-kicker">YOUR CHECKLIST</span><h2>{done === required.length ? "You’re all set" : "A good start, one step at a time"}</h2><p>{done === required.length ? "Your essential details are saved. You can review or update them anytime." : "Save each section to update your progress. Example values in the forms are for this preview and count only after you save."}</p></div><span className="onboarding-count">{done}/{required.length} complete</span></div>

    <div className="onboarding-steps">{steps.map((step, index) => <article className={`onboarding-step ${step.complete ? "is-complete" : ""}`} key={step.title}><span className="onboarding-step-index" aria-hidden="true">{step.complete ? "✓" : String(index + 1).padStart(2, "0")}</span><div className="onboarding-step-copy"><div className="onboarding-step-heading"><h3>{step.title}</h3>{step.optional && <span className="onboarding-optional">Optional</span>}</div><p>{step.description}</p><span className="onboarding-step-location">MY PROFILE / {step.section.toUpperCase()}</span></div><div className="onboarding-step-action"><span className={`onboarding-status ${step.complete ? "done" : ""}`}>{step.complete ? "Saved" : step.optional ? "Add anytime" : "To do"}</span><button type="button" onClick={() => onNavigate(step.section)} aria-label={`${step.complete ? "Review" : "Complete"} ${step.title} in ${step.section}`}>{step.complete ? "Review" : "Open"}<ArrowIcon /></button></div></article>)}</div>
  </div>;
}
