import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const SESSION_KEY = "session_token";

export const tokenStore = {
  async get(): Promise<string | null> {
    if (Platform.OS === "web") {
      return AsyncStorage.getItem(SESSION_KEY);
    }
    try {
      return await SecureStore.getItemAsync(SESSION_KEY);
    } catch {
      return AsyncStorage.getItem(SESSION_KEY);
    }
  },
  async set(token: string) {
    if (Platform.OS === "web") {
      await AsyncStorage.setItem(SESSION_KEY, token);
      return;
    }
    try {
      await SecureStore.setItemAsync(SESSION_KEY, token);
    } catch {
      await AsyncStorage.setItem(SESSION_KEY, token);
    }
  },
  async clear() {
    if (Platform.OS === "web") {
      await AsyncStorage.removeItem(SESSION_KEY);
      return;
    }
    try {
      await SecureStore.deleteItemAsync(SESSION_KEY);
    } catch {
      await AsyncStorage.removeItem(SESSION_KEY);
    }
  },
};

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export async function api<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await tokenStore.get();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${BACKEND_URL}/api${path}`, { ...options, headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status}: ${text}`);
  }
  if (res.status === 204) return undefined as unknown as T;
  return (await res.json()) as T;
}

export const apiUrl = (path: string) => `${BACKEND_URL}/api${path}`;
