import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TaxChart from './TaxChart';

describe('TaxChart', () => {
  it('charts take-home against estimated tax', () => {
    render(
      <TaxChart
        income={{
          netIncome: 100000,
          estimatedTax: 180,
          takeHome: 99820,
          taxYear: '2026/2027',
          taxDisclaimer: 'Estimate using SARS 2026/2027 individual statutory rates. Not tax advice.',
        }}
      />
    );

    expect(screen.getByText('TAX ESTIMATE CHART')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /take-home.*estimated tax/i })).toBeInTheDocument();
    expect(screen.getByText(/Not tax advice/i)).toBeInTheDocument();
    expect(screen.getByText('Net income')).toBeInTheDocument();
    expect(screen.getAllByText('Estimated tax').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Take-home').length).toBeGreaterThan(0);
  });

  it('still renders an estimate chart when tax is zero after the rebate', () => {
    render(
      <TaxChart
        income={{
          netIncome: 1500,
          estimatedTax: 0,
          takeHome: 1500,
          taxDisclaimer: 'Estimate using SARS individual statutory rates. Not tax advice.',
        }}
      />
    );

    expect(screen.getByText(/estimated tax is R0.00/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /estimated tax/i })).toBeInTheDocument();
  });
});
