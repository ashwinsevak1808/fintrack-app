import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuth from 'expo-local-authentication';

// Secrets live in the Android Keystore. The web build (used only for previews) keeps them in memory.
const mem = new Map<string, string>();
const web = Platform.OS === 'web';

export const secureGet = (k: string) => (web ? Promise.resolve(mem.get(k) ?? null) : SecureStore.getItemAsync(k));
export const secureSet = (k: string, v: string) => (web ? Promise.resolve(void mem.set(k, v)) : SecureStore.setItemAsync(k, v));
export const secureDel = (k: string) => (web ? Promise.resolve(void mem.delete(k)) : SecureStore.deleteItemAsync(k));

export const PIN_KEY = 'fintrack_pin';
export const vaultKey = (id: string) => `fintrack_vault_${id}`;

export async function biometricReady(): Promise<boolean> {
  if (web) return false;
  try {
    return (await LocalAuth.hasHardwareAsync()) && (await LocalAuth.isEnrolledAsync());
  } catch {
    return false;
  }
}

export async function biometricCheck(prompt: string): Promise<boolean> {
  if (web) return false;
  const r = await LocalAuth.authenticateAsync({ promptMessage: prompt, cancelLabel: 'Use PIN', disableDeviceFallback: true });
  return r.success;
}
