import { CheckCircle2, Columns3, Database, FileText, FolderKanban, GitBranch, ListChecks, Network, Wrench } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Deadline, PanelHeader } from "./ui.jsx";

const activityIcons = {
  bug: Wrench,
  github: GitBranch,
  kanban: Columns3,
  mindmap: Network,
  project: FolderKanban,
  task: ListChecks,
  wiki: FileText,
  workspace: Database,
};

export function ActivityPanel({ events = [], hasProjects = false, hasTasks = false }) {
  const navigate = useNavigate();

  return (
    <article className="panel activity-panel">
      <PanelHeader kicker="MOVIMENTO DO WORKSPACE" title="Atividade recente" action="Ver tudo" onAction={() => navigate("/historico")} />
      {events.length > 0 ? (
        events.map((event) => (
          <ActivityItem
            key={event.id}
            icon={activityIcons[event.entityType] || Database}
            title={event.title}
            copy={event.description}
            time={event.time}
            tone={toneForActivity(event.type)}
          />
        ))
      ) : hasProjects || hasTasks ? (
        <>
          <ActivityItem icon={Database} title="Dados reais carregados" copy="A visão geral está usando registros da sessão autenticada no Supabase." time="agora" />
          <ActivityItem icon={Columns3} title="Fluxo conectado" copy="Projetos e tarefas já alimentam os blocos operacionais principais." time="recente" tone="green" />
        </>
      ) : (
        <>
          <ActivityItem icon={Database} title="Nenhuma atividade real registrada" copy="Crie projetos e tarefas para preencher o histórico do workspace." time="agora" />
          <ActivityItem icon={CheckCircle2} title="Workspace protegido por login" copy="A sessão do Supabase controla o acesso aos dados do usuário." time="sistema" tone="green" />
        </>
      )}
    </article>
  );
}

export function QuickActions({ currentProjectId }) {
  const navigate = useNavigate();

  return (
    <article className="panel quick-panel">
      <span className="section-label">AÇÃO IMEDIATA</span>
      <h3>Próximos prazos e atalhos</h3>
      <Deadline title="Criar ou revisar projeto" copy="Base principal do workspace" badge="Hoje" />
      <Deadline title="Organizar tarefas" copy="Prioridade, responsável e posição operacional" badge="Próximo" />
      <Deadline title="Registrar contexto técnico" copy="Bugs, wiki, GitHub e mapa mental" badge="Depois" tone="blue" />
      <div className="quick-actions">
        <button className="btn primary" onClick={() => navigate("/projetos")}>Novo projeto</button>
        <button className="btn secondary" onClick={() => navigate("/tarefas")}>Abrir tarefas</button>
        <button className="btn secondary" onClick={() => navigate("/kanban")}>Abrir Kanban</button>
        <button className="btn secondary" onClick={() => navigate(currentProjectId ? `/projetos/${currentProjectId}` : "/projetos")}>Projeto atual</button>
      </div>
    </article>
  );
}

function ActivityItem({ icon: Icon, title, copy, time, tone = "blue" }) {
  return (
    <article className="activity-item">
      <span className={`activity-icon ${tone}`}>
        <Icon size={18} />
      </span>
      <div>
        <strong>{title}</strong>
        <p>{copy}</p>
        <small>{time}</small>
      </div>
    </article>
  );
}

function toneForActivity(type = "") {
  if (/delete|bug/i.test(type)) return "amber";
  if (/done|resolved|created/i.test(type)) return "green";
  return "blue";
}
