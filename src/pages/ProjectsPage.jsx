import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FilterPanel } from "../components/Filters.jsx";
import { emptyProjectForm, payloadFromForm, ProjectFormModal } from "../components/ProjectFormModal.jsx";
import { Badge, Hero, Progress, Tag, toneFor } from "../components/ui.jsx";
import { useProjects } from "../contexts/ProjectContext.jsx";
import { useWorkspaceUi } from "../contexts/WorkspaceUiContext.jsx";
import { createActivityEvent } from "../services/activityApi.js";
import { createProject, slugifyProjectName } from "../services/projectsApi.js";
import { filterByQuery } from "../utils/search.js";

const initialFilters = {
  sort: "recent",
  stack: "all",
  status: "all",
};

export function ProjectsPage() {
  const { projectSource, projects, refreshProjects, setActiveProjectId } = useProjects();
  const { searchQuery } = useWorkspaceUi();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [form, setForm] = useState(emptyProjectForm);
  const [feedback, setFeedback] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [filters, setFilters] = useState(initialFilters);

  useEffect(() => {
    function handleTopbarAction(event) {
      if (event.detail === "Novo projeto") {
        setIsCreateOpen(true);
      }
    }

    window.addEventListener("pgp:topbar-action", handleTopbarAction);

    return () => {
      window.removeEventListener("pgp:topbar-action", handleTopbarAction);
    };
  }, []);

  const stackOptions = useMemo(() => buildStackOptions(projects), [projects]);
  const statusOptions = useMemo(() => buildOptions(projects, "status", "todos"), [projects]);
  const visibleProjects = useMemo(() => {
    const searched = filterByQuery(projects, searchQuery, ["name", "description", "status", "phase", "deadline", "metric", "stack"]);
    const filtered = searched.filter((project) => {
      const stack = Array.isArray(project.stack) ? project.stack : [];
      const statusMatch = filters.status === "all" || project.status === filters.status;
      const stackMatch = filters.stack === "all" || stack.includes(filters.stack);
      return statusMatch && stackMatch;
    });

    return sortProjects(filtered, filters.sort);
  }, [filters, projects, searchQuery]);
  const stats = buildProjectStats(projects);
  const riskyProjects = projects.filter((project) => /risco/i.test(project.status)).length;

  async function handleCreateProject(event) {
    event.preventDefault();
    setFeedback("");

    if (!form.name.trim() || !form.description.trim()) {
      setFeedback("Nome e descrição são obrigatórios.");
      return;
    }

    setIsSaving(true);

    try {
      const created = await createProject({
        ...payloadFromForm(form),
        id: slugifyProjectName(form.name),
      });

      setActiveProjectId(created.id);
      await createActivityEvent({
        projectId: created.id,
        type: "project.created",
        title: "Projeto criado",
        description: `${created.name} foi adicionado ao portfólio.`,
        entityType: "project",
        entityId: created.id,
      });
      await refreshProjects();
      setForm(emptyProjectForm);
      setIsCreateOpen(false);
    } catch (error) {
      setFeedback(projectWriteError(error));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <Hero
        kicker="PORTFÓLIO ATIVO"
        title="Projetos"
        copy="Acompanhe status, progresso e contexto de cada frente."
        pills={[
          [`${projects.length} projetos ativos`, "blue"],
          [`${riskyProjects} em risco`, "red"],
        ]}
      />

      <div className="data-source-row">
        <div className="data-source">
          {projectSource === "database"
            ? searchQuery || hasActiveFilters(filters)
              ? `${visibleProjects.length} projeto(s) encontrado(s)`
              : "Projetos carregados do Supabase"
            : projectSource === "loading"
              ? "Carregando projetos..."
              : "Base indisponível: nenhum dado falso será exibido"}
        </div>
        <button className="btn primary" onClick={() => setIsCreateOpen(true)}>
          Novo projeto
        </button>
      </div>

      <FilterPanel
        controls={[
          { id: "status", label: "Status", value: filters.status, onChange: (value) => setFilters((current) => ({ ...current, status: value })), options: statusOptions },
          { id: "stack", label: "Stack", value: filters.stack, onChange: (value) => setFilters((current) => ({ ...current, stack: value })), options: stackOptions },
          {
            id: "sort",
            label: "Ordenar",
            value: filters.sort,
            onChange: (value) => setFilters((current) => ({ ...current, sort: value })),
            options: [
              { value: "recent", label: "recentes" },
              { value: "name", label: "nome A-Z" },
              { value: "progress_desc", label: "maior progresso" },
              { value: "progress_asc", label: "menor progresso" },
              { value: "deadline", label: "prazo" },
            ],
          },
        ]}
        onClear={() => setFilters(initialFilters)}
        stats={stats}
      />

      <section className="projects-grid">
        {visibleProjects.map((project) => (
          <ProjectCard key={project.id} project={project} onActivate={setActiveProjectId} />
        ))}
      </section>

      {projects.length === 0 && (
        <section className="panel empty-state">
          <span className="section-label">PORTFÓLIO</span>
          <h2>Nenhum projeto criado ainda</h2>
          <p>Crie o primeiro projeto do workspace para começar a organizar tarefas, kanban, bugs e documentação.</p>
          <button className="btn primary" onClick={() => setIsCreateOpen(true)}>
            Criar primeiro projeto
          </button>
        </section>
      )}

      {projects.length > 0 && visibleProjects.length === 0 && (
        <section className="panel empty-state">
          <span className="section-label">BUSCA</span>
          <h2>Nenhum projeto encontrado</h2>
          <p>Ajuste a busca ou limpe os filtros para encontrar projetos por nome, status, stack ou prazo.</p>
        </section>
      )}

      {isCreateOpen && (
        <ProjectFormModal
          feedback={feedback}
          form={form}
          isSaving={isSaving}
          onChange={setForm}
          onClose={() => {
            setIsCreateOpen(false);
            setFeedback("");
          }}
          onSubmit={handleCreateProject}
        />
      )}
    </>
  );
}

function ProjectCard({ onActivate, project }) {
  const navigate = useNavigate();
  const stack = Array.isArray(project.stack) ? project.stack : [];

  function openProject() {
    onActivate(project.id);
    navigate(`/projetos/${project.id}`);
  }

  return (
    <article className="project-card">
      <div className="project-card-head">
        <h3>{project.name}</h3>
        <Badge tone={toneFor(project.status)}>{project.status}</Badge>
      </div>
      <p>{project.description}</p>
      <div className="progress-label">
        <span>PROGRESSO</span>
        <strong>{project.progress}%</strong>
      </div>
      <Progress value={project.progress} />
      <div className="tag-list">{stack.length > 0 ? stack.map((item) => <Tag key={item}>{item}</Tag>) : <Tag>Sem stack</Tag>}</div>
      <div className="project-meta">
        <span>Prazo: {project.deadline}</span>
        <span>{project.metric}</span>
      </div>
      <div className="card-actions">
        <button className="btn primary" onClick={openProject}>
          Abrir
        </button>
        <button className="btn secondary" onClick={() => onActivate(project.id)}>
          Usar como ativo
        </button>
      </div>
    </article>
  );
}

function buildProjectStats(projects) {
  const total = projects.length.toString().padStart(2, "0");
  const inProgress = projects.filter((project) => /andamento/i.test(project.status)).length.toString().padStart(2, "0");
  const risky = projects.filter((project) => /risco/i.test(project.status)).length.toString().padStart(2, "0");
  const done = projects.filter((project) => /conclu|validado/i.test(project.status)).length.toString().padStart(2, "0");

  return [
    ["ATIVOS", total],
    ["EM ANDAMENTO", inProgress],
    ["EM RISCO", risky],
    ["CONCLUÍDOS", done],
  ];
}

function buildOptions(items, field, allLabel) {
  const values = Array.from(new Set(items.map((item) => item[field]).filter(Boolean)));
  return [{ value: "all", label: allLabel }, ...values.map((value) => ({ value, label: value }))];
}

function buildStackOptions(projects) {
  const values = Array.from(
    new Set(
      projects.flatMap((project) => {
        const stack = Array.isArray(project.stack) ? project.stack : [];
        return stack.filter(Boolean);
      }),
    ),
  );

  return [{ value: "all", label: "qualquer" }, ...values.map((value) => ({ value, label: value }))];
}

function sortProjects(projects, sort) {
  return [...projects].sort((a, b) => {
    if (sort === "name") return a.name.localeCompare(b.name);
    if (sort === "progress_desc") return Number(b.progress || 0) - Number(a.progress || 0);
    if (sort === "progress_asc") return Number(a.progress || 0) - Number(b.progress || 0);
    if (sort === "deadline") return compareDeadline(a.deadline, b.deadline);
    return 0;
  });
}

function compareDeadline(a, b) {
  const left = normalizeDeadline(a);
  const right = normalizeDeadline(b);
  return left.localeCompare(right);
}

function normalizeDeadline(value = "") {
  if (!value || /sem/i.test(value)) return "9999-99-99";

  const [day, month] = value.split(/\s+/);
  const monthIndex = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"].indexOf((month || "").slice(0, 3).toLowerCase());

  if (!day || monthIndex < 0) return value;
  return `2026-${String(monthIndex + 1).padStart(2, "0")}-${String(Number(day)).padStart(2, "0")}`;
}

function hasActiveFilters(filters) {
  return filters.status !== initialFilters.status || filters.stack !== initialFilters.stack || filters.sort !== initialFilters.sort;
}

function projectWriteError(error) {
  return error.message.includes("row-level security")
    ? "O Supabase bloqueou a escrita. Confira as policies de autenticação no arquivo supabase-auth-rls.sql."
    : error.message;
}
