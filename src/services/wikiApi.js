import { hasSupabaseConfig, supabase } from "./supabaseClient.js";

const WIKI_SELECT = "id,project_id,title,content,category,updated_at,created_at";

export async function getWikiPages(projectId) {
  if (!projectId) return [];

  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("wiki_pages")
      .select(WIKI_SELECT)
      .eq("project_id", projectId)
      .order("updated_at", { ascending: false });

    if (error) throw new Error(error.message);
    return data.map(mapWikiPage);
  }

  return [];
}

export async function createWikiPage(projectId, input) {
  if (!projectId) throw new Error("Crie ou selecione um projeto antes de criar páginas.");

  const payload = toSupabaseWikiPage(projectId, input);

  if (hasSupabaseConfig) {
    const { data, error } = await supabase.from("wiki_pages").insert(payload).select(WIKI_SELECT).single();

    if (error) throw new Error(error.message);
    return mapWikiPage(data);
  }

  throw new Error("A API local ainda não possui CRUD de wiki.");
}

export async function updateWikiPage(id, input) {
  const payload = toSupabaseWikiPage(input.projectId, input, id);

  if (hasSupabaseConfig) {
    const { data, error } = await supabase
      .from("wiki_pages")
      .update(payload)
      .eq("id", id)
      .select(WIKI_SELECT)
      .single();

    if (error) throw new Error(error.message);
    return mapWikiPage(data);
  }

  throw new Error("A API local ainda não possui CRUD de wiki.");
}

export async function deleteWikiPage(id) {
  if (hasSupabaseConfig) {
    const { error } = await supabase.from("wiki_pages").delete().eq("id", id);

    if (error) throw new Error(error.message);
    return;
  }

  throw new Error("A API local ainda não possui CRUD de wiki.");
}

function mapWikiPage(page) {
  return {
    id: page.id,
    projectId: page.project_id,
    title: page.title,
    content: page.content,
    category: page.category,
    updatedAt: page.updated_at ? "há pouco" : "",
    createdAt: page.created_at,
  };
}

function toSupabaseWikiPage(projectId, input, existingId) {
  return {
    id: existingId || input.id || crypto.randomUUID(),
    project_id: projectId || input.projectId,
    title: input.title.trim(),
    content: input.content.trim(),
    category: input.category.trim() || "Geral",
  };
}

async function getCurrentUserId() {
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    throw new Error("Sessão inválida. Entre novamente.");
  }

  return data.user.id;
}
