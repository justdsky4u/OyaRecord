import request from 'supertest';
import { app } from '../index';
import { initializeDatabase, closeDatabase } from '../services/db';
import fs from 'fs';
import path from 'path';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = '';
  await initializeDatabase();
});

afterAll(async () => {
  await closeDatabase();
  const testDbPath = path.join(__dirname, '../../oyarecord.test.db');
  if (fs.existsSync(testDbPath)) {
    fs.unlinkSync(testDbPath);
  }
});

describe('Backend API integration', () => {
  it('should return dashboard data', async () => {
    const response = await request(app).get('/api/dashboard');
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.sales).toBeDefined();
    expect(response.body.debts).toBeDefined();
  });

  it('should accept sync payload', async () => {
    const payload = {
      operations: [
        {
          record_id: 'test-sync-1',
          table_name: 'sales',
          action: 'INSERT',
          payload: JSON.stringify({
            id: 'test-sync-1',
            item_name: 'phone credit',
            quantity: 1,
            amount: 500,
            transaction_date: new Date().toISOString(),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          }),
          created_at: new Date().toISOString()
        }
      ]
    };

    const response = await request(app)
      .post('/api/sync')
      .send(payload)
      .set('Accept', 'application/json');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.synced_ids).toContain('test-sync-1');
  });

  it('should reject invalid sync payload', async () => {
    const response = await request(app)
      .post('/api/sync')
      .send({ foo: 'bar' })
      .set('Accept', 'application/json');

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('should process voice-record with mock transcription when AI keys are missing', async () => {
    const response = await request(app)
      .post('/api/voice-record')
      .attach('audio', Buffer.from('dummy audio data'), 'recording.m4a');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.text).toBeDefined();
    expect(response.body.intent).toBeDefined();
    expect(response.body.parsed_data).toBeDefined();
  });
});
