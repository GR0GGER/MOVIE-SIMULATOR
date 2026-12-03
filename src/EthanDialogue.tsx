import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { AgentPortrait } from './AgentPortrait.tsx';
import { agencies, type RepresentationApplication } from './representation.ts';

export function EthanDialogue({ application, onClose, onVisit }: {
  application: RepresentationApplication;
  onClose: () => void;
  onVisit: () => void;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  useEffect(() => { panel.current?.showModal(); }, []);
  const invited = application.decision === 'invited' && application.meeting === 'pending';
  const dialogue = application.decision === 'invited'
    ? 'Hi, it’s Ethan Miller. Thanks for sending me your portfolio. I’d like to meet you and hear what kind of work you’re looking for. I work with independent productions and commercial casting teams, and I think there’s enough here for us to have a conversation. I’ll send you the office address.'
    : 'Hi, it’s Ethan Miller. Thanks for taking the time to send me your portfolio. I’m going to pass on representation for now. If you tape a new scene or pick up a credit, I’d be glad to take another look. Good luck with your next audition.';
  return <dialog className="manager-dialog" ref={panel} aria-labelledby="ethan-title" onCancel={event => {
    event.preventDefault();
    onClose();
  }}>
    <div className="manager-title">
      <div><h2 id="ethan-title">Call from Ethan Miller</h2><p>Talent agent</p></div>
      <button className="secondary" aria-label="Close Ethan’s call" onClick={onClose}><X size={18} aria-hidden="true" /></button>
    </div>
    <div className="manager-main">
      <AgentPortrait agency={agencies[0]} />
      <div className="manager-speech"><p>{dialogue}</p></div>
      <div className="manager-options">
        {invited && <button className="primary" onClick={onVisit}>Thanks, show me the office</button>}
        <button className="secondary" onClick={onClose}>{invited ? 'Thanks, I’ll check the address later' : 'Thanks for letting me know'}</button>
      </div>
    </div>
  </dialog>;
}
