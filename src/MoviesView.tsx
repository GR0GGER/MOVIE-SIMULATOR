import { useState } from 'react';
import { applicationBlock, applicationPlace, availableRoles, dated, declineMovieRole, getInvitation, negotiateMovieContract, responseFor,
  scheduleMovieCallback, signMovieContract, startActivity, type Career } from './career.ts';
import { companies, roles, type Role } from './career-data.ts';
import { distributionDelay, isMovie, movieReviewStatus, productionSchedule, productionStatus, type MovieCast } from './movie-production.ts';
import { changeWork, isPromo, isShoot, preparationScore, productionPerformance, releaseType, roleScale,
  scheduleWork, workBlock, workLocation, workPlace, workTypes, type ProductionWork } from './production-work.ts';
import { day } from './game-calendar.ts';
import type { PlaceId } from './mobility.ts';
import { clock, money } from './simulation.ts';

type Props = {
  career: Career;
  update: (action: (career: Career) => Career) => void;
  openCalendar: (minute?: number) => void;
  planVisit: (place: PlaceId) => void;
};
type Movie = {
  role: Role; cast?: MovieCast; actorStatus: string;
  production: ReturnType<typeof productionSchedule>; movieStatus: string;
};

function Appointment({ career, work, update, openCalendar, planVisit }: Props & { work: ProductionWork }) {
  const [name, , , people] = workTypes[work.kind];
  const pending = work.status === 'Scheduled' || work.status === 'Confirmed';
  const busy = !!(career.activity || career.journey);
  const local = career.location === workLocation(work);
  return <article className="listing">
    <strong>{name}</strong>
    <small>{dated(career.year, work.when)} · {clock(work.when % day)}–{clock((work.when + work.duration) % day)} · {workPlace(work)}</small>
    <small>{work.status} · {work.required ? 'Required' : 'Optional'} · {people}</small>
    {work.scene && <small>{work.scene} · Difficulty {work.difficulty} / 100 · {work.duration >= 360 ? 'Meal and rest breaks included' : 'Review your sides and rehearsal notes'}</small>}
    {work.required && pending && <small>A missed call hurts your reputation. Repeated absences can end the contract.</small>}
    {work.score !== undefined && <small>Performance {work.score} / 100{work.late && ' · Arrived late'}</small>}
    {work.note && <small>{work.note}</small>}
    {pending && <div className="location-options">
      <button className="secondary" onClick={() => openCalendar(work.when)}>Show in Calendar</button>
      {!local && <button className="secondary" disabled={busy} onClick={() => planVisit(workLocation(work))}>Plan trip</button>}
      {work.status === 'Scheduled' && <button className="secondary" disabled={busy}
        onClick={() => update(c => changeWork(c, work.id, 'confirm'))}>Confirm attendance</button>}
      {local && work.status === 'Confirmed' && <button className="primary" disabled={busy || !!workBlock(career, work)}
        onClick={() => update(c => startActivity(c, 'production', { role: work.id }))}>Attend appointment</button>}
      {career.minute < work.when && <button className="secondary" disabled={busy || changeWork(career, work.id, 'move') === career}
        onClick={() => update(c => changeWork(c, work.id, 'move'))}>Request next-day slot</button>}
      {!work.required && <button className="text-button" disabled={busy}
        onClick={() => update(c => changeWork(c, work.id, 'cancel'))}>Skip optional appointment</button>}
    </div>}
    {pending && local && work.status === 'Confirmed' && workBlock(career, work) && <small>{workBlock(career, work)}</small>}
  </article>;
}

