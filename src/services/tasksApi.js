import { hasSupabaseConfig, supabase } from "./supabaseClient.js";

const TASK_SELECT = "id,project_id,title,description,status,priority,owner,due_date,tags,position,updated_at";
const POSITION_STEP = 1000;

export const KANBAN_COLUMNS = [
  { id: "todo", title: "A Fazer", helper: "Entrada do fluxo", statuses: ["A Fazer"], tasks: [] },
  { id: "doing", title: "Em Desenvolvimento", helper: "Execução ativa", statuses: ["Em desenvolvimento", "Em andamento"], tasks: [] },
  { id: "testing", title: "Em Testes", helper: "Validação visual", statuses: ["Em testes", "Teste"], tasks: [] },
  { id: "done", title: "Concluído", helper: "Itens entregues", statuses: ["Concluída", "Concluído"], tasks: [] },
];

export async function getTasks(projectId) {
  if (!projectId) return [];

  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("tasks")
      .select(TASK_SELECT)
      .eq("project_id", projectId)
      .order("status", { ascending: true })
      .order("position", { ascending: true });

    if (error) throw new Error(error.message);
    return sortTasks(data.map(mapTask));
  }

  return [];
}

export async function createTask(projectId, input) {
  if (!projectId) throw new Error("Crie ou selecione um projeto antes de criar tarefas.");

  const payload = toSupabaseTask(projectId, input);

  if (hasSupabaseConfig) {
    const { data, error } = await supabase.from("tasks").insert(payload).select(TASK_SELECT).single();

    if (error) throw new Error(error.message);
    return mapTask(data);
  }

  throw new Error("A API local ainda não possui CRUD de tarefas.");
}

export async function updateTask(id, input) {
  const payload = toSupabaseTask(input.projectId, input, id);

  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("tasks")
      .update(payload)
      .eq("id", id)
      .select(TASK_SELECT)
      .single();

    if (error) throw new Error(error.message);
    return mapTask(data);
  }

  throw new Error("A API local ainda não possui CRUD de tarefas.");
}

export async function deleteTask(id) {
  if (hasSupabaseConfig) {
    const { error } = await supabase.from("tasks").delete().eq("id", id);

    if (error) throw new Error(error.message);
    return;
  }

  throw new Error("A API local ainda não possui CRUD de tarefas.");
}

export function buildTaskStats(tasks) {
  const open = tasks.filter((task) => !/conclu/i.test(task.status)).length;
  const inProgress = tasks.filter((task) => /desenvolvimento|andamento/i.test(task.status)).length;
  const overdue = tasks.filter((task) => /atrasada/i.test(task.dueDate)).length;
  const done = tasks.filter((task) => /conclu/i.test(task.status)).length;
  const high = tasks.filter((task) => /alta|crítica|critica|prior/i.test(task.priority)).length;

  return [
    ["ABERTAS", pad(open)],
    ["EM ANDAMENTO", pad(inProgress)],
    ["ATRASADAS", pad(overdue)],
    ["CONCLUÍDAS", pad(done)],
    ["ALTA PRIORIDADE", pad(high)],
  ];
}

export function groupTasksByBoard(tasks) {
  const columns = KANBAN_COLUMNS.map((column) => ({ ...column, tasks: [] }));

  for (const task of sortTasks(tasks)) {
    const column = columns.find((item) => item.id === getTaskColumnId(task.status)) ?? columns[0];
    column.tasks.push(task);
  }

  return columns;
}

export function getTaskColumnId(status = "") {
  const normalizedStatus = status.toLowerCase();
  return KANBAN_COLUMNS.find((column) => column.statuses.some((item) => item.toLowerCase() === normalizedStatus))?.id ?? "todo";
}

export function sortTasks(tasks) {
  return [...tasks].sort((a, b) => {
    const columnDiff = columnIndex(a.status) - columnIndex(b.status);
    if (columnDiff !== 0) return columnDiff;

    const positionDiff = Number(a.position || 0) - Number(b.position || 0);
    if (positionDiff !== 0) return positionDiff;

    return String(a.title || "").localeCompare(String(b.title || ""));
  });
}

export function nextPositionForStatus(tasks, status) {
  const columnId = getTaskColumnId(status);
  const sameColumnTasks = tasks.filter((task) => getTaskColumnId(task.status) === columnId);
  const maxPosition = sameColumnTasks.reduce((max, task) => Math.max(max, Number(task.position || 0)), 0);
  return maxPosition + POSITION_STEP;
}

function columnIndex(status) {
  return KANBAN_COLUMNS.findIndex((column) => column.id === getTaskColumnId(status));
}

function mapTask(task) {
  return {
    id: task.id,
    projectId: task.project_id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    owner: task.owner,
    dueDate: task.due_date,
    tags: Array.isArray(task.tags) ? task.tags : [],
    position: Number(task.position || 0),
    updatedAt: task.updated_at ? "há pouco" : "",
  };
}

function toSupabaseTask(projectId, input, existingId) {
  return {
    id: existingId || input.id || crypto.randomUUID(),
    project_id: projectId || input.projectId,
    title: input.title.trim(),
    description: input.description.trim(),
    status: input.status,
    priority: input.priority,
    owner: input.owner.trim() || "Sem responsável",
    due_date: input.dueDate.trim() || "sem prazo",
    tags: Array.isArray(input.tags) ? input.tags : [],
    position: Number(input.position || 0),
  };
}

function pad(value) {
  return value.toString().padStart(2, "0");
}
