import { useEffect, useMemo, useState } from "react";
import { FilterPanel } from "../components/Filters.jsx";
import { KanbanBoard } from "../components/Kanban.jsx";
import { emptyTaskForm, formFromTask, payloadFromTaskForm, TaskFormModal } from "../components/TaskFormModal.jsx";
import { Hero } from "../components/ui.jsx";
import { useProjects } from "../contexts/ProjectContext.jsx";
import { useWorkspaceUi } from "../contexts/WorkspaceUiContext.jsx";
import { createActivityEvent } from "../services/activityApi.js";
import { createTask, deleteTask, getTaskColumnId, getTasks, nextPositionForStatus, sortTasks, updateTask } from "../services/tasksApi.js";
import { filterByQuery } from "../utils/search.js";

const initialFilters = { status: "all", priority: "all", owner: "all" };
const POSITION_STEP = 1000;

export function KanbanPage() {
  const { activeProject, canEditActiveProject, projectSource } = useProjects();
  const { searchQuery } = useWorkspaceUi();
  const [tasks, setTasks] = useState([]);
  const [source, setSource] = useState("loading");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [form, setForm] = useState(emptyTaskForm);
  const [feedback, setFeedback] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [filters, setFilters] = useState(initialFilters);

  useEffect(() => {
    let active = true;
    loadBoard(active);
    return () => {
      active = false;
    };
  }, [activeProject?.id]);

  useEffect(() => {
    function handleTopbarAction(event) {
      if (event.detail === "Nova tarefa" && canEditActiveProject) openCreate();
    }

    window.addEventListener("pgp:topbar-action", handleTopbarAction);
    return () => window.removeEventListener("pgp:topbar-action", handleTopbarAction);
  }, [canEditActiveProject]);

  async function loadBoard(active = true) {
    if (!activeProject) {
      setTasks([]);
      setSource(projectSource === "unavailable" ? "unavailable" : "database");
      return;
    }

    try {
      const items = await getTasks(activeProject.id);
      if (!active) return;
      setTasks(sortTasks(items));
      setSource("database");
    } catch {
      if (!active) return;
      setTasks([]);
      setSource("unavailable");
    }
  }

  function openCreate() {
    if (!canEditActiveProject) return;
    setEditingTask(null);
    setForm(emptyTaskForm);
    setFeedback("");
    setIsModalOpen(true);
  }

  function openEdit(task) {
    if (!canEditActiveProject) return;
    setEditingTask(task);
    setForm(formFromTask(task));
    setFeedback("");
    setIsModalOpen(true);
  }

  async function handleMoveTask(taskId, status, beforeTaskId = null) {
    if (!canEditActiveProject) return;
    const task = tasks.find((item) => item.id === taskId);
    if (!task || !activeProject) return;

    const previousTasks = tasks;
    const nextTasks = reorderTasks(tasks, taskId, status, beforeTaskId);
    const changedTasks = nextTasks.filter((nextTask) => {
      const previousTask = previousTasks.find((item) => item.id === nextTask.id);
      return previousTask && (previousTask.status !== nextTask.status || Number(previousTask.position || 0) !== Number(nextTask.position || 0));
    });

    if (changedTasks.length === 0) return;

    setTasks(nextTasks);

    try {
      await Promise.all(changedTasks.map((item) => updateTask(item.id, { ...item, projectId: activeProject.id })));
      await createActivityEvent({
        projectId: activeProject.id,
        type: task.status === status ? "kanban.reordered" : "kanban.moved",
        title: task.status === status ? "Card reorganizado" : "Card movido",
        description: `${task.title} foi movida para ${status}.`,
        entityType: "kanban",
        entityId: task.id,
        metadata: { from: task.status, to: status },
      });
      setTasks((current) => sortTasks(current));
    } catch (error) {
      setTasks(previousTasks);
      setFeedback(taskWriteError(error));
      setEditingTask(task);
      setForm(formFromTask(task));
      setIsModalOpen(true);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback("");

    if (!canEditActiveProject) {
      setFeedback("Seu papel atual permite apenas visualizar este projeto.");
      return;
    }

    if (!activeProject) {
      setFeedback("Crie um projeto antes de cadastrar tarefas.");
      return;
    }

    if (!form.title.trim()) {
      setFeedback("Título é obrigatório.");
      return;
    }

    setIsSaving(true);

    try {
      const payload = payloadFromTaskForm(form);
      const statusChanged = editingTask && editingTask.status !== payload.status;
      const taskPosition = editingTask && !statusChanged ? editingTask.position : nextPositionForStatus(tasks, payload.status);
      const saved = editingTask
        ? await updateTask(editingTask.id, { ...editingTask, ...payload, position: taskPosition, projectId: activeProject.id })
        : await createTask(activeProject.id, { ...payload, position: taskPosition });

      await createActivityEvent({
        projectId: activeProject.id,
        type: editingTask ? "task.updated" : "task.created",
        title: editingTask ? "Tarefa atualizada no Kanban" : "Tarefa criada no Kanban",
        description: `${saved.title} está em ${saved.status}.`,
        entityType: "task",
        entityId: saved.id,
        metadata: { status: saved.status, priority: saved.priority },
      });

      setTasks((current) => {
        const withoutSaved = current.filter((task) => task.id !== saved.id);
        return sortTasks([...withoutSaved, saved]);
      });
      closeModal();
    } catch (error) {
      setFeedback(taskWriteError(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingTask) return;

    setIsSaving(true);
    setFeedback("");

    try {
      await deleteTask(editingTask.id);
      await createActivityEvent({
        projectId: activeProject?.id,
        type: "task.deleted",
        title: "Tarefa excluída no Kanban",
        description: `${editingTask.title} foi removida do board.`,
        entityType: "task",
        entityId: editingTask.id,
      });
      setTasks((current) => sortTasks(current.filter((task) => task.id !== editingTask.id)));
      closeModal();
    } catch (error) {
      setFeedback(taskWriteError(error));
    } finally {
      setIsSaving(false);
    }
  }

  function closeModal() {
    setIsModalOpen(false);
    setEditingTask(null);
    setForm(emptyTaskForm);
    setFeedback("");
  }

  const visibleTasks = useMemo(() => {
    const searched = filterByQuery(tasks, searchQuery, ["title", "description", "status", "priority", "owner", "dueDate", "tags"]);
    return searched.filter((task) => {
      const statusMatch = filters.status === "all" || task.status === filters.status;
      const priorityMatch = filters.priority === "all" || task.priority === filters.priority;
      const ownerMatch = filters.owner === "all" || task.owner === filters.owner;
      return statusMatch && priorityMatch && ownerMatch;
    });
  }, [filters, searchQuery, tasks]);
  const highPriority = tasks.filter((task) => /alta|crítica|critica|prior/i.test(task.priority)).length;

  return (
    <>
      <Hero
        kicker="FLUXO DO PROJETO"
        title="Kanban"
        copy="Mova tarefas entre etapas e acompanhe o fluxo do projeto."
        pills={[
          [`${tasks.length} tarefas no board`, "blue"],
          [`${highPriority} prioridades altas`, "amber"],
        ]}
      />

      <div className="data-source">
        {source === "database"
          ? searchQuery || hasActiveFilters(filters)
            ? `${visibleTasks.length} card(s) visível(is)`
            : "Board carregado do Supabase"
          : source === "loading"
            ? "Carregando board..."
            : "Base do board indisponível: nenhum dado falso será exibido"}
      </div>

      <FilterPanel
        controls={[
          { id: "status", label: "Status", value: filters.status, onChange: (value) => setFilters((current) => ({ ...current, status: value })), options: buildOptions(tasks, "status", "todos") },
          { id: "priority", label: "Prioridade", value: filters.priority, onChange: (value) => setFilters((current) => ({ ...current, priority: value })), options: buildOptions(tasks, "priority", "todas") },
          { id: "owner", label: "Responsável", value: filters.owner, onChange: (value) => setFilters((current) => ({ ...current, owner: value })), options: buildOptions(tasks, "owner", "todos") },
        ]}
        onClear={() => setFilters(initialFilters)}
      />
      <KanbanBoard canEdit={canEditActiveProject} tasks={visibleTasks} onAddTask={openCreate} onEditTask={openEdit} onMoveTask={handleMoveTask} />

      {isModalOpen && (
        <TaskFormModal
          feedback={feedback}
          form={form}
          isSaving={isSaving}
          mode={editingTask ? "edit" : "create"}
          onChange={setForm}
          onClose={closeModal}
          onDelete={handleDelete}
          onSubmit={handleSubmit}
        />
      )}
    </>
  );
}

function reorderTasks(tasks, taskId, destinationStatus, beforeTaskId) {
  const draggedTask = tasks.find((task) => task.id === taskId);
  if (!draggedTask) return tasks;

  const sourceColumnId = getTaskColumnId(draggedTask.status);
  const destinationColumnId = getTaskColumnId(destinationStatus);
  const remainingTasks = tasks.filter((task) => task.id !== taskId);
  const movedTask = { ...draggedTask, status: destinationStatus };
  const destinationTasks = sortTasks(remainingTasks.filter((task) => getTaskColumnId(task.status) === destinationColumnId));
  const foundIndex = beforeTaskId ? destinationTasks.findIndex((task) => task.id === beforeTaskId) : -1;
  const insertIndex = foundIndex >= 0 ? foundIndex : destinationTasks.length;

  destinationTasks.splice(insertIndex, 0, movedTask);

  const affectedColumnIds = new Set([sourceColumnId, destinationColumnId]);
  const recalculatedById = new Map();

  for (const columnId of affectedColumnIds) {
    const columnTasks =
      columnId === destinationColumnId
        ? destinationTasks
        : sortTasks(remainingTasks.filter((task) => getTaskColumnId(task.status) === columnId));

    columnTasks.forEach((task, index) => {
      recalculatedById.set(task.id, { ...task, position: (index + 1) * POSITION_STEP });
    });
  }

  return sortTasks(remainingTasks.concat(movedTask).map((task) => recalculatedById.get(task.id) ?? task));
}

function hasActiveFilters(filters) {
  return filters.status !== initialFilters.status || filters.priority !== initialFilters.priority || filters.owner !== initialFilters.owner;
}

function taskWriteError(error) {
  return error.message.includes("row-level security")
    ? "O Supabase bloqueou a escrita. Confira as policies de tarefas no arquivo supabase-tasks-schema.sql."
    : error.message;
}

function buildOptions(items, field, allLabel) {
  const values = Array.from(new Set(items.map((item) => item[field]).filter(Boolean)));
  return [{ value: "all", label: allLabel }, ...values.map((value) => ({ value, label: value }))];
}
