import {
  initializeEncryptionKey, initializeWithPassword, isSecretsSetup, isSessionUnlocked, lockSession, unlockSession,
} from '../biometric-secrets';

const mockStore = new Map<string, string>();
let mockBroken = false;
jest.mock('expo-local-authentication', () => ({ AuthenticationType: {}, SecurityLevel: {} }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => {
    if (mockBroken) throw new Error('keystore busy');
    return mockStore.get(k) ?? null;
  },
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
jest.mock('expo-crypto', () => ({ getRandomBytesAsync: async (n: number) => new Uint8Array(n).fill(7) }));

beforeEach(() => {
  mockStore.clear();
  mockBroken = false;
  lockSession();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

it('a password setup never replaces an existing key, and neither does a biometric one', async () => {
  expect(await initializeEncryptionKey()).toBe(true);
  const before = new Map(mockStore);
  expect(await initializeWithPassword('long password')).toBe(false);
  expect(await initializeEncryptionKey()).toBe(true);
  expect(mockStore).toEqual(before);
});

it('unreadable storage is an error, not "not set up", and nothing is written', async () => {
  expect(await initializeEncryptionKey()).toBe(true);
  const before = new Map(mockStore);
  mockBroken = true;
  await expect(isSecretsSetup()).rejects.toThrow();
  expect(await initializeWithPassword('long password')).toBe(false);
  expect(await initializeEncryptionKey()).toBe(false);
  expect(mockStore).toEqual(before);
});

it('still replaces a setup from before issue 13, which has no usable key', async () => {
  mockStore.set('secrets_key_initialized', 'password');
  expect(await initializeWithPassword('long password')).toBe(true);
  expect(await isSecretsSetup()).toBe(true);
}, 30000);

it('stays locked when the user leaves during the password check', async () => {
  await initializeWithPassword('long password');
  const pending = unlockSession('long password');
  lockSession();
  expect(await pending).toEqual({ ok: false });
  expect(isSessionUnlocked()).toBe(false);
  expect(await unlockSession('long password')).toEqual({ ok: true });
}, 30000);
