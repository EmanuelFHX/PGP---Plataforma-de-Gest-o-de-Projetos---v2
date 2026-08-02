import { Badge, toneFor } from "./ui.jsx";

export function DataTable({ canEdit = true, type, rows = [], onEdit }) {
  const headers =
    type === "tasks"
      ? ["TAREFA", "PROJETO", "STATUS", "PRIORIDADE", "RESPONSÁVEL", "PRAZO", "ATUALIZAÇÃO", ...(canEdit ? ["AÇÕES"] : [])]
      : ["ID / TÍTULO", "PROJETO", "STATUS", "SEVERIDADE", "PRIORIDADE", "AMBIENTE", "RESPONSÁVEL", "ATUALIZAÇÃO"];

  return (
    <div className={`data-table ${type} ${canEdit ? "" : "readonly"}`}>
      <header>
        {headers.map((header) => (
          <span key={header}>{header}</span>
        ))}
      </header>
      {rows.map((row) =>
        type === "tasks" ? (
          <TaskRow canEdit={canEdit} key={row.id} task={row} onEdit={onEdit} />
        ) : (
          <BugRow bug={row} canEdit={canEdit} key={row.id || row[0]} onEdit={onEdit} />
        ),
      )}
      {rows.length === 0 && (
        <article className="table-empty">
          <div>
            <strong>Nenhum registro real encontrado</strong>
            <p>Os dados aparecerão aqui quando forem criados na base conectada ou quando a busca encontrar correspondências.</p>
          </div>
        </article>
      )}
    </div>
  );
}

function TaskRow({ canEdit, task, onEdit }) {
  return (
    <article>
      <div>
        <strong>{task.title}</strong>
        <p>{task.description}</p>
      </div>
      <span>{task.projectName || task.projectId || "Projeto"}</span>
      <Badge tone={toneFor(task.status)}>{task.status}</Badge>
      <Badge tone={toneFor(task.priority)}>{task.priority}</Badge>
      <span>{task.owner || "sem responsável"}</span>
      <span className={task.dueDate === "Atrasada" ? "danger" : ""}>{task.dueDate || "sem prazo"}</span>
      <span>{task.updatedAt || "sem atualização"}</span>
      {canEdit && (
        <button onClick={() => onEdit?.(task)} aria-label={`Editar ${task.title}`}>
          ...
        </button>
      )}
    </article>
  );
}

function BugRow({ bug, canEdit, onEdit }) {
  const isArray = Array.isArray(bug);
  const title = isArray ? bug[0] : bug.title;
  const description = isArray ? bug[1] : bug.description;
  const status = isArray ? bug[2] : bug.status;
  const severity = isArray ? bug[3] : bug.severity;
  const priority = isArray ? bug[4] : bug.priority;
  const environment = isArray ? bug[5] : bug.environment;
  const owner = isArray ? bug[6] : bug.owner;
  const updatedAt = isArray ? bug[7] : bug.updatedAt;
  const project = isArray ? bug[8] : bug.projectName || bug.projectId;

  return (
    <article>
      <div>
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
      <span>{project || "Projeto"}</span>
      <Badge tone={toneFor(status)}>{status}</Badge>
      <Badge tone={toneFor(severity)}>{severity}</Badge>
      <Badge tone={toneFor(priority)}>{priority}</Badge>
      <span>{environment || "Não definido"}</span>
      <span>{owner || "sem responsável"}</span>
      {canEdit ? (
        <button onClick={() => onEdit?.(bug)} aria-label={`Editar ${title}`}>
          {updatedAt || "..."}
        </button>
      ) : (
        <span>{updatedAt || "sem atualização"}</span>
      )}
    </article>
  );
}
