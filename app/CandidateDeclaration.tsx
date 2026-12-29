"use client";

import "./CandidateDeclaration.css";

export default function CandidateDeclaration({ candidateName, candidateId, onCandidateIdChange, accepted, onAcceptedChange }: {
  candidateName: string;
  candidateId: string;
  onCandidateIdChange: (value: string) => void;
  accepted: boolean;
  onAcceptedChange: (value: boolean) => void;
}) {
  return <section className="candidate-declaration" aria-labelledby="candidate-declaration-heading">
    <h3 id="candidate-declaration-heading">Candidate Declaration, Consent &amp; Disclaimer for Document Verification</h3>
    <div className="candidate-declaration-copy">
      <p>I hereby declare that the information and documents submitted by me during the recruitment and onboarding process are true, accurate, complete and genuine to the best of my knowledge.</p>
      <p>I understand and acknowledge that the organization may collect, access and verify the documents and information provided by me, including identity proof, educational qualifications, previous employment details, experience certificates, salary slips and other relevant records, strictly for legitimate recruitment, employment, payroll, statutory compliance and background verification purposes.</p>
      <p>I voluntarily provide my consent to the organization and its authorized background verification partners to verify the information submitted by me by contacting relevant educational institutions, previous employers, professional references and other appropriate verification agencies, wherever applicable.</p>
      <p>I understand that:</p>
      <ol>
        <li>Submission of documents does not automatically guarantee employment or confirmation of my candidature.</li>
        <li>Any discrepancy, misrepresentation, falsification or submission of forged documents may result in rejection of my candidature, withdrawal of an employment offer or appropriate disciplinary action, subject to applicable laws and company policies.</li>
        <li>My personal information and documents will be accessed only by authorized personnel and used for the purposes communicated to me.</li>
        <li>The organization will take reasonable measures to protect my personal information against unauthorized access, disclosure, alteration or misuse.</li>
        <li>My personal information will be retained only for the period necessary to fulfil the stated purposes or applicable legal and regulatory requirements.</li>
        <li>I may contact the HR Department for clarification regarding the collection, use, correction or handling of my personal information.</li>
      </ol>
      <p>By checking the consent box and proceeding with document submission, I confirm that I have read, understood and voluntarily agreed to the above declaration and consent terms.</p>
    </div>
    <div className="candidate-declaration-details">
      <div><span>Candidate Name</span><strong>{candidateName}</strong></div>
      <label><span>Candidate ID (if provided by HR)</span><input value={candidateId} onChange={event => onCandidateIdChange(event.target.value)} placeholder="Enter candidate ID, if available" /></label>
      <div><span>Date</span><strong>{new Date().toLocaleDateString("en-GB")}</strong></div>
    </div>
    <label className="candidate-declaration-checkbox"><input type="checkbox" checked={accepted} onChange={event => onAcceptedChange(event.target.checked)} /><span>I have read, understood and voluntarily agree to this declaration and consent.</span></label>
  </section>;
}
