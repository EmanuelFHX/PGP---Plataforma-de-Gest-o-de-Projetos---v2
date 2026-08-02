import { supabase } from "./supabaseClient.js";

export async function updateCurrentUserPassword(password) {
  const nextPassword = password.trim();
  if (nextPassword.length < 6) throw new Error("Use uma senha com pelo menos 6 caracteres.");

  const { error } = await supabase.auth.updateUser({ password: nextPassword });
  if (error) throw new Error(error.message);
}
