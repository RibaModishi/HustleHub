const TAKE_HOME_COLOR = '#315E55';
const TAX_COLOR = '#8E4A5A';
const RING = 2 * Math.PI * 54;

function money(value) {
  return `R ${Number(value || 0).toLocaleString()}`;
}

function share(value, total) {
  if (total <= 0) return 0;
  return Math.round((value / total) * 1000) / 10;
}

export default function TaxChart({ income, compact = false }) {
  const net = Number(income?.netIncome) || 0;
  const estimatedTax = Math.max(0, Number(income?.estimatedTax) || 0);
  const takeHome = Number.isFinite(Number(income?.takeHome)) ? Number(income.takeHome) : 0;
  const chartableHome = Math.max(0, takeHome);
  const total = estimatedTax + chartableHome;
  const taxShare = share(estimatedTax, total);
  const homeShare = share(chartableHome, total);
  const taxDash = total > 0 ? (estimatedTax / total) * RING : 0;
  const homeDash = total > 0 ? (chartableHome / total) * RING : 0;
  const barMax = Math.max(net, chartableHome, estimatedTax, 1);
  const barWidth = (value) => `${Math.max(0, value) / barMax * 100}%`;

  return (
    <figure className={compact ? '' : 'mt-2 mb-6'} aria-label="Estimated tax versus take-home chart">
      <p className="section-label mb-3">TAX ESTIMATE CHART</p>
      <div className="grid gap-6 sm:grid-cols-[160px_1fr] items-start">
        <svg viewBox="0 0 140 140" className="w-40 h-40 mx-auto sm:mx-0" role="img" aria-label={`Take-home ${money(chartableHome)}, estimated tax ${money(estimatedTax)}`}>
          <circle cx="70" cy="70" r="54" fill="none" stroke="#E4ECE6" strokeWidth="14" />
          {total > 0 && (
            <g transform="rotate(-90 70 70)">
              <circle
                cx="70"
                cy="70"
                r="54"
                fill="none"
                stroke={TAKE_HOME_COLOR}
                strokeWidth="14"
                strokeDasharray={`${homeDash} ${RING}`}
                strokeLinecap="butt"
              />
              <circle
                cx="70"
                cy="70"
                r="54"
                fill="none"
                stroke={TAX_COLOR}
                strokeWidth="14"
                strokeDasharray={`${taxDash} ${RING}`}
                strokeDashoffset={-homeDash}
                strokeLinecap="butt"
              />
            </g>
          )}
          <text x="70" y="66" textAnchor="middle" fill="#24312E" fontSize="11" fontFamily="JetBrains Mono, monospace">ESTIMATE</text>
          <text x="70" y="84" textAnchor="middle" fill="#315E55" fontSize="13" fontWeight="600">{homeShare}%</text>
        </svg>
        <ul className="space-y-3 text-sm self-center">
          <li className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: TAKE_HOME_COLOR }} />Take-home</span>
            <span className="font-medium">{money(takeHome)} · {homeShare}%</span>
          </li>
          <li className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: TAX_COLOR }} />Estimated tax</span>
            <span className="font-medium">{money(estimatedTax)} · {taxShare}%</span>
          </li>
        </ul>
      </div>
      {!compact && (
        <div className="mt-6 space-y-3">
          {[
            ['Net income', net, '#C8A45D'],
            ['Take-home', chartableHome, TAKE_HOME_COLOR],
            ['Estimated tax', estimatedTax, TAX_COLOR],
          ].map(([label, value, color]) => (
            <div key={label}>
              <div className="flex justify-between text-xs mb-1" style={{ color: '#69766F' }}>
                <span>{label}</span>
                <span>{money(value)}</span>
              </div>
              <div className="h-2.5 rounded-full" style={{ background: '#E4ECE6' }}>
                <div className="h-2.5 rounded-full" style={{ width: barWidth(value), background: color }} />
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs mt-4" style={{ color: '#69766F' }}>
        {income?.taxDisclaimer || 'Estimate using SARS individual statutory rates. Not tax advice.'}
        {estimatedTax === 0 && net > 0 ? ' Marketplace totals in this demo sit below the under-65 threshold after the primary rebate, so estimated tax is R0.00.' : ''}
      </p>
    </figure>
  );
}
