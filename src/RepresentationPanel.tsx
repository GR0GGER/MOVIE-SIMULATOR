import { AgentPortrait } from './AgentPortrait.tsx';
import { canBrowse, dated, type Career } from './career.ts';
import { agencies, agencyById, applyForRepresentation, canSignAgency, representationBlock,
  respondToOffer, tierExpectations, tierNames } from './representation.ts';
import { money } from './simulation.ts';

type Props = {
  career: Career;
  busy: boolean;
  onUpdate: (action: (c: Career) => Career) => void;
  onVisitOffice: () => void;
};

export function RepresentationPanel({ career, busy, onUpdate, onVisitOffice }: Props) {
  return <section className="people-panel" aria-label="Representation directory">
    <h3>Selective representation</h3>
    <p className="action-note">Agents secure work and negotiate contracts. Managers advise on long-term career choices.</p>
    {career.agent && <p>{agencyById(career.agentAgreement ?? '')?.name ?? 'Existing talent agent'} · 10% of agent-secured bookings</p>}
    {career.manager && <p>{agencyById(career.managerAgreement ?? '')?.name ?? 'Existing manager'} · 12% of bookings</p>}
    {career.manager && <p className="action-note">Manager advice · {career.portfolio.reel ? 'Use independent roles to build credits.' : 'Record a showreel before approaching larger agencies.'}</p>}
    {!career.agenciesResearched ? <>
      <p className="action-note">Research agencies in the Browser at a location with a connected computer.</p>
    </> : <div className="people-grid">{agencies.filter(agency => agency.founded <= career.year).map(agency => {
      const record = career.representation.find(entry => entry.agency === agency.id);
      const waiting = !!record && career.minute < record.reply;
      const invited = !!record && record.decision === 'invited' && record.meeting === 'pending' && !waiting;
      const offered = record?.meeting === 'offered';
      const hasRepresentative = agency.kind === 'agent'
        ? career.agent && !canSignAgency(career, agency) : career.manager;
      const reason = representationBlock(career, agency);
      return <article className="listing agency-card" key={agency.id}>
        <div className="agent-identity">
          <AgentPortrait agency={agency} />
          <div><strong>{agency.name}</strong>{agency.kind === 'agent' && <small>{agency.age} · {agency.origin}</small>}</div>
        </div>
        {agency.kind === 'agent' && <>
          <small>{agency.description}</small><small>Skills · {agency.skills}</small>
          <small>Unlocks at Acting {agency.requiredActing}</small>
        </>}
        <small>{agency.kind === 'agent' ? `${tierNames[agency.tier - 1]} agency` : 'Personal management'} · {agency.commission}% commission</small>
        <small>{agency.opportunities}</small>
        <small>{agency.kind === 'agent' ? tierExpectations[agency.tier - 1] : 'Career direction and growth potential'}</small>
        {record && <p className="action-note">{waiting ? `Application under review · Reply ${dated(career.year, record.reply)}`
          : offered ? 'Representation offered' : record.meeting === 'signed' ? 'Agreement signed' : record.meeting === 'declined' ? 'Offer declined'
          : invited ? 'Invited to an introductory meeting' : 'Application declined'}</p>}
        {invited && !hasRepresentative && <button className="secondary full" disabled={busy} onClick={onVisitOffice}>Find meeting location</button>}
        {offered && <>
          <button className="primary full" disabled={busy || hasRepresentative} onClick={() => onUpdate(c => respondToOffer(c, agency, true))}>{agency.kind === 'agent' && career.agent ? 'Switch agent and sign' : 'Sign agreement'}</button>
          <button className="text-button" disabled={busy} onClick={() => onUpdate(c => respondToOffer(c, agency, false))}>Decline offer</button>
        </>}
        {!waiting && !invited && !offered && !hasRepresentative && <>
          <small>{reason || (!canBrowse(career) && 'Use a connected computer to submit your portfolio.')}</small>
          <button className="secondary full" disabled={busy || !!reason || !canBrowse(career)}
            onClick={() => onUpdate(c => applyForRepresentation(c, agency))}>Submit portfolio</button>
        </>}
      </article>;
    })}</div>}
    {career.lastPay && <p className="action-note">Last booking · Gross {money(career.lastPay.gross)}{career.lastPay.negotiated ? ` including ${money(career.lastPay.negotiated)} negotiated` : ''} · Agent {money(career.lastPay.agent)} · Manager {money(career.lastPay.manager)} · Net {money(career.lastPay.gross - career.lastPay.agent - career.lastPay.manager)}</p>}

  </section>;
}
