"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import CustomSelect from "./CustomSelect";
import DetailInput from "./DetailInput";
import { samplePersonal } from "./profileSamples";
import { formatDetailInput, validateDetail } from "./recruitmentConfig";

type Details = Record<string, string>;
type Field = { key: string; label: string; kind?: "text" | "select" | "date" | "email" | "tel" | "aadhaar" | "pan" | "textarea"; options?: string[]; required?: boolean; placeholder?: string; hrOnly?: boolean; wide?: boolean };

const GENDERS = ["Female", "Male", "Non-binary", "Prefer not to say"];
const MARITAL = ["Single", "Married", "Divorced", "Widowed", "Prefer not to say"];
const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const FIELDS: Field[] = [
  { key: "employeeId", label: "Employee ID (HR use only)", hrOnly: true, placeholder: "Assigned by HR" },
  { key: "fullName", label: "Full name (as per Aadhaar)", required: true, placeholder: "As printed on Aadhaar" },
  { key: "preferredName", label: "Preferred name", placeholder: "What colleagues call you" },
  { key: "gender", label: "Gender", kind: "select", options: GENDERS, required: true },
  { key: "dob", label: "Date of birth", kind: "date", required: true },
  { key: "marital", label: "Marital status", kind: "select", options: MARITAL, required: true },
  { key: "nationality", label: "Nationality", required: true, placeholder: "e.g. Indian" },
  { key: "blood", label: "Blood group", kind: "select", options: BLOOD },
  { key: "aadhaar", label: "Aadhaar number", kind: "aadhaar", placeholder: "12-digit Aadhaar number" },
  { key: "pan", label: "PAN number", kind: "pan", placeholder: "e.g. ABCDE1234F" },
  { key: "passport", label: "Passport number (if applicable)", placeholder: "Leave blank if none" },
  { key: "license", label: "Driving license number (if applicable)", placeholder: "Leave blank if none" },
  { key: "mobile", label: "Mobile number", kind: "tel", required: true, placeholder: "10-digit mobile number" },
  { key: "altMobile", label: "Alternate contact number", kind: "tel", placeholder: "Optional" },
  { key: "personalEmail", label: "Personal email ID", kind: "email", required: true, placeholder: "name@example.com" },
  { key: "currentAddress", label: "Current residential address", kind: "textarea", required: true, wide: true, placeholder: "House / street, area, city, state, PIN" },
  { key: "permanentAddress", label: "Permanent address", kind: "textarea", required: true, wide: true, placeholder: "House / street, area, city, state, PIN" },
];

const storageKey = (id: string) => `tekreant-profile-details-${id}`;
const EVENT = "tekreant-profile-update";
const Required = () => <b className="required-mark"> *</b>;

function parse(raw: string | null, name: string): Details {
  if (raw === null) return name ? samplePersonal(name) : {};
  try { const saved = JSON.parse(raw); return saved && typeof saved === "object" ? saved : {}; } catch { return {}; }
}

