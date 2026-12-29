"use client";

import { useState, type FormEvent } from "react";
import CustomSelect from "./CustomSelect";
import { calculateOfferCompensation, formatOfferAmount, offerCompensationRows, type OfferCompensation } from "./offerCompensation";

export default function OfferCompensationForm({ initial, currency, startDate, editing, onSubmit, onCancel }: {
  initial: OfferCompensation;
  currency: string;
  startDate: string;
  editing: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState(initial);
  const totals = calculateOfferCompensation(values);
  const fields: { key: keyof OfferCompensation; label: string }[] = [
    { key: "ctcAnnual", label: "CTC per annum" },
    { key: "basicMonthly", label: "Basic per month" },
    { key: "hraMonthly", label: "HRA per month" },
    { key: "employerPfMonthly", label: "Employer PF per month" },
    { key: "employeePfMonthly", label: "Employee PF per month" },
    { key: "professionalTaxMonthly", label: "Professional tax per month" },
  ];
  const rows = offerCompensationRows(values);
  return <form className="post-interview-form offer-compensation-form" onSubmit={onSubmit}>
    <label>Currency<CustomSelect name="currency" defaultValue={currency} className="field-select" aria-label="Currency" options={["INR", "USD", "EUR"].map(value => ({ value, label: value }))}/></label>
    {fields.map(({ key, label }) => <label key={key}><span>{label} <b className="required-mark">*</b></span><input name={key} type="number" min={key === "ctcAnnual" ? "1" : "0"} step="0.01" required value={values[key]} onChange={event => setValues(current => ({ ...current, [key]: Number(event.target.value) }))}/></label>)}
    <label><span>Proposed start date <b className="required-mark">*</b></span><input name="startDate" type="date" required defaultValue={startDate}/></label>
    <div className="offer-compensation-preview"><div className="offer-compensation-heading"><strong>Salary breakup</strong><span>Others, gross and take home are calculated automatically.</span></div><div className="offer-compensation-scroll"><table><thead><tr><th>Component</th><th>Per month</th><th>Per annum</th></tr></thead><tbody>{rows.map(([label, monthly, annual]) => <tr key={label}><th scope="row">{label}</th><td>{formatOfferAmount(label, monthly, "monthly")}</td><td>{formatOfferAmount(label, annual, "annual")}</td></tr>)}</tbody></table></div>{totals.othersMonthly < 0 && <p role="alert" className="candidate-edit-error">Basic, HRA and employer PF exceed the approved CTC.</p>}{totals.takeHomeMonthly < 0 && <p role="alert" className="candidate-edit-error">Deductions exceed gross pay.</p>}</div>
    <div className="offer-compensation-actions"><button className="primary" type="submit" disabled={totals.othersMonthly < 0 || totals.takeHomeMonthly < 0}>Generate offer letter</button>{editing && <button className="secondary" type="button" onClick={onCancel}>Cancel edit</button>}</div>
  </form>;
}
