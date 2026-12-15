import { isSessionUnlocked, lockSession, requireSessionKey, unlockSession } from '../biometric-secrets';

jest.mock('expo-local-authentication', () => ({
  getEnrolledLevelAsync: jest.fn(async () => 1), // PIN only, no fingerprint
  SecurityLevel: { NONE: 0, SECRET: 1 },
  authenticateAsync: jest.fn(async () => ({ success: true })),
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k: string) => (k === 'secrets_key_initialized' ? 'true' : 'ab'.repeat(32))),
}));
jest.mock('expo-crypto', () => ({}));

describe('secrets session', () => {
  afterEach(lockSession);

  it('is locked by default and requireSessionKey throws', () => {
    expect(isSessionUnlocked()).toBe(false);
    expect(() => requireSessionKey()).toThrow('SECRETS_LOCKED');
  });

  it('a device PIN is enough; unlock once, key available until locked', async () => {
    expect(await unlockSession()).toEqual({ ok: true });
    expect(requireSessionKey()).toBe('ab'.repeat(32));
    lockSession();
    expect(() => requireSessionKey()).toThrow('SECRETS_LOCKED');
  });

  it('cancelling leaves it locked, without an error message', async () => {
    const LA = jest.requireMock('expo-local-authentication');
    LA.authenticateAsync.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    expect(await unlockSession()).toEqual({ ok: false, error: undefined });
    expect(isSessionUnlocked()).toBe(false);
  });

  it('says why when there is no screen lock or the key is gone', async () => {
    const LA = jest.requireMock('expo-local-authentication');
    LA.getEnrolledLevelAsync.mockResolvedValueOnce(0);
    expect((await unlockSession()).error).toMatch('screen lock');

    const store = jest.requireMock('expo-secure-store');
    store.getItemAsync.mockResolvedValueOnce('true').mockResolvedValueOnce(null);
    expect((await unlockSession()).error).toMatch('no longer on this phone');
    expect(isSessionUnlocked()).toBe(false);
  });
});
