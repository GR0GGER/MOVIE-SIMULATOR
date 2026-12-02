import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { dated, type Career } from './career.ts';
import { advertiseJob, agencyById, hireStaff, jobs } from './representation.ts';
import { money } from './simulation.ts';
import portrait from './assets/manager.jpg';

export function ManagerDialogue({ career, onUpdate, onClose }: {
  career: Career;
  onUpdate: (action: (c: Career) => Career) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  const [dialogue, setDialogue] = useState('Tell me what help you need. I can post a position, review applicants, or manage the people already working for you.');
  const busy = !!career.journey || !!career.activity;
  useEffect(() => {
    panel.current?.showModal();
  }, []);
  return <dialog className="manager-dialog" ref={panel} aria-labelledby="manager-title" onCancel={event => {
    event.preventDefault();
    onClose();
  }}>
    <div className="manager-title">
      <div><h2 id="manager-title">Personal manager</h2><p>{agencyById(career.managerAgreement ?? '')?.name ?? 'Career management'}</p></div>
      <button className="secondary" aria-label="Close manager dialogue" onClick={onClose}><X size={18} aria-hidden="true" /></button>
    </div>
    <div className="manager-main">
      <img className="manager-portrait" src={portrait} alt="Your personal manager" />
      <div className="manager-speech"><p role="status">{dialogue}</p></div>
      <section className="manager-options" aria-label="Staff options" tabIndex={0}>
        {jobs.map(job => {
          const contract = career.staff.find(entry => entry.job === job.id);
          const renewal = contract?.renewal ?? null;
          const ready = !!contract && renewal === null && career.minute >= contract.applicantsAt;
          return <article className="listing agency-card" key={job.id}>
            <strong>{job.name}</strong><small>{money(job.wage)} per week · {job.benefit}</small>
            {renewal !== null ? <>
              <small>{job.applicant} · Next payday {dated(career.year, renewal)}</small>
              <button className="text-button" disabled={busy} onClick={() => {
                onUpdate(c => ({ ...c, staff: c.staff.filter(entry => entry.job !== job.id) }));
                setDialogue(`I’ll finish the paperwork with ${job.applicant}.`);
              }}>End employment</button>
            </> : ready ? <>
              <small>Applicant · {job.applicant}</small>
              <button className="secondary full" disabled={busy || career.cash < job.wage} onClick={() => {
                onUpdate(c => hireStaff(c, job));
                setDialogue(`I’ve hired ${job.applicant}. The first week is paid, and I’ve marked the next payday on your calendar.`);
              }}>Hire applicant</button>
            </> : contract ? <small>Recruiting · Applications expected {dated(career.year, contract.applicantsAt)}</small>
              : <button className="secondary full" disabled={busy} onClick={() => {
                onUpdate(c => advertiseJob(c, job));
                setDialogue(`I’ll advertise for a ${job.name.toLowerCase()}. Check in tomorrow for applicants.`);
              }}>Advertise position</button>}
          </article>;
        })}
      </section>
    </div>
  </dialog>;
}
