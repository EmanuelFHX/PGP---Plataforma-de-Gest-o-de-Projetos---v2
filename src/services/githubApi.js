import { hasSupabaseConfig, supabase } from "./supabaseClient.js";

const REPOSITORY_SELECT = "id,project_id,repo_owner,repo_name,repo_url,default_branch,description,created_at,updated_at";
const GITHUB_API_VERSION = "2022-11-28";

export async function getGithubRepositories(projectId) {
  if (!projectId) return [];

  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("github_repositories")
      .select(REPOSITORY_SELECT)
      .eq("project_id", projectId)
      .order("created_at", { ascending: true });

    if (error) throw new Error(error.message);
    return data.map(mapRepository);
  }

  return [];
}

export async function createGithubRepository(projectId, input) {
  if (!projectId) throw new Error("Crie ou selecione um projeto antes de conectar repositórios.");

  const payload = toSupabaseRepository(projectId, input);

  if (hasSupabaseConfig) {
    const { data, error } = await supabase.from("github_repositories").insert(payload).select(REPOSITORY_SELECT).single();

    if (error) throw new Error(error.message);
    return mapRepository(data);
  }

  throw new Error("A API local ainda não possui CRUD de GitHub.");
}

export async function updateGithubRepository(id, input) {
  const payload = toSupabaseRepository(input.projectId, input, id);

  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("github_repositories")
      .update(payload)
      .eq("id", id)
      .select(REPOSITORY_SELECT)
      .single();

    if (error) throw new Error(error.message);
    return mapRepository(data);
  }

  throw new Error("A API local ainda não possui CRUD de GitHub.");
}

export async function deleteGithubRepository(id) {
  if (hasSupabaseConfig) {
    const { error } = await supabase.from("github_repositories").delete().eq("id", id);

    if (error) throw new Error(error.message);
    return;
  }

  throw new Error("A API local ainda não possui CRUD de GitHub.");
}

export async function fetchGithubRepositorySnapshot(repository) {
  if (!repository?.owner || !repository?.name) {
    throw new Error("Repositorio sem dono ou nome para sincronizar.");
  }

  if (hasSupabaseConfig && repository.id && repository.projectId) {
    try {
      const { data, error } = await invokeGithubSync(repository);
      if (!error && data && !data.error) return data;

      if (data?.error && !isMissingFunctionError(data.error)) {
        throw new Error(data.error);
      }

      if (error && !isMissingFunctionError(error.message)) {
        throw new Error(error.message);
      }
    } catch (error) {
      if (!isMissingFunctionError(error.message)) throw error;
    }
  }

  const [details, commits, pullRequests, issues] = await Promise.all([
    githubRequest(`/repos/${repository.owner}/${repository.name}`),
    githubRequest(`/repos/${repository.owner}/${repository.name}/commits?per_page=5`),
    githubRequest(`/repos/${repository.owner}/${repository.name}/pulls?state=open&per_page=10`),
    githubRequest(`/repos/${repository.owner}/${repository.name}/issues?state=open&per_page=20`),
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
    openIssues: issues.filter((issue) => !issue.pull_request).length,
    openPullRequests: pullRequests.length,
    commits: commits.map(mapGithubCommit),
    pullRequests: pullRequests.map(mapGithubPullRequest),
    issues: issues.filter((issue) => !issue.pull_request).map(mapGithubIssue),
    syncedAt: new Date().toISOString(),
    source: "public-api",
  };
}

function mapRepository(repository) {
  return {
    id: repository.id,
    projectId: repository.project_id,
    owner: repository.repo_owner,
    name: repository.repo_name,
    url: repository.repo_url,
    defaultBranch: repository.default_branch,
    description: repository.description,
    updatedAt: repository.updated_at ? "há pouco" : "",
  };
}

async function invokeGithubSync(repository) {
  const { data, error } = await supabase.functions.invoke("github-sync", {
    body: {
      repositoryId: repository.id,
      projectId: repository.projectId,
    },
  });

  if (error) {
    throw new Error(await getFunctionErrorMessage(error));
  }

  return { data, error };
}

async function getFunctionErrorMessage(error) {
  const response = error.context || error.response;

  if (response?.json) {
    try {
      const body = await response.json();
      if (body?.error) return body.error;
      if (body?.message) return body.message;
    } catch {
      // The response body may already have been read by the client.
    }
  }

  if (response?.text) {
    try {
      const text = await response.text();
      if (text) return text;
    } catch {
      // Keep the fallback message below.
    }
  }

  return error.message || "Erro ao chamar a Edge Function do GitHub.";
}

async function githubRequest(path) {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": GITHUB_API_VERSION,
    },
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error("Repositorio nao encontrado ou privado para acesso publico.");
    }

    if (response.status === 403) {
      throw new Error("Limite da API do GitHub atingido ou acesso bloqueado.");
    }

    throw new Error(`GitHub respondeu com status ${response.status}.`);
  }

  return response.json();
}

function mapGithubCommit(commit) {
  return {
    sha: commit.sha,
    shortSha: commit.sha?.slice(0, 7) || "",
    message: firstLine(commit.commit?.message),
    author: commit.author?.login || commit.commit?.author?.name || "Autor desconhecido",
    date: commit.commit?.author?.date || commit.commit?.committer?.date,
    url: commit.html_url,
  };
}

function mapGithubPullRequest(pullRequest) {
  return {
    id: pullRequest.id,
    number: pullRequest.number,
    title: pullRequest.title,
    author: pullRequest.user?.login || "Autor desconhecido",
    url: pullRequest.html_url,
    updatedAt: pullRequest.updated_at,
  };
}

function mapGithubIssue(issue) {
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

function isMissingFunctionError(message = "") {
  return /function.*not.*found|not found|404|github-sync/i.test(message);
}

function toSupabaseRepository(projectId, input, existingId) {
  const parsed = parseRepositoryInput(input);

  return {
    id: existingId || input.id || crypto.randomUUID(),
    project_id: projectId || input.projectId,
    repo_owner: parsed.owner,
    repo_name: parsed.name,
    repo_url: parsed.url,
    default_branch: input.defaultBranch.trim() || "main",
    description: input.description.trim(),
  };
}

function parseRepositoryInput(input) {
  const rawUrl = input.url.trim();
  const owner = input.owner.trim();
  const name = input.name.trim();

  if (owner && name) {
    return {
      owner,
      name,
      url: rawUrl || `https://github.com/${owner}/${name}`,
    };
  }

  const match = rawUrl.match(/github\.com[:/](?<owner>[^/\s]+)\/(?<name>[^/\s.]+)(?:\.git)?/i);

  if (!match?.groups?.owner || !match?.groups?.name) {
    return { owner, name, url: rawUrl };
  }

  return {
    owner: match.groups.owner,
    name: match.groups.name,
    url: `https://github.com/${match.groups.owner}/${match.groups.name}`,
  };
}

async function getCurrentUserId() {
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    throw new Error("Sessão inválida. Entre novamente.");
  }

  return data.user.id;
}
