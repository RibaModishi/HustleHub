const Transaction = require('../models/Transaction');
const { ownershipFilter } = require('../utils/ownership');
const { estimateTax } = require('../utils/taxEstimate');
const { logEvent } = require('../utils/logger');

const getMyTransactions = async (req, res) => {
  // Only transactions the caller is part of, so nobody can see other users' payments.
  const transactions = await Transaction.find(ownershipFilter(req.user.id, ['client', 'freelancer'])).sort({ createdAt: -1 });

  logEvent('transactions.listed', { userId: req.user.id, count: transactions.length });
  res.status(200).json(transactions);
};

const getMyIncome = async (req, res) => {
  const transactions = await Transaction.find(ownershipFilter(req.user.id, ['freelancer'])).sort({ createdAt: -1 });

  let totalEarned = 0;
  let totalRefunded = 0;
  for (const t of transactions) {
    if (t.type === 'payment') totalEarned += t.amount;
    else if (t.type === 'refund') totalRefunded += t.amount;
  }

  const netIncome = totalEarned - totalRefunded;
  const tax = estimateTax(netIncome);

  logEvent('income.viewed', { userId: req.user.id, netIncome, estimatedTax: tax.estimatedTax });

  res.status(200).json({
    totalEarned,
    totalRefunded,
    netIncome,
    estimatedTax: tax.estimatedTax,
    takeHome: tax.takeHome,
    taxRate: tax.taxRate,
    taxYear: tax.taxYear,
    statutoryTax: tax.statutoryTax,
    primaryRebate: tax.primaryRebate,
    taxThreshold: tax.taxThreshold,
    taxDisclaimer: tax.disclaimer,
    transactionCount: transactions.length,
    transactions
  });
};

module.exports = { getMyTransactions, getMyIncome };
