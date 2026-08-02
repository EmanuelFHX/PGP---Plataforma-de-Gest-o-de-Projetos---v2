import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GITHUB_API_VERSION = "2022-11-28";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { repositoryId, projectId } = await request.json();
    if (!repositoryId || !projectId) {
      return json({ error: "repositoryId e projectId sao obrigatorios." }, 400);
    }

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
      error: userError,
    } = await userClient.auth.getUser();

    if (userError || !user) {
      return json({ error: "Sessao invalida. Entre novamente para sincronizar o GitHub." }, 401);
    }

    const { data: repository, error } = await userClient
      .from("github_repositories")
      .select("id,project_id,repo_owner,repo_name,repo_url,default_branch,description")
      .eq("id", repositoryId)
      .eq("project_id", projectId)
      .single();

    if (error || !repository) {
      return json({ error: "Repositorio nao encontrado ou sem permissao para este usuario." }, 404);
    }

    const token = await getGithubTokenForUser(supabaseUrl, user.id);
    const snapshot = await fetchGithubRepositorySnapshot(
      {
        id: repository.id,
        owner: repository.repo_owner,
        name: repository.repo_name,
        url: repository.repo_url,
        defaultBranch: repository.default_branch,
        description: repository.description,
      },
      token,
    );

    return json(snapshot);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro inesperado ao sincronizar GitHub." }, 500);
  }
});

async function getGithubTokenForUser(supabaseUrl: string, userId: string) {
  const serviceRoleKey = getSupabaseServiceRoleKey();
  const adminClient = createClient(supabaseUrl, serviceRoleKey);

  const { data: connection, error } = await adminClient
    .from("github_connections")
    .select("access_token")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("github-sync connection lookup failed", { userId, message: error.message });
  }

  if (connection?.access_token) return connection.access_token;

  const fallbackToken = Deno.env.get("GITHUB_TOKEN");
  if (fallbackToken) return fallbackToken;

  throw new Error("Conecte sua conta GitHub antes de sincronizar repositorios privados.");
}

async function fetchGithubRepositorySnapshot(repository: Repository, token: string) {
  const repoFullName = `${repository.owner}/${repository.name}`;

  const [details, commits, pullRequests, issues] = await Promise.all([
    githubRequest(`/repos/${repoFullName}`, token, repoFullName),
    githubRequest(`/repos/${repoFullName}/commits?per_page=5`, token, repoFullName),
    githubRequest(`/repos/${repoFullName}/pulls?state=open&per_page=10`, token, repoFullName),
    githubRequest(`/repos/${repoFullName}/issues?state=open&per_page=20`, token, repoFullName),
  ]);

  return {
    id: repository.id,
    owner: details.owner?.login || repository.owner,
    name: details.name || repository.name,
    fullName: details.full_name || `${repository.owner}/${repository.name}`,
    url: details.html_url || repository.url,
    description: details.description || repository.description || "",
    defaultBranch: details.default_branch || repository.defaultBranch || "main",
    stars: Number(details.stargazers_count || 0),
    forks: Number(details.forks_count || 0),
    watchers: Number(details.subscribers_count || details.watchers_count || 0),
    openIssues: issues.filter((issue: GithubIssue) => !issue.pull_request).length,
    openPullRequests: pullRequests.length,
    commits: commits.map(mapGithubCommit),
    pullRequests: pullRequests.map(mapGithubPullRequest),
    issues: issues.filter((issue: GithubIssue) => !issue.pull_request).map(mapGithubIssue),
    syncedAt: new Date().toISOString(),
    source: "edge-function",
  };
}

async function githubRequest(path: string, token: string, repoFullName: string) {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": GITHUB_API_VERSION,
    },
  });

  if (!response.ok) {
    const githubMessage = await readGithubError(response);
    console.error("github-sync request failed", {
      repo: repoFullName,
      status: response.status,
      path,
      githubMessage,
    });

    if (response.status === 401) {
      throw new Error("Token do GitHub invalido ou expirado. Gere um novo token e atualize o secret GITHUB_TOKEN.");
    }

    if (response.status === 404) {
      throw new Error(
        `Nao consegui acessar ${repoFullName}. Confira se o owner/nome estao corretos e se o token do GitHub tem acesso a esse repositorio privado.`,
      );
    }

    if (response.status === 403) {
      throw new Error(`Token sem permissao suficiente para ${repoFullName}, ou limite da API do GitHub atingido.`);
    }

    throw new Error(`GitHub respondeu com status ${response.status} para ${repoFullName}.`);
  }

  return response.json();
}

async function readGithubError(response: Response) {
  try {
    const body = await response.json();
    return body?.message || "";
  } catch {
    return "";
  }
}

function mapGithubCommit(commit: GithubCommit) {
  return {
    sha: commit.sha,
    shortSha: commit.sha?.slice(0, 7) || "",
    message: firstLine(commit.commit?.message),
    author: commit.author?.login || commit.commit?.author?.name || "Autor desconhecido",
    date: commit.commit?.author?.date || commit.commit?.committer?.date,
    url: commit.html_url,
  };
}

function mapGithubPullRequest(pullRequest: GithubPullRequest) {
  return {
    id: pullRequest.id,
    number: pullRequest.number,
    title: pullRequest.title,
    author: pullRequest.user?.login || "Autor desconhecido",
    url: pullRequest.html_url,
    updatedAt: pullRequest.updated_at,
  };
}

function mapGithubIssue(issue: GithubIssue) {
  return {
    id: issue.id,
    number: issue.number,
    title: issue.title,
    author: issue.user?.login || "Autor desconhecido",
    url: issue.html_url,
    updatedAt: issue.updated_at,
    labels: issue.labels?.map((label) => label.name).slice(0, 3) || [],
  };
}

function firstLine(value = "") {
  return value.split("\n")[0] || "Commit sem mensagem";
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

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: corsHeaders,
  });
}

type Repository = {
  id: string;
  owner: string;
  name: string;
  url: string;
  defaultBranch: string;
  description: string;
};

type GithubCommit = {
  sha: string;
  html_url: string;
  author?: { login?: string };
  commit?: {
    message?: string;
    author?: { name?: string; date?: string };
    committer?: { date?: string };
  };
};

type GithubPullRequest = {
  id: number;
  number: number;
  title: string;
  html_url: string;
  updated_at: string;
  user?: { login?: string };
};

type GithubIssue = GithubPullRequest & {
  pull_request?: unknown;
  labels?: Array<{ name: string }>;
};