function ProductionDetails({ movie, ...props }: Props & { movie: Movie }) {
  const { career, update, openCalendar } = props;
  const { role, cast, actorStatus, production, movieStatus } = movie;
  const work = cast?.work ?? [];
  const busy = !!(career.activity || career.journey);
  const offer = actorStatus === 'Offer Received' || actorStatus === 'Contract Negotiation';
  const application = career.applications.find(app => app.role === role.id);
  const appointment = career.appointment?.role === role.id ? career.appointment : null;
  const invitation = application && getInvitation(career, application);
  const callback = !!(cast?.callback && !cast.decision && career.minute >= cast.reviewedAt && actorStatus !== 'Recast');
  const end = production.at(-1)!.minute;
  const earnings = career.ledger.filter(entry => entry.detail === role.production && entry.amount > 0).reduce((sum, entry) => sum + entry.amount, 0);
  const terms = cast?.terms;
  const performance = productionPerformance(work);
  const result = cast?.result;
  const weeks = Math.min(8, 1 + Math.max(0, Math.floor((career.minute - end) / (7 * day))));
  const domesticToDate = result && Math.round(result.opening + (result.domestic - result.opening) * (1 - 0.62 ** weeks) / (1 - 0.62 ** 8));
  const internationalToDate = result && Math.round(result.international * (1 - 0.68 ** weeks) / (1 - 0.68 ** 8));
  const applyAt = applicationPlace(career, role);
  const applyBlocked = applicationBlock(career, role);
  const released = movieStatus === 'Released';
  const canSign = offer && !!scheduleWork(career, role);
  return <div className="production-details">
    <p>{companies.find(company => company.id === role.company)?.name} · {['Background', 'Day player', 'Supporting', 'Featured'][roleScale(role)]}</p>
    <p className="action-note">Production appointments and results are simulated. {role.historical ? 'The release date comes from the historical catalog.' : 'The release date is simulated.'}</p>
    <p>{movieStatus === 'Cancelled' ? 'Production financing fell through.' : `Planned release ${dated(career.year, end)} · ${releaseType(role)}`}</p>
    {distributionDelay(role) > 0 && career.minute >= production[4].minute && <p className="action-note">Distribution notice · Release moved back {distributionDelay(role)} days.</p>}
    <p>Marketing {released ? 'Release campaign complete' : work.some(item => isPromo(item) && item.status === 'Completed') ? 'Campaign underway'
      : work.some(isPromo) ? 'Planned' : 'No cast publicity assigned'} · Distribution {released ? 'Released' : movieStatus === 'Cancelled' ? 'Cancelled' : 'Scheduled'}</p>
    {!application && actorStatus === 'Opportunity Discovered' && <div>
      {applyBlocked ? <p className="action-note">{applyBlocked}</p> : <button className="primary" disabled={busy}
        onClick={() => applyAt && career.location !== applyAt ? props.planVisit(applyAt)
          : update(c => startActivity(c, 'apply', { role: role.id }))}>{applyAt && career.location !== applyAt ? 'Plan trip to submit portfolio' : 'Submit portfolio'}</button>}
    </div>}
    {application && <p className="action-note">Audition preparation {application.prepared ?? 0} / 3 hours</p>}
    {((application && (application.prepared ?? 0) < 3) && (appointment || invitation || callback)) &&
      <button className="secondary" disabled={busy} onClick={() => update(c => startActivity(c, 'sides', { role: role.id }))}>Prepare audition sides · 1 hour</button>}
    {(actorStatus === 'Audition Completed' || actorStatus === 'Awaiting Response') && cast && <p>Casting reply expected {dated(career.year, cast.reviewedAt)}</p>}
    {callback && !appointment && <button className="primary" disabled={busy || !!career.appointment}
      onClick={() => update(c => scheduleMovieCallback(c, role))}>{cast?.round ? 'Schedule next casting round' : 'Schedule screen test'}</button>}
    {(appointment || invitation) && <button className="secondary" onClick={() => openCalendar((appointment ?? invitation)?.when)}>View in Calendar</button>}
    {offer && <>
      <p>Base offer {money(role.pay ?? 12500)} · Filming period begins {dated(career.year, production[3].minute)}</p>
      {!canSign && <p className="action-note">The production cannot fit its required appointments around your existing commitments.</p>}
      <div className="location-options">
        {actorStatus === 'Offer Received' && <button className="secondary" disabled={busy}
          onClick={() => update(c => negotiateMovieContract(c, role))}>Negotiate compensation</button>}
        {actorStatus === 'Offer Received' && <button className="secondary" disabled={busy}
          onClick={() => update(c => negotiateMovieContract(c, role, 'logistics'))}>Negotiate advance and travel</button>}
        <button className="primary" disabled={busy || !canSign} onClick={() => update(c => signMovieContract(c, role))}>Sign acting contract</button>
      </div>
    </>}
    {terms && (offer || cast?.contract) && <p>Terms · {terms.premium}% salary increase · {terms.advance}% advance · {money(terms.travel)} travel and lodging allowance · {money(terms.bonus)} success bonus{terms.participation > 0 && ` · ${terms.participation}% box-office participation`}{terms.sequel && ' · Sequel option'}</p>}
    {cast?.contract && <p>Contract {money(cast.contract.pay.gross)} gross · Received {money(earnings)} · Outstanding {money(cast.wrappedAt || cast.terminated ? 0
      : Math.round((cast.contract.pay.gross - cast.contract.pay.agent - cast.contract.pay.manager) * (100 - (terms?.advance ?? 0)) / 100))}</p>}
    {!cast?.contract && !cast?.decision && (offer || callback || invitation || appointment || actorStatus === 'Awaiting Response') &&
      <button className="text-button" disabled={busy} onClick={() => update(c => declineMovieRole(c, role))}>{offer ? 'Decline offer' : 'Withdraw from casting'}</button>}
    {work.length > 0 && <>
      <h4>Production appointments</h4>
      <p>Role readiness {preparationScore(work)} / 100 · Performance {performance === null ? 'Awaiting a take' : `${performance} / 100`}</p>
      <p className="action-note">Cast wrap {cast?.wrappedAt ? dated(career.year, cast.wrappedAt) : dated(career.year, Math.max(...work.filter(isShoot).map(item => item.when + item.duration)))}</p>
      <div className="listing-list">{[...work].sort((a, b) => a.when - b.when).map(item => <Appointment key={item.id} {...props} work={item} />)}</div>
    </>}
    {result && <>
      <h4>Release results · Alternative timeline</h4>
      <p>Audience {(result.audience / 10).toFixed(1)} / 10 · Critics {(result.critics / 10).toFixed(1)} / 10 · Your performance {result.performance} / 100</p>
      {result.opening > 0 && <p>Opening weekend {money(result.opening * 100)} · Week {weeks} of 8 · Domestic {money(domesticToDate! * 100)} · International {money(internationalToDate! * 100)} · Worldwide {money((domesticToDate! + internationalToDate!) * 100)}</p>}
      <p>Fame gained {result.careerGain} · Release payout {money(result.bonus)}</p>
      {result.critics >= 78 && result.performance >= 72 && roleScale(role) >= 2 && <p>Eligible for simulated awards consideration.</p>}
      {result.audience >= 72 && terms?.sequel && <p>The studio is considering a sequel under the option in your contract.</p>}
    </>}
    <details>
      <summary>Production schedule</summary>
      <ol>{production.filter((stage, index) => production[index - 1]?.status !== stage.status).map(stage =>
        <li key={stage.minute} aria-current={stage.status === movieStatus ? 'step' : undefined}>
          <span>{stage.status}</span><span>{dated(career.year, stage.minute)}</span>
        </li>)}</ol>
    </details>
  </div>;
}

