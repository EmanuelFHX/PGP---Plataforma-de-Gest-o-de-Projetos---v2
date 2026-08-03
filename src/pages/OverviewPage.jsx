import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ActivityPanel, QuickActions } from "../components/Activity.jsx";
import { KanbanPreview } from "../components/Kanban.jsx";
import { OnboardingGuide } from "../components/OnboardingGuide.jsx";
import { ProjectFocus } from "../components/ProjectFocus.jsx";
import { Hero, PanelHeader, SummaryCard } from "../components/ui.jsx";
import { useProjects } from "../contexts/ProjectContext.jsx";
import { getActivityEvents } from "../services/activityApi.js";
import { getTasks } from "../services/tasksApi.js";

export function OverviewPage() {
  const navigate = useNavigate();
  const { activeProject, projectSource, projects } = useProjects();
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);

  useEffect(() => {
    let active = true;

    if (!activeProject) {
      setTasks([]);
      setEvents([]);
      return undefined;
    }

    getTasks(activeProject.id)
      .then((taskItems) => {
        if (active) setTasks(taskItems);
      })
      .catch(() => {
        if (active) setTasks([]);
      });

    getActivityEvents({ projectId: activeProject.id, limit: 6 })
      .then((activityEvents) => {
        if (active) setEvents(activityEvents);
      })
      .catch(() => {
        if (active) setEvents([]);
      });

    return () => {
      active = false;
    };
  }, [activeProject?.id]);

  const summary = useMemo(() => buildSummary(projects, tasks), [projects, tasks]);

  return (
    <>
      <Hero
        kicker="CENTRAL OPERACIONAL"
        title="Resumo do workspace"
        copy="Projeto ativo, tarefas e próximos movimentos em uma leitura rápida."
        pills={[
          [`${projects.length} projetos ativos`, "blue"],
          [`${Number(summary.openTasks)} tarefas abertas`, "amber"],
        ]}
      />

      <div className="data-source">
        {projectSource === "database" ? "Visão geral conectada à sua sessão" : "Base indisponível: crie ou recarregue seus projetos"}
      </div>

      <OnboardingGuide activeProject={activeProject} projects={projects} tasks={tasks} />

      <section className="overview-grid">
        <ProjectFocus project={activeProject} />
        <RecentSummary summary={summary} />
      </section>

      <section className="panel kanban-preview-panel">
        <PanelHeader kicker="FLUXO RECENTE" title="Preview do Kanban" action="Abrir Kanban" onAction={() => navigate("/kanban")} />
        <p className="panel-copy">Uma leitura rápida do fluxo principal do projeto ativo sem abrir o board completo.</p>
        {activeProject ? <KanbanPreview tasks={tasks} /> : <p className="panel-copy">Crie um projeto para começar a montar o fluxo de tarefas.</p>}
      </section>

      <section className="lower-grid">
        <ActivityPanel events={events} hasProjects={projects.length > 0} hasTasks={tasks.length > 0} />
        <QuickActions currentProjectId={activeProject?.id} />
      </section>
    </>
  );
}

function RecentSummary({ summary }) {
  return (
    <aside className="panel recent-summary">
      <div className="summary-title">
        <div>
          <span className="section-label">RESUMO RECENTE</span>
          <h3>Estado do workspace</h3>
        </div>
        <span className="badge muted">Hoje</span>
      </div>
      <div className="summary-grid">
        <SummaryCard label="PROJETOS ATIV..." value={summary.totalProjects} copy={`${summary.inProgressProjects} em andamento`} />
        <SummaryCard label="TAREFAS PEND..." value={summary.openTasks} copy={`${summary.testingTasks} em testes`} />
        <SummaryCard label="BUGS ABERTOS" value="00" copy="Veja o módulo Bugs" />
        <SummaryCard label="ENTREGAS PRÓ..." value={summary.upcoming} copy="Com prazo visível" />
      </div>
    </aside>
  );
}

function buildSummary(projects, tasks) {
  const inProgressProjects = projects.filter((project) => /andamento/i.test(project.status)).length;
  const openTasks = tasks.filter((task) => !/conclu/i.test(task.status)).length;
  const testingTasks = tasks.filter((task) => /teste/i.test(task.status)).length;
  const upcoming = projects.filter((project) => project.deadline && project.deadline !== "sem definição").length;

  return {
    totalProjects: pad(projects.length),
    inProgressProjects,
    openTasks: pad(openTasks),
    testingTasks,
    upcoming: pad(upcoming),
  };
}

function pad(value) {
  return value.toString().padStart(2, "0");
}
