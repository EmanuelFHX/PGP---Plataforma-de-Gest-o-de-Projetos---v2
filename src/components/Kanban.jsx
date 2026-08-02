import { useState } from "react";
import { groupTasksByBoard } from "../services/tasksApi.js";
import { Badge, Tag, toneFor } from "./ui.jsx";

export function KanbanPreview({ compact = false, tasks = [] }) {
  const columns = groupTasksByBoard(tasks);

  return (
    <div className={`kanban-preview ${compact ? "compact" : ""}`}>
      {columns.map((column) => (
        <section key={column.id}>
          <h4>
            {column.title}
            <span>{column.tasks.length}</span>
          </h4>
          {column.tasks.slice(0, compact ? 1 : 2).map((task) => (
            <article key={task.id || task.title}>
              <strong>{task.title}</strong>
              <div>
                <Badge tone={toneFor(task.priority)}>{task.priority}</Badge>
                <small>{task.dueDate || "sem prazo"}</small>
              </div>
            </article>
          ))}
          {column.tasks.length === 0 && <p className="empty-column">Nenhuma tarefa real.</p>}
        </section>
      ))}
    </div>
  );
}

export function KanbanBoard({ canEdit = true, tasks = [], onAddTask, onEditTask, onMoveTask }) {
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const columns = groupTasksByBoard(tasks);

  function handleDragStart(event, taskId) {
    if (!canEdit) return;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", taskId);
    setDraggedTaskId(taskId);
  }

  function handleColumnDrop(event, column) {
    if (!canEdit) return;
    event.preventDefault();
    event.stopPropagation();
    const taskId = event.dataTransfer.getData("text/plain") || draggedTaskId;
    clearDragState();

    if (!taskId) return;
    onMoveTask?.(taskId, column.statuses[0], null);
  }

  function handleCardDrop(event, column, targetTaskId) {
    if (!canEdit) return;
    event.preventDefault();
    event.stopPropagation();
    const taskId = event.dataTransfer.getData("text/plain") || draggedTaskId;
    clearDragState();

    if (!taskId || taskId === targetTaskId) return;
    onMoveTask?.(taskId, column.statuses[0], targetTaskId);
  }

  function clearDragState() {
    setDraggedTaskId(null);
    setDropTarget(null);
  }

  return (
    <section className="kanban-board">
      {columns.map((column) => (
        <section
          key={column.id}
          className={`kanban-column ${dropTarget === column.id ? "drop-target" : ""}`}
          onDragOver={(event) => {
            if (!canEdit) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setDropTarget(column.id);
          }}
          onDragLeave={() => setDropTarget(null)}
          onDrop={(event) => handleColumnDrop(event, column)}
        >
          <h3>
            <span>
              {column.title}
              <small>{column.helper}</small>
            </span>
            <b>{column.tasks.length}</b>
          </h3>
          {column.tasks.map((task) => (
            <article
              key={task.id || task.title}
              className={`kanban-card ${draggedTaskId === task.id ? "dragging" : ""} ${dropTarget === task.id ? "card-drop-target" : ""}`}
              draggable={canEdit}
              onDragStart={(event) => handleDragStart(event, task.id)}
              onDragEnd={clearDragState}
              onDragOver={(event) => {
                if (!canEdit) return;
                event.preventDefault();
                event.stopPropagation();
                event.dataTransfer.dropEffect = "move";
                setDropTarget(task.id);
              }}
              onDrop={(event) => handleCardDrop(event, column, task.id)}
            >
              <div>
                <strong>{task.title}</strong>
                <Badge tone={toneFor(task.priority)}>{task.priority}</Badge>
              </div>
              <div className="tag-list small">
                {(task.tags || []).map((tag) => (
                  <Tag key={tag}>{tag}</Tag>
                ))}
              </div>
              <footer>
                <small>{task.owner || "sem responsável"}</small>
                <small>{task.dueDate || "sem prazo"}</small>
              </footer>
              {canEdit && (
                <button className="card-edit-button" onClick={() => onEditTask?.(task)}>
                  Editar
                </button>
              )}
            </article>
          ))}
          {column.tasks.length === 0 && <p className="empty-column">{canEdit ? "Solte uma tarefa aqui para alterar o status." : "Nenhuma tarefa nesta etapa."}</p>}
          {canEdit && column.id === "todo" && (
            <button className="add-card" onClick={onAddTask}>
              + Adicionar tarefa
            </button>
          )}
        </section>
      ))}
    </section>
  );
}
