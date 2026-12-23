// Sample data shown in My profile until a user saves their own details. Saving replaces it.
export type SampleValues = Record<string, string>;

export const samplePersonal = (name: string): SampleValues => ({
  employeeId: "TKR-0142", fullName: name, preferredName: name.split(" ")[0], gender: "Female", dob: "1992-08-14", marital: "Married", nationality: "Indian", blood: "B+",
  aadhaar: "482133679054", pan: "BQRPN4821K", passport: "Z1234567", license: "KA0120210012345", mobile: "9876543210", altMobile: "9123456780",
  personalEmail: `${name.split(" ")[0].toLowerCase()}.personal@example.com`,
  currentAddress: "Flat 402, Lakeview Residency, Indiranagar, Bengaluru, Karnataka 560038",
  permanentAddress: "12, Gandhi Road, Kochi, Kerala 682016",
});

export const sampleSections: Record<string, SampleValues> = {
  family: {
    "father.name": "Ramesh Nair", "father.dob": "1962-03-12", "father.occupation": "Retired teacher", "father.contact": "9845012345",
    "mother.name": "Latha Nair", "mother.dob": "1966-07-21", "mother.occupation": "Homemaker", "mother.contact": "9845012346",
    "spouse.name": "Arun Menon", "spouse.dob": "1990-11-02", "spouse.occupation": "Software engineer", "spouse.contact": "9845012347",
    "child1.name": "Anaya Menon", "child1.dob": "2019-05-18", "child1.occupation": "Student",
  },
  emergency: {
    "primary.name": "Arun Menon", "primary.relationship": "Spouse", "primary.contact": "9845012347", "primary.alternate": "9845012348", "primary.address": "Flat 402, Lakeview Residency, Indiranagar, Bengaluru 560038",
    "secondary.name": "Ramesh Nair", "secondary.relationship": "Father", "secondary.contact": "9845012345", "secondary.address": "12, Gandhi Road, Kochi, Kerala 682016",
  },
  bank: { "bank.holder": "Priya Nair", "bank.bank": "HDFC Bank", "bank.branch": "Indiranagar, Bengaluru", "bank.account": "50100123456789", "bank.ifsc": "HDFC0000123", "bank.upi": "priya.nair@okhdfcbank" },
  statutory: { "stat.uan": "100123456789", "stat.esic": "31001234560001234", "stat.pf": "Yes", "stat.esicMember": "No" },
};

export const sampleEmployment = {
  current: { company: "Northwind Technologies", designation: "HR Business Partner", department: "Human Resources", employeeId: "NW-20418", from: "2021-04", to: "2026-05", present: false, manager: "Sunita Rao", ctc: "₹14,50,000", reason: "Career growth" },
  history: [
    { company: "Bluepeak Consulting", designation: "Senior HR Executive", duration: "3 yrs 2 mo", ctc: "₹9,80,000", reason: "Better role" },
    { company: "Orbit Retail", designation: "HR Executive", duration: "2 yrs 1 mo", ctc: "₹6,20,000", reason: "Relocation" },
  ],
};
