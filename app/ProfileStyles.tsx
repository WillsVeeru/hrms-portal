const styles = `
.account-page{padding:24px;border:0;border-radius:32px;background:#fff;box-shadow:0 10px 28px #21143b12}
.account-heading{display:flex;align-items:center;gap:15px;margin-bottom:23px}
.account-heading .avatar{display:grid;place-items:center;width:56px;height:56px;font-size:17px}
.account-heading h1{margin:3px 0;font-size:24px;color:#20143d}
.account-heading p,.account-note{margin:0;color:#91869e;font-size:13px}
.account-tabs{display:flex;gap:6px;overflow-x:auto;border-bottom:1px solid #ece5f5}
.account-tabs button{padding:12px 14px;border-bottom:2px solid transparent;color:#756b80;font-size:13px;font-weight:650;white-space:nowrap}
.account-tabs button.active{border-color:#6b2db0;color:#6b2db0}
.account-content{padding:0 0 4px;min-height:210px}
.account-content h2{margin:0 0 16px;font-size:18px;color:#20143d}
.account-list-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
.account-list-heading h2{margin:0}
.account-details{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:18px}
.account-details div{padding:15px;border:1px solid #eee8f5;border-radius:10px}
.account-details small,.account-details strong{display:block}
.account-details small{margin-bottom:6px;color:#91869e}
.account-details strong{color:#30204a}
.account-list{display:grid;gap:8px}
.account-list button{padding:13px 15px;border:1px solid #eee8f5;border-radius:10px;text-align:left}
.account-list button:hover{background:#fcfaff;border-color:#d8c6ee}
.account-list strong,.account-list small{display:block}
.account-list strong{color:#30204a;font-size:13px}
.account-list small,.account-empty{margin-top:5px;color:#91869e;font-size:12px}
.account-requisition-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}
.account-approval-status{display:inline-flex;align-items:center;flex:none;padding:5px 10px;border-radius:999px;font-size:11px;font-weight:700;line-height:1.2}
.account-approval-status.pending-approval{background:#fff3d9;color:#8d5900}
.account-approval-status.approved{background:#e5f6ec;color:#17683d}
.account-approval-status.rejected{background:#fde9ed;color:#a52d45}
.account-approval-status.clarification-requested{background:#eee7fc;color:#6435a4}
@media(max-width:650px){.account-requisition-heading{align-items:flex-start;flex-direction:column;gap:6px}}
@media(max-width:650px){.account-page{padding:16px}.account-details{grid-template-columns:1fr}}
.hero-profile-role{display:inline-flex;margin-top:13px;padding:6px 10px;border:1px solid #ffffff55;border-radius:999px;background:#ffffff1a;color:#fff;font-size:12px;font-weight:600}
.recruitment-hero .hero-right{display:flex;flex-direction:column;align-items:flex-end;gap:16px;margin-left:auto}
.recruitment-hero .hero-right .hero-profile-role{margin-top:0;padding:8px 14px;font-size:13px;white-space:nowrap}
.recruitment-hero .hero-right .heading-actions{padding:0}
@media(max-width:650px){.recruitment-hero .hero-right{align-items:flex-start;margin-left:0}.recruitment-hero .hero-right .hero-profile-role{white-space:normal}}
.profile-overview{margin:0 0 22px;padding:21px 23px;border:1px solid #ece5f5;border-radius:17px;background:#fff;box-shadow:0 8px 24px #21143b12}
.profile-activity{margin:0}
.profile-overview-heading{display:flex;align-items:center;justify-content:space-between;gap:14px}
.profile-overview-heading>div{display:flex;align-items:center;gap:11px}
.profile-overview-heading .avatar{width:38px;height:38px;display:grid;place-items:center;font-size:13px}
.profile-overview-heading h2{margin:0;color:#20143d;font-size:17px}
.profile-overview-heading p{margin:3px 0 0;color:#91869e;font-size:12px}
.profile-overview-grid{display:grid;grid-template-columns:1fr;gap:12px;margin-top:18px}
.profile-overview-card{min-width:0;padding:15px;border:1px solid #eee8f5;border-radius:12px;background:linear-gradient(145deg,#fcfaff,#fff)}
.profile-overview-card h3{display:flex;justify-content:space-between;gap:8px;margin:0 0 10px;color:#2a1d48;font-size:13px}
.profile-overview-card h3 span{display:grid;place-items:center;flex-shrink:0;min-width:21px;height:21px;padding:0 6px;border-radius:6px;background:#eee5fc;color:#693ca1;font-size:12px;white-space:nowrap}
.profile-overview-card button{display:block;width:100%;padding:9px 0;border-top:1px solid #eee8f5;text-align:left}
.profile-overview-card button:hover strong{color:#6b2db0}
.profile-overview-card strong,.profile-overview-card small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.profile-overview-card strong{color:#30204a;font-size:12px}
.profile-overview-card small,.profile-overview-card p{margin:4px 0 0;color:#91869e;font-size:12px;line-height:1.5}
.approval-overview-card small{white-space:normal}
.candidate-recommendation-pill{display:inline-flex;align-items:center;min-height:26px;padding:5px 9px;border-radius:7px;font-size:12px;font-weight:650;white-space:nowrap}
.candidate-recommendation-pill.proceed{background:#e8f7ef;color:#18734a}
.candidate-recommendation-pill.hold{background:#fff5db;color:#93630c}
.candidate-recommendation-pill.do-not-proceed{background:#fdebef;color:#b72f55}
.candidate-recommendation-pill.pending{background:#f2f0f6;color:#83798d;font-weight:500}
.candidate-table{min-width:1180px}
.recruitment-tab-count{display:inline-grid;place-items:center;min-width:21px;height:21px;padding:0 5px;border-radius:6px;background:#DDD2FE;color:#5B21B6;font-size:12px}
.recruitment-page-tabs button.active .recruitment-tab-count{background:#DDD2FE;color:#5B21B6}
@media(max-width:1050px){.profile-overview-grid{grid-template-columns:1fr}}
@media(max-width:650px){.profile-overview{padding:16px}.profile-overview-heading{align-items:flex-start}.profile-overview-grid{grid-template-columns:1fr}}
`;

export default function ProfileStyles() {
  return <style>{styles}</style>;
}
