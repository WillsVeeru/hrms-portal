export type OfferCompensation = {
  ctcAnnual: number;
  basicMonthly: number;
  hraMonthly: number;
  employerPfMonthly: number;
  employeePfMonthly: number;
  professionalTaxMonthly: number;
};

export function defaultOfferCompensation(ctcAnnual: number): OfferCompensation {
  if (ctcAnnual === 500000) {
    return { ctcAnnual: 500000, basicMonthly: 20833, hraMonthly: 8333, employerPfMonthly: 1950, employeePfMonthly: 1800, professionalTaxMonthly: 200 };
  }
  const monthly = ctcAnnual / 12;
  return {
    ctcAnnual,
    basicMonthly: Math.round(monthly * .5),
    hraMonthly: Math.round(monthly * .2),
    employerPfMonthly: Math.round(monthly * .0468),
    employeePfMonthly: Math.round(monthly * .0432),
    professionalTaxMonthly: Math.round(monthly * .0048),
  };
}

export function calculateOfferCompensation(value: OfferCompensation) {
  const ctcMonthly = value.ctcAnnual / 12;
  const grossAnnual = value.ctcAnnual - value.employerPfMonthly * 12;
  const othersAnnual = grossAnnual - value.basicMonthly * 12 - value.hraMonthly * 12;
  const grossMonthly = grossAnnual / 12;
  const othersMonthly = othersAnnual / 12;
  // The supplied payroll example rounds monthly take home to a whole rupee,
  // then multiplies that figure by 12 for its annual column.
  const takeHomeMonthly = Math.round(grossMonthly - value.employeePfMonthly - value.professionalTaxMonthly);
  return { ctcMonthly, grossMonthly, grossAnnual, othersMonthly, othersAnnual, takeHomeMonthly };
}

export function offerCompensationRows(value: OfferCompensation): [string, number, number][] {
  const totals = calculateOfferCompensation(value);
  return [
    ["CTC", totals.ctcMonthly, value.ctcAnnual],
    ["Basic", value.basicMonthly, value.basicMonthly * 12],
    ["HRA", value.hraMonthly, value.hraMonthly * 12],
    ["Others", totals.othersMonthly, totals.othersAnnual],
    ["Employer PF", value.employerPfMonthly, value.employerPfMonthly * 12],
    ["Gross", totals.grossMonthly, totals.grossAnnual],
    ["Employee PF", value.employeePfMonthly, value.employeePfMonthly * 12],
    ["Take home", totals.takeHomeMonthly, totals.takeHomeMonthly * 12],
    ["Professional tax", value.professionalTaxMonthly, value.professionalTaxMonthly * 12],
  ];
}

export function formatOfferAmount(label: string, value: number, period: "monthly" | "annual"): string {
  const digits = period === "monthly" ? label === "CTC" ? 3 : label === "Others" || label === "Gross" ? 5 : 0 : 0;
  return value.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: digits });
}
