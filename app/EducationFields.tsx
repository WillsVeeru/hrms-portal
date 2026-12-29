"use client";

import { useState } from "react";
import { EDUCATION_LEVELS, EDUCATION_REQUIRED_LEVELS, educationScoreError, type EducationDetails } from "./recruitmentConfig";

const mark = <b className="required-mark" aria-hidden="true">*</b>;

function limitScore(input: HTMLInputElement) {
  const match = /^(\d+(?:\.\d+)?)\s*(%|CGPA)?$/i.exec(input.value.trim());
  if (match) {
    const maximum = match[2]?.toUpperCase() === "CGPA" ? 10 : 100;
    if (Number(match[1]) > maximum) input.value = `${maximum}${match[2] ? ` ${match[2]}` : ""}`;
  }
  input.setCustomValidity(educationScoreError(input.value) ?? "");
}

// Candidate-facing entry form for educational details and optional certifications.
export function EducationFields({ defaultValue }: { defaultValue?: EducationDetails }) {
  const [certs, setCerts] = useState(Math.max(1, defaultValue?.certifications.length ?? 0));
  const row = (level: string) => defaultValue?.rows.find(item => item.level === level);
  return <div className="edu-form">
    <p className="edu-note">Highest qualification first. {EDUCATION_REQUIRED_LEVELS.join(", ")} is mandatory; leave other rows empty if they do not apply, but complete every field of a row you fill.</p>
    <div className="edu-table" role="group" aria-label="Educational details">
      <div className="edu-head" aria-hidden="true"><span>Qualification</span><span>Institution / University</span><span>Specialization</span><span>Year of passing</span><span>Percentage / CGPA</span></div>
      {EDUCATION_LEVELS.map(level => { const required = EDUCATION_REQUIRED_LEVELS.includes(level); const saved = row(level); return <div className="edu-row" key={level}>
        <strong>{level}{required && mark}</strong>
        <label><span>Institution / University</span><input name={`edu:${level}:institution`} required={required} defaultValue={saved?.institution} placeholder="e.g. Osmania University" /></label>
        <label><span>Specialization</span><input name={`edu:${level}:specialization`} required={required} defaultValue={saved?.specialization} placeholder="e.g. Computer Science" /></label>
        <label><span>Year of passing</span><input name={`edu:${level}:year`} type="number" min="1950" max={new Date().getFullYear() + 1} required={required} defaultValue={saved?.year} placeholder="YYYY" /></label>
        <label><span>Percentage / CGPA</span><input name={`edu:${level}:score`} required={required} defaultValue={saved?.score} placeholder="e.g. 8.2 CGPA or 78%" title="Maximum 100% or 10 CGPA" inputMode="decimal" onInput={event => limitScore(event.currentTarget)} /></label>
      </div>; })}
    </div>
    <h4 className="edu-subtitle">Professional certifications <small>(if any)</small></h4>
    <div className="edu-table cert" role="group" aria-label="Professional certifications">
      <div className="edu-head" aria-hidden="true"><span>Certification name</span><span>Issuing organization</span><span>Valid till</span></div>
      {Array.from({ length: certs }, (_, index) => { const saved = defaultValue?.certifications[index]; return <div className="edu-row" key={index}>
        <label><span>Certification name</span><input name="cert:name" defaultValue={saved?.name} placeholder="e.g. AWS Solutions Architect" /></label>
        <label><span>Issuing organization</span><input name="cert:organization" defaultValue={saved?.organization} placeholder="e.g. Amazon Web Services" /></label>
        <label><span>Valid till</span><input name="cert:validTill" type="month" defaultValue={saved?.validTill} /></label>
      </div>; })}
    </div>
    <button className="secondary edu-add" type="button" onClick={() => setCerts(count => count + 1)}>+ Add certification</button>
  </div>;
}

// Read-only version for HR review.
export function EducationTable({ education }: { education: EducationDetails }) {
  return <div className="edu-readonly">
    <table><thead><tr><th>Qualification</th><th>Institution / University</th><th>Specialization</th><th>Year</th><th>Percentage / CGPA</th></tr></thead>
      <tbody>{education.rows.map(item => <tr key={item.level}><td>{item.level}</td><td>{item.institution}</td><td>{item.specialization}</td><td>{item.year}</td><td>{item.score}</td></tr>)}</tbody></table>
    {education.certifications.length > 0 && <table><thead><tr><th>Certification</th><th>Issuing organization</th><th>Valid till</th></tr></thead>
      <tbody>{education.certifications.map((item, index) => <tr key={index}><td>{item.name}</td><td>{item.organization}</td><td>{item.validTill || "—"}</td></tr>)}</tbody></table>}
  </div>;
}
