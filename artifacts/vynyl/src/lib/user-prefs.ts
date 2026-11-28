import { usGet, usSet } from "./user-storage";

const KEY = "vynyl_prefs";

export interface UserPrefs {
  name: string;
  languages: string[];
  genres: string[];
  artists: string[];
  onboarded: boolean;
}

export function getPrefs(): UserPrefs | null {
  return usGet<UserPrefs>(KEY);
}

export function savePrefs(prefs: UserPrefs): void {
  usSet(KEY, prefs);
}
