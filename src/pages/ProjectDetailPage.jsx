import { BookOpen, Bug, GitBranch, ListChecks, Network } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { KanbanPreview } from "../components/Kanban.jsx";
import { formFromProject, payloadFromForm, ProjectFormModal } from "../components/ProjectFormModal.jsx";
import { emptyTaskForm, payloadFromTaskForm, TaskFormModal } from "../components/TaskFormModal.jsx";
import { Avatar, Badge, MiniStat, ModuleCard, Note, PanelHeader, Progress, SummaryCard, Tag, toneFor } from "../components/ui.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useProjects } from "../contexts/ProjectContext.jsx";
import { createActivityEvent } from "../services/activityApi.js";
import { getBugs } from "../services/bugsApi.js";
import { getGithubRepositories } from "../services/githubApi.js";
import { getMindmapNodes } from "../services/mindmapApi.js";
import { addProjectMember, getProjectMembers, removeProjectMember, updateProjectMemberRole } from "../services/projectMembersApi.js";
import { getProfilesForProject, profileInitials, profileName } from "../services/profilesApi.js";
import { deleteProject, getProject, updateProject } from "../services/projectsApi.js";
import { buildTaskStats, createTask, getTasks } from "../services/tasksApi.js";
import { getWikiPages } from "../services/wikiApi.js";

const projectTabs = [
  { label: "Visão Geral", path: null },
  { label: "Tarefas", path: "/tarefas" },
  { label: "Kanban", path: "/kanban" },
  { label: "Bugs", path: "/bugs" },
  { label: "Wiki", path: "/wiki" },
  { label: "GitHub", path: "/github" },
  { label: "Mapa Mental", path: "/mapa-mental" },
  { label: "Configurações", path: null },
];

