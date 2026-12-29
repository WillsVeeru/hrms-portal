import Link from "next/link";
import "../../careers.css";

export default function LoadingCareerJob() {
  return (
    <main className="careers-page">
      <header className="careers-nav">
        <Link href="/careers" className="careers-brand" aria-label="Tekreant careers" />
      </header>
      <section className="career-detail-hero">
        <p>Loading job details…</p>
      </section>
    </main>
  );
}
