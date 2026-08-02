import { hasSupabaseConfig, supabase } from "./supabaseClient.js";

const NODE_SELECT = "id,project_id,title,description,category,tone,x,y,created_at,updated_at";

export async function getMindmapNodes(projectId) {
  if (!projectId) return [];

  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("mindmap_nodes")
      .select(NODE_SELECT)
      .eq("project_id", projectId)
      .order("created_at", { ascending: true });

    if (error) throw new Error(error.message);
    return data.map(mapNode);
  }

  return [];
}

export async function createMindmapNode(projectId, input) {
  if (!projectId) throw new Error("Crie ou selecione um projeto antes de criar nós.");

  const payload = toSupabaseNode(projectId, input);

  if (hasSupabaseConfig) {
    const { data, error } = await supabase.from("mindmap_nodes").insert(payload).select(NODE_SELECT).single();

    if (error) throw new Error(error.message);
    return mapNode(data);
  }

  throw new Error("A API local ainda não possui CRUD de mapa mental.");
}

export async function updateMindmapNode(id, input) {
  const payload = toSupabaseNode(input.projectId, input, id);

  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("mindmap_nodes")
      .update(payload)
      .eq("id", id)
      .select(NODE_SELECT)
      .single();

    if (error) throw new Error(error.message);
    return mapNode(data);
  }

  throw new Error("A API local ainda não possui CRUD de mapa mental.");
}

export async function deleteMindmapNode(id) {
  if (hasSupabaseConfig) {
    const { error } = await supabase.from("mindmap_nodes").delete().eq("id", id);

    if (error) throw new Error(error.message);
    return;
  }

  throw new Error("A API local ainda não possui CRUD de mapa mental.");
}

function mapNode(node) {
  return {
    id: node.id,
    projectId: node.project_id,
    title: node.title,
    description: node.description,
    category: node.category,
    tone: node.tone,
    x: Number(node.x),
    y: Number(node.y),
  };
}

function toSupabaseNode(projectId, input, existingId) {
  return {
    id: existingId || input.id || crypto.randomUUID(),
    project_id: projectId || input.projectId,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category.trim() || "Geral",
    tone: input.tone || "blue",
    x: clamp(Number(input.x ?? 50), 8, 92),
    y: clamp(Number(input.y ?? 50), 8, 92),
  };
}

function clamp(value, min, max) {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

async function getCurrentUserId() {
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    throw new Error("Sessão inválida. Entre novamente.");
  }

  return data.user.id;
}
