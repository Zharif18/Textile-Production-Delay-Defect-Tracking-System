import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';

let mongoServer;
let managerToken;
let operatorToken;
let createdOrderId;
let firstStageId;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Textile Production Tracker API Integration Tests', () => {
  it('GET /api/v1/health returns 200', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('POST /api/v1/auth/signup creates an operator and rejects private access without token', async () => {
    const unauth = await request(app).get('/api/v1/orders');
    expect(unauth.status).toBe(401);

    const res = await request(app).post('/api/v1/auth/signup').send({
      name: 'Test Operator',
      email: 'op@test.com',
      password: 'Password123',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('operator');
    operatorToken = res.body.data.token;
  });

  it('Operator receives 403 on admin and manager-only endpoints', async () => {
    const adminRes = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(adminRes.status).toBe(403);

    const createRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        orderCode: 'TX-FAIL-01',
        customerName: 'Fail Co',
        productName: 'Shirt',
        material: 'Cotton',
        quantity: 100,
        plannedStartDate: '2026-12-01',
        dueDate: '2026-12-10',
      });
    expect(createRes.status).toBe(403);
  });

  it('Manager can create an order, reject duplicate code, and operator can log stage progress', async () => {
    // Promote a user directly in DB for manager test
    const User = mongoose.model('User');
    const bcrypt = await import('bcrypt');
    const passwordHash = await bcrypt.default.hash('Manager123', 10);
    await User.create({
      name: 'Test Manager',
      email: 'mgr@test.com',
      passwordHash,
      role: 'manager',
    });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'mgr@test.com',
      password: 'Manager123',
    });
    expect(loginRes.status).toBe(200);
    managerToken = loginRes.body.data.token;

    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        orderCode: 'TX-TEST-001',
        customerName: 'Demo Apparel Co.',
        productName: 'Cotton Polo Shirt',
        material: 'Combed Cotton',
        quantity: 500,
        priority: 'high',
        plannedStartDate: '2026-12-01',
        dueDate: '2026-12-28',
      });

    expect(orderRes.status).toBe(201);
    createdOrderId = orderRes.body.data.order._id;
    firstStageId = orderRes.body.data.stages[0]._id;

    // Duplicate order code returns 409
    const dupRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        orderCode: 'TX-TEST-001',
        customerName: 'Demo Apparel Co.',
        productName: 'Cotton Polo Shirt',
        material: 'Combed Cotton',
        quantity: 500,
        plannedStartDate: '2026-12-01',
        dueDate: '2026-12-28',
      });
    expect(dupRes.status).toBe(409);

    // Operator logs negative quantity -> 400
    const badProgress = await request(app)
      .patch(`/api/v1/stages/${firstStageId}/progress`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ goodQty: -10 });
    expect(badProgress.status).toBe(400);

    // Operator logs valid progress -> 200
    const goodProgress = await request(app)
      .patch(`/api/v1/stages/${firstStageId}/progress`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ inputQty: 250, goodQty: 240, defectQty: 10, downtimeMinutes: 15 });
    expect(goodProgress.status).toBe(200);
    expect(goodProgress.body.data.stage.goodQty).toBe(240);
  });

  it('Logs a defect and fetches dashboard summary & CSV report', async () => {
    const defectRes = await request(app)
      .post(`/api/v1/orders/${createdOrderId}/defects`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        stageId: firstStageId,
        category: 'Fabric',
        defectType: 'Shade variation',
        severity: 'major',
        quantityAffected: 10,
        description: 'Uneven dye lot on roll #4',
      });
    expect(defectRes.status).toBe(201);

    const summaryRes = await request(app)
      .get('/api/v1/analytics/summary')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.kpis.totalOrders).toBe(1);

    const csvRes = await request(app)
      .get('/api/v1/reports/production?type=orders&format=csv')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('TX-TEST-001');
  });
});
