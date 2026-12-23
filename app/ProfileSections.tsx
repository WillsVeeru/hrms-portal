"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import CustomSelect from "./CustomSelect";
import { sampleSections } from "./profileSamples";

type Values = Record<string, string>;
type Field = { key: string; label: string; required?: boolean; kind?: "text" | "date" | "tel" | "yesno" | "textarea"; placeholder?: string; check?: (value: string) => string | null; mask?: boolean };
type Group = { heading?: string; prefix: string; fields: Field[] };

const EVENT = "tekreant-profile-update";
const Required = () => <b className="required-mark"> *</b>;
const phone = (label: string) => (value: string) => /^(\+91[\s-]?)?[6-9]\d{9}$/.test(value.replace(/\s/g, "")) ? null : `${label} must be a valid 10-digit mobile number.`;

function useStored(profileId: string, section: string): Values {
  const key = `tekreant-profile-${section}-${profileId}`;
  const raw = useSyncExternalStore(
    callback => { window.addEventListener("storage", callback); window.addEventListener(EVENT, callback); return () => { window.removeEventListener("storage", callback); window.removeEventListener(EVENT, callback); }; },
    () => { try { return window.localStorage.getItem(key); } catch { return null; } },
    () => null,
  );
  if (raw === null) return profileId.startsWith("employee-") ? {} : sampleSections[section] ?? {};
  try { const saved = JSON.parse(raw); return saved && typeof saved === "object" ? saved : {}; } catch { return {}; }
}
function persist(profileId: string, section: string, values: Values): boolean {
  try { window.localStorage.setItem(`tekreant-profile-${section}-${profileId}`, JSON.stringify(values)); window.dispatchEvent(new Event(EVENT)); return true; } catch { return false; }
}
const maskValue = (value: string) => value.length > 4 ? `${"•".repeat(value.length - 4)}${value.slice(-4)}` : value;

