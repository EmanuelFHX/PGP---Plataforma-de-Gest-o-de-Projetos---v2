import { hasSupabaseConfig, supabase } from "./supabaseClient.js";

const NODE_SELECT = "id,project_id,title,description,category,tone,x,y,created_at,updated_at";
const CONNECTION_SELECT = "id,project_id,source_node_id,target_node_id,label,tone,created_at";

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

export async function getMindmapConnections(projectId) {
  if (!projectId) return [];

  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("mindmap_connections")
      .select(CONNECTION_SELECT)
      .eq("project_id", projectId)
      .order("created_at", { ascending: true });

    if (error) throw new Error(error.message);
    return data.map(mapConnection);
  }

  return [];
}

export async function createMindmapConnection(projectId, input) {
  if (!projectId) throw new Error("Selecione um projeto antes de conectar nos.");
  if (!input.sourceNodeId || !input.targetNodeId) throw new Error("Escolha dois nos para criar a conexao.");
  if (input.sourceNodeId === input.targetNodeId) throw new Error("Escolha dois nos diferentes.");

  const payload = toSupabaseConnection(projectId, input);

  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("mindmap_connections")
      .insert(payload)
      .select(CONNECTION_SELECT)
      .single();

    if (error) throw new Error(error.message);
    return mapConnection(data);
  }

  throw new Error("A API local ainda nao possui conexoes de mapa mental.");
}

export async function deleteMindmapConnection(id) {
  if (hasSupabaseConfig) {
    const { error } = await supabase.from("mindmap_connections").delete().eq("id", id);

    if (error) throw new Error(error.message);
    return;
  }

  throw new Error("A API local ainda nao possui conexoes de mapa mental.");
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

function mapConnection(connection) {
  return {
    id: connection.id,
    projectId: connection.project_id,
    sourceNodeId: connection.source_node_id,
    targetNodeId: connection.target_node_id,
    label: connection.label || "",
    tone: connection.tone || "blue",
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

function toSupabaseConnection(projectId, input) {
  return {
    id: input.id || crypto.randomUUID(),
    project_id: projectId,
    source_node_id: input.sourceNodeId,
    target_node_id: input.targetNodeId,
    label: input.label?.trim() || "",
    tone: input.tone || "blue",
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
