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
        <dl>{([['Rested', rested], ['Hunger', hunger], ['Fitness', fitness]] as const).map(([label, amount]) =>
          <div className="stat-row" key={label}>
            <dt>{label}</dt><dd>{amount}%</dd>
            <meter min={0} max={100} value={amount} aria-label={label} />
          </div>)}</dl>
      </section>
      <section className="stat-card" aria-label="Body composition">
        <h3>Body composition</h3>
        <strong className="weight">{weight} <small>kg</small></strong>
        <dl className="body-stats">
          <div><dt>Muscle</dt><dd>{muscle} kg · {Math.round(muscle / weight * 100)}%</dd></div>
          <div><dt>Body fat</dt><dd>{fat} kg · {Math.round(fat / weight * 100)}%</dd></div>
        </dl>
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
          ['Fans', career.standing.fans], ['Stress', career.standing.stress]] as const).map(([label, amount]) =>
          <div className="stat-row" key={label}><dt>{label}</dt><dd>{amount}</dd></div>)}</dl>
      </section>
    </div>
  </>;
}
