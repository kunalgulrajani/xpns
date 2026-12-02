const Transaction = require('../models/Transaction');
const Category = require('../models/Category');
const ApiError = require('../utils/ApiError');

/**
 * Ensure the category exists, is accessible to the user (default or owned),
 * and matches the transaction type.
 */
const verifyAccessibleCategory = async (categoryId, userId, type) => {
  const category = await Category.findById(categoryId);
  if (!category) {
    throw new ApiError(400, 'Selected category does not exist');
  }
  const isOwner = category.user && String(category.user) === String(userId);
  if (!category.isDefault && !isOwner) {
    throw new ApiError(400, 'Selected category is not accessible');
  }
  if (category.type !== type) {
    throw new ApiError(
      400,
      `Category "${category.name}" is for ${category.type}, not ${type}`
    );
  }
  return category;
};

const parseEndDate = (raw) => {
  const d = new Date(raw);
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(raw).trim())) {
    d.setUTCHours(23, 59, 59, 999);
  }
  return d;
};

// GET /api/transactions
exports.list = async (req, res, next) => {
  try {
    const filter = { user: req.user._id };

    if (req.query.type) filter.type = req.query.type;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.startDate || req.query.endDate) {
      filter.date = {};
      if (req.query.startDate) filter.date.$gte = new Date(req.query.startDate);
      if (req.query.endDate) filter.date.$lte = parseEndDate(req.query.endDate);
      if (filter.date.$gte && filter.date.$lte && filter.date.$gte > filter.date.$lte) {
        throw new ApiError(400, 'startDate must be before or equal to endDate');
      }
    }

    const transactions = await Transaction.find(filter)
      .populate('category', 'name type')
      .sort('-date');

    res.json({ success: true, count: transactions.length, transactions });
  } catch (err) {
    next(err);
  }
};

// POST /api/transactions
exports.create = async (req, res, next) => {
  try {
    const { type, amount, category, date, note, currency } = req.body;
    await verifyAccessibleCategory(category, req.user._id, type);

    const transaction = await Transaction.create({
      user: req.user._id,
      type,
      amount,
      category,
      date: date || Date.now(),
      note,
      ...(currency && { currency }),
    });
    await transaction.populate('category', 'name type');

    res.status(201).json({ success: true, transaction });
  } catch (err) {
    next(err);
  }
};

// GET /api/transactions/:id
exports.getOne = async (req, res, next) => {
  try {
    const txn = await Transaction.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).populate('category', 'name type');
    if (!txn) throw new ApiError(404, 'Transaction not found');
    res.json({ success: true, transaction: txn });
  } catch (err) {
    next(err);
  }
};

// PUT /api/transactions/:id
exports.update = async (req, res, next) => {
  try {
    const txn = await Transaction.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!txn) throw new ApiError(404, 'Transaction not found');

    const effectiveType = req.body.type !== undefined ? req.body.type : txn.type;
    const effectiveCategory =
      req.body.category !== undefined ? req.body.category : txn.category;
    await verifyAccessibleCategory(effectiveCategory, req.user._id, effectiveType);

    const allowed = ['type', 'amount', 'category', 'date', 'note', 'currency'];
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) txn[field] = req.body[field];
    });
    await txn.save();
    await txn.populate('category', 'name type');

    res.json({ success: true, transaction: txn });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/transactions/:id
exports.remove = async (req, res, next) => {
  try {
    const txn = await Transaction.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!txn) throw new ApiError(404, 'Transaction not found');

    await txn.deleteOne();
    res.json({ success: true, message: 'Transaction deleted' });
  } catch (err) {
    next(err);
  }
};
