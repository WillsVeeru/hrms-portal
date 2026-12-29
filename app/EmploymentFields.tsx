"use client";

import { useState } from "react";
import SkillsInput from "./SkillsInput";
import MultiFileUpload from "./MultiFileUpload";
import type { CandidateFile } from "./CandidateWorkspace";
import { EMPLOYMENT_FIELDS } from "./recruitmentConfig";

const experience = (from: string, to: string) => {
  if (!/^\d{4}-\d{2}$/.test(from) || !/^\d{4}-\d{2}$/.test(to) || from > to) return "Enter valid dates";
  const [startYear, startMonth] = from.split("-").map(Number);
  const [endYear, endMonth] = to.split("-").map(Number);
  const months = (endYear - startYear) * 12 + endMonth - startMonth + 1;
  return `${Math.floor(months / 12)} year${Math.floor(months / 12) === 1 ? "" : "s"}, ${months % 12} month${months % 12 === 1 ? "" : "s"}`;
};

// Previous employment fields. They mirror the Add candidate form and open pre-filled from the candidate profile.
export default function EmploymentFields({ profile, savedUploads, legacyUploads = [] }: { profile?: Record<string, string>; savedUploads?: { current: CandidateFile[]; previous: Record<string, CandidateFile[]> }; legacyUploads?: CandidateFile[] }) {
  const [companies, setCompanies] = useState(() => {
    try {
      const saved = JSON.parse(profile?.["Previous companies"] ?? "[]");
      return Array.isArray(saved) ? saved.map((company, index) => ({ ...company, id: company.id ?? `legacy-${index}` })) as { id: string; company: string; designation: string; from: string; to: string; ctc?: string; skills?: string }[] : [];
    } catch { return []; }
  });
  const [currentFrom, setCurrentFrom] = useState(profile?.["Current from"] ?? "");
  const [currentTo, setCurrentTo] = useState(profile?.["Current to"] ?? new Date().toISOString().slice(0, 7));
  const [previousDates, setPreviousDates] = useState(companies.map(item => ({ from: item.from, to: item.to })));
  return <div className="employment-fields">
    {legacyUploads.length > 0 && <div className="portal-upload employment-wide"><span>Previously submitted employment documents</span><small>These older uploads were not linked to a specific company. You can view, replace, or remove them here.</small><MultiFileUpload name="document:employment:legacy" saved={legacyUploads}/></div>}
    <section className="employment-current employment-wide"><h4>Current company</h4><div className="employment-fields">
    {EMPLOYMENT_FIELDS.map(field => field.key === "Skills" ? <div key={field.key} className="employment-wide"><SkillsInput name="emp:Skills" label={field.label} initialSkills={(profile?.Skills ?? "").split(",").map(item => item.trim()).filter(Boolean)} /></div> : ["Notice period", "Current CTC", "Expected salary"].includes(field.key) ? null : <label key={field.key} className={field.wide ? "employment-wide" : undefined}>
      <span>{field.label}{field.required && <b className="required-mark"> *</b>}</span>
      <input name={`emp:${field.key}`} type={field.type ?? "text"} min={field.type === "number" ? 0 : undefined} max={field.type === "number" ? 60 : undefined} step={field.type === "number" ? 0.5 : undefined} required={field.required} placeholder={field.placeholder} defaultValue={profile?.[field.key] ?? ""} />
    </label>)}
    <div className="employment-wide employment-dates-row">
      {EMPLOYMENT_FIELDS.filter(field => ["Notice period", "Current CTC", "Expected salary"].includes(field.key)).map(field => <label key={field.key}>
        <span>{field.label}{field.required && <b className="required-mark"> *</b>}</span>
        <input name={`emp:${field.key}`} required={field.required} placeholder={field.placeholder} defaultValue={profile?.[field.key] ?? ""}/>
      </label>)}
    </div>
    <div className="employment-wide employment-dates-row">
      <label><span>Current company from *</span><input name="emp:Current from" type="month" required value={currentFrom} onChange={event => setCurrentFrom(event.target.value)}/></label>
      <label><span>Current company to *</span><input name="emp:Current to" type="month" required value={currentTo} onChange={event => setCurrentTo(event.target.value)}/></label>
      <label><span>Current company experience</span><input value={experience(currentFrom, currentTo)} readOnly aria-label="Current company experience"/></label>
    </div>
    <div className="portal-upload employment-wide"><span>Current company documents *</span><MultiFileUpload name="document:employment:current" saved={savedUploads?.current ?? []}/></div>
    </div></section>
    <div className="employment-wide previous-companies"><strong>Previous companies</strong>
      {companies.map((company, index) => <div className="previous-company" key={company.id}>
        <div className="previous-company-heading"><strong>Company {index + 1}</strong><button type="button" className="secondary" onClick={() => { setCompanies(items => items.filter((_, itemIndex) => itemIndex !== index)); setPreviousDates(items => items.filter((_, itemIndex) => itemIndex !== index)); }}>Remove</button></div>
        <div className="employment-fields">
          <input type="hidden" name="previous:id" value={company.id}/>
          <label><span>Company name *</span><input name="previous:company" required defaultValue={company.company}/></label>
          <label><span>Designation *</span><input name="previous:designation" required defaultValue={company.designation}/></label>
          <label><span>From *</span><input name="previous:from" type="month" required value={previousDates[index]?.from ?? ""} onChange={event => setPreviousDates(items => items.map((item, itemIndex) => itemIndex === index ? { ...item, from: event.target.value } : item))}/></label>
          <label><span>To *</span><input name="previous:to" type="month" required value={previousDates[index]?.to ?? ""} onChange={event => setPreviousDates(items => items.map((item, itemIndex) => itemIndex === index ? { ...item, to: event.target.value } : item))}/></label>
          <label><span>Previous CTC *</span><input name="previous:ctc" required defaultValue={company.ctc ?? ""} placeholder="Annual amount"/></label>
          <label><span>Experience</span><input value={experience(previousDates[index]?.from ?? "", previousDates[index]?.to ?? "")} readOnly aria-label={`Company ${index + 1} experience`}/></label>
          <div className="employment-wide"><SkillsInput name={`previous:skills:${index}`} label="Relevant skills" initialSkills={(company.skills ?? "").split(",").map(item => item.trim()).filter(Boolean)}/></div>
          <div className="portal-upload employment-wide"><span>Company {index + 1} documents *</span><MultiFileUpload name={`document:employment:previous:${company.id}`} saved={savedUploads?.previous[company.id] ?? []}/></div>
        </div>
      </div>)}
      <button type="button" className="secondary" onClick={() => { setCompanies(items => [...items, { id: crypto.randomUUID(), company: "", designation: "", from: "", to: "" }]); setPreviousDates(items => [...items, { from: "", to: "" }]); }}>+ Add another company</button>
    </div>
  </div>;
}
