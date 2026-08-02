import { useEffect, useMemo, useState } from "react";
import { DataTable } from "../components/DataTable.jsx";
import { FilterPanel } from "../components/Filters.jsx";
import { emptyTaskForm, formFromTask, payloadFromTaskForm, TaskFormModal } from "../components/TaskFormModal.jsx";
import { Hero, PanelHeader } from "../components/ui.jsx";
import { useProjects } from "../contexts/ProjectContext.jsx";
import { useWorkspaceUi } from "../contexts/WorkspaceUiContext.jsx";
import { createActivityEvent } from "../services/activityApi.js";
import { buildTaskStats, createTask, deleteTask, getTasks, nextPositionForStatus, sortTasks, updateTask } from "../services/tasksApi.js";
import { filterByQuery } from "../utils/search.js";

const initialFilters = { status: "all", priority: "all", owner: "all" };

export function TasksPage() {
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

    loadTasks(active);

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

  async function loadTasks(active = true) {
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
      const position = editingTask && !statusChanged ? editingTask.position : nextPositionForStatus(tasks, payload.status);
      const saved = editingTask
        ? await updateTask(editingTask.id, { ...editingTask, ...payload, position, projectId: activeProject.id })
        : await createTask(activeProject.id, { ...payload, position });

      await createActivityEvent({
        projectId: activeProject.id,
        type: editingTask ? "task.updated" : "task.created",
        title: editingTask ? "Tarefa atualizada" : "Tarefa criada",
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
        title: "Tarefa excluída",
        description: `${editingTask.title} foi removida do projeto.`,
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

  const ownerOptions = useMemo(() => buildOptions(tasks, "owner", "todos"), [tasks]);
  const visibleTasks = useMemo(() => {
    const searched = filterByQuery(tasks, searchQuery, ["title", "description", "status", "priority", "owner", "dueDate", "updatedAt", "tags"]);
    const filtered = searched.filter((task) => {
      const statusMatch = filters.status === "all" || task.status === filters.status;
      const priorityMatch = filters.priority === "all" || task.priority === filters.priority;
      const ownerMatch = filters.owner === "all" || task.owner === filters.owner;
      return statusMatch && priorityMatch && ownerMatch;
    });

    return sortTasks(filtered);
  }, [filters, searchQuery, tasks]);
  const stats = buildTaskStats(tasks);
  const openTasks = tasks.filter((task) => !/conclu/i.test(task.status)).length;
  const overdueTasks = tasks.filter((task) => /atrasada/i.test(task.dueDate)).length;

  return (
    <>
      <Hero
        kicker="OPERAÇÃO DETALHADA"
        title="Tarefas"
        copy="Prioridades, responsáveis e prazos do projeto ativo."
        pills={[
          [`${openTasks} tarefas abertas`, "blue"],
          [`${overdueTasks} atrasadas`, "amber"],
        ]}
      />

      <div className="data-source-row">
        <div className="data-source">
          {source === "database"
            ? searchQuery || hasActiveFilters(filters)
              ? `${visibleTasks.length} tarefa(s) visível(is)`
              : "Tarefas carregadas do Supabase"
            : source === "loading"
              ? "Carregando tarefas..."
              : "Base de tarefas indisponível: nenhum dado falso será exibido"}
        </div>
        {canEditActiveProject && (
          <button className="btn primary" onClick={openCreate}>
            Nova tarefa
          </button>
        )}
      </div>

      <FilterPanel
        controls={[
          { id: "status", label: "Status", value: filters.status, onChange: (value) => setFilters((current) => ({ ...current, status: value })), options: buildOptions(tasks, "status", "todos") },
          { id: "priority", label: "Prioridade", value: filters.priority, onChange: (value) => setFilters((current) => ({ ...current, priority: value })), options: buildOptions(tasks, "priority", "todas") },
          { id: "owner", label: "Responsável", value: filters.owner, onChange: (value) => setFilters((current) => ({ ...current, owner: value })), options: ownerOptions },
        ]}
        onClear={() => setFilters(initialFilters)}
        stats={stats}
      />
      <section className="panel table-panel">
        <PanelHeader kicker="LISTA OPERACIONAL" title="Tarefas do projeto" />
        <DataTable canEdit={canEditActiveProject} type="tasks" rows={visibleTasks} onEdit={openEdit} />
      </section>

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
