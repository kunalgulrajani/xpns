const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');

/**
 * Compute monthly budget status and overspending alerts for a user/month/year.
 * Returns null if no budget is configured for that period.
 */
const getBudgetStatusForPeriod = async (userId, month, year) => {
  const budget = await Budget.findOne({ user: userId, month, year });
  if (!budget) return null;

  const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

  const agg = await Transaction.aggregate([
    {
      $match: {
        user: userId,
        type: 'expense',
        date: { $gte: startDate, $lte: endDate },
        currency: budget.currency,
      },
    },
    {
      $group: {
        _id: null,
        totalSpent: { $sum: '$amount' },
      },
    },
  ]);

  const spent = agg.length > 0 ? agg[0].totalSpent : 0;
  const remaining = Number((budget.limit - spent).toFixed(2));
  const percentUsed =
    budget.limit > 0 ? Number(((spent / budget.limit) * 100).toFixed(1)) : 0;
  const isOverspent = spent > budget.limit;
  const isWarning = !isOverspent && percentUsed >= budget.alertThreshold;

  return {
    _id: budget._id,
    month: budget.month,
    year: budget.year,
    limit: budget.limit,
    currency: budget.currency,
    alertThreshold: budget.alertThreshold,
    spent,
    remaining,
    overAmount: isOverspent ? Number((spent - budget.limit).toFixed(2)) : 0,
    percentUsed,
    isWarning,
    isOverspent,
    status: isOverspent ? 'exceeded' : isWarning ? 'warning' : 'under',
  };
};

module.exports = { getBudgetStatusForPeriod };
