const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { jwtSecret } = require('../src/config');
const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Transaction = require('../src/models/Transaction');

describe('Performance with large dataset (P03 / NFR2)', () => {
  it('computes dashboard summary and paginated list for 1,000 transactions under 2 seconds', async () => {
    const user = await User.create({
      name: 'Perf User',
      email: 'perf@test.com',
      password: 'password123',
    });
    const token = jwt.sign({ id: user._id }, jwtSecret, { expiresIn: '1h' });

    const cat = await Category.findOneAndUpdate(
      { name: 'Food', type: 'expense', user: null },
      { name: 'Food', type: 'expense', isDefault: true },
      { upsert: true, new: true }
    );

    const bulkDocs = Array.from({ length: 1000 }, (_, idx) => ({
      user: user._id,
      type: 'expense',
      amount: 100 + (idx % 50),
      category: cat._id,
      currency: 'INR',
      date: new Date(Date.UTC(2026, 9, (idx % 28) + 1, 12, 0, 0)),
      note: `Bulk txn ${idx + 1}`,
    }));
    await Transaction.insertMany(bulkDocs);

    const dashStart = performance.now();
    const dashRes = await request(app)
      .get('/api/dashboard/summary?month=10&year=2026')
      .set('Authorization', `Bearer ${token}`);
    const dashMs = performance.now() - dashStart;

    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.totalExpense).toBeGreaterThan(0);
    expect(dashRes.body.data.categoryExpenses[0].count).toBe(1000);
    expect(dashMs).toBeLessThan(2000);

    const listStart = performance.now();
    const listRes = await request(app)
      .get('/api/transactions?page=1&limit=10')
      .set('Authorization', `Bearer ${token}`);
    const listMs = performance.now() - listStart;

    expect(listRes.status).toBe(200);
    expect(listRes.body.count).toBe(10);
    expect(listRes.body.pagination.total).toBe(1000);
    expect(listRes.body.pagination.totalPages).toBe(100);
    expect(listMs).toBeLessThan(2000);

    console.log(
      `[P03 Performance] 1,000 txns -> Dashboard: ${dashMs.toFixed(1)}ms, Paginated List: ${listMs.toFixed(1)}ms`
    );
  });
});
