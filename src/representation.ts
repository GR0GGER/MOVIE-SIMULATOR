import { changeBalance } from './game-calendar.ts';
import { canBrowse, appointmentCondition } from './career-access.ts';
import type { Career } from './career.ts';

export const agencies = [
  { id: 'local', name: 'Ethan Miller', tier: 1, founded: 1990, kind: 'agent', commission: 10, threshold: 26, requiredActing: 10,
    age: 24, origin: 'Portland, USA', skills: 'Photography, video editing, social media',
    description: 'A recently qualified, enthusiastic junior agent with independent studio and commercial casting connections. Still gaining experience in negotiations.',
    opportunities: 'Independent studios and commercial casting' },
  { id: 'gersh', name: 'Sofia Ramirez', tier: 2, founded: 1990, kind: 'agent', commission: 10, threshold: 45, requiredActing: 30,
    age: 31, origin: 'San Diego, USA', skills: 'Spanish, networking, marketing',
    description: 'An ambitious agent with TV network and smaller Hollywood production connections, particularly effective with emerging actors.',
    opportunities: 'Television and emerging Hollywood productions' },
  { id: 'uta', name: 'Oliver Bennett', tier: 3, founded: 1990, kind: 'agent', commission: 10, threshold: 65, requiredActing: 48,
    age: 39, origin: 'London, UK', skills: 'Screenplay analysis, finance, public speaking',
    description: 'An established agent with international connections, leading-role negotiation experience, and close relationships with casting directors.',
    opportunities: 'Leading roles and international productions' },
  { id: 'wma', name: 'Camille Laurent', tier: 4, founded: 1990, kind: 'agent', commission: 10, threshold: 80, requiredActing: 67,
    age: 46, origin: 'Paris, France', skills: 'French, Italian, luxury brand partnerships, business strategy',
    description: 'A prestigious international agent for blockbusters and exclusive opportunities who accepts clients with proven commercial potential.',
    opportunities: 'Blockbusters and multimillion-dollar contracts' },
  { id: 'caa', name: 'Alexander Whitmore', tier: 5, founded: 1990, kind: 'agent', commission: 10, threshold: 95, requiredActing: 85,
    age: 58, origin: 'Beverly Hills, USA', skills: 'Entertainment financing, executive producing, strategic investments, diplomacy',
    description: 'An industry heavyweight connected to studio executives and award-winning directors who represents a select roster of internationally recognized stars.',
    opportunities: 'Exclusive Hollywood productions and major contracts' },
  { id: 'manager', name: 'Independent Career Management', tier: 2, founded: 1990, kind: 'manager', commission: 12, threshold: 38, opportunities: 'Portfolio advice and career planning' },
] as const;

export const canonicalAgencyId = (id: string) => id === 'icm' ? 'uta' : id === 'endeavor' ? 'wma' : id;

export const tierExpectations = [
  'A basic portfolio and potential', 'Training, talent or early credits', 'Professional credits and momentum',
  'Strong commercial or artistic potential', 'Exceptional talent or established success',
];
export const tierNames = ['Small local', 'Boutique', 'Established', 'Major', 'Elite'];
export type Agency = typeof agencies[number];
export type RepresentationApplication = { agency: Agency['id']; reply: number; decision: 'invited' | 'rejected'; meeting: 'pending' | 'offered' | 'rejected' | 'signed' | 'declined'; replyHeard?: boolean };
export const agencyById = (id: string) => agencies.find(agency => agency.id === canonicalAgencyId(id));

export const agencyTier = (c: Career) => c.agentAgreement ? agencyById(c.agentAgreement)?.tier ?? 0 : c.agent ? 3 : 0;

export function canSignAgency(c: Career, agency: Agency) {
  return agency.kind === 'manager' ? !c.manager
    : c.character.acting >= agency.requiredActing && agencyTier(c) < agency.tier;
}

export function representationBlock(c: Career, agency: Agency) {
  if (agency.founded > c.year) return 'Agency unavailable in this year';
  if (!c.agenciesResearched) return 'Research agencies on a connected computer';
  if (agency.kind === 'agent' && c.character.acting < agency.requiredActing) return `Requires Acting ${agency.requiredActing}`;
  if (!canSignAgency(c, agency)) return 'You already have representation at this tier or higher';
  if (c.representation.some(app => app.agency === agency.id && (app.meeting === 'pending' && (app.decision === 'invited' || c.minute < app.reply) || app.meeting === 'offered')))
    return 'Application in progress';
  if (c.representation.some(app => app.agency === agency.id && c.minute < app.reply + 7 * 1440)) return 'You can reapply next week';
  if (!c.portfolio.headshot || !c.portfolio.resume || !c.portfolio.reel) return 'Requires headshots, résumé, and showreel';
  return '';
}

