import type { Metadata } from "next";
import EmployeeOnboarding from "../../EmployeeOnboarding";

export const metadata: Metadata = { title: "Employee onboarding · Tekreant", robots: { index: false, follow: false } };

export default async function EmployeeOnboardingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <EmployeeOnboarding token={token} />;
}
