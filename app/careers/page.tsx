"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { publishedJobs, type CareerJob } from "../careersData";
import "../careers.css";

export default function CareersPage() {
  const [jobs, setJobs] = useState<CareerJob[]>([]);
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("All departments");
  const [employment, setEmployment] = useState("All types");

  useEffect(() => {
    const load = () => setJobs(publishedJobs());
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, []);

  const departments = ["All departments", ...new Set(jobs.map(job => job.department))];
  const filtered = useMemo(() => jobs.filter(job =>
    [job.title, job.department, job.location, ...(job.skills ?? [])].join(" ").toLowerCase().includes(query.toLowerCase()) &&
    (department === "All departments" || job.department === department) &&
    (employment === "All types" || job.employmentType === employment)
  ), [jobs, query, department, employment]);

  return <main className="careers-page">
    <header className="careers-nav">
      <Link href="/careers" className="careers-brand" aria-label="Tekreant home"><span>✦</span> tekreant</Link>
      <nav className="careers-nav-links"><a href="#why-tekreant">About us</a><a href="#openings">Careers</a><a href="#contact">Contact us</a></nav>
      <Link href="/" className="careers-products-link">Our Products</Link>
    </header>
    <section className="careers-reference-hero">
      <video className="careers-reference-video" autoPlay muted loop playsInline aria-hidden="true"><source src="/careers-video.mp4" type="video/mp4" /></video>
      <div className="careers-reference-overlay" />
      <div className="careers-reference-copy"><span className="careers-kicker">CAREERS AT TEKREANT</span><h1>From Baseline to Breakthrough - Every Day</h1><p>Dare to think beyond the ordinary?</p><p>At Tekreant, we embrace unconventional thinking. We craft cutting-edge products that challenge limits and inspire innovation.</p><a className="career-cta-primary" href="#openings">Explore open positions <span>↘</span></a></div>
    </section>
    <section className="careers-values" id="why-tekreant"><div><span className="careers-kicker">GO BEYOND SIMPLY EARNING A LIVING</span><h2>We don’t merely offer jobs; we cultivate lasting careers.</h2></div><div className="careers-value-grid"><article><b>01</b><h3>The world needs what we build</h3><p>Solve complex, real-world problems that leave a lasting impact.</p></article><article><b>02</b><h3>Work where it matters</h3><p>Contribute to high-impact cross-sector projects that shape industries.</p></article><article><b>03</b><h3>Surround yourself with brilliance</h3><p>Learn and grow within a curated community of exceptional tech minds.</p></article><article><b>04</b><h3>Own your growth</h3><p>Craft the career path that challenges you, inspires you, and elevates you.</p></article></div></section>
    <section className="careers-intro" id="openings"><div><span className="careers-kicker">OPEN POSITIONS</span><h2>Passion for design, technology, and innovation?</h2></div><p>We are continually seeking exceptional talent to join our esteemed team.</p></section>
    <section className="careers-controls"><input aria-label="Search jobs" placeholder="Search roles, skills, or teams" value={query} onChange={event => setQuery(event.target.value)} /><select aria-label="Filter department" value={department} onChange={event => setDepartment(event.target.value)}>{departments.map(item => <option key={item}>{item}</option>)}</select><select aria-label="Filter employment type" value={employment} onChange={event => setEmployment(event.target.value)}><option>All types</option><option>Full Time</option><option>Part Time</option><option>Contract</option><option>Internship</option></select></section>
    <section className="career-job-grid">{filtered.map(job => <article className="career-job-card" key={job.id}><div className="career-job-icon">{job.department.slice(0, 1)}</div><div className="career-job-card-body"><div className="career-job-meta"><span>{job.department}</span><span>{job.location}</span></div><h3>{job.title}</h3><p>{job.description}</p><div className="career-job-tags">{job.experienceFrom !== undefined && <span>{job.experienceFrom}–{job.experienceTo ?? job.experienceFrom}+ years</span>}<span>{job.employmentType ?? "Full Time"}</span></div><Link className="career-cta-secondary" href={`/careers/${job.id}`}>View job details <span>↗</span></Link></div></article>)}{!filtered.length && <div className="careers-empty"><h3>No roles match those filters.</h3><p>Try a different search or check back soon.</p></div>}</section>
    <section className="careers-contact" id="contact"><span className="careers-kicker">INTERESTED IN TEKREANT?</span><h2>Let’s build what comes next.</h2><p>Reach out to our hiring team at <a href="mailto:hr@tekreant.com">hr@tekreant.com</a> or call +91 9154 296 665.</p></section>
    <footer className="careers-footer">© 2026 Tekreant Inc. <span>Ideas that move the world forward.</span></footer>
  </main>;
}
