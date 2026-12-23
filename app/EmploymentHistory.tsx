"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";

import { sampleEmployment } from "./profileSamples";

type Current = { company: string; designation: string; department: string; employeeId: string; from: string; to: string; present: boolean; manager: string; ctc: string; reason: string };
type Past = { company: string; designation: string; duration: string; ctc: string; reason: string };
type Data = { current: Current; history: Past[] };

const EMPTY_CURRENT: Current = { company: "", designation: "", department: "", employeeId: "", from: "", to: "", present: false, manager: "", ctc: "", reason: "" };
const EMPTY_PAST: Past = { company: "", designation: "", duration: "", ctc: "", reason: "" };
const EVENT = "tekreant-profile-update";
const key = (id: string) => `tekreant-profile-employment-${id}`;
const Required = () => <b className="required-mark"> *</b>;

function parse(raw: string | null): Data {
  try {
    const saved = raw === null ? sampleEmployment : JSON.parse(raw);
    return { current: { ...EMPTY_CURRENT, ...(saved?.current ?? {}) }, history: Array.isArray(saved?.history) ? saved.history.map((row: Partial<Past>) => ({ ...EMPTY_PAST, ...row })) : [] };
  } catch { return { current: EMPTY_CURRENT, history: [] }; }
}
const month = (value: string) => value ? new Date(`${value}-01T12:00:00`).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "";
const period = (c: Current) => c.from ? `${month(c.from)} – ${c.present ? "Present" : month(c.to) || "—"}` : "";