export function MoviesView(props: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const { career } = props;
  const opportunities = availableRoles(career);
  const movies = roles.flatMap(role => {
    if (!isMovie(role)) return [];
    const cast = career.movieCast.find(entry => entry.role === role.id);
    const application = career.applications.find(entry => entry.role === role.id);
    const invitation = application && getInvitation(career, application);
    const response = application && responseFor(career, application);
    const actorStatus = cast ? movieReviewStatus(career, role, cast)
      : career.creditsEarned.some(credit => credit.role === role.id) ? 'Commitments Completed'
      : career.appointment?.role === role.id ? 'Audition Scheduled'
      : invitation ? 'Audition Invited'
      : application && career.declined.includes(role.id) ? 'Withdrawn'
      : response === 'pending' ? 'Awaiting Response'
      : application ? 'Rejected'
      : opportunities.includes(role) || career.discoveredFilms.includes(role.id) ? 'Opportunity Discovered' : null;
    if (!actorStatus) return [];
    const production = productionSchedule(role, career.year, career.minute);
    const movieStatus = productionStatus(role, career.year, career.minute);
    return [{ role, cast, actorStatus, production, movieStatus }];
  });
  const selectedMovie = movies.find(movie => movie.role.id === selected);
  const shown = selectedMovie ? [selectedMovie] : movies;
  return <section aria-label="Movies">
    <h2>Movies</h2>
    {!movies.length && <p className="action-note">Discovered films and your casting submissions appear here.</p>}
    {selectedMovie && <button className="text-button" onClick={() => setSelected(null)}>Back to all movies</button>}
    <div className="movie-list">{shown.map(movie => <article className="movie-card" key={movie.role.id}>
      <h3>{movie.role.production}</h3>
      <p>Role <strong>{movie.role.role}</strong></p>
      {movie.role.historical && <p><a href={`https://www.imdb.com/title/${movie.role.historical.imdb}/`}
        target="_blank" rel="noreferrer">Historical rating, credits and artwork on IMDb</a></p>}
      <dl className="movie-status">
        <div><dt>Movie status</dt><dd>{movie.movieStatus}</dd></div>
        <div><dt>Actor status</dt><dd>{movie.actorStatus}</dd></div>
      </dl>
      {selectedMovie && <div className="film-title-card" aria-label={`Playtest title card for ${movie.role.production}`}>
        <strong>{movie.role.production}</strong>
      </div>}
      {selectedMovie ? <ProductionDetails movie={movie} {...props} /> :
        <button className="secondary" onClick={() => setSelected(movie.role.id)}>Open production overview</button>}
    </article>)}</div>
  </section>;
}
