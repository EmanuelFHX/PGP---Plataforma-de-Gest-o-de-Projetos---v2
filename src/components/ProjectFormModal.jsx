export const emptyProjectForm = {
  name: "",
  description: "",
  status: "Planejamento",
  progress: 0,
  deadline: "",
  phase: "Planejamento",
  team: "1 membro",
  nextStep: "Definir próximo marco",
  stackText: "React, Vite",
  metric: "0 tarefas",
  secondaryAction: "Detalhes",
};

export function formFromProject(project) {
  return {
    name: project.name || "",
    description: project.description || "",
    status: project.status || "Planejamento",
    progress: project.progress || 0,
    deadline: project.deadline || "",
    phase: project.phase || "Planejamento",
    team: project.team || "1 membro",
    nextStep: project.nextStep || "Definir próximo marco",
    stackText: project.stack?.join(", ") || "",
    metric: project.metric || "0 tarefas",
    secondaryAction: project.secondaryAction || "Detalhes",
  };
}

export function payloadFromForm(form) {
  return {
    ...form,
    stack: form.stackText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  };
}

export function ProjectFormModal({
  canDelete = false,
  feedback,
  form,
  isSaving,
  mode = "create",
  onChange,
  onClose,
  onDelete,
  onSubmit,
}) {
  function updateField(field, value) {
    onChange((current) => ({ ...current, [field]: value }));
  }

  const title = mode === "edit" ? "Editar projeto" : "Novo projeto";
  const submitLabel = mode === "edit" ? "Salvar alterações" : "Salvar projeto";

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="project-form-title">
        <div className="modal-head">
          <div>
            <span className="section-label">PORTFÓLIO</span>
            <h3 id="project-form-title">{title}</h3>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar modal">
            ×
          </button>
        </div>

        <form className="project-form" onSubmit={onSubmit}>
          <label>
            Nome
            <input value={form.name} onChange={(event) => updateField("name", event.target.value)} placeholder="Ex: App Financeiro" />
          </label>

          <label className="full">
            Descrição
            <textarea value={form.description} onChange={(event) => updateField("description", event.target.value)} placeholder="Resumo curto do objetivo do projeto" />
          </label>

          <label>
            Status
            <select value={form.status} onChange={(event) => updateField("status", event.target.value)}>
              <option>Planejamento</option>
              <option>Em andamento</option>
              <option>Em risco</option>
              <option>Backlog</option>
              <option>Conceito validado</option>
              <option>Concluído</option>
            </select>
          </label>

          <label>
            Progresso
            <input type="number" min="0" max="100" value={form.progress} onChange={(event) => updateField("progress", event.target.value)} />
          </label>

          <label>
            Prazo
            <input value={form.deadline} onChange={(event) => updateField("deadline", event.target.value)} placeholder="Ex: 18 out" />
          </label>

          <label>
            Fase
            <input value={form.phase} onChange={(event) => updateField("phase", event.target.value)} />
          </label>

          <label>
            Time
            <input value={form.team} onChange={(event) => updateField("team", event.target.value)} />
          </label>

          <label>
            Próximo passo
            <input value={form.nextStep} onChange={(event) => updateField("nextStep", event.target.value)} />
          </label>

          <label className="full">
            Stack
            <input value={form.stackText} onChange={(event) => updateField("stackText", event.target.value)} placeholder="React, Node.js, Supabase" />
          </label>

          <label>
            Métrica curta
            <input value={form.metric} onChange={(event) => updateField("metric", event.target.value)} placeholder="Ex: 8 tarefas" />
          </label>

          <label>
            Ação secundária
            <input value={form.secondaryAction} onChange={(event) => updateField("secondaryAction", event.target.value)} />
          </label>

          {feedback && <p className="form-feedback">{feedback}</p>}

          <div className={canDelete ? "modal-actions split" : "modal-actions"}>
            {canDelete && (
              <button type="button" className="btn secondary danger-button" onClick={onDelete} disabled={isSaving}>
                Excluir projeto
              </button>
            )}
            {canDelete && <span />}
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
