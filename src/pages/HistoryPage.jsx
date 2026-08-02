import { Clock3, Database } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Hero, PanelHeader, toneFor } from "../components/ui.jsx";
import { useProjects } from "../contexts/ProjectContext.jsx";
import { useWorkspaceUi } from "../contexts/WorkspaceUiContext.jsx";
import { getActivityHistory } from "../services/activityApi.js";

const eventTypes = [
  ["", "Todos"],
  ["project", "Projetos"],
  ["task", "Tarefas"],
  ["kanban", "Kanban"],
  ["bug", "Bugs"],
  ["wiki", "Wiki"],
  ["github", "GitHub"],
  ["mindmap", "Mapa mental"],
  ["workspace", "Workspace"],
];

export function HistoryPage() {
  const { activeProjectId, projects } = useProjects();
  const { searchQuery } = useWorkspaceUi();
  const [events, setEvents] = useState([]);
  const [projectId, setProjectId] = useState("");
  const [type, setType] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setFeedback("");

    getActivityHistory({ projectId, type })
      .then((items) => {
        if (active) setEvents(items);
      })
      .catch((error) => {
        if (active) {
          setEvents([]);
          setFeedback(error.message);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [projectId, type]);

  const visibleEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return events;

    return events.filter((event) =>
      [event.title, event.description, event.entityType, event.type, event.projectId, event.userId].some((value) =>
        String(value || "").toLowerCase().includes(query),
      ),
    );
  }, [events, searchQuery]);
  const projectNameById = useMemo(() => new Map(projects.map((project) => [project.id, project.name])), [projects]);

  return (
    <>
      <Hero
        kicker="HISTORICO"
        title="Linha do tempo do workspace."
        copy="Eventos reais por projeto, modulo e usuario."
        pills={[
          [`${visibleEvents.length} eventos`, "blue"],
          [projectId ? "Projeto filtrado" : "Todos os projetos", "cyan"],
        ]}
      />

      <section className="panel history-filters">
        <label>
          Projeto
          <select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
            <option value="">Todos os projetos</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tipo
          <select value={type} onChange={(event) => setType(event.target.value)}>
            {eventTypes.map(([value, label]) => (
              <option key={value || "all"} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button className="btn secondary" onClick={() => setProjectId(activeProjectId)}>
          Projeto atual
        </button>
        <button className="btn secondary" onClick={() => { setProjectId(""); setType(""); }}>
          Limpar
        </button>
      </section>

      <section className="panel history-panel">
        <PanelHeader kicker="ATIVIDADE" title="Eventos registrados" />
        {feedback && <p className="form-feedback">{feedback}</p>}
        {isLoading ? (
          <p className="empty-copy">Carregando historico...</p>
        ) : visibleEvents.length === 0 ? (
          <p className="empty-copy">Nenhum evento encontrado.</p>
        ) : (
          <div className="history-list">
            {visibleEvents.map((event) => (
              <article className="history-item" key={event.id}>
                <span className={`activity-icon ${toneFor(event.type)}`}>
                  <Clock3 size={18} />
                </span>
                <div>
                  <div className="history-item-head">
                    <strong>{event.title}</strong>
                    <small>{event.time}</small>
                  </div>
                  <p>{event.description || "Evento registrado no workspace."}</p>
                  <span>
                    <Database size={14} />
                    {projectNameById.get(event.projectId) || event.projectId || "workspace"} / {event.entityType}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
