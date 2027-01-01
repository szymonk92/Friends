import { tr } from '@/lib/i18n/labels';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { NONCE_BYTES, open, seal, SEALED_PREFIX } from './aead';
import { SALT_BYTES, parsePasswordRecord, unwrapDataKey, wrapDataKey } from './password-kdf';

/**
 * Biometric-First Secrets Protection
 *
 * Priority:
 * 1. Biometric (Fingerprint/Face ID) - Most convenient
 * 2. Device PIN/Pattern - Fallback
 * 3. Error handling for unsupported devices
 */

export interface BiometricStatus {
  isAvailable: boolean;
  isEnrolled: boolean;
  supportedTypes: LocalAuthentication.AuthenticationType[];
  biometricType: 'fingerprint' | 'facial' | 'iris' | 'none';
}

export interface AuthenticationResult {
  success: boolean;
  error?: string;
  warning?: string;
}

const KEY_LOST =
  'The key for these secrets is no longer on this phone (the screen lock was removed, or the app was restored from a backup). They cannot be opened.';
const ENCRYPTION_KEY_ALIAS = 'secrets_encryption_key';
const KEY_CHECK_ALIAS = 'secrets_key_initialized';
const PASSWORD_HASH_ALIAS = 'secrets_password_hash'; // legacy, only deleted

/**
 * Check biometric availability on device
 */
export async function checkBiometricStatus(): Promise<BiometricStatus> {
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    const supportedTypes = await LocalAuthentication.supportedAuthenticationTypesAsync();

    // Determine primary biometric type
    let biometricType: 'fingerprint' | 'facial' | 'iris' | 'none' = 'none';
    if (supportedTypes.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      biometricType = 'fingerprint';
    } else if (supportedTypes.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      biometricType = 'facial';
    } else if (supportedTypes.includes(LocalAuthentication.AuthenticationType.IRIS)) {
      biometricType = 'iris';
    }

    return {
      isAvailable: hasHardware,
      isEnrolled: hasHardware && isEnrolled,
      supportedTypes,
      biometricType,
    };
  } catch (error) {
    console.error('Failed to check biometric status:', error);
    return {
      isAvailable: false,
      isEnrolled: false,
      supportedTypes: [],
      biometricType: 'none',
    };
  }
}

/**
 * Get human-readable biometric type name
 */
export function getBiometricTypeName(type: 'fingerprint' | 'facial' | 'iris' | 'none'): string {
  switch (type) {
    case 'fingerprint':
      return tr('secrets.fingerprint', 'Fingerprint');
    case 'facial':
      return tr('secrets.faceId', 'Face ID');
    case 'iris':
      return tr('secrets.iris', 'Iris Scan');
    default:
      return tr('secrets.devicePin', 'Device PIN');
  }
}

/**
 * Authenticate user with biometric or device PIN
 */
export async function authenticateUser(
  promptMessage: string = tr('secrets.authenticate', 'Authenticate to access secrets')
): Promise<AuthenticationResult> {
  try {
    // A device PIN is enough: someone who removed their fingerprint must not be locked out.
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level === LocalAuthentication.SecurityLevel.NONE) {
      return {
        success: false,
        error: tr('secrets.noScreenLock', 'Set a screen lock (PIN, fingerprint or face) in the phone settings first.'),
      };
    }

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      fallbackLabel: tr('secrets.usePin', 'Use Device PIN'),
      cancelLabel: tr('common.cancel', 'Cancel'),
      disableDeviceFallback: false, // Allow device PIN as fallback
    });

    if (result.success) {
      return { success: true };
    } else {
      if (result.error === 'user_cancel' || result.error === 'system_cancel' || result.error === 'app_cancel') {
        return { success: false }; // the user knows; no message
      }
      const error =
        result.error === 'lockout'
          ? tr('secrets.lockout', 'Too many failed attempts. Try again later.')
          : tr('secrets.authFailed', 'Could not confirm it is you. Try again.');
      return { success: false, error };
    }
  } catch (error) {
    console.error('Authentication error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown authentication error',
    };
  }
}

/**
 * Initialize encryption key (run once on first setup)
 * Key is stored in Secure Enclave (iOS) / Android Keystore
 */
export async function initializeEncryptionKey(): Promise<boolean> {
  try {
    if (await isSecretsSetup()) return true; // never replace a working key

    // Generate a random 256-bit encryption key
    const keyBytes = await Crypto.getRandomBytesAsync(32);
    const key = toHex(keyBytes);

    // Store key in Secure Store (protected by device security)
    await SecureStore.setItemAsync(ENCRYPTION_KEY_ALIAS, key, {
      keychainAccessible: SecureStore.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
    });

    // Mark as initialized
    await SecureStore.setItemAsync(KEY_CHECK_ALIAS, 'true', {
      keychainAccessible: SecureStore.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
    });

    return true;
  } catch (error) {
    console.error('Failed to initialize encryption key:', error);
    return false;
  }
}

