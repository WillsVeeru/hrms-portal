"use client";

import { useState } from "react";
import CustomSelect from "./CustomSelect";

const CUSTOM = "__custom__";

// Pick the interviewer from the user list, or enter someone else by name or employee ID.
// Submits the chosen name through a hidden input called `name`.
export default function PanelSelect({ name, people, defaultValue = "", required = false, placeholder = "Select interviewer", onChange, "aria-label": ariaLabel }: {
  name: string;
  people: string[];
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
  onChange?: (value: string) => void;
  "aria-label"?: string;
}) {
  const initial = defaultValue.trim();
  const known = people.some(person => person.toLowerCase() === initial.toLowerCase());
  const [choice, setChoice] = useState(initial ? (known ? people.find(person => person.toLowerCase() === initial.toLowerCase())! : CUSTOM) : "");
  const [custom, setCustom] = useState(initial && !known ? initial : "");
  const value = choice === CUSTOM ? custom.trim() : choice;

  function update(nextChoice: string, nextCustom: string) {
    setChoice(nextChoice);
    setCustom(nextCustom);
    onChange?.(nextChoice === CUSTOM ? nextCustom.trim() : nextChoice);
  }

  return <div className="panel-select">
    <input type="hidden" name={name} value={value} />
    <CustomSelect className="field-select" aria-label={ariaLabel ?? "Interviewer"} required={required} placeholder={placeholder} value={choice}
      onChange={next => update(next, next === CUSTOM ? custom : "")}
      options={[...people.map(person => ({ value: person, label: person })), { value: CUSTOM, label: "Other employee (enter name or ID)…" }]} />
    {choice === CUSTOM && <input className="panel-select-custom" aria-label="Employee name or ID" required={required} placeholder="Employee name or employee ID" value={custom} onChange={event => update(CUSTOM, event.target.value)} />}
  </div>;
}
