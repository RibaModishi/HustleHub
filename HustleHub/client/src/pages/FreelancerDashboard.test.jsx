import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FreelancerDashboard from './FreelancerDashboard';
import { bookingAPI, gigAPI, transactionAPI } from '../services/api';

vi.mock('../services/api', () => ({
  gigAPI: { list: vi.fn() },
  bookingAPI: { list: vi.fn() },
  transactionAPI: { income: vi.fn() },
  toGigView: (gig) => gig,
  toBookingView: (booking) => booking,
}));

describe('FreelancerDashboard income tab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    gigAPI.list.mockResolvedValue([]);
    bookingAPI.list.mockResolvedValue([]);
    transactionAPI.income.mockResolvedValue({
      totalEarned: 120000,
      totalRefunded: 20000,
      netIncome: 100000,
      estimatedTax: 180,
      takeHome: 99820,
      taxRate: 0.18,
      taxYear: '2026/2027',
      taxDisclaimer:
        'Estimate using SARS 2026/2027 individual statutory rates and the primary rebate. Not tax advice.',
      transactionCount: 2,
      transactions: [
        {
          _id: 'transaction-1',
          type: 'payment',
          amount: 120000,
          createdAt: '2026-10-01T12:00:00.000Z',
        },
        {
          _id: 'transaction-2',
          type: 'refund',
          amount: 20000,
          createdAt: '2026-10-02T12:00:00.000Z',
        },
      ],
    });
  });

  it('shows API income and tax values after the freelancer opens Income', async () => {
    const user = userEvent.setup();

    render(
      <FreelancerDashboard
        user={{ id: 'freelancer-1', name: 'Thandi' }}
        onNavigate={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Income' }));

    expect(
      await screen.findByText('INCOME FROM BOOKING TRANSACTIONS'),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Payments: R 120,000 · Refunds: R 20,000'),
    ).toBeInTheDocument();
    expect(screen.getByText('TAX YEAR')).toBeInTheDocument();
    expect(screen.getByText('2026/2027')).toBeInTheDocument();
    expect(screen.getByText('TAX ESTIMATE CHART')).toBeInTheDocument();
    expect(screen.getByText(/Not tax advice/i)).toBeInTheDocument();

    expect(screen.getAllByText('R 100,000').length).toBeGreaterThan(0);
    expect(screen.getAllByText('R 180').length).toBeGreaterThan(0);
    expect(screen.getAllByText('R 99,820').length).toBeGreaterThan(0);
  });
});