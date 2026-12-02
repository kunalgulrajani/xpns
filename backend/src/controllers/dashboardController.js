const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const ApiError = require('../utils/ApiError');
const { getBudgetStatusForPeriod } = require('../utils/budgetHelper');

// GET /api/dashboard/summary
exports.getSummary = async (req, res, next) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.user._id);

    let startDate;
    let endDate;
    let budgetMonth = null;
    let budgetYear = null;

    if (req.query.startDate && req.query.endDate) {
      startDate = new Date(req.query.startDate);
      endDate = new Date(req.query.endDate);
      if (startDate > endDate) {
        throw new ApiError(400, 'startDate must be before or equal to endDate');
      }
    } else {
      const now = new Date();
      budgetYear = req.query.year ? parseInt(req.query.year, 10) : now.getFullYear();
      budgetMonth = req.query.month ? parseInt(req.query.month, 10) : now.getMonth() + 1;

      startDate = new Date(Date.UTC(budgetYear, budgetMonth - 1, 1, 0, 0, 0, 0));
      endDate = new Date(Date.UTC(budgetYear, budgetMonth, 0, 23, 59, 59, 999));
    }

    const baseMatch = {
      user: userId,
      date: { $gte: startDate, $lte: endDate },
    };

    const currencyAgg = await Transaction.aggregate([
      { $match: baseMatch },
      {
        $group: {
          _id: {
            currency: { $ifNull: ['$currency', 'INR'] },
            type: '$type',
          },
          total: { $sum: '$amount' },
        },
      },
    ]);

    const currencyMap = {};
    currencyAgg.forEach((item) => {
      const curr = item._id.currency;
      if (!currencyMap[curr]) {
        currencyMap[curr] = { currency: curr, totalIncome: 0, totalExpense: 0, balance: 0 };
      }
      if (item._id.type === 'income') currencyMap[curr].totalIncome = item.total;
      if (item._id.type === 'expense') currencyMap[curr].totalExpense = item.total;
    });

    const currencyBreakdown = Object.values(currencyMap).map((entry) => ({
      ...entry,
      balance: entry.totalIncome - entry.totalExpense,
    }));
    const currencies = currencyBreakdown.map((c) => c.currency);
    const hasMixedCurrencies = currencies.length > 1;

    const activeMatch = req.query.currency
      ? { ...baseMatch, currency: req.query.currency }
      : baseMatch;

    const totals = await Transaction.aggregate([
      { $match: activeMatch },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
        },
      },
    ]);

    let totalIncome = 0;
    let totalExpense = 0;

    totals.forEach((item) => {
      if (item._id === 'income') totalIncome = item.total;
      if (item._id === 'expense') totalExpense = item.total;
    });

    const balance = totalIncome - totalExpense;

    const categoryBreakdown = await Transaction.aggregate([
      {
        $match: {
          ...activeMatch,
          type: 'expense',
        },
      },
      {
        $group: {
          _id: '$category',
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: 'categories',
          localField: '_id',
          foreignField: '_id',
          as: 'categoryDetails',
        },
      },
      {
        $unwind: {
          path: '$categoryDetails',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          _id: 0,
          categoryId: '$_id',
          categoryName: { $ifNull: ['$categoryDetails.name', 'Uncategorized'] },
          amount: '$totalAmount',
          count: '$count',
        },
      },
      {
        $sort: { amount: -1 },
      },
    ]);

    const categoryExpenses = categoryBreakdown.map((item) => ({
      ...item,
      percentage:
        totalExpense > 0
          ? Number(((item.amount / totalExpense) * 100).toFixed(1))
          : 0,
    }));

    const recentFilter = req.query.currency
      ? { user: userId, currency: req.query.currency }
      : { user: userId };

    const [recentTransactions, budgetStatus] = await Promise.all([
      Transaction.find(recentFilter)
        .populate('category', 'name type')
        .sort({ date: -1 })
        .limit(5),
      budgetMonth && budgetYear
        ? getBudgetStatusForPeriod(userId, budgetMonth, budgetYear)
        : Promise.resolve(null),
    ]);

    res.json({
      success: true,
      data: {
        period: {
          startDate,
          endDate,
        },
        activeCurrency: req.query.currency || null,
        hasMixedCurrencies,
        currencies,
        currencyBreakdown,
        totalIncome,
        totalExpense,
        balance,
        categoryExpenses,
        recentTransactions,
        budgetStatus,
      },
    });
  } catch (err) {
    next(err);
  }
};
