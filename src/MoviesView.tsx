import { dated, getInvitation, responseFor, scheduleMovieCallback, signMovieContract, type Career } from './career.ts';
import { roles } from './career-data.ts';
import { actorSchedule, isMovie, movieReviewStatus, productionSchedule } from './movie-production.ts';
import { day, gameDate } from './game-calendar.ts';
import { money } from './simulation.ts';

type Props = {
  career: Career;
  update: (action: (career: Career) => Career) => void;
  openCalendar: () => void;
};

export function MoviesView({ career, update, openCalendar }: Props) {
  const movies = roles.flatMap(role => {
    if (!isMovie(role)) return [];
    const cast = career.movieCast.find(entry => entry.role === role.id);
    const application = career.applications.find(entry => entry.role === role.id);
    const auditionScheduled = career.appointment?.role === role.id;
    const invitation = application && getInvitation(career, application);
    const applicant = application && (responseFor(career, application) === 'pending' || invitation);
    const legacyCredit = career.creditsEarned.some(credit => credit.role === role.id);
    const actorStatus = cast ? movieReviewStatus(career, role, cast)
      : legacyCredit ? 'Obligations Completed'
      : auditionScheduled ? 'Audition Scheduled'
      : applicant ? 'Application Submitted' : null;
    if (!actorStatus) return [];
    const production = productionSchedule(role, career.year);
    const movieStatus = [...production].reverse().find(stage => stage.minute <= career.minute)?.status ?? production[0].status;
    const actorNext = cast?.contract && actorSchedule(role, career.year, cast.contract.signedAt)
      .find(stage => stage.minute > career.minute);
    return [{ role, cast, actorStatus, production, movieStatus, actorNext, auditionScheduled, invitation }];
  });
  const busy = !!(career.activity || career.journey);

  return <section aria-label="Movies">
    <h2>Movies</h2>
    {!movies.length && <p className="action-note">Movie roles appear here after you apply or book an audition.</p>}
    <div className="movie-list">{movies.map(({ role, cast, actorStatus, production, movieStatus, actorNext, auditionScheduled, invitation }) => (
      <article className="movie-card" key={role.id}>
        <h3>{role.production}</h3>
        <p>Role <strong>{role.role}</strong></p>
        {role.historical && <p><a href={`https://www.imdb.com/title/${role.historical.imdb}/mediaindex/`}
          target="_blank" rel="noreferrer">View posters and photos on IMDb</a></p>}
        <dl className="movie-status">
          <div><dt>Movie status</dt><dd>{movieStatus}</dd></div>
          <div><dt>Actor status</dt><dd>{actorStatus}</dd></div>
        </dl>
        {actorNext && <p className="action-note">Next for you · {actorNext.status} · {dated(career.year, actorNext.minute)}</p>}
        {actorStatus === 'Under Consideration' && cast && <p className="action-note">Casting reply · {dated(career.year, cast.reviewedAt)}</p>}
        {actorStatus === 'Offer Received' && <p className="action-note">Sign before filming begins {dated(career.year, production[3].minute)}. Payment is due at wrap.</p>}
        {cast?.contract && <p className="action-note">Contract · {money(cast.contract.pay.gross)} gross</p>}
        {actorStatus === 'Offer Received' && <button className="primary" disabled={busy}
          onClick={() => update(c => signMovieContract(c, role))}>Sign acting contract</button>}
        {actorStatus === 'Callback / Screen Test' && !auditionScheduled && <button className="primary"
          disabled={busy || !!career.appointment || (Math.floor(career.minute / day) + 1) * day + 11 * 60 >= production[3].minute}
          onClick={() => update(c => scheduleMovieCallback(c, role))}>Schedule screen test</button>}
        {(auditionScheduled || invitation) && <button className="secondary" onClick={openCalendar}>View in Calendar</button>}
        <details>
          <summary>Production schedule</summary>
          <ol>{production.map(stage => <li key={stage.status} aria-current={stage.status === movieStatus ? 'step' : undefined}>
            <span>{stage.status}</span><time dateTime={gameDate(career.year, stage.minute).toISOString().slice(0, 10)}>{dated(career.year, stage.minute)}</time>
          </li>)}</ol>
        </details>
      </article>
    ))}</div>
  </section>;
}
