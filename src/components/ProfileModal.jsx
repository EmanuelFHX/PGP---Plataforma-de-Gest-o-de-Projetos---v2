import { Camera, X } from "lucide-react";
import { useEffect, useState } from "react";
import { profileInitials, updateProfile, uploadAvatar } from "../services/profilesApi.js";

export function ProfileModal({ profile, user, onClose, onSaved }) {
  const [form, setForm] = useState(() => profileForm(profile, user));
  const [avatarFile, setAvatarFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(profile?.avatarUrl || "");
  const [feedback, setFeedback] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!avatarFile) return undefined;

    const url = URL.createObjectURL(avatarFile);
    setPreviewUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback("");

    if (!form.displayName.trim()) {
      setFeedback("Informe o nome que deve aparecer no PGP.");
      return;
    }

    setIsSaving(true);

    try {
      const avatarUrl = avatarFile ? await uploadAvatar(user.id, avatarFile) : form.avatarUrl;
      const updated = await updateProfile(user.id, { ...form, avatarUrl });
      onSaved(updated);
      onClose();
    } catch (error) {
      setFeedback(profileError(error));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="project-modal profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-form-title">
        <div className="modal-head">
          <div>
            <span className="section-label">PERFIL</span>
            <h3 id="profile-form-title">Editar perfil</h3>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar modal">
            <X size={20} />
          </button>
        </div>

        <form className="project-form profile-form" onSubmit={handleSubmit}>
          <div className="profile-photo-field">
            <div className="profile-photo-preview">
              {previewUrl ? <img src={previewUrl} alt="" /> : <span>{profileInitials(profile, user)}</span>}
            </div>
            <label className="btn secondary profile-photo-button">
              <Camera size={18} />
              Trocar foto
              <input type="file" accept="image/*" onChange={(event) => setAvatarFile(event.target.files?.[0] ?? null)} />
            </label>
          </div>

          <label>
            Nome de exibição
            <input value={form.displayName} onChange={(event) => updateField("displayName", event.target.value)} placeholder="Ex: Felipe Martins" />
          </label>

          <label>
            Nome de usuário
            <input value={form.username} onChange={(event) => updateField("username", event.target.value)} placeholder="Ex: tortadepudim" />
          </label>

          <label>
            Cargo ou função
            <input value={form.roleTitle} onChange={(event) => updateField("roleTitle", event.target.value)} placeholder="Ex: Full-stack dev" />
          </label>

          <label>
            Empresa ou workspace
            <input value={form.company} onChange={(event) => updateField("company", event.target.value)} placeholder="Ex: PGP" />
          </label>

          <label>
            Telefone
            <input value={form.phone} onChange={(event) => updateField("phone", event.target.value)} placeholder="Opcional" />
          </label>

          <label>
            E-mail
            <input value={user?.email || ""} disabled />
          </label>

          <label className="full">
            Bio
            <textarea value={form.bio} onChange={(event) => updateField("bio", event.target.value)} placeholder="Resumo curto sobre você ou seu papel no workspace" />
          </label>

          {feedback && <p className="form-feedback">{feedback}</p>}

          <div className="modal-actions">
            <button type="button" className="btn secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn primary" disabled={isSaving}>
              {isSaving ? "Salvando..." : "Salvar perfil"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function profileForm(profile, user) {
  return {
    displayName: profile?.displayName || user?.email?.split("@")[0] || "",
    username: profile?.username || "",
    avatarUrl: profile?.avatarUrl || "",
    roleTitle: profile?.roleTitle || "",
    company: profile?.company || "",
    phone: profile?.phone || "",
    bio: profile?.bio || "",
  };
}

function profileError(error) {
  if (error.message.includes("row-level security")) {
    return "O Supabase bloqueou a ação. Confira o arquivo supabase-profiles-schema.sql.";
  }

  if (error.message.includes("duplicate") || error.message.includes("unique")) {
    return "Esse nome de usuário já está sendo usado.";
  }

  if (error.message.includes("Bucket not found")) {
    return "Bucket de avatars não encontrado. Rode o supabase-profiles-schema.sql.";
  }

  return error.message;
}
