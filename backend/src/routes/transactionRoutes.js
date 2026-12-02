const router = require('express').Router();
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const protect = require('../middleware/auth');
const ctrl = require('../controllers/transactionController');

router.use(protect);

const idParamRule = [param('id').isMongoId().withMessage('Invalid transaction ID')];

const listRules = [
  query('type').optional().isIn(['income', 'expense']).withMessage('Type must be income or expense'),
  query('category').optional().isMongoId().withMessage('Invalid category ID'),
  query('startDate').optional().isISO8601().withMessage('startDate must be valid ISO 8601'),
  query('endDate').optional().isISO8601().withMessage('endDate must be valid ISO 8601'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
];

const txnRules = [
  body('type').isIn(['income', 'expense']).withMessage('Type must be income or expense'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be a positive number'),
  body('category').isMongoId().withMessage('Valid category ID is required'),
  body('date').optional().isISO8601().withMessage('Date must be valid ISO 8601'),
  body('note').optional().isString().isLength({ max: 500 }),
  body('currency').optional().isIn(['INR', 'USD', 'EUR', 'GBP']).withMessage('Currency must be INR, USD, EUR, or GBP'),
];

router.get('/', listRules, validate, ctrl.list);
router.get('/export', listRules, validate, ctrl.exportCsv);
router.post('/', txnRules, validate, ctrl.create);
router.get('/:id', idParamRule, validate, ctrl.getOne);
router.put('/:id', idParamRule, txnRules, validate, ctrl.update);
router.delete('/:id', idParamRule, validate, ctrl.remove);

module.exports = router;
