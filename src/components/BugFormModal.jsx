export const emptyBugForm = {
  title: "",
  description: "",
  status: "Aberto",
  severity: "Média",
  priority: "Média",
  environment: "",
  owner: "",
};

export function formFromBug(bug) {
  return {
    title: bug.title || "",
    description: bug.description || "",
    status: bug.status || "Aberto",
    severity: bug.severity || "Média",
    priority: bug.priority || "Média",
    environment: bug.environment || "",
    owner: bug.owner || "",
  };
}

export function payloadFromBugForm(form) {
  return {
    title: form.title,
    description: form.description,
    status: form.status,
    severity: form.severity,
    priority: form.priority,
    environment: form.environment,
    owner: form.owner,
  };
}

export function BugFormModal({
  feedback,
  form,
  isSaving,
  mode = "create",
  onChange,
  onClose,
  onSubmit,
  onDelete,
}) {
  function updateField(field, value) {
    onChange((current) => ({ ...current, [field]: value }));
  }

  const title = mode === "edit" ? "Editar bug" : "Novo bug";
  const submitLabel = mode === "edit" ? "Salvar alterações" : "Registrar bug";

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="bug-form-title">
        <div className="modal-head">
          <div>
            <span className="section-label">BUGS</span>
            <h3 id="bug-form-title">{title}</h3>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar modal">
            ×
          </button>
        </div>

        <form className="project-form" onSubmit={onSubmit}>
          <label>
            Título
            <input value={form.title} onChange={(event) => updateField("title", event.target.value)} placeholder="Ex: Erro ao salvar tarefa" />
          </label>

          <label>
            Responsável
            <input value={form.owner} onChange={(event) => updateField("owner", event.target.value)} placeholder="Nome ou equipe" />
          </label>

          <label className="full">
            Descrição
            <textarea value={form.description} onChange={(event) => updateField("description", event.target.value)} placeholder="Contexto, passos para reproduzir e impacto" />
          </label>

          <label>
            Status
            <select value={form.status} onChange={(event) => updateField("status", event.target.value)}>
              <option>Aberto</option>
              <option>Em análise</option>
              <option>Em correção</option>
              <option>Em testes</option>
              <option>Resolvido</option>
              <option>Fechado</option>
            </select>
          </label>

          <label>
            Severidade
            <select value={form.severity} onChange={(event) => updateField("severity", event.target.value)}>
              <option>Baixa</option>
              <option>Média</option>
              <option>Alta</option>
              <option>Crítica</option>
            </select>
          </label>

          <label>
            Prioridade
            <select value={form.priority} onChange={(event) => updateField("priority", event.target.value)}>
              <option>Baixa</option>
              <option>Média</option>
              <option>Alta</option>
              <option>Urgente</option>
            </select>
          </label>

          <label>
            Ambiente
            <input value={form.environment} onChange={(event) => updateField("environment", event.target.value)} placeholder="Produção, Homologação, Dev" />
          </label>

          {feedback && <p className="form-feedback">{feedback}</p>}

          <div className="modal-actions split">
            {mode === "edit" && (
              <button type="button" className="btn secondary danger-button" onClick={onDelete} disabled={isSaving}>
                Excluir bug
              </button>
            )}
            <span />
            <button type="button" className="btn secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn primary" disabled={isSaving}>
              {isSaving ? "Salvando..." : submitLabel}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
