import SkillsInput from "./SkillsInput";
import { EMPLOYMENT_FIELDS } from "./recruitmentConfig";

// Previous employment fields. They mirror the Add candidate form and open pre-filled from the candidate profile.
export default function EmploymentFields({ profile }: { profile?: Record<string, string> }) {
  return <div className="employment-fields">
    {EMPLOYMENT_FIELDS.map(field => field.key === "Skills" ? <div key={field.key} className="employment-wide"><SkillsInput name="emp:Skills" label={field.label} initialSkills={(profile?.Skills ?? "").split(",").map(item => item.trim()).filter(Boolean)} /></div> : <label key={field.key} className={field.wide ? "employment-wide" : undefined}>
      <span>{field.label}{field.required && <b className="required-mark"> *</b>}</span>
      <input name={`emp:${field.key}`} type={field.type ?? "text"} min={field.type === "number" ? 0 : undefined} max={field.type === "number" ? 60 : undefined} step={field.type === "number" ? 0.5 : undefined} required={field.required} placeholder={field.placeholder} defaultValue={profile?.[field.key] ?? ""} />
    </label>)}
  </div>;
}
