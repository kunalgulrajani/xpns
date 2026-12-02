const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { jwtSecret } = require('../src/config');
const User = require('../src/models/User');
const Category = require('../src/models/Category');

const setup = async (email = 'txn@test.com') => {
  const user = await User.create({
    name: 'Txn User',
    email,
    password: 'password123',
  });
  const token = jwt.sign({ id: user._id }, jwtSecret, { expiresIn: '1h' });

  const cat = await Category.findOneAndUpdate(
    { name: 'Food', type: 'expense', user: null },
    { name: 'Food', type: 'expense', isDefault: true },
    { upsert: true, new: true }
  );
  const incomeCat = await Category.findOneAndUpdate(
    { name: 'Salary', type: 'income', user: null },
    { name: 'Salary', type: 'income', isDefault: true },
    { upsert: true, new: true }
  );

  return { token, categoryId: cat._id.toString(), incomeCatId: incomeCat._id.toString() };
};

describe('POST /api/transactions', () => {
  it('should create a transaction', async () => {
    const { token, categoryId } = await setup();
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amount: 25.5, category: categoryId, note: 'Lunch' });

    expect(res.status).toBe(201);
    expect(res.body.transaction.amount).toBe(25.5);
    expect(res.body.transaction.type).toBe('expense');
  });

  it('should reject negative amount', async () => {
    const { token, categoryId } = await setup();
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amount: -10, category: categoryId });
    expect(res.status).toBe(400);
  });

  it('should reject missing type', async () => {
    const { token, categoryId } = await setup();
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 10, category: categoryId });
    expect(res.status).toBe(400);
  });

  it('should reject invalid category id', async () => {
    const { token } = await setup();
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amount: 10, category: 'not-an-id' });
    expect(res.status).toBe(400);
  });

  it('should reject non-existent category id', async () => {
    const { token } = await setup();
    const missingId = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amount: 10, category: missingId });
    expect(res.status).toBe(400);
  });

  it('should reject another user custom category', async () => {
    const userA = await setup('catowner@test.com');
    const userB = await setup('catother@test.com');

    const catRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ name: 'Private Cat', type: 'expense' });

    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ type: 'expense', amount: 25, category: catRes.body.category._id });
    expect(res.status).toBe(400);
  });

  it('should reject category whose type does not match transaction type', async () => {
    const { token, incomeCatId } = await setup();
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amount: 50, category: incomeCatId });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/transactions', () => {
  it('should list user transactions', async () => {
    const { token, categoryId } = await setup();
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amount: 10, category: categoryId });

    const res = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(1);
  });

  it('should filter by type', async () => {
    const { token, categoryId, incomeCatId } = await setup();
    await request(app).post('/api/transactions').set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amount: 10, category: categoryId });
    await request(app).post('/api/transactions').set('Authorization', `Bearer ${token}`)
      .send({ type: 'income', amount: 100, category: incomeCatId });

    const res = await request(app)
      .get('/api/transactions?type=income')
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.count).toBe(1);
    expect(res.body.transactions[0].type).toBe('income');
  });

  it('should filter by date range including transactions on endDate', async () => {
    const { token, categoryId } = await setup();
    await request(app).post('/api/transactions').set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amount: 50, category: categoryId, date: '2025-01-15' });
    await request(app).post('/api/transactions').set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amount: 30, category: categoryId, date: '2025-03-31T15:30:00.000Z' });

    const res = await request(app)
      .get('/api/transactions?startDate=2025-03-01&endDate=2025-03-31')
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.count).toBe(1);
    expect(res.body.transactions[0].amount).toBe(30);
  });

  it('should reject reversed date range', async () => {
    const { token } = await setup();
    const res = await request(app)
      .get('/api/transactions?startDate=2025-04-01&endDate=2025-03-01')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

describe('PUT /api/transactions/:id', () => {
  it('should update a transaction', async () => {
    const { token, categoryId } = await setup();
    const created = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amount: 20, category: categoryId });

    const res = await request(app)
      .put(`/api/transactions/${created.body.transaction._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amount: 35, category: categoryId, note: 'Updated' });
    expect(res.status).toBe(200);
    expect(res.body.transaction.amount).toBe(35);
    expect(res.body.transaction.note).toBe('Updated');
  });

  it('should reject update with invalid category', async () => {
    const { token, categoryId } = await setup();
    const created = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amount: 20, category: categoryId });

    const fakeCat = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .put(`/api/transactions/${created.body.transaction._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amount: 35, category: fakeCat });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/transactions/:id', () => {
  it('should delete a transaction', async () => {
    const { token, categoryId } = await setup();
    const created = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amount: 10, category: categoryId });

    const res = await request(app)
      .delete(`/api/transactions/${created.body.transaction._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);

    const list = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${token}`);
    expect(list.body.count).toBe(0);
  });

  it('should return 404 for non-existent transaction', async () => {
    const { token } = await setup();
    const fakeId = new mongoose.Types.ObjectId();
    const res = await request(app)
      .delete(`/api/transactions/${fakeId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('should return 400 for malformed transaction id', async () => {
    const { token } = await setup();
    const res = await request(app)
      .delete('/api/transactions/not-a-valid-id')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

describe('User isolation', () => {
  it('user A cannot read user B transaction (treated as 404 not found)', async () => {
    const userA = await setup('a@test.com');
    const userB = await setup('b@test.com');

    const created = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ type: 'expense', amount: 99, category: userA.categoryId });

    const res = await request(app)
      .get(`/api/transactions/${created.body.transaction._id}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(res.status).toBe(404);
  });

  it('user A cannot delete user B transaction (treated as 404 not found)', async () => {
    const userA = await setup('a2@test.com');
    const userB = await setup('b2@test.com');

    const created = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ type: 'expense', amount: 50, category: userA.categoryId });

    const res = await request(app)
      .delete(`/api/transactions/${created.body.transaction._id}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(res.status).toBe(404);
  });

  it('user A cannot update user B transaction (treated as 404 not found)', async () => {
    const userA = await setup('a3@test.com');
    const userB = await setup('b3@test.com');

    const created = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ type: 'expense', amount: 50, category: userA.categoryId });

    const res = await request(app)
      .put(`/api/transactions/${created.body.transaction._id}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ type: 'expense', amount: 999, category: userB.categoryId });
    expect(res.status).toBe(404);
  });

  it('user B list should not include user A transactions', async () => {
    const userA = await setup('a4@test.com');
    const userB = await setup('b4@test.com');

    await request(app).post('/api/transactions').set('Authorization', `Bearer ${userA.token}`)
      .send({ type: 'expense', amount: 10, category: userA.categoryId });

    const res = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${userB.token}`);
    expect(res.body.count).toBe(0);
  });
});


describe('Pagination and CSV Export', () => {
  it('paginates transactions with page and limit query parameters', async () => {
    const { token, categoryId } = await setup('page@test.com');

    for (let i = 1; i <= 7; i++) {
      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({
          type: 'expense',
          amount: i * 10,
          category: categoryId,
          date: `2026-04-0${i}T10:00:00.000Z`,
          note: `Entry ${i}`,
        });
    }

    const page1 = await request(app)
      .get('/api/transactions?page=1&limit=3')
      .set('Authorization', `Bearer ${token}`);
    expect(page1.status).toBe(200);
    expect(page1.body.count).toBe(3);
    expect(page1.body.pagination).toEqual({
      total: 7,
      page: 1,
      limit: 3,
      totalPages: 3,
    });

    const page3 = await request(app)
      .get('/api/transactions?page=3&limit=3')
      .set('Authorization', `Bearer ${token}`);
    expect(page3.status).toBe(200);
    expect(page3.body.count).toBe(1);
    expect(page3.body.transactions[0].note).toBe('Entry 1');
  });

  it('rejects invalid page or limit parameters', async () => {
    const { token } = await setup('badpage@test.com');
    const res = await request(app)
      .get('/api/transactions?page=0&limit=500')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('exports filtered transactions as CSV with safe escaping', async () => {
    const { token, categoryId, incomeCatId } = await setup('csv@test.com');

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amount: 42.5,
        category: categoryId,
        date: '2026-05-10T10:00:00.000Z',
        note: 'Lunch, "Team" =SUM(A1)',
      });
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'income',
        amount: 1000,
        category: incomeCatId,
        date: '2026-05-11T10:00:00.000Z',
        note: '=CMD()',
      });

    const res = await request(app)
      .get('/api/transactions/export?type=expense')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toContain('xpns-transactions.csv');
    expect(res.text).toContain('Date,Type,Category,Amount,Currency,Note');
    expect(res.text).toContain('2026-05-10,expense,Food,42.50,INR,"Lunch, ""Team"" =SUM(A1)"');
    expect(res.text).not.toContain('1000.00');
  });
});