export default function ProfileDetails({ profileId, name, isHr }: { profileId: string; name: string; isHr: boolean }) {
  const raw = useSyncExternalStore(
    callback => { window.addEventListener("storage", callback); window.addEventListener(EVENT, callback); return () => { window.removeEventListener("storage", callback); window.removeEventListener(EVENT, callback); }; },
    () => { try { return window.localStorage.getItem(storageKey(profileId)); } catch { return null; } },
    () => null,
  );
  const saved = parse(raw, profileId.startsWith("employee-") ? "" : name);
  const details: Details = { fullName: name, ...saved };
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [sameAddress, setSameAddress] = useState(false);
  const editable = (field: Field) => !field.hrOnly || isHr;
  const filled = FIELDS.filter(field => !field.hrOnly && (details[field.key] ?? "").trim()).length;
  const total = FIELDS.filter(field => !field.hrOnly).length;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next: Details = {};
    for (const field of FIELDS) {
      if (!editable(field)) { if (details[field.key]) next[field.key] = details[field.key]; continue; }
      let value = String(data.get(field.key) ?? "").trim();
      if (field.key === "permanentAddress" && sameAddress) value = String(data.get("currentAddress") ?? "").trim();
      if (field.required && !value) { setError(`${field.label} is required.`); return; }
      if (value && (field.kind === "aadhaar" || field.kind === "pan")) { const problem = validateDetail(field.kind, value); if (problem) { setError(`${field.label}: ${problem}`); return; } }
      if (value && field.kind === "tel" && !/^(\+91[\s-]?)?[6-9]\d{9}$/.test(value.replace(/\s/g, ""))) { setError(`${field.label} must be a valid 10-digit mobile number.`); return; }
      if (value) next[field.key] = field.kind === "aadhaar" ? value.replace(/[\s-]/g, "") : field.kind === "pan" ? value.toUpperCase() : value;
    }
    try { window.localStorage.setItem(storageKey(profileId), JSON.stringify(next)); window.dispatchEvent(new Event(EVENT)); } catch { setError("Unable to save. Browser storage is full or blocked."); return; }
    setError(""); setEditing(false);
  }

  function display(field: Field): string {
    const value = (details[field.key] ?? "").trim();
    if (!value) return field.hrOnly ? "Assigned by HR" : "Not provided";
    if (field.kind === "aadhaar") return formatDetailInput("aadhaar", value);
    if (field.kind === "date") return new Date(`${value}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    return value;
  }

  return <div className="user-profile-card profile-details-card">
    <div className="profile-details-head">
      <div><h2>Personal details</h2><p className="user-profile-muted">{filled} of {total} fields completed</p></div>
      {!editing && <button type="button" className="user-profile-edit" onClick={() => setEditing(true)}>Update profile</button>}
    </div>
    <div className="profile-progress" aria-hidden="true"><span style={{ width: `${Math.round((filled / total) * 100)}%` }} /></div>
    {editing ? <form className="profile-details-form" onSubmit={save}>
      {FIELDS.map(field => <div key={field.key} className={`field ${field.wide ? "profile-wide" : ""}`}>
        <span>{field.label}{field.required && <Required />}</span>
        {!editable(field) ? <input value={display(field)} disabled aria-label={field.label} />
          : field.kind === "select" ? <CustomSelect name={field.key} options={field.options!.map(value => ({ value, label: value }))} defaultValue={details[field.key] ?? ""} placeholder="Select" required={field.required} />
          : field.kind === "aadhaar" || field.kind === "pan" ? <DetailInput name={field.key} kind={field.kind} placeholder={field.placeholder ?? ""} defaultValue={details[field.key] ?? ""} required={false} />
          : field.kind === "textarea" ? (field.key === "permanentAddress" && sameAddress ? <textarea disabled rows={2} value="Same as current residential address" readOnly /> : <textarea name={field.key} rows={2} required={field.required} placeholder={field.placeholder} defaultValue={details[field.key] ?? ""} />)
          : <input name={field.key} type={field.kind === "date" ? "date" : field.kind === "email" ? "email" : field.kind === "tel" ? "tel" : "text"} max={field.kind === "date" ? new Date().toISOString().slice(0, 10) : undefined} required={field.required} placeholder={field.placeholder} defaultValue={details[field.key] ?? ""} />}
        {field.key === "permanentAddress" && <label className="profile-same"><input type="checkbox" checked={sameAddress} onChange={event => setSameAddress(event.target.checked)} /> Same as current residential address</label>}
      </div>)}
      {error && <p className="candidate-edit-error profile-wide" role="alert">{error}</p>}
      <div className="profile-details-actions profile-wide"><button type="submit" className="primary">Save changes</button><button type="button" className="secondary" onClick={() => { setEditing(false); setError(""); setSameAddress(false); }}>Cancel</button></div>
    </form> : <div className="user-profile-facts profile-details-facts">
      {FIELDS.map(field => <div key={field.key} className={field.wide ? "profile-wide" : ""}><span>{field.label}</span><strong className={(details[field.key] ?? "").trim() ? "" : "profile-empty"}>{display(field)}</strong></div>)}
    </div>}
  </div>;
}
