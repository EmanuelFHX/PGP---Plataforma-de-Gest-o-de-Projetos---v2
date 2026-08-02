export const emptyMindmapNodeForm = {
  title: "",
  description: "",
  category: "Geral",
  tone: "blue",
  x: 50,
  y: 50,
};

export function formFromMindmapNode(node) {
  return {
    title: node.title || "",
    description: node.description || "",
    category: node.category || "Geral",
    tone: node.tone || "blue",
    x: node.x ?? 50,
    y: node.y ?? 50,
  };
}

export function payloadFromMindmapNodeForm(form) {
  return {
    title: form.title,
    description: form.description,
    category: form.category,
    tone: form.tone,
    x: Number(form.x),
    y: Number(form.y),
  };
}

export function MindmapNodeModal({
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

  const title = mode === "edit" ? "Editar nó" : "Novo nó";
  const submitLabel = mode === "edit" ? "Salvar alterações" : "Salvar nó";

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="mindmap-form-title">
        <div className="modal-head">
          <div>
            <span className="section-label">MAPA MENTAL</span>
            <h3 id="mindmap-form-title">{title}</h3>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar modal">
            ×
          </button>
        </div>

        <form className="project-form" onSubmit={onSubmit}>
          <label>
            Título
            <input value={form.title} onChange={(event) => updateField("title", event.target.value)} placeholder="Ex: Autenticação" />
          </label>

          <label>
            Categoria
            <input value={form.category} onChange={(event) => updateField("category", event.target.value)} placeholder="Produto, Backend, Ideia" />
          </label>

          <label className="full">
            Descrição
            <textarea value={form.description} onChange={(event) => updateField("description", event.target.value)} placeholder="Explique o nó em poucas linhas" />
          </label>

          <label>
            Cor
            <select value={form.tone} onChange={(event) => updateField("tone", event.target.value)}>
              <option value="blue">Azul</option>
              <option value="teal">Ciano</option>
              <option value="green">Verde</option>
              <option value="purple">Roxo</option>
              <option value="amber">Âmbar</option>
            </select>
          </label>

          <label>
            Posição X
            <input type="number" min="8" max="92" value={form.x} onChange={(event) => updateField("x", event.target.value)} />
          </label>

          <label>
            Posição Y
            <input type="number" min="8" max="92" value={form.y} onChange={(event) => updateField("y", event.target.value)} />
          </label>

          {feedback && <p className="form-feedback">{feedback}</p>}

          <div className="modal-actions split">
            {mode === "edit" && (
              <button type="button" className="btn secondary danger-button" onClick={onDelete} disabled={isSaving}>
                Excluir nó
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
