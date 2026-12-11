import express from 'express';
import request from 'supertest';
import { errorHandler } from '../../src/common/middleware/error-handler';

describe('error handler', () => {
  it('hides internals of unexpected errors behind a generic 500', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = express();
    app.get('/boom', () => {
      throw new Error('secret db password leaked');
    });
    app.use(errorHandler);

    const res = await request(app).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: { message: 'Internal server error' } });
    expect(JSON.stringify(res.body)).not.toContain('secret');
  });
});
