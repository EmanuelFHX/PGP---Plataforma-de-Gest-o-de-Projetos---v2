import { hasSupabaseConfig, supabase } from "./supabaseClient.js";

const GITHUB_SCOPES = "repo read:user user:email";
const GITHUB_API_VERSION = "2022-11-28";

export async function connectGithubAccount() {
  if (!hasSupabaseConfig) throw new Error("Supabase nao configurado.");

  const redirectTo = `${window.location.origin}/auth/callback?next=/github`;
  const { data, error } = await supabase.auth.linkIdentity({
    provider: "github",
    options: {
      scopes: GITHUB_SCOPES,
      redirectTo,
    },
  });

  if (error) throw new Error(error.message);
  return data;
}

export async function saveGithubProviderToken(session) {
  if (!hasSupabaseConfig || !session?.provider_token) return null;

  const githubUser = await getGithubUser(session.provider_token);
  const scopes = typeof session.provider_token === "string" ? GITHUB_SCOPES.split(" ") : [];

  const { data, error } = await supabase
    .rpc("save_github_connection", {
      p_access_token: session.provider_token,
      p_github_username: githubUser.login,
      p_github_user_id: githubUser.id,
      p_scopes: scopes,
    })
    .single();

  if (error) throw new Error(error.message);
  return mapGithubConnection(data);
}

export async function getGithubConnectionStatus() {
  if (!hasSupabaseConfig) return null;

  const { data, error } = await supabase.rpc("get_my_github_connection").maybeSingle();

  if (error) throw new Error(error.message);
  return data ? mapGithubConnection(data) : null;
}

export async function disconnectGithubAccount() {
  if (!hasSupabaseConfig) return;

  const { error } = await supabase.rpc("disconnect_github_connection");
  if (error) throw new Error(error.message);
}

async function getGithubUser(token) {
  const response = await fetch("https://api.github.com/user", {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": GITHUB_API_VERSION,
    },
  });

  if (!response.ok) {
    throw new Error("Nao consegui validar a conta GitHub conectada.");
  }

  return response.json();
}

function mapGithubConnection(connection) {
  return {
    username: connection.github_username,
    connectedAt: connection.connected_at,
    updatedAt: connection.updated_at,
  };
}
