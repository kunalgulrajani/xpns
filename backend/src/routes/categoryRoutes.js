const router = require('express').Router();
const { body, param } = require('express-validator');
const validate = require('../middleware/validate');
const protect = require('../middleware/auth');
const ctrl = require('../controllers/categoryController');

router.use(protect);

const createRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Category name is required')
    .isLength({ max: 50 })
    .withMessage('Category name cannot exceed 50 characters'),
  body('type').isIn(['income', 'expense']).withMessage('Type must be income or expense'),
];

const idParamRule = [param('id').isMongoId().withMessage('Invalid category ID')];

router.get('/', ctrl.list);
router.post('/', createRules, validate, ctrl.create);
router.delete('/:id', idParamRule, validate, ctrl.remove);

module.exports = router;
