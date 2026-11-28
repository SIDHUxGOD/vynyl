import { useState, useEffect, useCallback } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { savePrefs, type UserPrefs } from "./user-prefs";
import { collectCloudData, mergeOnLogin, forceSyncNow, type VynylCloudData } from "./user-data-sync";

export interface AuthUser {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  onboarded: boolean;
  preferences: UserPrefs | null;
}

interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  logout: () => Promise<void>;
}

function mapUser(user: User | null): AuthUser | null {
  if (!user) return null;
  const meta = user.user_metadata || {};
  const prefs = meta.preferences as UserPrefs | undefined;
  return {
    id: user.id,
    email: user.email ?? null,
    firstName: meta.full_name?.split(" ")[0] ?? meta.first_name ?? null,
    lastName: meta.full_name?.split(" ").slice(1).join(" ") ?? meta.last_name ?? null,
    profileImageUrl: meta.avatar_url ?? meta.picture ?? null,
    onboarded: meta.onboarded === true,
    preferences: prefs ?? null,
  };
}

/** Sync Supabase metadata preferences to localStorage, and restore all other data */
function syncOnLogin(user: User) {
  const meta = user.user_metadata || {};
  const prefs = (meta.preferences as UserPrefs | undefined) ?? null;
  if (prefs) savePrefs(prefs);
  // Restore all vynyl data from Supabase cloud metadata
  const cloudData = meta.vynyl_data as VynylCloudData | undefined;
  mergeOnLogin(cloudData);
}

export function useAuth(): AuthState {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      const mapped = mapUser(user);
      setUser(mapped);
      if (user) syncOnLogin(user);
      setIsLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const mapped = mapUser(session?.user ?? null);
      setUser(mapped);
      if (session?.user) syncOnLogin(session.user);
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const logout = useCallback(async () => {
    // Flush all data to Supabase before signing out
    await forceSyncNow(collectCloudData());
    await supabase.auth.signOut();
    setUser(null);
    window.location.href = "/";
  }, []);

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    logout,
  };
}
