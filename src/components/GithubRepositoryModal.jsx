export const emptyGithubRepositoryForm = {
  owner: "",
  name: "",
  url: "",
  defaultBranch: "main",
  description: "",
};

export function formFromGithubRepository(repository) {
  return {
    owner: repository.owner || "",
    name: repository.name || "",
    url: repository.url || "",
    defaultBranch: repository.defaultBranch || "main",
    description: repository.description || "",
  };
}

export function payloadFromGithubRepositoryForm(form) {
  return {
    owner: form.owner,
    name: form.name,
    url: form.url,
    defaultBranch: form.defaultBranch,
    description: form.description,
  };
}

export function GithubRepositoryModal({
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

  const title = mode === "edit" ? "Editar repositório" : "Conectar repositório";
  const submitLabel = mode === "edit" ? "Salvar alterações" : "Conectar";

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="github-form-title">
        <div className="modal-head">
          <div>
            <span className="section-label">GITHUB</span>
            <h3 id="github-form-title">{title}</h3>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar modal">
            ×
          </button>
        </div>

        <form className="project-form" onSubmit={onSubmit}>
          <label>
            Dono
            <input value={form.owner} onChange={(event) => updateField("owner", event.target.value)} placeholder="Ex: openai" />
          </label>

          <label>
            Repositório
            <input value={form.name} onChange={(event) => updateField("name", event.target.value)} placeholder="Ex: pgp" />
          </label>

          <label className="full">
            URL
            <input value={form.url} onChange={(event) => updateField("url", event.target.value)} placeholder="https://github.com/dono/repositorio" />
          </label>

          <label>
            Branch principal
            <input value={form.defaultBranch} onChange={(event) => updateField("defaultBranch", event.target.value)} placeholder="main" />
          </label>

          <label className="full">
            Descrição
            <textarea value={form.description} onChange={(event) => updateField("description", event.target.value)} placeholder="Contexto desse repositório no projeto" />
          </label>

          {feedback && <p className="form-feedback">{feedback}</p>}

          <div className="modal-actions split">
            {mode === "edit" && (
              <button type="button" className="btn secondary danger-button" onClick={onDelete} disabled={isSaving}>
                Remover repositório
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
