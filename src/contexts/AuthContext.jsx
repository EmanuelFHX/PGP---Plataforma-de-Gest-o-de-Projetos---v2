import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { saveGithubProviderToken } from "../services/githubConnectionsApi.js";
import { getOrCreateProfile } from "../services/profilesApi.js";
import { hasSupabaseConfig, supabase } from "../services/supabaseClient.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!hasSupabaseConfig) {
      setIsLoading(false);
      return undefined;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session?.provider_token) saveGithubConnection(data.session);
      setIsLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.provider_token) saveGithubConnection(nextSession);
      if (!nextSession) setProfile(null);
      setIsLoading(false);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;

    if (!session?.user) {
      setProfile(null);
      return undefined;
    }

    getOrCreateProfile(session.user)
      .then((nextProfile) => {
        if (active) setProfile(nextProfile);
      })
      .catch(() => {
        if (active) setProfile(null);
      });

    return () => {
      active = false;
    };
  }, [session?.user]);

  async function refreshProfile() {
    if (!session?.user) return null;

    const nextProfile = await getOrCreateProfile(session.user);
    setProfile(nextProfile);
    return nextProfile;
  }

  function saveGithubConnection(nextSession) {
    saveGithubProviderToken(nextSession)
      .then((connection) => {
        if (connection) window.dispatchEvent(new CustomEvent("pgp:github-connected", { detail: connection }));
      })
      .catch((error) => console.error("Nao foi possivel salvar conexao GitHub.", error));
  }

  const value = useMemo(
    () => ({
      isAuthenticated: Boolean(session),
      isLoading,
      profile,
      refreshProfile,
      session,
      setProfile,
      user: session?.user ?? null,
    }),
    [isLoading, profile, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth deve ser usado dentro de AuthProvider.");
  }

  return context;
}
