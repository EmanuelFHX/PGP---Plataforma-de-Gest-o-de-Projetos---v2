import { hasSupabaseConfig, supabase } from "./supabaseClient.js";

const ACTIVITY_SELECT = "id,user_id,project_id,type,title,description,entity_type,entity_id,metadata,created_at";

export async function getActivityEvents({ projectId, limit = 8 } = {}) {
  if (!hasSupabaseConfig) return [];

  const userId = await getCurrentUserId();
  let query = supabase
    .from("activity_events")
    .select(ACTIVITY_SELECT)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (projectId) {
    query = query.eq("project_id", projectId);
  } else {
    query = query.eq("user_id", userId);
  }

  const { data, error } = await query;

  if (error) throw new Error(error.message);
  return data.map(mapActivityEvent);
}

export async function getActivityHistory({ projectId = "", type = "", limit = 80 } = {}) {
  if (!hasSupabaseConfig) return [];

  let query = supabase
    .from("activity_events")
    .select(ACTIVITY_SELECT)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (projectId) query = query.eq("project_id", projectId);
  if (type) query = query.eq("entity_type", type);

  const { data, error } = await query;

  if (error) throw new Error(error.message);
  return data.map(mapActivityEvent);
}

export async function createActivityEvent(input) {
  if (!hasSupabaseConfig) return null;

  const userId = await getCurrentUserId();
  const { data, error } = await supabase
    .from("activity_events")
    .insert({
      user_id: userId,
      project_id: input.projectId || null,
      type: input.type,
      title: input.title,
      description: input.description || "",
      entity_type: input.entityType || "workspace",
      entity_id: input.entityId || null,
      metadata: input.metadata || {},
    })
    .select(ACTIVITY_SELECT)
    .single();

  if (error) {
    console.warn("Não foi possível registrar atividade:", error.message);
    return null;
  }

  return mapActivityEvent(data);
}

function mapActivityEvent(event) {
  return {
    id: event.id,
    userId: event.user_id,
    projectId: event.project_id,
    type: event.type,
    title: event.title,
    description: event.description,
    entityType: event.entity_type,
    entityId: event.entity_id,
    metadata: event.metadata || {},
    createdAt: event.created_at,
    time: formatRelativeTime(event.created_at),
  };
}

function formatRelativeTime(value) {
  if (!value) return "";

  const diffMs = Date.now() - new Date(value).getTime();
  const diffMinutes = Math.max(0, Math.floor(diffMs / 60000));

  if (diffMinutes < 1) return "agora";
  if (diffMinutes < 60) return `há ${diffMinutes} min`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `há ${diffHours} h`;

  const diffDays = Math.floor(diffHours / 24);
  return `há ${diffDays} d`;
}

async function getCurrentUserId() {
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    throw new Error("Sessão inválida. Entre novamente.");
  }

  return data.user.id;
}
