import { GitBranch } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { GithubRepositoryModal, emptyGithubRepositoryForm, formFromGithubRepository, payloadFromGithubRepositoryForm } from "../components/GithubRepositoryModal.jsx";
import { Hero, MiniStat, Note, SummaryCard } from "../components/ui.jsx";
import { useProjects } from "../contexts/ProjectContext.jsx";
import { useWorkspaceUi } from "../contexts/WorkspaceUiContext.jsx";
import { createActivityEvent } from "../services/activityApi.js";
import {
  connectGithubAccount,
  disconnectGithubAccount,
  getGithubConnectionStatus,
} from "../services/githubConnectionsApi.js";
import {
  createGithubRepository,
  deleteGithubRepository,
  fetchGithubRepositorySnapshot,
  getGithubRepositories,
  updateGithubRepository,
} from "../services/githubApi.js";
import { filterByQuery } from "../utils/search.js";

const GITHUB_FEEDBACK_KEY = "pgp:github-oauth-feedback";

export function GithubPage() {
  const { activeProject, canEditActiveProject, projectSource } = useProjects();
  const { searchQuery } = useWorkspaceUi();
  const [repositories, setRepositories] = useState([]);
  const [source, setSource] = useState("loading");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRepository, setEditingRepository] = useState(null);
  const [form, setForm] = useState(emptyGithubRepositoryForm);
  const [feedback, setFeedback] = useState("");
  const [syncFeedback, setSyncFeedback] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isConnectingGithub, setIsConnectingGithub] = useState(false);
  const [githubConnection, setGithubConnection] = useState(null);
  const [snapshot, setSnapshot] = useState(null);

  const visibleRepositories = useMemo(
    () => filterByQuery(repositories, searchQuery, ["owner", "name", "url", "description", "defaultBranch", "updatedAt"]),
    [repositories, searchQuery],
  );
  const mainRepository = useMemo(() => visibleRepositories[0] ?? null, [visibleRepositories]);

  const githubStats = {
    commits: snapshot?.commits.length || 0,
    pullRequests: snapshot?.openPullRequests || 0,
    issues: snapshot?.openIssues || 0,
    stars: snapshot?.stars || 0,
  };

  useEffect(() => {
    let active = true;
    loadRepositories(active);
    return () => {
      active = false;
    };
  }, [activeProject?.id]);

  useEffect(() => {
    function handleTopbarAction(event) {
      if (event.detail === "Conectar" && canEditActiveProject) openCreate();
      if (event.detail === "Sincronizar") syncRepository(mainRepository);
    }

    window.addEventListener("pgp:topbar-action", handleTopbarAction);
    return () => window.removeEventListener("pgp:topbar-action", handleTopbarAction);
  }, [canEditActiveProject, mainRepository, isSyncing]);

  useEffect(() => {
    if (mainRepository) syncRepository(mainRepository, { silent: true });
    if (!mainRepository) setSnapshot(null);
  }, [mainRepository?.id]);

  useEffect(() => {
    let active = true;

    refreshGithubConnection(active);

    const callbackFeedback = localStorage.getItem(GITHUB_FEEDBACK_KEY);
    if (callbackFeedback) {
      setSyncFeedback(callbackFeedback);
      localStorage.removeItem(GITHUB_FEEDBACK_KEY);
    }

    const params = new URLSearchParams(window.location.search);
    const githubOauth = params.get("github_oauth");
    if (githubOauth === "connected") {
      const githubUser = params.get("github_user");
      setSyncFeedback(`Conta GitHub conectada${githubUser ? ` como ${githubUser}` : ""}.`);
      window.history.replaceState({}, "", "/github");
      refreshGithubConnection(true);
    }

    if (githubOauth === "error") {
      setSyncFeedback(params.get("message") || "Nao foi possivel conectar a conta GitHub.");
      window.history.replaceState({}, "", "/github");
    }

    function handleGithubConnected(event) {
      setGithubConnection(event.detail);
      setSyncFeedback("Conta GitHub conectada. Agora a sincronizacao usa o token desse usuario.");
    }

    window.addEventListener("pgp:github-connected", handleGithubConnected);

    return () => {
      active = false;
      window.removeEventListener("pgp:github-connected", handleGithubConnected);
    };
  }, []);

  async function refreshGithubConnection(active = true) {
    try {
      const connection = await getGithubConnectionStatus();
      if (active) setGithubConnection(connection);
    } catch (error) {
      if (active) {
        setGithubConnection(null);
        setSyncFeedback(error.message);
      }
    }
  }

  async function loadRepositories(active = true) {
    if (!activeProject) {
      setRepositories([]);
      setSource(projectSource === "unavailable" ? "unavailable" : "database");
      return;
    }

    try {
      const items = await getGithubRepositories(activeProject.id);
      if (!active) return;
      setRepositories(items);
      setSource("database");
      setSnapshot(null);
    } catch {
      if (!active) return;
      setRepositories([]);
      setSource("unavailable");
    }
  }

  function openCreate() {
    if (!canEditActiveProject) return;
    setEditingRepository(null);
    setForm(emptyGithubRepositoryForm);
    setFeedback("");
    setIsModalOpen(true);
  }

  function openEdit(repository) {
    if (!canEditActiveProject) {
      window.open(repository.url, "_blank", "noopener,noreferrer");
      return;
    }

    setEditingRepository(repository);
    setForm(formFromGithubRepository(repository));
    setFeedback("");
    setIsModalOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback("");

    if (!canEditActiveProject) {
      setFeedback("Seu papel atual permite apenas visualizar este projeto.");
      return;
    }

    if (!activeProject) {
      setFeedback("Crie um projeto antes de conectar repositorios.");
      return;
    }

    if (!form.url.trim() && (!form.owner.trim() || !form.name.trim())) {
      setFeedback("Informe a URL do GitHub ou o dono e nome do repositorio.");
      return;
    }

    setIsSaving(true);

    try {
      const payload = payloadFromGithubRepositoryForm(form);
      const saved = editingRepository
        ? await updateGithubRepository(editingRepository.id, { ...editingRepository, ...payload, projectId: activeProject.id })
        : await createGithubRepository(activeProject.id, payload);

      await createActivityEvent({
        projectId: activeProject.id,
        type: editingRepository ? "github.updated" : "github.connected",
        title: editingRepository ? "Repositorio atualizado" : "Repositorio conectado",
        description: `${saved.owner}/${saved.name} foi vinculado ao projeto.`,
        entityType: "github",
        entityId: saved.id,
        metadata: { url: saved.url, defaultBranch: saved.defaultBranch },
      });

      setRepositories((current) => {
        const withoutSaved = current.filter((repository) => repository.id !== saved.id);
        return [...withoutSaved, saved];
      });
      closeModal();
      syncRepository(saved, { silent: true });
    } catch (error) {
      setFeedback(githubWriteError(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingRepository) return;

    setIsSaving(true);
    setFeedback("");

    try {
      await deleteGithubRepository(editingRepository.id);
      await createActivityEvent({
        projectId: activeProject?.id,
        type: "github.deleted",
        title: "Repositorio removido",
        description: `${editingRepository.owner}/${editingRepository.name} foi desvinculado do projeto.`,
        entityType: "github",
        entityId: editingRepository.id,
      });
      setRepositories((current) => current.filter((repository) => repository.id !== editingRepository.id));
      closeModal();
    } catch (error) {
      setFeedback(githubWriteError(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConnectGithub() {
    setIsConnectingGithub(true);
    setSyncFeedback("");

    try {
      await connectGithubAccount();
    } catch (error) {
      setSyncFeedback(error.message);
      setIsConnectingGithub(false);
    }
  }

  async function handleDisconnectGithub() {
    setIsConnectingGithub(true);
    setSyncFeedback("");

    try {
      await disconnectGithubAccount();
      setGithubConnection(null);
      setSyncFeedback("Conta GitHub desconectada deste usuario.");
    } catch (error) {
      setSyncFeedback(error.message);
    } finally {
      setIsConnectingGithub(false);
    }
  }

  async function syncRepository(repository, options = {}) {
    if (!repository || isSyncing) return;

    setIsSyncing(true);
    if (!options.silent) setSyncFeedback("");

    try {
      const nextSnapshot = await fetchGithubRepositorySnapshot(repository);
      setSnapshot(nextSnapshot);

      if (canEditActiveProject && activeProject) {
        const updated = await updateGithubRepository(repository.id, {
          ...repository,
          projectId: activeProject.id,
          owner: nextSnapshot.owner,
          name: nextSnapshot.name,
          url: nextSnapshot.url,
          defaultBranch: nextSnapshot.defaultBranch,
          description: nextSnapshot.description || repository.description,
        });

        setRepositories((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      }

      if (!options.silent && activeProject) {
        await createActivityEvent({
          projectId: activeProject.id,
          type: "github.synced",
          title: "GitHub sincronizado",
          description: `${nextSnapshot.fullName} sincronizado com commits, PRs e issues.`,
          entityType: "github",
          entityId: repository.id,
          metadata: {
            commits: nextSnapshot.commits.length,
            pullRequests: nextSnapshot.openPullRequests,
            issues: nextSnapshot.openIssues,
          },
        });
        setSyncFeedback("Repositorio sincronizado com o GitHub.");
      }
    } catch (error) {
      setSyncFeedback(error.message);
    } finally {
      setIsSyncing(false);
    }
  }

  function closeModal() {
    setIsModalOpen(false);
    setEditingRepository(null);
    setForm(emptyGithubRepositoryForm);
    setFeedback("");
  }

  return (
    <>
      <Hero
        kicker="INTEGRACAO TECNICA"
        title="GitHub"
        copy="Repositorio, commits, pull requests e issues conectados ao projeto."
        pills={[
          [`${repositories.length} repositorios conectados`, "cyan"],
          [`${githubStats.commits} commits sincronizados`, "blue"],
        ]}
      />

      <div className="data-source-row github-control-bar">
        <div className="github-status-card">
          <span className="section-label">DADOS</span>
          <strong>
            {source === "database"
              ? searchQuery
                ? `${visibleRepositories.length} repositorio(s) encontrado(s)`
                : "Repositorios carregados"
              : source === "loading"
                ? "Carregando GitHub"
                : "GitHub indisponivel"}
          </strong>
          <small>{source === "database" ? "Sincronizados com o Supabase" : "Nenhum dado falso exibido"}</small>
        </div>

        <div className="github-status-card github-connection-status">
          <span className="section-label">CONTA</span>
          {githubConnection ? (
            <>
              <strong>GitHub conectado</strong>
              <small>{githubConnection.username || "usuario GitHub"}</small>
              <button className="link-button" onClick={handleDisconnectGithub} disabled={isConnectingGithub}>
                Desconectar
              </button>
            </>
          ) : (
            <>
              <strong>GitHub nao conectado</strong>
              <small>Conecte sua conta para acessar repos privados.</small>
              <button className="btn secondary github-connect-button" onClick={handleConnectGithub} disabled={isConnectingGithub}>
                <GitBranch size={18} />
                {isConnectingGithub ? "Conectando..." : "Conectar GitHub"}
              </button>
            </>
          )}
        </div>

        {canEditActiveProject && (
          <div className="github-toolbar">
            <span className="section-label">ACOES</span>
            <div>
              <button className="btn secondary" disabled={!mainRepository || isSyncing} onClick={() => syncRepository(mainRepository)}>
                {isSyncing ? "Sincronizando..." : "Sincronizar"}
              </button>
              <button className="btn primary" onClick={openCreate}>
                Conectar repositorio
              </button>
            </div>
          </div>
        )}
      </div>

      {syncFeedback && <p className="form-feedback neutral-feedback github-sync-feedback">{syncFeedback}</p>}

      <section className="metric-strip github-strip">
        <SummaryCard label="REPOSITORIOS" value={repositories.length.toString().padStart(2, "0")} compact />
        <SummaryCard label="COMMITS" value={githubStats.commits.toString().padStart(2, "0")} compact />
        <SummaryCard label="PRS ABERTAS" value={githubStats.pullRequests.toString().padStart(2, "0")} compact />
        <SummaryCard label="ISSUES" value={githubStats.issues.toString().padStart(2, "0")} compact />
      </section>

      <section className="github-grid">
        <article className="panel repo-card">
          <span className="section-label">REPOSITORIO PRINCIPAL</span>
          {mainRepository ? (
            <>
              <h2>{mainRepository.owner}/{mainRepository.name}</h2>
              <p>{snapshot?.description || mainRepository.description || "Repositorio conectado ao projeto."}</p>
              <div className="mini-stats">
                <MiniStat label="BRANCH PRINCIPAL" value={snapshot?.defaultBranch || mainRepository.defaultBranch} />
                <MiniStat label="STARS" value={githubStats.stars.toString()} />
                <MiniStat label="SINCRONIZADO" value={snapshot?.syncedAt ? "agora" : mainRepository.updatedAt || "pendente"} />
              </div>
              <div className="github-actions">
                <a className="btn primary" href={snapshot?.url || mainRepository.url} target="_blank" rel="noreferrer">
                  Abrir no GitHub
                </a>
                {canEditActiveProject && (
                  <button className="btn secondary" onClick={() => openEdit(mainRepository)}>
                    Editar
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <h2>{searchQuery ? "Nenhum repositorio encontrado" : "Nenhum repositorio conectado"}</h2>
              <p>{searchQuery ? "Ajuste a busca para localizar outro repositorio." : "Conecte o primeiro repositorio para criar o vinculo tecnico do projeto ativo."}</p>
            </>
          )}
        </article>

        <article className="panel">
          <span className="section-label">REPOSITORIOS</span>
          <h3>Conectados ao projeto</h3>
          {visibleRepositories.length === 0 && <Note title="Sem dados reais">Nenhum repositorio encontrado no workspace.</Note>}
          {visibleRepositories.map((repository) => (
            <button key={repository.id} className="repo-list-item" onClick={() => openEdit(repository)}>
              <strong>{repository.owner}/{repository.name}</strong>
              <span>{repository.defaultBranch}</span>
            </button>
          ))}
        </article>

        <article className="panel">
          <span className="section-label">ATIVIDADE RECENTE</span>
          <h3>Commits do projeto</h3>
          {snapshot?.commits.length > 0 ? (
            <div className="github-live-list">
              {snapshot.commits.map((commit) => (
                <a href={commit.url} key={commit.sha} target="_blank" rel="noreferrer">
                  <strong>{commit.message}</strong>
                  <span>{commit.shortSha} - {commit.author}</span>
                </a>
              ))}
            </div>
          ) : (
            <Note title="Sem commits carregados">Sincronize um repositorio publico para listar commits recentes.</Note>
          )}
        </article>

        <article className="panel">
          <span className="section-label">ISSUES E PRS</span>
          <h3>Itens vinculados</h3>
          {snapshot && (snapshot.pullRequests.length > 0 || snapshot.issues.length > 0) ? (
            <div className="github-live-list">
              {snapshot.pullRequests.map((pullRequest) => (
                <a href={pullRequest.url} key={`pr-${pullRequest.id}`} target="_blank" rel="noreferrer">
                  <strong>PR #{pullRequest.number} - {pullRequest.title}</strong>
                  <span>{pullRequest.author}</span>
                </a>
              ))}
              {snapshot.issues.map((issue) => (
                <a href={issue.url} key={`issue-${issue.id}`} target="_blank" rel="noreferrer">
                  <strong>Issue #{issue.number} - {issue.title}</strong>
                  <span>{issue.author}</span>
                </a>
              ))}
            </div>
          ) : (
            <Note title="Sem itens abertos">Sincronize para carregar pull requests e issues abertos.</Note>
          )}
        </article>
      </section>

      {isModalOpen && (
        <GithubRepositoryModal
          feedback={feedback}
          form={form}
          isSaving={isSaving}
          mode={editingRepository ? "edit" : "create"}
          onChange={setForm}
          onClose={closeModal}
          onDelete={handleDelete}
          onSubmit={handleSubmit}
        />
      )}
    </>
  );
}

function githubWriteError(error) {
  return error.message.includes("row-level security")
    ? "O Supabase bloqueou a escrita. Confira as policies do GitHub no arquivo supabase-github-schema.sql."
    : error.message;
}
