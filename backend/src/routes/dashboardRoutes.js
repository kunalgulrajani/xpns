const router = require('express').Router();
const { query } = require('express-validator');
const validate = require('../middleware/validate');
const protect = require('../middleware/auth');
const ctrl = require('../controllers/dashboardController');

router.use(protect);

const summaryRules = [
  query('month').optional().isInt({ min: 1, max: 12 }).withMessage('Month must be between 1 and 12'),
  query('year').optional().isInt({ min: 1900, max: 2100 }).withMessage('Year must be valid'),
  query('startDate').optional().isISO8601().withMessage('startDate must be valid ISO 8601'),
  query('endDate').optional().isISO8601().withMessage('endDate must be valid ISO 8601'),
  query('currency').optional().isIn(['INR', 'USD', 'EUR', 'GBP']).withMessage('Currency must be INR, USD, EUR, or GBP'),
];

router.get('/summary', summaryRules, validate, ctrl.getSummary);

module.exports = router;
