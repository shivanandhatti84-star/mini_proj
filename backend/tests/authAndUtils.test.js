const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

const AppError = require('../utils/AppError');
const { handleControllerError } = require('../utils/controllerHelper');
const {
  verifyToken,
  authorizeRoles,
  revokeToken,
  tokenDenyList,
  JWT_SECRET,
  JWT_ALGORITHM
} = require('../middleware/auth');
const authService = require('../services/authService');

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
  return res;
}

describe('AppError and handleControllerError', () => {
  it('stores message and statusCode on AppError', () => {
    const err = new AppError('Not found', 404);
    assert.equal(err.message, 'Not found');
    assert.equal(err.statusCode, 404);
    assert.ok(err instanceof Error);
  });

  it('defaults AppError statusCode to 500', () => {
    const err = new AppError('Unexpected failure');
    assert.equal(err.statusCode, 500);
  });

  it('responds with the error statusCode and JSON payload', () => {
    const res = createMockRes();
    const err = new AppError('Bad request', 400);
    handleControllerError(res, err, 'testContext');

    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, { success: false, message: 'Bad request' });
  });
});

describe('verifyToken middleware', () => {
  it('rejects requests without an Authorization header', () => {
    const req = { headers: {} };
    const res = createMockRes();
    let nextCalled = false;

    verifyToken(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.success, false);
  });

  it('accepts a valid HS256 JWT and populates req.user', () => {
    const token = jwt.sign({ id: 42, role: 'recruiter' }, JWT_SECRET, {
      algorithm: JWT_ALGORITHM,
      expiresIn: '15m'
    });
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createMockRes();
    let nextCalled = false;

    verifyToken(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, true);
    assert.equal(req.user.id, 42);
    assert.equal(req.user.role, 'recruiter');
    assert.equal(req.token, token);
  });

  it('rejects forged and revoked tokens with 401', () => {
    const forgedReq = { headers: { authorization: 'Bearer invalid.jwt.token' } };
    const forgedRes = createMockRes();
    verifyToken(forgedReq, forgedRes, () => {});
    assert.equal(forgedRes.statusCode, 401);

    const token = jwt.sign({ id: 7, role: 'candidate' }, JWT_SECRET, {
      algorithm: JWT_ALGORITHM,
      expiresIn: '15m'
    });
    revokeToken(token);

    const revokedReq = { headers: { authorization: `Bearer ${token}` } };
    const revokedRes = createMockRes();
    verifyToken(revokedReq, revokedRes, () => {});
    assert.equal(revokedRes.statusCode, 401);
    assert.match(revokedRes.body.message, /revoked/i);

    tokenDenyList.delete(token);
  });
});

describe('authorizeRoles middleware', () => {
  it('returns 403 when user role is not in allowedRoles', () => {
    const guard = authorizeRoles('recruiter', 'system_administrator');
    const req = { user: { id: 1, role: 'candidate' } };
    const res = createMockRes();
    let nextCalled = false;

    guard(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);
  });

  it('calls next when user role is authorized', () => {
    const guard = authorizeRoles('recruiter', 'system_administrator');
    const req = { user: { id: 2, role: 'recruiter' } };
    const res = createMockRes();
    let nextCalled = false;

    guard(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, true);
    assert.equal(res.statusCode, 200);
  });
});

describe('authService input validation', () => {
  it('rejects missing fields on register and login', async () => {
    await assert.rejects(
      () => authService.register({ name: 'Alice', email: 'a@b.com' }),
      (err) => err instanceof AppError && err.statusCode === 400
    );

    await assert.rejects(
      () => authService.register({
        name: 'Alice',
        email: 'a@b.com',
        password: 'Password123!',
        role: 'superadmin'
      }),
      (err) => err instanceof AppError && err.statusCode === 400
    );

    await assert.rejects(
      () => authService.register({
        name: 'Alice',
        email: 'a@b.com',
        password: '123',
        role: 'candidate'
      }),
      (err) => err instanceof AppError && err.statusCode === 400
    );

    await assert.rejects(
      () => authService.login({ email: 'a@b.com', password: '' }),
      (err) => err instanceof AppError && err.statusCode === 400
    );
  });
});
