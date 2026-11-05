// Estimate only — not a SARS assessment and not tax advice.
// Method: 2026/2027 (1 Mar 2026 – 28 Feb 2027) individual statutory rates from SARS,
// minus the primary rebate. Marketplace net booking income is treated as if it were
// the freelancer's only taxable income. Deductions, age rebates and other income
// are unknown here, so the figure is an estimate.
const TAX_YEAR = '2026/2027';
const PRIMARY_REBATE = 17820;
const TAX_THRESHOLD_UNDER_65 = 99000;

const BRACKETS = [
  { upTo: 245100, base: 0, rate: 0.18, over: 0 },
  { upTo: 383100, base: 44118, rate: 0.26, over: 245100 },
  { upTo: 530200, base: 79998, rate: 0.31, over: 383100 },
  { upTo: 695800, base: 125599, rate: 0.36, over: 530200 },
  { upTo: 887000, base: 185215, rate: 0.39, over: 695800 },
  { upTo: 1878600, base: 259783, rate: 0.41, over: 887000 },
  { upTo: Infinity, base: 666339, rate: 0.45, over: 1878600 }
];

function roundCents(value) {
  return Math.round(value * 100) / 100;
}

function statutoryTaxOn(taxable) {
  const amount = Math.max(0, taxable);
  const bracket = BRACKETS.find((row) => amount <= row.upTo) || BRACKETS[BRACKETS.length - 1];
  const tax = bracket.base + (amount - bracket.over) * bracket.rate;
  return { statutoryTax: roundCents(tax), marginalRate: bracket.rate };
}

function estimateTax(netIncome) {
  const income = Number(netIncome);
  const net = Number.isFinite(income) ? income : 0;
  const taxable = Math.max(0, net);
  const { statutoryTax, marginalRate } = statutoryTaxOn(taxable);
  const estimatedTax = roundCents(Math.max(0, statutoryTax - PRIMARY_REBATE));

  return {
    taxYear: TAX_YEAR,
    taxRate: marginalRate,
    statutoryTax,
    primaryRebate: PRIMARY_REBATE,
    taxThreshold: TAX_THRESHOLD_UNDER_65,
    estimatedTax,
    takeHome: roundCents(net - estimatedTax),
    disclaimer:
      'Estimate using SARS 2026/2027 individual statutory rates and the primary rebate, treating marketplace net booking income as if it were the only taxable income. Not tax advice.'
  };
}

module.exports = {
  TAX_YEAR,
  PRIMARY_REBATE,
  TAX_THRESHOLD_UNDER_65,
  BRACKETS,
  roundCents,
  statutoryTaxOn,
  estimateTax
};