function potential(c: Career) {
  return c.character.acting + c.portfolio.credits * 12 + Number(c.portfolio.training) * 12 + 15;
}

function roll(c: Career, agency: Agency, salt: number) {
  const value = [...agency.id].reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0, (c.year + Math.floor(c.minute / 1440) + salt) >>> 0);
  return value % 100;
}

export function applyForRepresentation(c: Career, agency: Agency): Career {
  if (c.activity || !canBrowse(c) || representationBlock(c, agency)) return c;
  const chance = Math.max(3, Math.min(93, 52 + potential(c) - agency.threshold));
  return { ...c, representation: [...c.representation.filter(app => app.agency !== agency.id),
    { agency: agency.id, reply: c.minute + 1440 + agency.tier * 75, decision: roll(c, agency, 0) < chance ? 'invited' : 'rejected', meeting: 'pending' }] };
}

export function attendAgencyMeeting(c: Career, agency: Agency): Career {
  const app = c.representation.find(record => record.agency === agency.id);
  if (c.location !== 'representation' || appointmentCondition(c) || c.journey || !app || app.decision !== 'invited' || c.minute < app.reply || app.meeting !== 'pending') return c;
  const chance = Math.max(4, Math.min(95, 55 + potential(c) + (c.character.rested >= 65 ? 8 : -8) - agency.threshold));
  return { ...c, representation: c.representation.map(record => record === app
    ? { ...record, meeting: roll(c, agency, 73) < chance ? 'offered' : 'rejected' } : record) };
}

export function respondToOffer(c: Career, agency: Agency, accept: boolean): Career {
  const app = c.representation.find(record => record.agency === agency.id && record.meeting === 'offered');
  if (!app || c.journey || c.activity || accept && !canSignAgency(c, agency)) return c;
  return {
    ...c, representation: c.representation.map(record => record === app ? { ...record, meeting: accept ? 'signed' : 'declined' } : record),
    ...(accept ? agency.kind === 'agent' ? { agent: true, agentAgreement: agency.id, agentLeadIds: [], agentScoutedAt: null } : { manager: true, managerAgreement: agency.id } : {}),
  };
}

export const jobs = [
  { id: 'assistant', name: 'Personal assistant', applicant: 'Jamie Rivera', wage: 6500, benefit: 'Faster directory calls and short-notice production rescheduling' },
  { id: 'publicist', name: 'Publicist', applicant: 'Robin Chen', wage: 9500, benefit: 'Doubles the reach of your promotional appearances' },
  { id: 'chef', name: 'Private chef', applicant: 'Sam Parker', wage: 12000, benefit: 'Faster meals at home' },
  { id: 'household', name: 'Household assistant', applicant: 'Alex Chen', wage: 7500, benefit: 'Shorter rest sessions at home' },
  { id: 'chauffeur', name: 'Chauffeur', applicant: 'Jordan Blake', wage: 10000, benefit: 'Arranges faster hired-car pickups' },
] as const;
export type StaffJob = typeof jobs[number];
export type StaffContract = { job: StaffJob['id']; applicantsAt: number; renewal: number | null };
export const jobById = (id: string) => jobs.find(job => job.id === id);
export const hasStaff = (c: Career, job: StaffJob['id']) => c.staff.some(contract => contract.job === job && contract.renewal !== null);

export function advertiseJob(c: Career, job: StaffJob): Career {
  if (!c.manager || c.staff.some(contract => contract.job === job.id)) return c;
  return { ...c, staff: [...c.staff, { job: job.id, applicantsAt: c.minute + 1440, renewal: null }] };
}

export function hireStaff(c: Career, job: StaffJob): Career {
  const applicant = c.staff.find(contract => contract.job === job.id && contract.renewal === null);
  if (!c.manager || !applicant || c.minute < applicant.applicantsAt || c.cash < job.wage) return c;
  return { ...changeBalance(c, -job.wage, `${job.name} first week`), staff: c.staff.map(contract => contract === applicant
    ? { ...contract, renewal: c.minute + 7 * 1440 } : contract) };
}

export function renewStaff(c: Career): Career {
  const due = c.staff.filter(contract => contract.renewal !== null && c.minute >= contract.renewal);
  if (!due.length) return c;
  let next = c;
  const staff = c.staff.flatMap(contract => {
    if (!due.includes(contract)) return [contract];
    const job = jobById(contract.job)!;
    if (next.cash < job.wage) {
      next = changeBalance(next, 0, `${job.name} unpaid`, c.minute, 'Employment ended');
      return [];
    }
    next = changeBalance(next, -job.wage, `${job.name} wages`);
    return [{ ...contract, renewal: c.minute + 7 * 1440 }];
  });
  return { ...next, staff };
}
