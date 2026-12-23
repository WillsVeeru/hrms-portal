import type { Metadata } from "next";
import { Suspense } from "react";
import EmployeeOnboarding from "../../EmployeeOnboarding";

export const metadata: Metadata = { title: "Employee onboarding · Tekreant", robots: { index: false, follow: false } };

type EmployeeOnboardingProps = { params: Promise<{ token: string }> };

async function EmployeeOnboardingContent({ params }: EmployeeOnboardingProps) {
  const { token } = await params;
  return <EmployeeOnboarding token={token} />;
}

export default function EmployeeOnboardingPage(props: EmployeeOnboardingProps) {
  return <Suspense fallback={<main>Loading employee onboarding...</main>}><EmployeeOnboardingContent {...props} /></Suspense>;
}
