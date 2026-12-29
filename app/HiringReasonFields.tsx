"use client";

import { useState, type ReactNode } from "react";
import CustomSelect from "./CustomSelect";

export type HiringReason = "New position" | "Replacement";
export type ReplacementPosition = { employeeName: string; employeeId: string; vacancyDate: string };

export default function HiringReasonFields({ initialReason = "New position", initialOpenings = 1, positions = [], titleField, details }: {
  titleField?: ReactNode;
  details?: { experienceFrom?: number; experienceTo?: number; budgetFrom?: number; budgetTo?: number; employmentType?: string; priority?: string; closureTat?: number };
  initialReason?: HiringReason;
  initialOpenings?: number;
  positions?: ReplacementPosition[];
}) {
  const [reason, setReason] = useState<HiringReason>(initialReason);
  const [openings, setOpenings] = useState(initialOpenings);
  return <section className="hiring-reason-section" aria-labelledby="hiring-reason-heading">
    <div className="hiring-reason-heading"><div><h3 id="hiring-reason-heading">Hiring reason <b className="required-mark" aria-hidden="true">*</b></h3><p>Choose why this position is needed.</p></div></div>
    <div className="hiring-reason-options" role="radiogroup" aria-label="Hiring reason">
      {([
        { value: "New position", description: "Add capacity or create a new role." },
        { value: "Replacement", description: "Fill an existing employee's position." },
      ] as const).map(option => <label className={`hiring-reason-option ${reason === option.value ? "selected" : ""}`} key={option.value}>
        <input type="radio" name="hiringReason" value={option.value} checked={reason === option.value} onChange={() => setReason(option.value)} />
        <span><strong>{option.value}</strong><small>{option.description}</small></span>
      </label>)}
    </div>
    <h3 className="request-section-title">Position details</h3>
    <div className="form-grid title-openings-row">
      {titleField}
      <label className="field replacement-openings"><span>Number of openings <b className="required-mark" aria-hidden="true">*</b></span><input name="openings" type="number" min="1" max="100" required value={openings} onChange={event => setOpenings(Math.max(1, Math.min(100, Number(event.target.value) || 1)))} /></label>
    </div>
    <div className="request-detail-fields">
      <div className="request-range"><span className="request-range-title">Experience range <b className="required-mark" aria-hidden="true">*</b></span><div className="form-grid"><label className="field"><span>From (years)</span><input name="experienceFrom" type="number" min="0" step="0.5" required defaultValue={details?.experienceFrom ?? ""} /></label><label className="field"><span>To (years)</span><input name="experienceTo" type="number" min="0" step="0.5" required defaultValue={details?.experienceTo ?? ""} /></label></div></div>
      <div className="request-range"><span className="request-range-title">Compensation budget <b className="required-mark" aria-hidden="true">*</b></span><div className="form-grid"><label className="field"><span>From</span><input name="budgetFrom" type="number" min="0" required defaultValue={details?.budgetFrom ?? ""} /></label><label className="field"><span>To</span><input name="budgetTo" type="number" min="0" required defaultValue={details?.budgetTo ?? ""} /></label></div></div>
      <div className="form-grid"><div className="field"><span>Employment type <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect className="field-select" aria-label="Employment type" name="employmentType" required placeholder="Select type" defaultValue={details?.employmentType ?? ""} options={["Full Time", "Part Time", "Contract", "Internship"].map(value => ({ value, label: value }))} /></div><div className="field"><span>Requirement priority <b className="required-mark" aria-hidden="true">*</b></span><CustomSelect className="field-select" aria-label="Requirement priority" name="priority" required placeholder="Select priority" defaultValue={details?.priority ?? ""} options={["High", "Medium", "Low"].map(value => ({ value, label: value }))} /></div></div>
      <label className="field"><span>TAT for closure (days) <b className="required-mark" aria-hidden="true">*</b></span><input name="closureTat" type="number" min="1" required defaultValue={details?.closureTat ?? ""} /></label>
    </div>
    {reason === "Replacement" && <div className="hiring-replacement-fields">
      <p>Enter one employee for each of the {openings} replacement {openings === 1 ? "opening" : "openings"}.</p>
      {Array.from({ length: openings }, (_, index) => <div className="replacement-position" key={index}>
        <h4>Replacement {index + 1}</h4>
        <div className="form-grid">
          <label className="field"><span>Employee being replaced <b className="required-mark" aria-hidden="true">*</b></span><input name="replacementEmployee" required defaultValue={positions[index]?.employeeName ?? ""} placeholder="Full name" /></label>
          <label className="field">Employee ID<input name="replacementEmployeeId" defaultValue={positions[index]?.employeeId ?? ""} placeholder="Optional" /></label>
        </div>
        <label className="field">Last working date<input name="vacancyDate" type="date" defaultValue={positions[index]?.vacancyDate ?? ""} /></label>
      </div>)}
    </div>}
  </section>;
}