// One card: view mode by default, "Update details" switches to a form. `layout="grid"` is the family table (rows = relationships).
function SectionCard({ profileId, section, title, hint, groups, layout = "particulars", columns, cols = 3 }: { profileId: string; section: string; title: string; hint?: string; groups: Group[]; layout?: "particulars" | "grid"; columns?: Field[]; cols?: 3 | 4 }) {
  const values = useStored(profileId, section);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const all = groups.flatMap(group => group.fields.map(field => ({ ...field, name: `${group.prefix}.${field.key}`, group })));
  const filled = all.filter(field => (values[field.name] ?? "").trim()).length;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next: Values = {};
    for (const group of groups) {
      const entries = group.fields.map(field => [field, String(data.get(`${group.prefix}.${field.key}`) ?? "").trim()] as const);
      const started = entries.some(([, value]) => value);
      for (const [field, value] of entries) {
        // A group that is left completely empty is skipped; once started, its required fields must be filled.
        if (field.required && !value && (layout === "particulars" ? true : started)) { setError(`${group.heading ? `${group.heading}: ` : ""}${field.label} is required.`); return; }
        if (value && field.check) { const problem = field.check(value); if (problem) { setError(problem); return; } }
        if (value) next[`${group.prefix}.${field.key}`] = value;
      }
    }
    if (!persist(profileId, section, next)) { setError("Unable to save. Browser storage is full or blocked."); return; }
    setError(""); setEditing(false);
  }

  const show = (field: Field, value: string) => !value ? <span className="profile-empty">Not provided</span> : field.mask ? maskValue(value) : field.kind === "date" ? new Date(`${value}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : value;
  const input = (field: Field, name: string) => field.kind === "yesno" ? <CustomSelect name={name} options={[{ value: "Yes", label: "Yes" }, { value: "No", label: "No" }]} defaultValue={values[name] ?? ""} placeholder="Select" required={field.required} />
    : field.kind === "textarea" ? <textarea name={name} rows={2} defaultValue={values[name] ?? ""} placeholder={field.placeholder} />
    : <input name={name} type={field.kind === "date" ? "date" : field.kind === "tel" ? "tel" : "text"} max={field.kind === "date" ? new Date().toISOString().slice(0, 10) : undefined} defaultValue={values[name] ?? ""} placeholder={field.placeholder} aria-label={field.label} />;

  const wide = (field: Field) => field.kind === "textarea";
  const people = groups.filter(group => group.fields.some(field => (values[`${group.prefix}.${field.key}`] ?? "").trim()));
  const fieldBox = (field: Field, name: string) => <div key={name} className={`field ${wide(field) ? "profile-wide" : ""}`}><span>{field.label}{field.required && <Required />}</span>{input(field, name)}</div>;

  return <div className="user-profile-card profile-details-card">
    <div className="profile-details-head"><div><h2>{title}</h2><p className="user-profile-muted">{filled} of {all.length} fields completed</p></div>{!editing && <button type="button" className="user-profile-edit" onClick={() => setEditing(true)}>Update details</button>}</div>
    <div className="profile-progress" aria-hidden="true"><span style={{ width: `${Math.round((filled / all.length) * 100)}%` }} /></div>
    {hint && <p className="form-hint profile-hint">{hint}</p>}
    <form onSubmit={save}>
      {!editing ? (layout === "grid"
        ? people.length ? <div className="profile-people">{people.map(group => <div className="profile-person" key={group.prefix}>
            <span className="profile-person-tag">{group.heading}</span><strong>{values[`${group.prefix}.name`] || "Name not provided"}</strong>
            <dl>{group.fields.filter(field => field.key !== "name").map(field => <div key={field.key}><dt>{field.label}</dt><dd>{show(field, values[`${group.prefix}.${field.key}`] ?? "")}</dd></div>)}</dl></div>)}</div>
          : <p className="profile-empty profile-none">No family members added yet.</p>
        : groups.map(group => <div key={group.prefix} className="profile-group">{group.heading && <h3 className="emp-subhead">{group.heading}</h3>}<div className={`user-profile-facts profile-details-facts cols-${cols}`}>
            {group.fields.map(field => { const name = `${group.prefix}.${field.key}`; return <div key={name} className={wide(field) ? "profile-wide" : ""}><span>{field.label.replace(" (optional)", "")}</span><strong className={values[name] ? "" : "profile-empty"}>{show(field, values[name] ?? "")}</strong></div>; })}</div></div>))
      : layout === "grid"
        ? <div className="emp-scroll"><table className="emp-table"><thead><tr>{columns!.map(column => <th key={column.key}>{column.label}</th>)}</tr></thead><tbody>
            {groups.map(group => <tr key={group.prefix}>{columns!.map(column => {
              if (column.key === "relationship") return <th scope="row" key="r">{group.heading}</th>;
              const field = group.fields.find(item => item.key === column.key)!;
              return <td key={column.key}>{input(field, `${group.prefix}.${field.key}`)}</td>;
            })}</tr>)}</tbody></table></div>
        : groups.map(group => <div key={group.prefix} className="profile-group">{group.heading && <h3 className="emp-subhead">{group.heading}</h3>}<div className={`profile-details-form cols-${cols}`}>{group.fields.map(field => fieldBox(field, `${group.prefix}.${field.key}`))}</div></div>)}
      {error && <p className="candidate-edit-error" role="alert">{error}</p>}
      {editing && <div className="profile-details-actions"><button type="submit" className="primary">Save changes</button><button type="button" className="secondary" onClick={() => { setEditing(false); setError(""); }}>Cancel</button></div>}
    </form>
  </div>;
}

const familyColumns: Field[] = [{ key: "name", label: "Name" }, { key: "relationship", label: "Relationship" }, { key: "dob", label: "Date of birth" }, { key: "occupation", label: "Occupation" }, { key: "contact", label: "Contact number" }];
const familyFields: Field[] = [
  { key: "name", label: "Name", required: true, placeholder: "Full name" },
  { key: "dob", label: "Date of birth", kind: "date" },
  { key: "occupation", label: "Occupation" },
  { key: "contact", label: "Contact number", kind: "tel", check: phone("Contact number") },
];
const contactFields = (): Field[] => [
  { key: "name", label: "Name", required: true },
  { key: "relationship", label: "Relationship", required: true },
  { key: "contact", label: "Contact number", required: true, kind: "tel", check: phone("Contact number") },
  { key: "alternate", label: "Alternate number", kind: "tel", check: phone("Alternate number") },
  { key: "address", label: "Address", kind: "textarea" },
];

export function FamilyDetails({ profileId }: { profileId: string }) {
  const rows = ["Father", "Mother", "Spouse", "Child 1", "Child 2", "Other"];
  return <SectionCard profileId={profileId} section="family" title="Family member details"  layout="grid" columns={familyColumns}
    groups={rows.map(heading => ({ heading, prefix: heading.toLowerCase().replace(/\s+/g, ""), fields: familyFields }))} />;
}

export function EmergencyContacts({ profileId }: { profileId: string }) {
  return <SectionCard profileId={profileId} section="emergency" title="Emergency contact details" cols={4}
    groups={[{ heading: "Primary emergency contact", prefix: "primary", fields: contactFields() }, { heading: "Secondary emergency contact", prefix: "secondary", fields: contactFields().map(field => ({ ...field, required: false })) }]} />;
}

export function BankDetails({ profileId }: { profileId: string }) {
  return <SectionCard profileId={profileId} section="bank" title="Bank account details" hint="Used for salary payments. Only the last 4 digits of the account number are shown."
    groups={[{ prefix: "bank", fields: [
      { key: "holder", label: "Account holder name", required: true },
      { key: "bank", label: "Bank name", required: true },
      { key: "branch", label: "Branch name", required: true },
      { key: "account", label: "Account number", required: true, mask: true, check: value => /^\d{9,18}$/.test(value) ? null : "Account number must be 9 to 18 digits." },
      { key: "ifsc", label: "IFSC code", required: true, placeholder: "e.g. HDFC0001234", check: value => /^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(value) ? null : "IFSC code must look like HDFC0001234." },
      { key: "upi", label: "UPI ID (optional)", placeholder: "name@bank", check: value => /^[\w.\-]{2,}@[A-Za-z]{2,}$/.test(value) ? null : "UPI ID must look like name@bank." },
    ] }]} />;
}

export function StatutoryDetails({ profileId }: { profileId: string }) {
  return <SectionCard profileId={profileId} section="statutory" title="Statutory details" cols={4}
    groups={[{ prefix: "stat", fields: [
      { key: "uan", label: "UAN number", placeholder: "12-digit UAN", check: value => /^\d{12}$/.test(value) ? null : "UAN must be exactly 12 digits." },
      { key: "esic", label: "ESIC number", placeholder: "17-digit ESIC number", check: value => /^\d{17}$/.test(value) ? null : "ESIC number must be exactly 17 digits." },
      { key: "pf", label: "Previous PF member (Yes/No)", kind: "yesno", required: true },
      { key: "esicMember", label: "Previous ESIC member (Yes/No)", kind: "yesno", required: true },
    ] }]} />;
}
