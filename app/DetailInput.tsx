"use client";

import { useEffect, useRef, useState } from "react";
import { formatDetailInput, validateDetail, type DocumentDetailKind } from "./recruitmentConfig";

// Aadhaar / PAN style field: formats while typing, shows the error message, and a green tick once valid.
export default function DetailInput({ name, kind, placeholder, defaultValue = "", required = true }: { name: string; kind: Exclude<DocumentDetailKind, "text">; placeholder: string; defaultValue?: string; required?: boolean }) {
  const [value, setValue] = useState(() => formatDetailInput(kind, defaultValue));
  const [touched, setTouched] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const complete = kind === "aadhaar" ? value.replace(/\s/g, "").length === 12 : value.length === 10;
  const error = !required && !value.trim() ? null : validateDetail(kind, value);
  const showError = !!error && (touched || (complete && !!value));
  const valid = !error && !!value.trim();

  // Native validation so the browser also blocks the submit with the same message.
  useEffect(() => { input.current?.setCustomValidity(error ?? ""); }, [error]);

  return <div className={`detail-input ${valid ? "valid" : showError ? "invalid" : ""}`}>
    <div className="detail-input-box">
      <input ref={input} name={name} value={value} required={required} placeholder={placeholder} inputMode={kind === "aadhaar" ? "numeric" : "text"} autoComplete="off" maxLength={kind === "aadhaar" ? 14 : 10} aria-invalid={showError} aria-describedby={`${name}-msg`}
        onChange={event => setValue(formatDetailInput(kind, event.target.value))} onBlur={() => setTouched(true)} />
      {valid && <span className="detail-tick" aria-label="Valid">✓</span>}
    </div>
    <small id={`${name}-msg`} className={showError ? "detail-error" : valid ? "detail-ok" : ""} role={showError ? "alert" : undefined}>{showError ? error : valid ? "Looks good" : ""}</small>
  </div>;
}
