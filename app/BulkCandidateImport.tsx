"use client";

import { useMemo, useState, type ChangeEvent } from "react";

export type BulkCandidateRow = {
  name: string;
  email: string;
  phone: string;
  location: string;
  company: string;
  designation: string;
  experience: string;
  skills: string;
};

type PreviewRow = BulkCandidateRow & { line: number; issue?: string };

const columns = ["Name", "Email", "Phone", "Location", "Current company", "Current designation", "Experience (years)", "Skills"];
const aliases: Record<keyof BulkCandidateRow, string[]> = {
  name: ["name", "full name", "candidate name"],
  email: ["email", "email address"],
  phone: ["phone", "phone number", "mobile", "mobile number"],
  location: ["location", "current location"],
  company: ["current company", "company"],
  designation: ["current designation", "designation"],
  experience: ["experience years", "experience", "total experience"],
  skills: ["skills", "relevant skills"],
};

function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index++) {
    const char = source[index];
    if (char === '"') {
      if (quoted && source[index + 1] === '"') { cell += '"'; index++; }
      else quoted = !quoted;
    } else if (char === "," && !quoted) { row.push(cell.trim()); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && source[index + 1] === "\n") index++;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = []; cell = "";
    } else cell += char;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function normal(value: string) { return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }

function preview(text: string, existing: string[]): { rows: PreviewRow[]; error?: string } {
  if (!text.trim()) return { rows: [] };
  const [headers, ...data] = csvRows(text);
  const normalized = headers.map(normal);
  const indexFor = (field: keyof BulkCandidateRow) => normalized.findIndex(header => aliases[field].includes(header));
  if (indexFor("name") < 0 || indexFor("email") < 0) return { rows: [], error: "The first row must include Name and Email columns." };
  if (data.length > 100) return { rows: [], error: "Import up to 100 candidates at a time." };
  const seen = new Set(existing.map(email => email.trim().toLowerCase()));
  const rows = data.map((cells, index): PreviewRow => {
    const value = (field: keyof BulkCandidateRow) => cells[indexFor(field)]?.trim() ?? "";
    const row: PreviewRow = { line: index + 2, name: value("name"), email: value("email").toLowerCase(), phone: value("phone"), location: value("location"), company: value("company"), designation: value("designation"), experience: value("experience"), skills: value("skills") };
    if (!row.name || !row.email) row.issue = "Name and email required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) row.issue = "Invalid email";
    else if (seen.has(row.email)) row.issue = "Duplicate email for this requisition";
    else if (row.experience && (!Number.isFinite(Number(row.experience)) || Number(row.experience) < 0 || Number(row.experience) > 60)) row.issue = "Invalid experience";
    if (!row.issue) seen.add(row.email);
    return row;
  });
  return { rows };
}

export default function BulkCandidateImport({ jobTitle, existingEmails, onClose, onImport }: {
  jobTitle: string;
  existingEmails: string[];
  onClose: () => void;
  onImport: (rows: BulkCandidateRow[]) => string | null;
}) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const result = useMemo(() => preview(text, existingEmails), [text, existingEmails]);
  const valid = result.rows.filter(row => !row.issue);

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 1024 * 1024 || !/\.csv$/i.test(file.name)) { setMessage("Choose a CSV file under 1 MB."); return; }
    setText(await file.text());
    setMessage("");
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([columns.join(",") + "\n"], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url; link.download = "tekreant-candidates-template.csv"; link.click();
    URL.revokeObjectURL(url);
  }

  function importRows() {
    if (!valid.length) return;
    const problem = onImport(valid.map(row => ({ name: row.name, email: row.email, phone: row.phone, location: row.location, company: row.company, designation: row.designation, experience: row.experience, skills: row.skills })));
    if (problem) setMessage(problem);
  }

  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="modal bulk-candidate-modal" role="dialog" aria-modal="true" aria-label="Bulk add candidates" onKeyDown={event => { if (event.key === "Escape") onClose(); }}>
      <header><div><div className="eyebrow">TEKREANT RECRUITMENT</div><h2>Bulk add candidates</h2></div><button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}>&times;</button></header>
      <div className="modal-content">
        <p className="bulk-import-intro">Import candidates into <strong>{jobTitle}</strong>. Each row needs a name and email address. Existing emails for this requisition will be skipped.</p>
        <div className="bulk-import-tools"><label className="secondary" htmlFor="bulk-candidate-file">Choose CSV file</label><input id="bulk-candidate-file" type="file" accept=".csv,text/csv" onChange={chooseFile}/><button className="text-button" type="button" onClick={downloadTemplate}>Download template</button></div>
        <label className="field">Or paste a CSV list<textarea value={text} onChange={event => { setText(event.target.value); setMessage(""); }} rows={7} placeholder="Name,Email,Phone,Location,Current company,Current designation,Experience (years),Skills"/></label>
        {result.error && <p className="candidate-edit-error" role="alert">{result.error}</p>}
        {!!result.rows.length && <><div className="bulk-import-summary"><strong>{valid.length} ready to add</strong><span>{result.rows.length - valid.length} skipped</span></div><div className="bulk-import-preview"><table><thead><tr><th>Row</th><th>Candidate</th><th>Email</th><th>Result</th></tr></thead><tbody>{result.rows.slice(0, 12).map(row => <tr key={row.line}><td>{row.line}</td><td>{row.name || "—"}</td><td>{row.email || "—"}</td><td className={row.issue ? "bulk-import-issue" : "bulk-import-ready"}>{row.issue ?? "Ready"}</td></tr>)}</tbody></table>{result.rows.length > 12 && <p>Showing 12 of {result.rows.length} rows.</p>}</div></>}
        {message && <p className="candidate-edit-error" role="alert">{message}</p>}
        <div className="bulk-import-footer"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button type="button" className="primary" disabled={!valid.length} onClick={importRows}>Add {valid.length} {valid.length === 1 ? "candidate" : "candidates"}</button></div>
      </div>
    </section>
  </div>;
}
