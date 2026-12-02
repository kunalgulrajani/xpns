const mongoose = require('mongoose');
const Budget = require('../models/Budget');
const ApiError = require('../utils/ApiError');
const { getBudgetStatusForPeriod } = require('../utils/budgetHelper');

// GET /api/budgets?month=&year=
exports.getByPeriod = async (req, res, next) => {
  try {
    const now = new Date();
    const month = req.query.month ? parseInt(req.query.month, 10) : now.getMonth() + 1;
    const year = req.query.year ? parseInt(req.query.year, 10) : now.getFullYear();

    const userId = new mongoose.Types.ObjectId(req.user._id);
    const budget = await getBudgetStatusForPeriod(userId, month, year);

    res.json({ success: true, budget });
  } catch (err) {
    next(err);
  }
};

// PUT /api/budgets
exports.upsert = async (req, res, next) => {
  try {
    const now = new Date();
    const month = req.body.month ? parseInt(req.body.month, 10) : now.getMonth() + 1;
    const year = req.body.year ? parseInt(req.body.year, 10) : now.getFullYear();
    const { limit, currency, alertThreshold } = req.body;

    const updateFields = { limit };
    if (currency) updateFields.currency = currency;
    if (alertThreshold !== undefined) updateFields.alertThreshold = alertThreshold;

    await Budget.findOneAndUpdate(
      { user: req.user._id, month, year },
      { $set: updateFields, $setOnInsert: { user: req.user._id, month, year } },
      { upsert: true, new: true, runValidators: true }
    );

    const userId = new mongoose.Types.ObjectId(req.user._id);
    const budget = await getBudgetStatusForPeriod(userId, month, year);

    res.json({ success: true, budget });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/budgets/:id
exports.remove = async (req, res, next) => {
  try {
    const budget = await Budget.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!budget) throw new ApiError(404, 'Budget not found');

    await budget.deleteOne();
    res.json({ success: true, message: 'Budget deleted' });
  } catch (err) {
    next(err);
  }
};
