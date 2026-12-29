"use client";

import { useState } from "react";
import CustomSelect from "./CustomSelect";
import PanelSelect from "./PanelSelect";

export const INTERVIEW_MODE_OPTIONS = [
  { value: "Virtual", label: "Virtual (video call)" },
  { value: "In-person", label: "Offline interview (on-site)" },
  { value: "Phone", label: "Phone call" },
  { value: "Online assessment", label: "Online assignment" },
  { value: "On-site assessment", label: "Offline assignment" },
] as const;

export type InterviewMode = (typeof INTERVIEW_MODE_OPTIONS)[number]["value"];

export type InterviewStage = {
  name: string;
  interviewer: string;
  mode?: InterviewMode;
};

export const DEFAULT_INTERVIEW_PLAN: InterviewStage[] = [
  { name: "HR screening", interviewer: "HR", mode: "Virtual" },
  { name: "Functional interview", interviewer: "Technical Lead", mode: "Virtual" },
  { name: "Final interview", interviewer: "Hiring Manager", mode: "Virtual" },
];
const EDIT_INTERVIEW_PLAN: InterviewStage[] = [
  { name: "Assignment", interviewer: "Hiring Manager", mode: "Online assessment" },
  { name: "Technical round", interviewer: "Technical Lead", mode: "Virtual" },
  { name: "L2 round", interviewer: "Level 2 Manager", mode: "Virtual" },
  { name: "HR round", interviewer: "HR", mode: "Virtual" },
];

export function InterviewPlanChoice({ initialPlan = DEFAULT_INTERVIEW_PLAN, people = [] }: { initialPlan?: InterviewStage[]; people?: string[] }) {
  const [editing, setEditing] = useState(() => JSON.stringify(initialPlan) !== JSON.stringify(DEFAULT_INTERVIEW_PLAN));
  return <section className="interview-plan-choice">
    <div className="interview-plan-choice-actions" role="group" aria-label="Interview process option">
      <button type="button" className={!editing ? "selected" : ""} aria-pressed={!editing} onClick={() => setEditing(false)}>Default process</button>
      <button type="button" className={editing ? "selected" : ""} aria-pressed={editing} onClick={() => setEditing(true)}>Edit process</button>
    </div>
    <input type="hidden" name="interviewPlanOption" value={editing ? "edit" : "default"} />
    {editing ? <InterviewPlanEditor initialPlan={JSON.stringify(initialPlan) === JSON.stringify(DEFAULT_INTERVIEW_PLAN) ? EDIT_INTERVIEW_PLAN : initialPlan} people={people} onUseDefault={() => setEditing(false)} /> : <InterviewProcess stages={DEFAULT_INTERVIEW_PLAN} />}
  </section>;
}

export function InterviewPlanEditor({
  initialPlan,
  people = [],
  onUseDefault,
}: {
  initialPlan: InterviewStage[];
  people?: string[];
  onUseDefault?: () => void;
}) {
  const [stages, setStages] = useState(() =>
    initialPlan.map((stage) => ({ ...stage, mode: stage.mode ?? "Virtual" })),
  );

  function updateStage(index: number, changes: Partial<InterviewStage>) {
    setStages((items) =>
      items.map((stage, stageIndex) =>
        stageIndex === index ? { ...stage, ...changes } : stage,
      ),
    );
  }

  return (
    <section className="interview-process-editor" aria-label="Interview process">
      <div className="interview-process-editor-heading">
        <div>
          <h3 className="form-section-title">Interview process</h3>
          <p className="form-hint">
            {stages.length} {stages.length === 1 ? "round" : "rounds"} configured.
            {" "}Set the interviewer or role responsible for each one.
          </p>
        </div>
        <div className="interview-process-editor-actions">{onUseDefault && <button className="interview-use-default" type="button" onClick={onUseDefault}>Use default process</button>}<button
          className="secondary"
          type="button"
          onClick={() =>
            setStages((items) => [
              ...items,
              { name: "", interviewer: "", mode: "Virtual" },
            ])
          }
        >
          + Add round
        </button></div>
      </div>
      <div className="interview-stage-editor-list">
        {stages.map((stage, index) => (
          <div className="interview-stage-editor" key={index}>
            <div className="interview-stage-editor-top"><span className="interview-round-number">Round {index + 1}</span><button
              className="interview-remove-round"
              type="button"
              aria-label={`Remove round ${index + 1}`}
              disabled={stages.length === 1}
              onClick={() => setStages((items) => items.filter((_, itemIndex) => itemIndex !== index))}
            >Remove</button></div>
            <label className="field">
              Stage name *
              <input
                name="interviewStageName"
                required
                value={stage.name}
                onChange={(event) => updateStage(index, { name: event.target.value })}
                placeholder="e.g. Technical interview"
              />
            </label>
            <div className="field">
              <span>Panel details *</span>
              <PanelSelect
                key={`${index}-${stages.length}`}
                aria-label={`Panel for round ${index + 1}`}
                name="interviewInterviewer"
                required
                people={people}
                defaultValue={stage.interviewer}
                placeholder="Select interviewer"
                onChange={(value) => updateStage(index, { interviewer: value })}
              />
            </div>
            <label className="field">
              Interview mode *
              <CustomSelect
                aria-label={`Interview mode for round ${index + 1}`}
                name="interviewMode"
                required
                value={stage.mode ?? "Virtual"}
                options={INTERVIEW_MODE_OPTIONS.map((option) => ({ ...option }))}
                onChange={(value) => {
                  const mode = INTERVIEW_MODE_OPTIONS.find((option) => option.value === value);
                  if (mode) updateStage(index, { mode: mode.value });
                }}
              />
            </label>
          </div>
        ))}
      </div>
    </section>
  );
}

export function InterviewProcess({ stages }: { stages: InterviewStage[] }) {
  return (
    <section className="interview-process" aria-labelledby="interview-process-heading">
      <div className="interview-process-heading">
        <div>
          <h3 id="interview-process-heading">Interview process</h3>
          <p>Planned interview rounds and assigned interviewers</p>
        </div>
        <span className="interview-round-count">
          {stages.length} {stages.length === 1 ? "round" : "rounds"}
        </span>
      </div>
      <ol className="interview-process-list">
        {stages.map((stage, index) => (
          <li className="interview-process-step" key={`${index}-${stage.name}`}>
            <span className="interview-process-index">{index + 1}</span>
            <div>
              <small>ROUND {index + 1}</small>
              <strong>{stage.name}</strong>
              <p>{stage.interviewer}</p>
              <span className="interview-mode-tag">
                {INTERVIEW_MODE_OPTIONS.find((option) => option.value === stage.mode)?.label ??
                  "Virtual (video call)"}
              </span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
