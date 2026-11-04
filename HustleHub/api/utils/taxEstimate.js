// Illustrative estimate only — not a SARS schedule and not tax advice.
// The group agreed a transparent flat rate on net booking income (payments minus refunds).
// Negative net income (more refunds than payments) is taxed at 0.
const TAX_RATE = 0.18;

function roundCents(value) {
  return Math.round(value * 100) / 100;
}

function estimateTax(netIncome) {
  const income = Number(netIncome);
  const net = Number.isFinite(income) ? income : 0;
  const taxable = Math.max(0, net);
  const estimatedTax = roundCents(taxable * TAX_RATE);

  return {
    taxRate: TAX_RATE,
    estimatedTax,
    takeHome: roundCents(net - estimatedTax),
    disclaimer:
      'This is an illustrative estimate (18% of net booking income), not tax advice.'
  };
}

module.exports = { TAX_RATE, estimateTax, roundCents };
