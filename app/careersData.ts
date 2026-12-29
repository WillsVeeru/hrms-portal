export type CareerJob = {
  id: string; title: string; department: string; location: string; description: string;
  skills?: string[]; experienceFrom?: number; experienceTo?: number; employmentType?: string;
  openings: number; published?: boolean; status?: string; approval?: string; date?: string;
};

const demoJobs: CareerJob[] = [
  { id: "REQ-2026-24", title: "Senior Product Designer", department: "Design", location: "Bengaluru", description: "Shape intuitive, thoughtful product experiences across our platform. Partner with product managers and engineers, lead discovery, and turn complex workflows into clear, accessible interfaces.", skills: ["Product design", "Figma", "User research", "Design systems"], experienceFrom: 5, experienceTo: 8, employmentType: "Full Time", openings: 2, published: true, status: "Open", approval: "Approved" },
  { id: "REQ-2026-23", title: "Full Stack Developer", department: "Engineering", location: "Bengaluru", description: "Build reliable product experiences across the stack. Collaborate with designers and product teams to deliver simple, scalable solutions for real customer problems.", skills: ["React", "Node.js", "TypeScript", "PostgreSQL"], experienceFrom: 3, experienceTo: 7, employmentType: "Full Time", openings: 3, published: true, status: "Open", approval: "Approved" },
  { id: "REQ-2026-19", title: "Customer Success Executive", department: "Customer Success", location: "Bengaluru", description: "Help customers get lasting value from Tekreant products. Own onboarding, build trusted relationships, and turn feedback into better experiences.", skills: ["Customer success", "Communication", "CRM"], experienceFrom: 2, experienceTo: 5, employmentType: "Full Time", openings: 2, published: true, status: "Open", approval: "Approved" },
];

function storedJobs(): CareerJob[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem("tekreant-requisitions") ?? "[]");
    if (!Array.isArray(parsed)) return demoJobs;
    const saved = parsed.filter(item => item && typeof item === "object" && typeof (item as Record<string, unknown>).id === "string") as CareerJob[];
    return [...saved, ...demoJobs.filter(demo => !saved.some(job => job.id === demo.id))];
  } catch { return demoJobs; }
}

export function publishedJobs(): CareerJob[] {
  return storedJobs().filter(job => job.published && job.status === "Open" && job.approval === "Approved");
}

export function careerJob(id: string): CareerJob | undefined { return publishedJobs().find(job => job.id === id); }
