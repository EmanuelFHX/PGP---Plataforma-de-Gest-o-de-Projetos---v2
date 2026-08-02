export const emptyTaskForm = {
  title: "",
  description: "",
  status: "A Fazer",
  priority: "Média",
  owner: "",
  dueDate: "",
  tagsText: "",
};

export function formFromTask(task) {
  return {
    title: task.title || "",
    description: task.description || "",
    status: task.status || "A Fazer",
    priority: task.priority || "Média",
    owner: task.owner || "",
    dueDate: task.dueDate || "",
    tagsText: task.tags?.join(", ") || "",
  };
}

export function payloadFromTaskForm(form) {
  return {
    title: form.title,
    description: form.description,
    status: form.status,
    priority: form.priority,
    owner: form.owner,
    dueDate: form.dueDate,
    tags: form.tagsText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  };
}

export function TaskFormModal({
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

  const title = mode === "edit" ? "Editar tarefa" : "Nova tarefa";
  const submitLabel = mode === "edit" ? "Salvar alterações" : "Salvar tarefa";

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="task-form-title">
        <div className="modal-head">
          <div>
            <span className="section-label">TAREFAS</span>
            <h3 id="task-form-title">{title}</h3>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar modal">
            ×
          </button>
        </div>

        <form className="project-form" onSubmit={onSubmit}>
          <label>
            Título
            <input value={form.title} onChange={(event) => updateField("title", event.target.value)} placeholder="Ex: Criar tela de tarefas" />
          </label>

          <label>
            Responsável
            <input value={form.owner} onChange={(event) => updateField("owner", event.target.value)} placeholder="Nome ou equipe" />
          </label>

          <label className="full">
            Descrição
            <textarea value={form.description} onChange={(event) => updateField("description", event.target.value)} placeholder="Resumo do trabalho" />
          </label>

          <label>
            Status
            <select value={form.status} onChange={(event) => updateField("status", event.target.value)}>
              <option>A Fazer</option>
              <option>Em desenvolvimento</option>
              <option>Em testes</option>
              <option>Concluído</option>
            </select>
          </label>

          <label>
            Prioridade
            <select value={form.priority} onChange={(event) => updateField("priority", event.target.value)}>
              <option>Baixa</option>
              <option>Média</option>
              <option>Alta</option>
              <option>Crítica</option>
              <option>Prioritária</option>
            </select>
          </label>

          <label>
            Prazo
            <input value={form.dueDate} onChange={(event) => updateField("dueDate", event.target.value)} placeholder="Ex: hoje, amanhã, 24 set" />
          </label>

          <label>
            Tags
            <input value={form.tagsText} onChange={(event) => updateField("tagsText", event.target.value)} placeholder="UI, API, Docs" />
          </label>

          {feedback && <p className="form-feedback">{feedback}</p>}

          <div className="modal-actions split">
            {mode === "edit" && (
              <button type="button" className="btn secondary danger-button" onClick={onDelete} disabled={isSaving}>
                Excluir tarefa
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
