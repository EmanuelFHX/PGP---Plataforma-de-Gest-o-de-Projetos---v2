import { Lock, RotateCcw, Shield, SlidersHorizontal, Users, UserRound, X } from "lucide-react";
import { useState } from "react";
import { updateCurrentUserPassword } from "../services/authApi.js";
import { defaultWorkspaceSettings } from "../services/workspaceSettingsApi.js";

const tabs = [
  { id: "workspace", label: "Workspace", icon: SlidersHorizontal },
  { id: "perfil", label: "Perfil", icon: UserRound },
  { id: "participantes", label: "Participantes", icon: Users },
  { id: "seguranca", label: "Seguranca", icon: Shield },
  { id: "preferencias", label: "Preferencias", icon: Lock },
];

export function SettingsModal({
  feedback,
  isSaving,
  pendingInvites = [],
  profile,
  settings,
  user,
  onClose,
  onOpenProfile,
  onReset,
  onRespondInvite,
  onSaved,
}) {
  const [activeTab, setActiveTab] = useState("workspace");
  const [form, setForm] = useState(() => ({ ...defaultWorkspaceSettings, ...settings }));
  const [localFeedback, setLocalFeedback] = useState("");
  const [passwordForm, setPasswordForm] = useState({ password: "", confirmation: "" });
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setLocalFeedback("");

    const saved = await onSaved(form);
    if (saved) onClose();
  }

  function handleReset() {
    setForm(defaultWorkspaceSettings);
    onReset();
    setLocalFeedback("Configuracoes locais restauradas. Salve para sincronizar no Supabase.");
  }

  async function handleUpdatePassword() {
    setLocalFeedback("");

    if (!passwordForm.password || passwordForm.password !== passwordForm.confirmation) {
      setLocalFeedback("Confirme a nova senha corretamente.");
      return;
    }

    setIsUpdatingPassword(true);

    try {
      await updateCurrentUserPassword(passwordForm.password);
      setPasswordForm({ password: "", confirmation: "" });
      setLocalFeedback("Senha atualizada com sucesso.");
    } catch (error) {
      setLocalFeedback(error.message);
    } finally {
      setIsUpdatingPassword(false);
    }
  }

  const visibleFeedback = feedback || localFeedback;

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="project-modal settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-form-title">
        <div className="modal-head">
          <div>
            <span className="section-label">CONFIGURACOES</span>
            <h3 id="settings-form-title">Ajustes do PGP</h3>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar modal">
            <X size={20} />
          </button>
        </div>

        <div className="settings-shell">
          <nav className="settings-tabs" aria-label="Secoes de configuracao">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button key={id} className={activeTab === id ? "active" : ""} type="button" onClick={() => setActiveTab(id)}>
                <Icon size={17} />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <form className="project-form settings-form" onSubmit={handleSubmit}>
            {activeTab === "workspace" && (
              <>
                <label className="full">
                  Nome do workspace
                  <input
                    value={form.workspaceName}
                    onChange={(event) => updateField("workspaceName", event.target.value)}
                    placeholder="Ex: Plataforma de Gestao de Projetos"
                  />
                </label>

                <label>
                  Tela inicial
                  <select value={form.startRoute} onChange={(event) => updateField("startRoute", event.target.value)}>
                    <option value="/visao-geral">Visao Geral</option>
                    <option value="/projetos">Projetos</option>
                    <option value="/tarefas">Tarefas</option>
                    <option value="/kanban">Kanban</option>
                    <option value="/bugs">Bugs</option>
                    <option value="/wiki">Wiki</option>
                    <option value="/github">GitHub</option>
                    <option value="/mapa-mental">Mapa Mental</option>
                  </select>
                </label>

                <div className="settings-summary">
                  <span className="section-label">SINCRONIZADO</span>
                  <p>Esses ajustes sao salvos no Supabase e valem para o workspace.</p>
                </div>
              </>
            )}

            {activeTab === "perfil" && (
              <div className="settings-summary full">
                <span className="section-label">PERFIL</span>
                <p>{profile?.displayName || user?.email || "Usuario conectado"}</p>
                <button type="button" className="btn secondary" onClick={onOpenProfile}>
                  <UserRound size={18} />
                  Editar perfil
                </button>
              </div>
            )}

            {activeTab === "participantes" && (
              <div className="settings-summary full">
                <span className="section-label">PARTICIPANTES</span>
                <p>Os membros e papeis do projeto ficam no Detalhe do Projeto.</p>
                <div className="invite-list">
                  {pendingInvites.length === 0 ? (
                    <span>Nenhum convite pendente.</span>
                  ) : (
                    pendingInvites.map((invite) => (
                      <div className="invite-item" key={invite.id}>
                        <div>
                          <strong>{invite.projectId}</strong>
                          <small>{invite.role === "editor" ? "Editor" : "Visualizador"}</small>
                        </div>
                        <div className="invite-actions">
                          <button type="button" className="btn secondary" onClick={() => onRespondInvite(invite.id, false)}>
                            Recusar
                          </button>
                          <button type="button" className="btn primary" onClick={() => onRespondInvite(invite.id, true)}>
                            Aceitar
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === "seguranca" && (
              <>
                <div className="settings-summary full">
                  <span className="section-label">PERMISSOES</span>
                  <p>Dono gerencia projeto e membros. Editor altera conteudo. Visualizador apenas acompanha.</p>
                </div>
                <label>
                  Nova senha
                  <input
                    value={passwordForm.password}
                    type="password"
                    onChange={(event) => setPasswordForm((current) => ({ ...current, password: event.target.value }))}
                    placeholder="Minimo 6 caracteres"
                  />
                </label>
                <label>
                  Confirmar senha
                  <input
                    value={passwordForm.confirmation}
                    type="password"
                    onChange={(event) => setPasswordForm((current) => ({ ...current, confirmation: event.target.value }))}
                    placeholder="Repita a nova senha"
                  />
                </label>
                <div className="settings-summary full">
                  <button type="button" className="btn secondary" disabled={isUpdatingPassword} onClick={handleUpdatePassword}>
                    <Shield size={18} />
                    {isUpdatingPassword ? "Atualizando..." : "Atualizar senha"}
                  </button>
                </div>
              </>
            )}

            {activeTab === "preferencias" && (
              <label className="settings-toggle full">
                <span>
                  <strong>Modo compacto</strong>
                  <small>Reduz espacamentos para caber mais conteudo.</small>
                </span>
                <input
                  checked={form.compactDensity}
                  type="checkbox"
                  onChange={(event) => updateField("compactDensity", event.target.checked)}
                />
              </label>
            )}

            {visibleFeedback && <p className="form-feedback neutral-feedback">{visibleFeedback}</p>}

            <div className="modal-actions split">
              <button type="button" className="btn secondary danger-button" onClick={handleReset}>
                <RotateCcw size={18} />
                Restaurar
              </button>
              <span />
              <button type="button" className="btn secondary" onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="btn primary" disabled={isSaving}>
                {isSaving ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
