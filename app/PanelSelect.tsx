"use client";

import { useEffect, useRef, useState } from "react";

// Dropdown for choosing the interview panel from user profiles. Submits a comma-separated `name` value.
export default function PanelSelect({ name, people, defaultValue = "", required = false, placeholder = "Select panel", onChange, "aria-label": ariaLabel }: {
  name: string;
  people: string[];
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
  onChange?: (value: string) => void;
  "aria-label"?: string;
}) {
  const initial = defaultValue.split(",").map(item => item.trim()).filter(Boolean);
  const [selected, setSelected] = useState(initial);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const options = [...new Set([...people, ...initial])];

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return <div className="panel-select" ref={root} onKeyDown={event => { if (event.key === "Escape") setOpen(false); }}>
    <input type="text" className="panel-select-value" name={name} value={selected.join(", ")} required={required} onChange={() => {}} tabIndex={-1} aria-hidden="true" />
    <button type="button" className="panel-select-button" aria-haspopup="listbox" aria-expanded={open} aria-label={ariaLabel} onClick={() => setOpen(value => !value)}>{selected.length ? selected.join(", ") : <span className="panel-select-placeholder">{placeholder}</span>}</button>
    {open && <ul className="panel-select-menu" role="listbox" aria-multiselectable="true">{options.map(person => <li key={person}><label><input type="checkbox" checked={selected.includes(person)} onChange={event => { const next = event.target.checked ? [...selected, person] : selected.filter(item => item !== person); setSelected(next); onChange?.(next.join(", ")); }} />{person}</label></li>)}</ul>}
  </div>;
}