export function ProjectDetailPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const { refreshProjects, setActiveProjectId } = useProjects();
  const [project, setProject] = useState(null);
  const [status, setStatus] = useState("loading");
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [form, setForm] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [bugs, setBugs] = useState([]);
  const [wikiPages, setWikiPages] = useState([]);
  const [mindmapNodes, setMindmapNodes] = useState([]);
  const [repositories, setRepositories] = useState([]);
  const [members, setMembers] = useState([]);
  const [memberProfiles, setMemberProfiles] = useState([]);
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState("editor");
  const [memberFeedback, setMemberFeedback] = useState("");
  const [isMemberSaving, setIsMemberSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskForm, setTaskForm] = useState(emptyTaskForm);
  const [taskFeedback, setTaskFeedback] = useState("");
  const [isTaskSaving, setIsTaskSaving] = useState(false);
  const isOwner = project?.ownerId === user?.id;
  const currentMember = members.find((member) => member.email.toLowerCase() === user?.email?.toLowerCase());
  const currentRole = isOwner ? "owner" : currentMember?.role || "viewer";
  const canEditProjectContent = currentRole === "owner" || currentRole === "editor";

  useEffect(() => {
    let active = true;
    setStatus("loading");

    getProject(projectId)
      .then((item) => {
        if (!active) return;

        setProject(item);
        setForm(formFromProject(item));
        setActiveProjectId(item.id);
        setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("missing");
      });

    return () => {
      active = false;
    };
  }, [projectId, setActiveProjectId]);

  useEffect(() => {
    let active = true;

    getTasks(projectId).then((items) => active && setTasks(items)).catch(() => active && setTasks([]));
    getBugs(projectId).then((items) => active && setBugs(items)).catch(() => active && setBugs([]));
    getWikiPages(projectId).then((items) => active && setWikiPages(items)).catch(() => active && setWikiPages([]));
    getMindmapNodes(projectId).then((items) => active && setMindmapNodes(items)).catch(() => active && setMindmapNodes([]));
    getGithubRepositories(projectId).then((items) => active && setRepositories(items)).catch(() => active && setRepositories([]));
    getProjectMembers(projectId).then((items) => active && setMembers(items)).catch(() => active && setMembers([]));

    return () => {
      active = false;
    };
  }, [projectId]);

  useEffect(() => {
    let active = true;

    if (!project) {
      setMemberProfiles([]);
      return undefined;
    }

    getProfilesForProject({
      ownerId: project.ownerId,
      memberEmails: members.map((member) => member.email),
    })
      .then((items) => active && setMemberProfiles(items))
      .catch(() => active && setMemberProfiles([]));

    return () => {
      active = false;
    };
  }, [members, project]);

  useEffect(() => {
    function handleTopbarAction(event) {
      if (event.detail === "Editar" && project && project.ownerId === user?.id) {
        setIsEditOpen(true);
      }

      if (event.detail === "Nova tarefa" && project && canEditProjectContent) {
        setTaskForm(emptyTaskForm);
        setTaskFeedback("");
        setIsTaskModalOpen(true);
      }
    }

    window.addEventListener("pgp:topbar-action", handleTopbarAction);

    return () => {
      window.removeEventListener("pgp:topbar-action", handleTopbarAction);
    };
  }, [canEditProjectContent, project, user?.id]);

  function goToProjectModule(path) {
    if (!path || !project) return;

    setActiveProjectId(project.id);
    navigate(path);
  }

  async function handleEditProject(event) {
    event.preventDefault();
    setFeedback("");

    if (!form.name.trim() || !form.description.trim()) {
      setFeedback("Nome e descrição são obrigatórios.");
      return;
    }

    setIsSaving(true);

    try {
      const updated = await updateProject(project.id, payloadFromForm(form));
      await createActivityEvent({
        projectId: updated.id,
        type: "project.updated",
        title: "Projeto atualizado",
        description: `${updated.name} teve seus detalhes revisados.`,
        entityType: "project",
        entityId: updated.id,
      });
      setProject(updated);
      setForm(formFromProject(updated));
      await refreshProjects();
      setIsEditOpen(false);
    } catch (error) {
      setFeedback(projectWriteError(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteProject() {
    if (!isOwner || !project) return;

    const confirmed = window.confirm(`Excluir o projeto "${project.name}"? Esta acao nao pode ser desfeita.`);
    if (!confirmed) return;

    setIsSaving(true);
    setFeedback("");

    try {
      await createActivityEvent({
        projectId: project.id,
        type: "project.deleted",
        title: "Projeto excluido",
        description: `${project.name} foi removido do workspace.`,
        entityType: "project",
        entityId: project.id,
      }).catch(() => null);
      await deleteProject(project.id);
      await refreshProjects();
      navigate("/projetos", { replace: true });
    } catch (error) {
      setFeedback(projectWriteError(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCreateTask(event) {
    event.preventDefault();
    setTaskFeedback("");

    if (!canEditProjectContent) {
      setTaskFeedback("Seu papel atual permite apenas visualizar este projeto.");
      return;
    }

    if (!taskForm.title.trim()) {
      setTaskFeedback("Título é obrigatório.");
      return;
    }

    setIsTaskSaving(true);

    try {
      const created = await createTask(project.id, payloadFromTaskForm(taskForm));
      await createActivityEvent({
        projectId: project.id,
        type: "task.created",
        title: "Tarefa criada",
        description: `${created.title} foi adicionada pelo detalhe do projeto.`,
        entityType: "task",
        entityId: created.id,
        metadata: { status: created.status, priority: created.priority },
      });
      setTasks((current) => [...current, created]);
      setTaskForm(emptyTaskForm);
      setIsTaskModalOpen(false);
    } catch (error) {
      setTaskFeedback(taskWriteError(error));
    } finally {
      setIsTaskSaving(false);
    }
  }

  async function handleAddMember(event) {
    event.preventDefault();
    setMemberFeedback("");

    if (!memberEmail.trim()) {
      setMemberFeedback("Informe o e-mail do participante.");
      return;
    }

    setIsMemberSaving(true);

    try {
      const member = await addProjectMember(project.id, { email: memberEmail, role: memberRole });
      await createActivityEvent({
        projectId: project.id,
        type: "project.invite_sent",
        title: "Convite enviado",
        description: `${member.email} recebeu convite para participar do projeto.`,
        entityType: "project",
        entityId: project.id,
        metadata: { email: member.email, role: member.role },
      });
      setMembers((current) => {
        const withoutMember = current.filter((item) => item.id !== member.id);
        return [...withoutMember, member];
      });
      setMemberEmail("");
      setMemberRole("editor");
    } catch (error) {
      setMemberFeedback(projectMemberError(error));
    } finally {
      setIsMemberSaving(false);
    }
  }

  async function handleRemoveMember(member) {
    setMemberFeedback("");
    setIsMemberSaving(true);

    try {
      await removeProjectMember(member.id);
      await createActivityEvent({
        projectId: project.id,
        type: "project.member_removed",
        title: "Participante removido",
        description: `${member.email} foi removido do projeto.`,
        entityType: "project",
        entityId: project.id,
        metadata: { email: member.email },
      });
      setMembers((current) => current.filter((item) => item.id !== member.id));
    } catch (error) {
      setMemberFeedback(projectMemberError(error));
    } finally {
      setIsMemberSaving(false);
    }
  }

  async function handleUpdateMemberRole(member, role) {
    setMemberFeedback("");
    setIsMemberSaving(true);

    try {
      const updated = await updateProjectMemberRole(member.id, role);
      await createActivityEvent({
        projectId: project.id,
        type: "project.member_role_updated",
        title: "Papel de participante atualizado",
        description: `${updated.email} agora é ${role === "viewer" ? "visualizador" : "editor"}.`,
        entityType: "project",
        entityId: project.id,
        metadata: { email: updated.email, role: updated.role },
      });
      setMembers((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      setMemberFeedback(projectMemberError(error));
    } finally {
      setIsMemberSaving(false);
    }
  }

  if (status === "loading") {
    return <ProjectState title="Carregando projeto" copy="Buscando dados no Supabase..." />;
  }

  if (status === "missing" || !project) {
    return (
      <ProjectState
        title="Projeto não encontrado"
        copy="Esse projeto não existe na base atual ou ainda não foi sincronizado."
        action="Voltar para projetos"
        onAction={() => navigate("/projetos")}
      />
    );
  }

  const taskStats = buildTaskStats(tasks);
  const openTasks = taskStats[0][1];
  const doneTasks = taskStats[3][1];
  const openBugs = bugs.filter((bug) => !/resolvido|fechado/i.test(bug.status)).length.toString().padStart(2, "0");
  const wikiCount = wikiPages.length.toString().padStart(2, "0");
  const repositoryCount = repositories.length.toString().padStart(2, "0");
  const stack = Array.isArray(project.stack) ? project.stack : [];
  const teamCount = members.length + 1;
  const visibleProfiles = mergeProfiles(memberProfiles, profile);
  const ownerProfile = isOwner ? profile : visibleProfiles.find((item) => item.id === project.ownerId);

  return (
    <>
      <section className="panel detail-hero">
        <div className="detail-main">
          <div className="badge-row">
            <Badge tone={toneFor(project.status)}>{project.status}</Badge>
            <Badge tone="cyan">{project.phase}</Badge>
          </div>
          <h2>{project.name}</h2>
          <p>{project.description}</p>
          <div className="focus-content">
            <div className="inner-panel progress-panel">
              <div className="label-row">
                <span>PROGRESSO GERAL</span>
                <Badge tone="muted">Entrega em {project.deadline}</Badge>
              </div>
              <strong className="big-number">{project.progress}%</strong>
              <Progress value={project.progress} />
              <div className="mini-stats">
                <MiniStat label="FASE" value={project.phase} />
                <MiniStat label="TIME" value={`${teamCount} membro${teamCount === 1 ? "" : "s"}`} />
                <MiniStat label="PRÓXIMO MARCO" value={project.nextStep} />
              </div>
            </div>
            <div className="inner-panel">
              <span className="section-label">STACK E RESPONSÁVEIS</span>
              <div className="tag-list">
                {stack.length > 0 ? stack.map((item) => <Tag key={item}>{item}</Tag>) : <Tag>Sem stack</Tag>}
              </div>
              <div className="member-row">
                <Avatar>EU</Avatar>
                {isOwner ? (
                  <button className="btn primary" onClick={() => setIsEditOpen(true)}>
                    Editar projeto
                  </button>
                ) : (
                  <Badge tone={canEditProjectContent ? "cyan" : "muted"}>
                    {canEditProjectContent ? "Editor" : "Visualizador"}
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="detail-stats">
          <SummaryCard label="STATUS" value={project.status} compact />
          <SummaryCard label="PRAZO" value={project.deadline} compact />
          <SummaryCard label="TIME" value={`${teamCount} membro${teamCount === 1 ? "" : "s"}`} compact />
          <SummaryCard label="STACK" value={stack.slice(0, 2).join(" + ") || "Não definida"} compact />
        </div>
      </section>

      <section className="metric-strip">
        {[
          ["TAREFAS ABERTAS", openTasks],
          ["CONCLUÍDAS", doneTasks],
          ["BUGS", openBugs],
          ["REPOSITÓRIOS", repositoryCount],
          ["WIKI", wikiCount],
          ["NÓS", mindmapNodes.length.toString().padStart(2, "0")],
          ["PRÓXIMA ENTREGA", project.deadline],
        ].map(([label, value]) => (
          <SummaryCard key={label} label={label} value={value} compact />
        ))}
      </section>

      <nav className="tabs" aria-label="Módulos do projeto">
        {projectTabs.map((tab, index) => (
          <button key={tab.label} className={index === 0 ? "active" : ""} disabled={!tab.path} onClick={() => goToProjectModule(tab.path)}>
            {tab.label}
          </button>
        ))}
      </nav>

      <section className="detail-grid">
        <article className="panel">
          <span className="section-label">RESUMO DO PROJETO</span>
          <h3>Momento atual</h3>
          <Note title="Objetivo do ciclo atual">{project.description}</Note>
          <Note title="Entregas próximas">{project.nextStep}</Note>
        </article>
        <article className="panel">
          <PanelHeader kicker="FLUXO DO PROJETO" title="Preview do Kanban" action="Abrir board" onAction={() => goToProjectModule("/kanban")} />
          <KanbanPreview compact tasks={tasks} />
        </article>
      </section>

      <section className="panel members-panel">
        <PanelHeader kicker="COLABORAÇÃO" title="Participantes do projeto" />
        <p className="panel-copy">
          Seu papel neste projeto: {currentRole === "owner" ? "dono" : currentRole === "editor" ? "editor" : "visualizador"}.
        </p>
        <div className="members-list">
          <article className="member-card">
            <ProjectMemberAvatar fallback={isOwner ? user?.email : "Dono do projeto"} profile={ownerProfile} tone="blue" />
            <div>
              <strong>{memberDisplayName(ownerProfile, isOwner ? user?.email : "Dono do projeto")}</strong>
              <span>Dono</span>
            </div>
          </article>
          {members.map((member) => {
            const memberProfile = visibleProfiles.find((item) => item.email.toLowerCase() === member.email.toLowerCase());

            return (
              <article key={member.id} className="member-card">
                <ProjectMemberAvatar fallback={member.email} profile={memberProfile} tone="green" />
                <div>
                  <strong>{memberDisplayName(memberProfile, member.email)}</strong>
                  <span>
                    {member.role === "viewer" ? "Visualizador" : "Editor"}
                    {member.status === "pending" ? " pendente" : ""}
                  </span>
                </div>
                {isOwner && (
                  <div className="member-actions">
                    <select value={member.role} onChange={(event) => handleUpdateMemberRole(member, event.target.value)} disabled={isMemberSaving}>
                      <option value="editor">Editor</option>
                      <option value="viewer">Visualizador</option>
                    </select>
                    <button className="btn secondary danger-button" onClick={() => handleRemoveMember(member)} disabled={isMemberSaving}>
                      Remover
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {isOwner ? (
          <form className="member-form" onSubmit={handleAddMember}>
            <input value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} placeholder="email@exemplo.com" type="email" />
            <select value={memberRole} onChange={(event) => setMemberRole(event.target.value)}>
              <option value="editor">Editor</option>
              <option value="viewer">Visualizador</option>
            </select>
            <button className="btn primary" disabled={isMemberSaving}>
              {isMemberSaving ? "Salvando..." : "Enviar convite"}
            </button>
          </form>
        ) : (
          <p className="panel-copy">Apenas o dono do projeto pode adicionar ou remover participantes.</p>
        )}
        {memberFeedback && <p className="form-feedback">{memberFeedback}</p>}
      </section>

      <section className="module-grid">
        <ModuleCard title="Execução atual" kicker="TAREFAS" icon={ListChecks} text={`${openTasks} tarefas abertas conectadas ao ciclo atual do projeto.`} action="Abrir tarefas" onClick={() => goToProjectModule("/tarefas")} />
        <ModuleCard title="Saúde técnica" kicker="BUGS" icon={Bug} text={`${openBugs} bugs abertos conectados ao projeto.`} action="Abrir bugs" onClick={() => goToProjectModule("/bugs")} />
        <ModuleCard title="Documentação integrada" kicker="WIKI" icon={BookOpen} text={`${wikiCount} páginas reais conectadas ao projeto.`} action="Abrir wiki" onClick={() => goToProjectModule("/wiki")} />
        <ModuleCard title="Código conectado" kicker="GITHUB" icon={GitBranch} text={`${repositoryCount} repositórios vinculados ao projeto.`} action="Abrir GitHub" onClick={() => goToProjectModule("/github")} />
        <ModuleCard title="Planejamento visual" kicker="MAPA MENTAL" icon={Network} text={`${mindmapNodes.length} nós conectados ao raciocínio do projeto.`} action="Abrir mapa" onClick={() => goToProjectModule("/mapa-mental")} />
      </section>

      {isEditOpen && form && (
        <ProjectFormModal
          canDelete={isOwner}
          feedback={feedback}
          form={form}
          isSaving={isSaving}
          mode="edit"
          onChange={setForm}
          onClose={() => {
            setIsEditOpen(false);
            setFeedback("");
          }}
          onDelete={handleDeleteProject}
          onSubmit={handleEditProject}
        />
      )}

      {isTaskModalOpen && (
        <TaskFormModal
          feedback={taskFeedback}
          form={taskForm}
          isSaving={isTaskSaving}
          onChange={setTaskForm}
          onClose={() => {
            setIsTaskModalOpen(false);
            setTaskFeedback("");
          }}
          onSubmit={handleCreateTask}
        />
      )}
    </>
  );
}

function ProjectState({ title, copy, action, onAction }) {
  return (
    <section className="panel empty-state">
      <span className="section-label">PROJETOS</span>
      <h2>{title}</h2>
      <p>{copy}</p>
      {action && (
        <button className="btn primary" onClick={onAction}>
          {action}
        </button>
      )}
    </section>
  );
}

function ProjectMemberAvatar({ fallback, profile, tone }) {
  if (profile?.avatarUrl) {
    return (
      <span className={`avatar ${tone} image`}>
        <img src={profile.avatarUrl} alt="" />
      </span>
    );
  }

  return <Avatar tone={tone}>{profileInitials(profile, { email: fallback })}</Avatar>;
}

function memberDisplayName(profile, fallback) {
  if (profile?.displayName || profile?.username) {
    return profileName(profile, null);
  }

  return fallback || "Participante";
}

function mergeProfiles(profiles, currentProfile) {
  const byEmail = new Map();

  for (const item of profiles) {
    byEmail.set(item.email.toLowerCase(), item);
  }

  if (currentProfile?.email) {
    byEmail.set(currentProfile.email.toLowerCase(), currentProfile);
  }

  return [...byEmail.values()];
}

function projectWriteError(error) {
  return error.message.includes("row-level security")
    ? "O Supabase bloqueou a escrita. Confira as policies de autenticação no arquivo supabase-auth-rls.sql."
    : error.message;
}

function taskWriteError(error) {
  return error.message.includes("row-level security")
    ? "O Supabase bloqueou a escrita. Confira as policies de tarefas no arquivo supabase-tasks-schema.sql."
    : error.message;
}

function projectMemberError(error) {
  if (error.message.includes("row-level security")) {
    return "O Supabase bloqueou a ação. Confira o arquivo supabase-collaboration-schema.sql.";
  }

  if (error.message.includes("duplicate") || error.message.includes("unique")) {
    return "Esse participante já está vinculado ao projeto.";
  }

  return error.message;
}
