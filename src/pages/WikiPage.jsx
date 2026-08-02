import { useEffect, useMemo, useState } from "react";
import { emptyWikiForm, formFromWikiPage, payloadFromWikiForm, WikiFormModal } from "../components/WikiFormModal.jsx";
import { Hero, Note } from "../components/ui.jsx";
import { useProjects } from "../contexts/ProjectContext.jsx";
import { useWorkspaceUi } from "../contexts/WorkspaceUiContext.jsx";
import { createActivityEvent } from "../services/activityApi.js";
import { createWikiPage, deleteWikiPage, getWikiPages, updateWikiPage } from "../services/wikiApi.js";
import { filterByQuery } from "../utils/search.js";

export function WikiPage() {
  const { activeProject, canEditActiveProject, projectSource } = useProjects();
  const { searchQuery } = useWorkspaceUi();
  const [pages, setPages] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [source, setSource] = useState("loading");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPage, setEditingPage] = useState(null);
  const [form, setForm] = useState(emptyWikiForm);
  const [feedback, setFeedback] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const visiblePages = useMemo(() => filterByQuery(pages, searchQuery, ["title", "category", "content", "updatedAt"]), [pages, searchQuery]);
  const selectedPage = useMemo(() => visiblePages.find((page) => page.id === selectedId) ?? visiblePages[0] ?? null, [visiblePages, selectedId]);
  const categories = useMemo(() => Array.from(new Set(pages.map((page) => page.category || "Geral"))), [pages]);

  useEffect(() => {
    let active = true;
    loadPages(active);
    return () => {
      active = false;
    };
  }, [activeProject?.id]);

  useEffect(() => {
    function handleTopbarAction(event) {
      if ((event.detail === "Nova página" || event.detail === "Nova seção") && canEditActiveProject) openCreate();
    }

    window.addEventListener("pgp:topbar-action", handleTopbarAction);
    return () => window.removeEventListener("pgp:topbar-action", handleTopbarAction);
  }, [canEditActiveProject]);

  useEffect(() => {
    setSelectedId(visiblePages[0]?.id ?? null);
  }, [searchQuery]);

  async function loadPages(active = true) {
    if (!activeProject) {
      setPages([]);
      setSelectedId(null);
      setSource(projectSource === "unavailable" ? "unavailable" : "database");
      return;
    }

    try {
      const items = await getWikiPages(activeProject.id);
      if (!active) return;
      setPages(items);
      setSelectedId(items[0]?.id ?? null);
      setSource("database");
    } catch {
      if (!active) return;
      setPages([]);
      setSelectedId(null);
      setSource("unavailable");
    }
  }

  function openCreate() {
    if (!canEditActiveProject) return;
    setEditingPage(null);
    setForm(emptyWikiForm);
    setFeedback("");
    setIsModalOpen(true);
  }

  function openEdit(page) {
    if (!canEditActiveProject) return;
    setEditingPage(page);
    setForm(formFromWikiPage(page));
    setFeedback("");
    setIsModalOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback("");

    if (!canEditActiveProject) {
      setFeedback("Seu papel atual permite apenas visualizar este projeto.");
      return;
    }

    if (!activeProject) {
      setFeedback("Crie um projeto antes de criar páginas.");
      return;
    }

    if (!form.title.trim()) {
      setFeedback("Título é obrigatório.");
      return;
    }

    if (!form.content.trim()) {
      setFeedback("Conteúdo é obrigatório.");
      return;
    }

    setIsSaving(true);

    try {
      const payload = payloadFromWikiForm(form);
      const saved = editingPage
        ? await updateWikiPage(editingPage.id, { ...editingPage, ...payload, projectId: activeProject.id })
        : await createWikiPage(activeProject.id, payload);

      await createActivityEvent({
        projectId: activeProject.id,
        type: editingPage ? "wiki.updated" : "wiki.created",
        title: editingPage ? "Página da wiki atualizada" : "Página da wiki criada",
        description: `${saved.title} foi salva em ${saved.category}.`,
        entityType: "wiki",
        entityId: saved.id,
        metadata: { category: saved.category },
      });

      setPages((current) => {
        const withoutSaved = current.filter((page) => page.id !== saved.id);
        return [saved, ...withoutSaved];
      });
      setSelectedId(saved.id);
      closeModal();
    } catch (error) {
      setFeedback(wikiWriteError(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingPage) return;

    setIsSaving(true);
    setFeedback("");

    try {
      await deleteWikiPage(editingPage.id);
      await createActivityEvent({
        projectId: activeProject?.id,
        type: "wiki.deleted",
        title: "Página da wiki excluída",
        description: `${editingPage.title} foi removida da documentação.`,
        entityType: "wiki",
        entityId: editingPage.id,
      });
      setPages((current) => current.filter((page) => page.id !== editingPage.id));
      setSelectedId(null);
      closeModal();
    } catch (error) {
      setFeedback(wikiWriteError(error));
    } finally {
      setIsSaving(false);
    }
  }

  function closeModal() {
    setIsModalOpen(false);
    setEditingPage(null);
    setForm(emptyWikiForm);
    setFeedback("");
  }

  return (
    <>
      <Hero
        kicker="MEMÓRIA DO PROJETO"
        title="Wiki"
        copy="Documentação, decisões e anotações do projeto."
        pills={[
          [`${pages.length} páginas`, "cyan"],
          [`${categories.length} categorias`, "blue"],
        ]}
      />

      <div className="data-source-row">
        <div className="data-source">
          {source === "database"
            ? searchQuery
              ? `${visiblePages.length} página(s) encontrada(s)`
              : "Wiki carregada do Supabase"
            : source === "loading"
              ? "Carregando wiki..."
              : "Base da wiki indisponível: nenhum dado falso será exibido"}
        </div>
        {canEditActiveProject && (
          <button className="btn primary" onClick={openCreate}>
            Nova página
          </button>
        )}
      </div>

      <section className="wiki-layout">
        <aside className="panel wiki-tree">
          <span className="section-label">NAVEGAÇÃO</span>
          <h3>Árvore da Wiki</h3>
          <div className="wiki-links">
            {visiblePages.length === 0 && <button className="active">{searchQuery ? "Nenhuma página encontrada" : "Sem páginas reais"}</button>}
            {visiblePages.map((page) => (
              <button key={page.id} className={selectedPage?.id === page.id ? "active" : ""} onClick={() => setSelectedId(page.id)}>
                <span>{page.title}</span>
                <small>{page.category}</small>
              </button>
            ))}
          </div>
          <div className="inner-panel">
            <span className="section-label">CATEGORIAS</span>
            {categories.length === 0 ? <p>Nenhuma categoria criada.</p> : categories.map((category) => <p key={category}>{category}</p>)}
          </div>
        </aside>

        <article className="panel doc-panel">
          {selectedPage ? (
            <>
              <span className="badge blue">{selectedPage.category}</span>
              <span className="badge muted">{selectedPage.updatedAt || "sem atualização"}</span>
              <h2>{selectedPage.title}</h2>
              <MarkdownPreview content={selectedPage.content} />
              {canEditActiveProject && (
                <button className="btn primary wiki-edit-button" onClick={() => openEdit(selectedPage)}>
                  Editar página
                </button>
              )}
            </>
          ) : (
            <>
              <span className="badge muted">Sem documento selecionado</span>
              <h2>{searchQuery ? "Nenhuma página encontrada" : "Nenhuma página real criada"}</h2>
              <p>{searchQuery ? "Ajuste a busca para localizar outro documento." : "Crie a primeira página da wiki para registrar decisões, requisitos e arquitetura do projeto ativo."}</p>
            </>
          )}
        </article>

        <aside className="panel context-panel">
          <span className="section-label">CONTEXTO</span>
          <h3>Histórico e relacionados</h3>
          <Note title="PROJETO">{activeProject?.name || "Sem projeto"}</Note>
          <Note title="PÁGINAS">{pages.length.toString().padStart(2, "0")}</Note>
          <Note title="CATEGORIAS">{categories.length.toString().padStart(2, "0")}</Note>
          <button className="btn secondary">Ver histórico</button>
        </aside>
      </section>

      {isModalOpen && (
        <WikiFormModal
          feedback={feedback}
          form={form}
          isSaving={isSaving}
          mode={editingPage ? "edit" : "create"}
          onChange={setForm}
          onClose={closeModal}
          onDelete={handleDelete}
          onSubmit={handleSubmit}
        />
      )}
    </>
  );
}

function MarkdownPreview({ content }) {
  const blocks = content.split(/\n{2,}/).filter(Boolean);

  return (
    <div className="markdown-preview">
      {blocks.map((block, index) => {
        const trimmed = block.trim();

        if (trimmed.startsWith("### ")) return <h4 key={index}>{trimmed.replace(/^###\s+/, "")}</h4>;
        if (trimmed.startsWith("## ")) return <h3 key={index}>{trimmed.replace(/^##\s+/, "")}</h3>;
        if (trimmed.startsWith("# ")) return <h2 key={index}>{trimmed.replace(/^#\s+/, "")}</h2>;

        const lines = trimmed.split("\n");
        return (
          <p key={index}>
            {lines.map((line, lineIndex) => (
              <span key={`${index}-${lineIndex}`}>
                {line}
                {lineIndex < lines.length - 1 && <br />}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

function wikiWriteError(error) {
  return error.message.includes("row-level security")
    ? "O Supabase bloqueou a escrita. Confira as policies da wiki no arquivo supabase-wiki-schema.sql."
    : error.message;
}
