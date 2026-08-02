import { hasSupabaseConfig, supabase } from "./supabaseClient.js";

export const defaultWorkspaceSettings = {
  workspaceName: "Plataforma de Gestao de Projetos",
  startRoute: "/visao-geral",
  compactDensity: false,
};

const SETTINGS_SELECT = "id,workspace_name,start_route,compact_density,updated_by,updated_at";
const SETTINGS_ID = "main";

export async function getWorkspaceSettings() {
  if (!hasSupabaseConfig) return defaultWorkspaceSettings;

  const { data, error } = await supabase.from("workspace_settings").select(SETTINGS_SELECT).eq("id", SETTINGS_ID).maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return defaultWorkspaceSettings;

  return mapWorkspaceSettings(data);
}

export async function saveWorkspaceSettings(input) {
  if (!hasSupabaseConfig) return normalizeWorkspaceSettings(input);

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) throw new Error("Sessao invalida. Entre novamente.");

  const payload = toSupabaseSettings(input, userData.user.id);
  const { data, error } = await supabase
    .from("workspace_settings")
    .upsert(payload, { onConflict: "id" })
    .select(SETTINGS_SELECT)
    .single();

  if (error) throw new Error(error.message);
  return mapWorkspaceSettings(data);
}

function mapWorkspaceSettings(settings) {
  return normalizeWorkspaceSettings({
    workspaceName: settings.workspace_name,
    startRoute: settings.start_route,
    compactDensity: settings.compact_density,
  });
}

function toSupabaseSettings(input, userId) {
  const settings = normalizeWorkspaceSettings(input);

  return {
    id: SETTINGS_ID,
    workspace_name: settings.workspaceName,
    start_route: settings.startRoute,
    compact_density: settings.compactDensity,
    updated_by: userId,
    updated_at: new Date().toISOString(),
  };
}

function normalizeWorkspaceSettings(input = {}) {
  return {
    workspaceName: input.workspaceName?.trim() || defaultWorkspaceSettings.workspaceName,
    startRoute: input.startRoute || defaultWorkspaceSettings.startRoute,
    compactDensity: Boolean(input.compactDensity),
  };
}