/**
 * Encrypts with XChaCha20-Poly1305 and a random nonce per secret (`v2:` format).
 */
export async function encryptContent(content: string, key: string): Promise<string> {
  const nonce = await Crypto.getRandomBytesAsync(NONCE_BYTES);
  return seal(content, hexToBytes(key), nonce);
}

/**
 * Decrypts `v2:` (authenticated) content. The pre-#13 repeating-key XOR format is no longer
 * supported (dropped deliberately; those secrets are unreadable).
 */
export async function decryptContent(encrypted: string, key: string): Promise<string> {
  if (!encrypted.startsWith(SEALED_PREFIX)) throw new Error('UNSUPPORTED_SECRET_FORMAT');
  return open(encrypted, hexToBytes(key));
}

/**
 * Convert hex string to bytes
 */
const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
  }
  return bytes;
}

/**
 * Check if secrets are set up. Throws when SecureStore can't be read: "unknown" must not look
 * like "not set up", because setting up again replaces the key and every secret is lost.
 */
export async function isSecretsSetup(): Promise<boolean> {
  const initialized = await SecureStore.getItemAsync(KEY_CHECK_ALIAS);
  // Biometric ('true') or password mode; a pre-#13 password setup counts as not set up.
  return initialized === 'true' || (initialized === 'password' && (await isPasswordBasedEncryption()));
}

// ========== PASSWORD-BASED FALLBACK ==========

/** The password record (Argon2id salt/params + wrapped data key) lives under ENCRYPTION_KEY_ALIAS. */
async function readPasswordRecord() {
  const mode = await SecureStore.getItemAsync(KEY_CHECK_ALIAS);
  if (mode !== 'password') return null;
  return parsePasswordRecord(await SecureStore.getItemAsync(ENCRYPTION_KEY_ALIAS));
}

/**
 * Initialize encryption with a password (for devices without biometrics).
 * Refuses when a usable key exists; only a pre-#13 password setup is overwritten.
 */
export async function initializeWithPassword(password: string): Promise<boolean> {
  try {
    if (await isSecretsSetup()) return false;
    const dataKey = toHex(await Crypto.getRandomBytesAsync(32));
    const record = await wrapDataKey(
      password,
      dataKey,
      await Crypto.getRandomBytesAsync(SALT_BYTES),
      await Crypto.getRandomBytesAsync(NONCE_BYTES)
    );
    await SecureStore.setItemAsync(ENCRYPTION_KEY_ALIAS, JSON.stringify(record));
    await SecureStore.deleteItemAsync(PASSWORD_HASH_ALIAS); // legacy unsalted hash, if any
    await SecureStore.setItemAsync(KEY_CHECK_ALIAS, 'password');
    return true;
  } catch (error) {
    console.error('Failed to initialize with password:', error);
    return false;
  }
}

/** Unlock with the password; null if wrong or not set up. */
async function getEncryptionKeyWithPassword(password: string): Promise<string | null> {
  const record = await readPasswordRecord();
  return record ? unwrapDataKey(password, record) : null;
}

/**
 * Check if using password-based encryption
 */
export async function isPasswordBasedEncryption(): Promise<boolean> {
  return (await readPasswordRecord()) !== null;
}

// ========== SESSION (unlock once, keep the data key in memory only) ==========

let sessionKey: string | null = null;
let locks = 0; // lets a slow password check notice that the session was locked meanwhile

export const isSessionUnlocked = () => sessionKey !== null;

/** Drop the in-memory key (leaving the Secrets screen, app to background). */
export function lockSession(): void {
  locks++;
  sessionKey = null;
}

/** Unlock once (password, or fingerprint / face / device PIN). `error` is missing when the user cancelled. */
export async function unlockSession(password?: string): Promise<{ ok: boolean; error?: string }> {
  sessionKey = null;
  const before = locks; // taken before the first await, or a lock during it goes unnoticed
  try {
    if (await isPasswordBasedEncryption()) {
      const key = password ? await getEncryptionKeyWithPassword(password) : null;
      // The user left during the ~3 s check: stay locked. Not needed for the biometric path, where
      // success proves the user is here (and the device-PIN screen itself backgrounds the app).
      if (locks !== before) return { ok: false };
      sessionKey = key;
      return sessionKey
        ? { ok: true }
        : { ok: false, error: tr('secrets.wrongMessage', 'The password is incorrect.') };
    }
    const auth = await authenticateUser();
    if (!auth.success) return { ok: false, error: auth.error };
    sessionKey = await SecureStore.getItemAsync(ENCRYPTION_KEY_ALIAS);
    if (sessionKey) return { ok: true };
  } catch {
    // SecureStore refuses when the key was invalidated; same outcome as a missing key.
  }
  return { ok: false, error: tr('secrets.keyLost', KEY_LOST) };
}

/** Key for create/view; throws `SECRETS_LOCKED` if the screen wasn't unlocked. */
export function requireSessionKey(): string {
  if (!sessionKey) throw new Error('SECRETS_LOCKED');
  return sessionKey;
}
