const router = require('express').Router();
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const protect = require('../middleware/auth');
const ctrl = require('../controllers/budgetController');

router.use(protect);

const periodQueryRules = [
  query('month').optional().isInt({ min: 1, max: 12 }).withMessage('Month must be between 1 and 12'),
  query('year').optional().isInt({ min: 1900, max: 2100 }).withMessage('Year must be valid'),
];

const upsertRules = [
  body('month').optional().isInt({ min: 1, max: 12 }).withMessage('Month must be between 1 and 12'),
  body('year').optional().isInt({ min: 1900, max: 2100 }).withMessage('Year must be valid'),
  body('limit').isFloat({ gt: 0 }).withMessage('Budget limit must be a positive number'),
  body('currency').optional().isIn(['INR', 'USD', 'EUR', 'GBP']).withMessage('Currency must be INR, USD, EUR, or GBP'),
  body('alertThreshold').optional().isFloat({ min: 1, max: 100 }).withMessage('Alert threshold must be between 1 and 100'),
];

const idParamRule = [param('id').isMongoId().withMessage('Invalid budget ID')];

router.get('/', periodQueryRules, validate, ctrl.getByPeriod);
router.put('/', upsertRules, validate, ctrl.upsert);
router.delete('/:id', idParamRule, validate, ctrl.remove);

module.exports = router;
