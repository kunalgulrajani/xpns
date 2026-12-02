const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { jwtSecret } = require('../src/config');
const User = require('../src/models/User');
const Category = require('../src/models/Category');

const setup = async (email = 'budget@test.com') => {
  const user = await User.create({
    name: 'Budget User',
    email,
    password: 'password123',
  });
  const token = jwt.sign({ id: user._id }, jwtSecret, { expiresIn: '1h' });
  const cat = await Category.findOneAndUpdate(
    { name: 'Food', type: 'expense', user: null },
    { name: 'Food', type: 'expense', isDefault: true },
    { upsert: true, new: true }
  );
  return { token, categoryId: cat._id.toString() };
};

describe('Monthly Budgets (/api/budgets & dashboard budgetStatus)', () => {
  it('returns null when no budget exists for the period', async () => {
    const { token } = await setup();
    const res = await request(app)
      .get('/api/budgets?month=6&year=2026')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.budget).toBeNull();
  });

  it('creates and updates a monthly budget via PUT /api/budgets', async () => {
    const { token } = await setup();

    const created = await request(app)
      .put('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ month: 6, year: 2026, limit: 10000, currency: 'INR', alertThreshold: 80 });

    expect(created.status).toBe(200);
    expect(created.body.budget.limit).toBe(10000);
    expect(created.body.budget.status).toBe('under');

    const updated = await request(app)
      .put('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ month: 6, year: 2026, limit: 15000, currency: 'INR', alertThreshold: 75 });

    expect(updated.status).toBe(200);
    expect(updated.body.budget.limit).toBe(15000);
    expect(updated.body.budget.alertThreshold).toBe(75);
  });

  it('rejects non-positive limit or invalid alert threshold', async () => {
    const { token } = await setup();

    const badLimit = await request(app)
      .put('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ month: 6, year: 2026, limit: -500 });
    expect(badLimit.status).toBe(400);

    const badThreshold = await request(app)
      .put('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ month: 6, year: 2026, limit: 5000, alertThreshold: 120 });
    expect(badThreshold.status).toBe(400);
  });

  it('detects warning and overspending states in dashboard summary', async () => {
    const { token, categoryId } = await setup();

    await request(app)
      .put('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ month: 7, year: 2026, limit: 1000, currency: 'INR', alertThreshold: 80 });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amount: 850,
        currency: 'INR',
        category: categoryId,
        date: '2026-07-10T10:00:00.000Z',
      });

    const warnRes = await request(app)
      .get('/api/dashboard/summary?month=7&year=2026')
      .set('Authorization', `Bearer ${token}`);

    expect(warnRes.status).toBe(200);
    expect(warnRes.body.data.budgetStatus.isWarning).toBe(true);
    expect(warnRes.body.data.budgetStatus.isOverspent).toBe(false);
    expect(warnRes.body.data.budgetStatus.percentUsed).toBe(85);

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amount: 300,
        currency: 'INR',
        category: categoryId,
        date: '2026-07-12T10:00:00.000Z',
      });

    const overRes = await request(app)
      .get('/api/dashboard/summary?month=7&year=2026')
      .set('Authorization', `Bearer ${token}`);

    expect(overRes.status).toBe(200);
    expect(overRes.body.data.budgetStatus.isOverspent).toBe(true);
    expect(overRes.body.data.budgetStatus.isWarning).toBe(false);
    expect(overRes.body.data.budgetStatus.overAmount).toBe(150);
    expect(overRes.body.data.budgetStatus.status).toBe('exceeded');
  });

  it('isolates budget deletion across users (404 for another user)', async () => {
    const userA = await setup('ba@test.com');
    const userB = await setup('bb@test.com');

    const created = await request(app)
      .put('/api/budgets')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ month: 8, year: 2026, limit: 2000 });

    const forbiddenDel = await request(app)
      .delete(`/api/budgets/${created.body.budget._id}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(forbiddenDel.status).toBe(404);

    const ownDel = await request(app)
      .delete(`/api/budgets/${created.body.budget._id}`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(ownDel.status).toBe(200);

    const afterDel = await request(app)
      .get('/api/budgets?month=8&year=2026')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(afterDel.body.budget).toBeNull();
  });

  it('rejects malformed budget ID on delete', async () => {
    const { token } = await setup();
    const res = await request(app)
      .delete('/api/budgets/not-an-id')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});
