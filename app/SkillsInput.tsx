"use client";

import { useState, type KeyboardEvent } from "react";

// Adds skills one at a time. Each added skill is frozen as a chip and submitted as its own `name` entry.
export default function SkillsInput({ name = "skills", initialSkills = [], label = "Required skills", required = false }: {
  name?: string;
  initialSkills?: string[];
  label?: string;
  required?: boolean;
}) {
  const careerRequired = name === "careerSkills";
  const displayLabel = careerRequired ? "Relevant skills" : label;
  const [skills, setSkills] = useState(initialSkills);
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState("");

  function add() {
    const skill = draft.trim().replace(/\s+/g, " ");
    if (!skill) return;
    if (skills.some(item => item.toLowerCase() === skill.toLowerCase())) { setMessage(`${skill} is already added.`); return; }
    setSkills(items => [...items, skill]);
    setDraft("");
    setMessage("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") { event.preventDefault(); add(); }
    else if (event.key === "Backspace" && !draft && skills.length) setSkills(items => items.slice(0, -1));
  }

  return <div className="field skills-input">
    <span>{displayLabel}{(required || careerRequired) && <b className="required-mark" aria-hidden="true"> *</b>}</span>
    <div className="skills-input-row">
      <input aria-label="Add a required skill" required={(required || careerRequired) && skills.length === 0} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={onKeyDown} placeholder="Type one skill, e.g. React" autoComplete="off" />
      <button className="secondary" type="button" onClick={add} disabled={!draft.trim()}>Add skill</button>
    </div>
    {skills.length > 0 ? <ul className="skills-chip-list" aria-label="Added skills">{skills.map(skill => <li key={skill}><input type="hidden" name={name} value={skill} />{skill}<button type="button" aria-label={`Remove ${skill}`} onClick={() => setSkills(items => items.filter(item => item !== skill))}>×</button></li>)}</ul> : <small className="form-hint">No skills added yet. Press Enter or Add skill after each one.</small>}
    {message && <small className="candidate-edit-error" role="alert">{message}</small>}
  </div>;
}
