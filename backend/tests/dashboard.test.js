const request = require('supertest');
const app = require('../src/app');
const Category = require('../src/models/Category');

const registerUser = async (email = 'dash@test.com') => {
  const reg = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Dash User', email, password: 'password123' });
  return reg.body.token;
};

const getCategory = async (name, type) => {
  return Category.findOneAndUpdate(
    { name, type, user: null },
    { name, type, isDefault: true },
    { upsert: true, new: true }
  );
};

describe('GET /api/dashboard/summary', () => {
  it('should return 401 if unauthenticated', async () => {
    const res = await request(app).get('/api/dashboard/summary');
    expect(res.status).toBe(401);
  });

  it('should return zeroes and empty list when user has no transactions', async () => {
    const token = await registerUser('empty@test.com');
    const res = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalIncome).toBe(0);
    expect(res.body.data.totalExpense).toBe(0);
    expect(res.body.data.balance).toBe(0);
    expect(res.body.data.categoryExpenses).toEqual([]);
    expect(res.body.data.hasMixedCurrencies).toBe(false);
  });

  it('should correctly calculate income, expense, balance, and category breakdown', async () => {
    const token = await registerUser('calc@test.com');
    const foodCat = await getCategory('Food', 'expense');
    const rentCat = await getCategory('Rent', 'expense');
    const salaryCat = await getCategory('Salary', 'income');

    const now = new Date();
    const currentMonthDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 15));

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'income',
        amount: 5000,
        category: salaryCat._id.toString(),
        date: currentMonthDate.toISOString(),
      });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amount: 200,
        category: foodCat._id.toString(),
        date: currentMonthDate.toISOString(),
      });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amount: 300,
        category: foodCat._id.toString(),
        date: currentMonthDate.toISOString(),
      });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amount: 1500,
        category: rentCat._id.toString(),
        date: currentMonthDate.toISOString(),
      });

    const res = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    const { totalIncome, totalExpense, balance, categoryExpenses, recentTransactions } =
      res.body.data;

    expect(totalIncome).toBe(5000);
    expect(totalExpense).toBe(2000);
    expect(balance).toBe(3000);

    expect(categoryExpenses.length).toBe(2);
    expect(categoryExpenses[0].categoryName).toBe('Rent');
    expect(categoryExpenses[0].amount).toBe(1500);
    expect(categoryExpenses[0].percentage).toBe(75);
    expect(categoryExpenses[0].count).toBe(1);

    expect(categoryExpenses[1].categoryName).toBe('Food');
    expect(categoryExpenses[1].amount).toBe(500);
    expect(categoryExpenses[1].percentage).toBe(25);
    expect(categoryExpenses[1].count).toBe(2);

    expect(recentTransactions.length).toBe(4);
  });

  it('should filter summary by specified month and year query parameters', async () => {
    const token = await registerUser('monthfilter@test.com');
    const foodCat = await getCategory('Food', 'expense');

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amount: 120,
        category: foodCat._id.toString(),
        date: '2025-01-15T12:00:00.000Z',
      });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amount: 350,
        category: foodCat._id.toString(),
        date: '2025-02-15T12:00:00.000Z',
      });

    const resJan = await request(app)
      .get('/api/dashboard/summary?month=1&year=2025')
      .set('Authorization', `Bearer ${token}`);

    expect(resJan.status).toBe(200);
    expect(resJan.body.data.totalExpense).toBe(120);

    const resFeb = await request(app)
      .get('/api/dashboard/summary?month=2&year=2025')
      .set('Authorization', `Bearer ${token}`);

    expect(resFeb.status).toBe(200);
    expect(resFeb.body.data.totalExpense).toBe(350);
  });

  it('should isolate user transactions in dashboard aggregation', async () => {
    const userAToken = await registerUser('usera_dash@test.com');
    const userBToken = await registerUser('userb_dash@test.com');
    const salaryCat = await getCategory('Salary', 'income');

    const now = new Date();
    const currentMonthDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 10));

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'income',
        amount: 10000,
        category: salaryCat._id.toString(),
        date: currentMonthDate.toISOString(),
      });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({
        type: 'income',
        amount: 2000,
        category: salaryCat._id.toString(),
        date: currentMonthDate.toISOString(),
      });

    const resA = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(resA.body.data.totalIncome).toBe(10000);

    const resB = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${userBToken}`);
    expect(resB.body.data.totalIncome).toBe(2000);
  });

  it('should report per-currency breakdown and filter by currency when mixed currencies exist', async () => {
    const token = await registerUser('mixed@test.com');
    const foodCat = await getCategory('Food', 'expense');
    const salaryCat = await getCategory('Salary', 'income');

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'income',
        amount: 1000,
        currency: 'USD',
        category: salaryCat._id.toString(),
        date: '2026-05-10T10:00:00.000Z',
      });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amount: 500,
        currency: 'INR',
        category: foodCat._id.toString(),
        date: '2026-05-12T10:00:00.000Z',
      });

    const resAll = await request(app)
      .get('/api/dashboard/summary?month=5&year=2026')
      .set('Authorization', `Bearer ${token}`);

    expect(resAll.status).toBe(200);
    expect(resAll.body.data.hasMixedCurrencies).toBe(true);
    expect(resAll.body.data.currencies).toEqual(expect.arrayContaining(['USD', 'INR']));
    expect(resAll.body.data.currencyBreakdown.length).toBe(2);

    const resUsd = await request(app)
      .get('/api/dashboard/summary?month=5&year=2026&currency=USD')
      .set('Authorization', `Bearer ${token}`);

    expect(resUsd.status).toBe(200);
    expect(resUsd.body.data.activeCurrency).toBe('USD');
    expect(resUsd.body.data.totalIncome).toBe(1000);
    expect(resUsd.body.data.totalExpense).toBe(0);
  });

  it('tracks budget spent only in the budget currency when mixed currencies exist', async () => {
    const token = await registerUser('mixedbudget@test.com');
    const foodCat = await getCategory('Food', 'expense');

    await request(app)
      .put('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ month: 9, year: 2026, limit: 1000, currency: 'INR', alertThreshold: 80 });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amount: 600,
        currency: 'INR',
        category: foodCat._id.toString(),
        date: '2026-09-10T10:00:00.000Z',
      });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amount: 900,
        currency: 'USD',
        category: foodCat._id.toString(),
        date: '2026-09-12T10:00:00.000Z',
      });

    const res = await request(app)
      .get('/api/dashboard/summary?month=9&year=2026')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.hasMixedCurrencies).toBe(true);
    expect(res.body.data.budgetStatus.currency).toBe('INR');
    expect(res.body.data.budgetStatus.spent).toBe(600);
    expect(res.body.data.budgetStatus.isOverspent).toBe(false);
  });
});
