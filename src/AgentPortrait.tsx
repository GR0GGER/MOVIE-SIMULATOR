import ethanPortrait from './assets/ethan-miller.jpg';
import type { Agency } from './representation.ts';

export function AgentPortrait({ agency }: { agency: Agency }) {
  if (agency.kind !== 'agent') return null;
  if (agency.id === 'local') return <img className="agent-portrait" src={ethanPortrait} alt="Ethan Miller" />;
  return <span aria-hidden="true" className="agent-portrait agent-initials">
    {agency.name.split(' ').map(word => word[0]).join('')}
  </span>;
}
