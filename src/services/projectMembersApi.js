import { hasSupabaseConfig, supabase } from "./supabaseClient.js";

const MEMBER_SELECT = "id,project_id,member_email,role,status,invited_by,created_at";

export async function getProjectMembers(projectId) {
  if (!projectId || !hasSupabaseConfig) return [];

  const { data, error } = await supabase
    .from("project_members")
    .select(MEMBER_SELECT)
    .eq("project_id", projectId)
    .in("status", ["active", "pending"])
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return data.map(mapProjectMember);
}

export async function addProjectMember(projectId, input) {
  if (!projectId) throw new Error("Selecione um projeto antes de adicionar participantes.");

  const email = normalizeEmail(input.email);
  if (!email) throw new Error("Informe o e-mail do participante.");

  const { data, error } = await supabase
    .from("project_members")
    .upsert(
      {
        project_id: projectId,
        member_email: email,
        role: input.role || "editor",
        status: "pending",
      },
      { onConflict: "project_id,member_email" },
    )
    .select(MEMBER_SELECT)
    .single();

  if (error) throw new Error(error.message);
  return mapProjectMember(data);
}

export async function getPendingProjectInvites(userEmail) {
  if (!userEmail || !hasSupabaseConfig) return [];

  const { data, error } = await supabase
    .from("project_members")
    .select(MEMBER_SELECT)
    .eq("member_email", normalizeEmail(userEmail))
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return data.map(mapProjectMember);
}

export async function respondProjectInvite(memberId, accepted) {
  if (!memberId) throw new Error("Convite invalido.");

  const { data, error } = await supabase.rpc("respond_project_invite", {
    target_member_id: memberId,
    accepted,
  });

  if (error) throw new Error(error.message);
  return data?.[0] ? mapProjectMember(data[0]) : null;
}

export async function removeProjectMember(memberId) {
  if (!memberId || !hasSupabaseConfig) return;

  const { error } = await supabase.from("project_members").delete().eq("id", memberId);

  if (error) throw new Error(error.message);
}

export async function updateProjectMemberRole(memberId, role) {
  if (!memberId) throw new Error("Selecione um participante para alterar o papel.");

  const { data, error } = await supabase
    .from("project_members")
    .update({
      role,
      updated_at: new Date().toISOString(),
    })
    .eq("id", memberId)
    .select(MEMBER_SELECT)
    .single();

  if (error) throw new Error(error.message);
  return mapProjectMember(data);
}

export async function getCurrentUserId() {
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    throw new Error("Sessão inválida. Entre novamente.");
  }

  return data.user.id;
}

function mapProjectMember(member) {
  return {
    id: member.id,
    projectId: member.project_id,
    email: member.member_email,
    role: member.role,
    status: member.status,
    invitedBy: member.invited_by,
    createdAt: member.created_at,
  };
}

function normalizeEmail(value = "") {
  return value.trim().toLowerCase();
}
