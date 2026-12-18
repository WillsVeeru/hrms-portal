import CandidatePortal from "../../CandidatePortal";
import { Suspense } from "react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Candidate journey · Tekreant", robots: { index: false, follow: false } };

type CandidateAccessProps = { params: Promise<{ token: string }> };

async function CandidateAccessContent({ params }: CandidateAccessProps) {
  const { token } = await params;
  return <CandidatePortal token={token} />;
}

export default function CandidateAccessPage(props: CandidateAccessProps) {
  return <Suspense fallback={<main className="candidate-portal">Loading candidate journey...</main>}><CandidateAccessContent {...props}/></Suspense>;
}
