import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GITHUB_API_VERSION = "2022-11-28";
const GITHUB_SCOPES = "repo read:user user:email";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname.endsWith("/callback")) {
      return handleCallback(url);
    }

    if (request.method === "POST") {
      return handleBegin(request);
    }

    return json({ error: "Metodo nao permitido." }, 405);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro inesperado no OAuth do GitHub." }, 500);
  }
});

async function handleBegin(request: Request) {
  const { redirectOrigin } = await request.json().catch(() => ({}));
  const origin = sanitizeRedirectOrigin(redirectOrigin);
  const supabaseUrl = getSupabaseUrl();

  const userClient = createClient(supabaseUrl, getSupabasePublicKey(), {
    global: {
      headers: {
        Authorization: request.headers.get("Authorization") || "",
      },
    },
  });

  const {
    data: { user },
    error,
  } = await userClient.auth.getUser();

  if (error || !user) {
    return json({ error: "Sessao invalida. Entre novamente para conectar o GitHub." }, 401);
  }

  const state = crypto.randomUUID();
  const adminClient = getAdminClient(supabaseUrl);
  const { error: stateError } = await adminClient.from("github_oauth_states").insert({
    state,
    user_id: user.id,
    redirect_origin: origin,
  });

  if (stateError) throw new Error(stateError.message);

  const authorizeUrl = new URL("https://github.com/login/oauth/authorize");
  authorizeUrl.searchParams.set("client_id", getGithubClientId());
  authorizeUrl.searchParams.set("redirect_uri", getGithubCallbackUrl());
  authorizeUrl.searchParams.set("scope", GITHUB_SCOPES);
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("allow_signup", "true");

  return json({ authorizeUrl: authorizeUrl.toString() });
}

async function handleCallback(url: URL) {
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  if (!code || !state) {
    return redirectWithStatus(getDefaultRedirectOrigin(), "github_oauth=error&message=Retorno%20do%20GitHub%20incompleto.");
  }

  const supabaseUrl = getSupabaseUrl();
  const adminClient = getAdminClient(supabaseUrl);
  const { data: oauthState, error: stateError } = await adminClient
    .from("github_oauth_states")
    .select("state,user_id,redirect_origin,expires_at")
    .eq("state", state)
    .maybeSingle();

  if (stateError || !oauthState) {
    return redirectWithStatus(getDefaultRedirectOrigin(), "github_oauth=error&message=Estado%20OAuth%20invalido.");
  }

  await adminClient.from("github_oauth_states").delete().eq("state", state);

  if (new Date(oauthState.expires_at).getTime() < Date.now()) {
    return redirectWithStatus(oauthState.redirect_origin, "github_oauth=error&message=Conexao%20GitHub%20expirada.%20Tente%20novamente.");
  }

  try {
    const token = await exchangeCodeForToken(code);
    const githubUser = await getGithubUser(token.access_token);

    const { error: upsertError } = await adminClient.from("github_connections").upsert(
      {
        user_id: oauthState.user_id,
        github_username: githubUser.login,
        github_user_id: githubUser.id,
        access_token: token.access_token,
        scopes: token.scope ? token.scope.split(",").map((scope) => scope.trim()).filter(Boolean) : GITHUB_SCOPES.split(" "),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

    if (upsertError) throw new Error(upsertError.message);

    return redirectWithStatus(
      oauthState.redirect_origin,
      `github_oauth=connected&github_user=${encodeURIComponent(githubUser.login)}`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Nao foi possivel conectar o GitHub.";
    return redirectWithStatus(oauthState.redirect_origin, `github_oauth=error&message=${encodeURIComponent(message)}`);
  }
}

async function exchangeCodeForToken(code: string): Promise<GithubTokenResponse> {
  const body = new URLSearchParams({
    client_id: getGithubClientId(),
    client_secret: getGithubClientSecret(),
    code,
    redirect_uri: getGithubCallbackUrl(),
  });

  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const data = await response.json();

  if (!response.ok || data.error || !data.access_token) {
    throw new Error(data.error_description || data.error || "GitHub nao retornou access token.");
  }

  return data;
}

async function getGithubUser(token: string): Promise<GithubUser> {
  const response = await fetch("https://api.github.com/user", {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": GITHUB_API_VERSION,
    },
  });

  if (!response.ok) throw new Error("Nao consegui validar a conta GitHub conectada.");
  return response.json();
}

function redirectWithStatus(origin: string, query: string) {
  return Response.redirect(`${origin}/github?${query}`, 302);
}

function sanitizeRedirectOrigin(origin?: string) {
  if (!origin) return getDefaultRedirectOrigin();

  const parsed = new URL(origin);
  if (!["http:", "https:"].includes(parsed.protocol)) return getDefaultRedirectOrigin();

  return parsed.origin;
}

function getDefaultRedirectOrigin() {
  return Deno.env.get("APP_ORIGIN") || "http://127.0.0.1:5173";
}

function getGithubCallbackUrl() {
  return `${getSupabaseUrl()}/functions/v1/github-oauth/callback`;
}

function getGithubClientId() {
  const value = Deno.env.get("GITHUB_OAUTH_CLIENT_ID");
  if (!value) throw new Error("GITHUB_OAUTH_CLIENT_ID nao configurado.");
  return value;
}

function getGithubClientSecret() {
  const value = Deno.env.get("GITHUB_OAUTH_CLIENT_SECRET");
  if (!value) throw new Error("GITHUB_OAUTH_CLIENT_SECRET nao configurado.");
  return value;
}

function getSupabaseUrl() {
  const url = Deno.env.get("SUPABASE_URL");
  if (!url) throw new Error("SUPABASE_URL nao configurada.");
  return url;
}

function getSupabasePublicKey() {
  const publishableKeys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (publishableKeys) {
    try {
      const parsed = JSON.parse(publishableKeys);
      const key = parsed.default || Object.values(parsed)[0];
      if (typeof key === "string" && key) return key;
    } catch {
      if (publishableKeys.startsWith("sb_") || publishableKeys.startsWith("eyJ")) return publishableKeys;
    }
  }

  const key = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!key) throw new Error("Chave publica do Supabase nao configurada.");
  return key;
}

function getSupabaseServiceRoleKey() {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY nao configurada.");
  return key;
}

function getAdminClient(supabaseUrl: string) {
  return createClient(supabaseUrl, getSupabaseServiceRoleKey());
}

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: corsHeaders,
  });
}

type GithubTokenResponse = {
  access_token: string;
  scope?: string;
  token_type?: string;
};

type GithubUser = {
  id: number;
  login: string;
};
