import { CheckCircle2, ChevronRight, Circle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

const STORAGE_KEY = "pgp:onboarding-guide-dismissed";

export function OnboardingGuide({ activeProject, projects = [], tasks = [] }) {
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(STORAGE_KEY) === "true");
  const steps = useMemo(() => buildSteps({ activeProject, projects, tasks }), [activeProject, projects, tasks]);
  const completeCount = steps.filter((step) => step.done).length;
  const nextStep = steps.find((step) => !step.done) || steps[steps.length - 1];

  useEffect(() => {
    if (dismissed) localStorage.setItem(STORAGE_KEY, "true");
  }, [dismissed]);

  if (dismissed) return null;

  return (
    <section className="panel onboarding-guide">
      <div className="onboarding-head">
        <div>
          <span className="section-label">COMECE POR AQUI</span>
          <h3>{completeCount === steps.length ? "Workspace pronto para operar" : nextStep.title}</h3>
          <p>{nextStep.copy}</p>
        </div>
        <button className="link-button" onClick={() => setDismissed(true)}>
          Ocultar
        </button>
      </div>

      <div className="onboarding-steps">
        {steps.map((step) => {
          const Icon = step.done ? CheckCircle2 : Circle;

          return (
            <button key={step.title} className={step.done ? "done" : ""} onClick={() => navigate(step.path)}>
              <Icon size={18} />
              <span>
                <strong>{step.title}</strong>
                <small>{step.short}</small>
              </span>
            </button>
          );
        })}
      </div>

      <button className="btn primary" onClick={() => navigate(nextStep.path)}>
        {nextStep.action}
        <ChevronRight size={18} />
      </button>
    </section>
  );
}

function buildSteps({ activeProject, projects, tasks }) {
  const hasProjects = projects.length > 0;
  const hasTasks = tasks.length > 0;
  const hasDoneTask = tasks.some((task) => /conclu/i.test(task.status));

  return [
    {
      title: "Crie ou abra um projeto",
      short: hasProjects ? `${projects.length} projeto${projects.length === 1 ? "" : "s"} no workspace` : "Base para todas as telas",
      copy: "O projeto ativo define quais tarefas, bugs, wiki, GitHub e mapa mental aparecem nas outras areas.",
      action: hasProjects && activeProject ? "Abrir projeto ativo" : "Criar primeiro projeto",
      path: hasProjects && activeProject ? `/projetos/${activeProject.id}` : "/projetos",
      done: hasProjects,
    },
    {
      title: "Cadastre tarefas",
      short: hasTasks ? `${tasks.length} tarefa${tasks.length === 1 ? "" : "s"} cadastrada${tasks.length === 1 ? "" : "s"}` : "Transforme ideias em acao",
      copy: "As tarefas alimentam a lista operacional, o Kanban e os indicadores principais.",
      action: "Abrir tarefas",
      path: "/tarefas",
      done: hasTasks,
    },
    {
      title: "Acompanhe pelo Kanban",
      short: hasDoneTask ? "Fluxo ja tem entrega concluida" : "Visualize andamento e gargalos",
      copy: "Use o Kanban para enxergar rapidamente o que esta parado, em execucao, em teste ou concluido.",
      action: "Abrir Kanban",
      path: "/kanban",
      done: hasDoneTask,
    },
  ];
}
