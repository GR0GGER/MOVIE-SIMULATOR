import { trainingWeek } from './conditioning.ts';
import { hungerWarning, isTooHungry } from './career-access.ts';
import { awakeMinutes, effectiveActing, isExhausted, type Career } from './career.ts';

const formatSkill = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format;

export function CharacterOverview({ career }: { career: Career }) {
  const { rested, hunger, fitness, weight, muscle, fat, acting } = career.character;
  const exhausted = isExhausted(career);
  const awake = awakeMinutes(career);
  return <>
    <div className="panel-heading"><h2>Character</h2></div>
    <div className="character-grid">
      <section className="stat-card" aria-label="Condition">
        <h3>Condition</h3>
        <p className="action-note">Awake for {Math.floor(awake / 60)}h {awake % 60}m</p>
        {exhausted && <p className="action-note fatigue-alert">Exhausted · Professional meetings unavailable</p>}
        <dl>
          <div className="stat-row">
            <dt>Rested</dt><dd>{Math.round(rested)}%</dd>
            <meter min={0} max={100} value={rested} aria-label="Rested" />
          </div>
          <div className="stat-row">
            <dt>Stamina</dt><dd>{Math.round(career.condition.stamina)}%</dd>
            <meter min={0} max={100} value={career.condition.stamina} aria-label="Stamina" />
          </div>
          <div className="stat-row hunger-row">
            <dt>Hunger</dt><dd>{100 - hunger}% full</dd>
            <meter min={0} max={100} value={100 - hunger} aria-label="Hunger" aria-valuetext={`${100 - hunger}% full`}
              data-level={isTooHungry(career) ? 'locked' : hunger >= hungerWarning ? 'warning' : 'normal'} />
          </div>
          <div className="stat-row">
            <dt>Fitness</dt><dd>{Math.round(fitness)}%</dd>
            <meter min={0} max={100} value={fitness} aria-label="Fitness" />
          </div>
        </dl>
        {isTooHungry(career) ? <p className="action-note fatigue-alert">Too hungry · Professional appointments unavailable</p>
          : hunger >= hungerWarning && <p className="action-note hunger-warning">Eat soon to keep professional appointments available.</p>}
      </section>
      <section className="stat-card" aria-label="Body composition">
        <h3>Body composition</h3>
        <strong className="weight">{formatSkill(weight)} <small>kg</small></strong>
        <dl className="body-stats">
          <div><dt>Muscle</dt><dd>{formatSkill(muscle)} kg · {Math.round(muscle / weight * 100)}%</dd></div>
          <div><dt>Body fat</dt><dd>{formatSkill(fat)} kg · {Math.round(fat / weight * 100)}%</dd></div>
        </dl>
        <p className="action-note">Strength workouts this week · {career.condition.trainingWeek === trainingWeek(career) ? career.condition.sessions : 0} / 3 for muscle maintenance above 30 kg</p>
      </section>
      <section className="stat-card" aria-label="Skills">
        <h3>Skills</h3>
        <dl><div className="stat-row"><dt>Acting</dt><dd>{formatSkill(effectiveActing(career))} / 100{exhausted && ` · Base ${formatSkill(acting)}`}</dd><meter min={0} max={100} value={effectiveActing(career)} aria-label="Acting" /></div></dl>
      </section>
      <section className="stat-card" aria-label="Industry standing">
        <h3>Industry standing</h3>
        <dl>{([['Fame', career.standing.fame], ['Regional recognition', career.standing.regionalRecognition],
          ['Reputation', career.standing.reputation], ['Critical acclaim', career.standing.acclaim],
          ['Commercial appeal', career.standing.appeal], ['Star power', career.standing.starPower],
          ['Industry contacts', career.condition.contacts], ['Fans', career.standing.fans], ['Stress', career.standing.stress]] as const).map(([label, amount]) =>
          <div className="stat-row" key={label}><dt>{label}</dt><dd>{amount}</dd></div>)}</dl>
      </section>
    </div>
  </>;
}
