import type { Career } from './career.ts';

export function CharacterOverview({ character }: { character: Career['character'] }) {
  const { rested, hunger, fitness, weight, muscle, fat, acting } = character;
  return <>
    <div className="panel-heading"><h2>Character</h2></div>
    <div className="character-grid">
      <section className="stat-card" aria-label="Condition">
        <h3>Condition</h3>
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
        <dl><div className="stat-row"><dt>Acting</dt><dd>{acting} / 100</dd><meter min={0} max={100} value={acting} aria-label="Acting" /></div></dl>
      </section>
    </div>
  </>;
}
