import { hasSupabaseConfig, supabase } from "./supabaseClient.js";

const PROFILE_SELECT = "id,email,display_name,username,avatar_url,role_title,company,phone,bio,updated_at";
const AVATAR_BUCKET = "avatars";

export async function getOrCreateProfile(user) {
  if (!user || !hasSupabaseConfig) return null;

  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        email: normalizeEmail(user.email),
      },
      { onConflict: "id" },
    )
    .select(PROFILE_SELECT)
    .single();

  if (error) throw new Error(error.message);
  return mapProfile(data);
}

export async function getProfilesForProject({ ownerId, memberEmails = [] }) {
  if (!hasSupabaseConfig) return [];

  const profiles = [];
  const emails = [...new Set(memberEmails.map(normalizeEmail).filter(Boolean))];

  if (ownerId) {
    const { data, error } = await supabase.from("profiles").select(PROFILE_SELECT).eq("id", ownerId).maybeSingle();
    if (error) throw new Error(error.message);
    if (data) profiles.push(mapProfile(data));
  }

  if (emails.length > 0) {
    const { data, error } = await supabase.from("profiles").select(PROFILE_SELECT).in("email", emails);
    if (error) throw new Error(error.message);
    profiles.push(...data.map(mapProfile));
  }

  return uniqueProfiles(profiles);
}

export async function updateProfile(userId, input) {
  if (!userId) throw new Error("Sessao invalida. Entre novamente.");

  const payload = {
    display_name: clean(input.displayName),
    username: clean(input.username),
    avatar_url: clean(input.avatarUrl),
    role_title: clean(input.roleTitle),
    company: clean(input.company),
    phone: clean(input.phone),
    bio: clean(input.bio),
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("profiles")
    .update(payload)
    .eq("id", userId)
    .select(PROFILE_SELECT)
    .single();

  if (error) throw new Error(error.message);
  return mapProfile(data);
}

export async function uploadAvatar(userId, file) {
  if (!userId) throw new Error("Sessao invalida. Entre novamente.");
  if (!file) return "";
  if (!file.type.startsWith("image/")) throw new Error("Escolha um arquivo de imagem.");
  if (file.size > 2 * 1024 * 1024) throw new Error("Use uma imagem de ate 2 MB.");

  const safeName = file.name
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const path = `${userId}/${Date.now()}-${safeName || "avatar.png"}`;

  const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: true,
  });

  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export function profileInitials(profile, user) {
  const source = profile?.displayName || profile?.username || user?.email || "PGP";
  const parts = source.trim().split(/\s+/).filter(Boolean);

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  return source.slice(0, 2).toUpperCase();
}

export function profileName(profile, user) {
  return profile?.displayName || profile?.username || user?.email?.split("@")[0] || "Workspace";
}

function mapProfile(profile) {
  return {
    id: profile.id,
    email: profile.email,
    displayName: profile.display_name || "",
    username: profile.username || "",
    avatarUrl: profile.avatar_url || "",
    roleTitle: profile.role_title || "",
    company: profile.company || "",
    phone: profile.phone || "",
    bio: profile.bio || "",
    updatedAt: profile.updated_at,
  };
}

function clean(value = "") {
  const nextValue = value.trim();
  return nextValue || null;
}

function normalizeEmail(value = "") {
  return value.trim().toLowerCase();
}

function uniqueProfiles(profiles) {
  const byId = new Map();

  for (const profile of profiles) {
    byId.set(profile.id, profile);
  }

  return [...byId.values()];
}
