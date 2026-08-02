export const emptyWikiForm = {
  title: "",
  category: "Geral",
  content: "",
};

export function formFromWikiPage(page) {
  return {
    title: page.title || "",
    category: page.category || "Geral",
    content: page.content || "",
  };
}

export function payloadFromWikiForm(form) {
  return {
    title: form.title,
    category: form.category,
    content: form.content,
  };
}

export function WikiFormModal({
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

  const title = mode === "edit" ? "Editar página" : "Nova página";
  const submitLabel = mode === "edit" ? "Salvar alterações" : "Salvar página";

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="wiki-form-title">
        <div className="modal-head">
          <div>
            <span className="section-label">WIKI</span>
            <h3 id="wiki-form-title">{title}</h3>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar modal">
            ×
          </button>
        </div>

        <form className="project-form" onSubmit={onSubmit}>
          <label>
            Título
            <input value={form.title} onChange={(event) => updateField("title", event.target.value)} placeholder="Ex: Decisão de arquitetura" />
          </label>

          <label>
            Categoria
            <input value={form.category} onChange={(event) => updateField("category", event.target.value)} placeholder="Geral, API, Requisitos" />
          </label>

          <label className="full">
            Conteúdo Markdown
            <textarea className="large-textarea" value={form.content} onChange={(event) => updateField("content", event.target.value)} placeholder="# Título&#10;&#10;Escreva a documentação do projeto aqui." />
          </label>

          {feedback && <p className="form-feedback">{feedback}</p>}

          <div className="modal-actions split">
            {mode === "edit" && (
              <button type="button" className="btn secondary danger-button" onClick={onDelete} disabled={isSaving}>
                Excluir página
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
