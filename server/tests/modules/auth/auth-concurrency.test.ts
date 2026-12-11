import request from 'supertest';
import { createApp } from '../../../src/app';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../../helpers/db';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

describe('simultaneous registration', () => {
  it('lets exactly one of two parallel sign-ups with the same email succeed', async () => {
    const app = createApp();
    const body = { name: 'Race', email: 'race@example.com', password: 'Passw0rd!' };
    const results = await Promise.all([request(app).post('/api/auth/register').send(body), request(app).post('/api/auth/register').send(body)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });
});
