import { hasSupabaseConfig, supabase } from "./supabaseClient.js";

const BUG_SELECT = "id,project_id,title,description,status,severity,priority,environment,owner,updated_at";

export async function getBugs(projectId) {
  if (!projectId) return [];

  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("bugs")
      .select(BUG_SELECT)
      .eq("project_id", projectId)
      .order("updated_at", { ascending: false });

    if (error) throw new Error(error.message);
    return data.map(mapBug);
  }

  return [];
}

export async function createBug(projectId, input) {
  if (!projectId) throw new Error("Crie ou selecione um projeto antes de registrar bugs.");

  const payload = toSupabaseBug(projectId, input);

  if (hasSupabaseConfig) {
    const { data, error } = await supabase.from("bugs").insert(payload).select(BUG_SELECT).single();

    if (error) throw new Error(error.message);
    return mapBug(data);
  }

  throw new Error("A API local ainda não possui CRUD de bugs.");
}

export async function updateBug(id, input) {
  const payload = toSupabaseBug(input.projectId, input, id);

  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("bugs")
      .update(payload)
      .eq("id", id)
      .select(BUG_SELECT)
      .single();

    if (error) throw new Error(error.message);
    return mapBug(data);
  }

  throw new Error("A API local ainda não possui CRUD de bugs.");
}

export async function deleteBug(id) {
  if (hasSupabaseConfig) {
    const { error } = await supabase.from("bugs").delete().eq("id", id);

    if (error) throw new Error(error.message);
    return;
  }

  throw new Error("A API local ainda não possui CRUD de bugs.");
}

export function buildBugStats(bugs) {
  const open = bugs.filter((bug) => !/resolvido|fechado/i.test(bug.status)).length;
  const critical = bugs.filter((bug) => /crítica|critica/i.test(bug.severity)).length;
  const fixing = bugs.filter((bug) => /correção|corrigindo|análise|analise/i.test(bug.status)).length;
  const resolved = bugs.filter((bug) => /resolvido|fechado/i.test(bug.status)).length;
  const unassigned = bugs.filter((bug) => !bug.owner || /sem responsável/i.test(bug.owner)).length;

  return [
    ["ABERTOS", pad(open)],
    ["CRÍTICOS", pad(critical)],
    ["EM CORREÇÃO", pad(fixing)],
    ["RESOLVIDOS", pad(resolved)],
    ["SEM RESPONSÁVEL", pad(unassigned)],
  ];
}

function mapBug(bug) {
  return {
    id: bug.id,
    projectId: bug.project_id,
    title: bug.title,
    description: bug.description,
    status: bug.status,
    severity: bug.severity,
    priority: bug.priority,
    environment: bug.environment,
    owner: bug.owner,
    updatedAt: bug.updated_at ? "há pouco" : "",
  };
}

function toSupabaseBug(projectId, input, existingId) {
  return {
    id: existingId || input.id || crypto.randomUUID(),
    project_id: projectId || input.projectId,
    title: input.title.trim(),
    description: input.description.trim(),
    status: input.status,
    severity: input.severity,
    priority: input.priority,
    environment: input.environment.trim() || "Não definido",
    owner: input.owner.trim() || "Sem responsável",
  };
}

function pad(value) {
  return value.toString().padStart(2, "0");
}

async function getCurrentUserId() {
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    throw new Error("Sessão inválida. Entre novamente.");
  }

  return data.user.id;
}
