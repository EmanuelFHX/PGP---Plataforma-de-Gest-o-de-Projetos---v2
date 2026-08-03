import { hasSupabaseConfig, supabase } from "./supabaseClient.js";

const API_URL = "http://127.0.0.1:3333/api";
const PROJECT_SELECT = "id,user_id,name,description,status,progress,deadline,phase,team,next_step,stack,metric,secondary_action";

export async function getProjects() {
  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("projects")
      .select(PROJECT_SELECT)
      .order("created_at", { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    return data.map(mapSupabaseProject);
  }

  const response = await fetch(`${API_URL}/projects`);

  if (!response.ok) {
    throw new Error("Não foi possível carregar os projetos.");
  }

  return response.json();
}

export async function getProject(id) {
  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("projects")
      .select(PROJECT_SELECT)
      .eq("id", id)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return mapSupabaseProject(data);
  }

  const response = await fetch(`${API_URL}/projects/${id}`);

  if (!response.ok) {
    throw new Error("Projeto não encontrado.");
  }

  return response.json();
}

export async function createProject(input) {
  const payload = toSupabaseProject(input);

  if (hasSupabaseConfig) {
    const { data, error } = await supabase.from("projects").insert(payload).select(PROJECT_SELECT).single();

    if (error) {
      throw new Error(error.message);
    }

    return mapSupabaseProject(data);
  }

  const response = await fetch(`${API_URL}/projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toLocalProject(input, payload)),
  });

  if (!response.ok) {
    throw new Error("Não foi possível criar o projeto.");
  }

  return response.json();
}

export async function updateProject(id, input) {
  const payload = toSupabaseProject({ ...input, id });

  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("projects")
      .update(payload)
      .eq("id", id)
      .select(PROJECT_SELECT)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return mapSupabaseProject(data);
  }

  const response = await fetch(`${API_URL}/projects/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toLocalProject(input, payload)),
  });

  if (!response.ok) {
    throw new Error("Não foi possível atualizar o projeto.");
  }

  return response.json();
}

export async function deleteProject(id) {
  if (hasSupabaseConfig) {
    const { error } = await supabase.from("projects").delete().eq("id", id);

    if (error) {
      throw new Error(error.message);
    }

    return;
  }

  const response = await fetch(`${API_URL}/projects/${id}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error("NÃ£o foi possÃ­vel excluir o projeto.");
  }
}

export function slugifyProjectName(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function mapSupabaseProject(project) {
  return {
    id: project.id,
    ownerId: project.user_id,
    name: project.name,
    description: project.description,
    status: project.status,
    progress: Number(project.progress || 0),
    deadline: project.deadline,
    phase: project.phase,
    team: project.team,
    nextStep: project.next_step,
    stack: Array.isArray(project.stack) ? project.stack : [],
    metric: project.metric,
    secondaryAction: project.secondary_action,
  };
}

function toSupabaseProject(input) {
  const name = input.name.trim();
  const id = input.id?.trim() || slugifyProjectName(name);

  return {
    id,
    name,
    description: input.description.trim(),
    status: input.status,
    progress: Number(input.progress || 0),
    deadline: input.deadline.trim() || "sem definição",
    phase: input.phase.trim() || "Planejamento",
    team: input.team.trim() || "1 membro",
    next_step: input.nextStep.trim() || "Definir próximo marco",
    stack: Array.isArray(input.stack) ? input.stack : [],
    metric: input.metric.trim(),
    secondary_action: input.secondaryAction.trim() || "Detalhes",
  };
}

function toLocalProject(input, payload) {
  return {
    ...input,
    id: payload.id,
    nextStep: payload.next_step,
    secondaryAction: payload.secondary_action,
  };
}