export default function EmploymentHistory({ profileId }: { profileId: string }) {
  const raw = useSyncExternalStore(
    callback => { window.addEventListener("storage", callback); window.addEventListener(EVENT, callback); return () => { window.removeEventListener("storage", callback); window.removeEventListener(EVENT, callback); }; },
    () => { try { return window.localStorage.getItem(key(profileId)); } catch { return null; } },
    () => null,
  );
  const data = raw === null && profileId.startsWith("employee-") ? { current: EMPTY_CURRENT, history: [] } : parse(raw);
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState<number[]>([]);
  const [present, setPresent] = useState(false);
  const [error, setError] = useState("");
  const nextId = useState({ value: 0 })[0];

  function open() { setRows((data.history.length ? data.history : [EMPTY_PAST]).map(() => nextId.value++)); setPresent(data.current.present); setError(""); setEditing(true); }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "").trim();
    const current: Current = { company: get("company"), designation: get("designation"), department: get("department"), employeeId: get("employeeId"), from: get("from"), to: present ? "" : get("to"), present, manager: get("manager"), ctc: get("ctc"), reason: present ? "" : get("reason") };
    if (!current.company || !current.designation || !current.from) { setError("Company name, designation and the employment start date are required."); return; }
    if (!present && current.to && current.to < current.from) { setError("The employment end date cannot be before the start date."); return; }
    const history: Past[] = [];
    for (const id of rows) {
      const row: Past = { company: get(`h${id}-company`), designation: get(`h${id}-designation`), duration: get(`h${id}-duration`), ctc: get(`h${id}-ctc`), reason: get(`h${id}-reason`) };
      if (!Object.values(row).some(Boolean)) continue;
      if (!row.company) { setError("Enter the company name for every previous employment row, or remove the row."); return; }
      history.push(row);
    }
    try { window.localStorage.setItem(key(profileId), JSON.stringify({ current, history })); window.dispatchEvent(new Event(EVENT)); } catch { setError("Unable to save. Browser storage is full or blocked."); return; }
    setEditing(false); setError("");
  }

  const c = data.current;
  const shown = (value: string) => value || <span className="profile-empty">Not provided</span>;
  const box = (label: string, control: React.ReactNode, required = false, wide = false) => <div className={`field ${wide ? "profile-wide" : ""}`}><span>{label}{required && <Required />}</span>{control}</div>;
  const facts: [string, string][] = [["Company name", c.company], ["Designation", c.designation], ["Department", c.department], ["Employee ID", c.employeeId], ["Employment period (from – to)", period(c)], ["Reporting manager", c.manager], ["Last drawn CTC", c.ctc], ["Reason for leaving", c.present ? "Currently employed" : c.reason]];

  return <div className="user-profile-card profile-details-card employment-card">
    <div className="profile-details-head"><div><h2>Employment / experience details</h2><p className="user-profile-muted">{facts.filter(([, value]) => value).length} of {facts.length} fields completed · {data.history.length} previous {data.history.length === 1 ? "employer" : "employers"}</p></div>{!editing && <button type="button" className="user-profile-edit" onClick={open}>Update details</button>}</div>
    <div className="profile-progress" aria-hidden="true"><span style={{ width: `${Math.round((facts.filter(([, value]) => value).length / facts.length) * 100)}%` }} /></div>
    <form onSubmit={save}>
      <h3 className="emp-subhead">Current or most recent employment</h3>
      {editing ? <div className="profile-details-form">
        {box("Company name", <input name="company" required defaultValue={c.company} placeholder="Current or most recent employer" />, true)}
        {box("Designation", <input name="designation" required defaultValue={c.designation} placeholder="e.g. Senior Designer" />, true)}
        {box("Department", <input name="department" defaultValue={c.department} placeholder="e.g. Product" />)}
        {box("Employee ID", <input name="employeeId" defaultValue={c.employeeId} placeholder="ID at that company" />)}
        {box("Employment period (from – to)", <div className="emp-period"><input type="month" name="from" required defaultValue={c.from} aria-label="From" /><span>to</span><input type="month" name="to" defaultValue={c.to} disabled={present} aria-label="To" /><label><input type="checkbox" checked={present} onChange={event => setPresent(event.target.checked)} /> Currently working here</label></div>, true, true)}
        {box("Reporting manager", <input name="manager" defaultValue={c.manager} placeholder="Manager's name" />)}
        {box("Last drawn CTC", <input name="ctc" defaultValue={c.ctc} placeholder="Annual amount" />)}
        {box("Reason for leaving", <input name="reason" disabled={present} defaultValue={c.reason} placeholder={present ? "Not applicable while employed" : "Why you left, or are leaving"} />)}
      </div> : <div className="user-profile-facts profile-details-facts">{facts.map(([label, value]) => <div key={label}><span>{label}</span><strong className={value ? "" : "profile-empty"}>{value || "Not provided"}</strong></div>)}</div>}

      <h3 className="emp-subhead">Previous employment history</h3>
      {editing ? <div className="emp-cards">
        {rows.map(id => { const row = data.history[rows.indexOf(id)] ?? EMPTY_PAST; return <div className="emp-edit-card" key={id}>
          <div className="profile-details-form">
            {box("Company name", <input name={`h${id}-company`} defaultValue={row.company} />)}
            {box("Designation", <input name={`h${id}-designation`} defaultValue={row.designation} />)}
            {box("Duration", <input name={`h${id}-duration`} defaultValue={row.duration} placeholder="e.g. 2 yrs 3 mo" />)}
            {box("CTC", <input name={`h${id}-ctc`} defaultValue={row.ctc} />)}
            {box("Reason for leaving", <input name={`h${id}-reason`} defaultValue={row.reason} />, false, true)}
          </div>
          <button type="button" className="text-button danger-text" onClick={() => setRows(items => items.filter(item => item !== id))}>Remove employer</button></div>; })}
        <button type="button" className="secondary emp-add" onClick={() => setRows(items => [...items, nextId.value++])}>+ Add previous employer</button>
      </div> : data.history.length ? <div className="profile-people emp-people">{data.history.map((row, index) => <div className="profile-person" key={index}>
          <span className="profile-person-tag">{shown(row.duration)}</span><strong>{row.company}</strong><small className="emp-role">{row.designation || "Designation not provided"}</small>
          <dl><div><dt>CTC</dt><dd>{shown(row.ctc)}</dd></div><div><dt>Reason for leaving</dt><dd>{shown(row.reason)}</dd></div></dl></div>)}</div>
        : <p className="profile-empty profile-none">No previous employment added.</p>}
      {error && <p className="candidate-edit-error" role="alert">{error}</p>}
      {editing && <div className="profile-details-actions"><button type="submit" className="primary">Save changes</button><button type="button" className="secondary" onClick={() => { setEditing(false); setError(""); }}>Cancel</button></div>}
    </form>
  </div>;
}
