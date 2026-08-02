import { useEffect, useMemo, useState } from "react";
import { BugFormModal, emptyBugForm, formFromBug, payloadFromBugForm } from "../components/BugFormModal.jsx";
import { DataTable } from "../components/DataTable.jsx";
import { FilterPanel } from "../components/Filters.jsx";
import { Hero, PanelHeader } from "../components/ui.jsx";
import { useProjects } from "../contexts/ProjectContext.jsx";
import { useWorkspaceUi } from "../contexts/WorkspaceUiContext.jsx";
import { createActivityEvent } from "../services/activityApi.js";
import { buildBugStats, createBug, deleteBug, getBugs, updateBug } from "../services/bugsApi.js";
import { filterByQuery } from "../utils/search.js";

export function BugsPage() {
  const { activeProject, canEditActiveProject, projectSource } = useProjects();
  const { searchQuery } = useWorkspaceUi();
  const [bugs, setBugs] = useState([]);
  const [source, setSource] = useState("loading");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBug, setEditingBug] = useState(null);
  const [form, setForm] = useState(emptyBugForm);
  const [feedback, setFeedback] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [filters, setFilters] = useState({ status: "all", severity: "all", priority: "all", environment: "all" });

  useEffect(() => {
    let active = true;
    loadBugs(active);
    return () => {
      active = false;
    };
  }, [activeProject?.id]);

  useEffect(() => {
    function handleTopbarAction(event) {
      if (event.detail === "Novo bug" && canEditActiveProject) openCreate();
    }

    window.addEventListener("pgp:topbar-action", handleTopbarAction);
    return () => window.removeEventListener("pgp:topbar-action", handleTopbarAction);
  }, [canEditActiveProject]);

  async function loadBugs(active = true) {
    if (!activeProject) {
      setBugs([]);
      setSource(projectSource === "unavailable" ? "unavailable" : "database");
      return;
    }

    try {
      const items = await getBugs(activeProject.id);
      if (!active) return;
      setBugs(items);
      setSource("database");
    } catch {
      if (!active) return;
      setBugs([]);
      setSource("unavailable");
    }
  }

  function openCreate() {
    if (!canEditActiveProject) return;
    setEditingBug(null);
    setForm(emptyBugForm);
    setFeedback("");
    setIsModalOpen(true);
  }

  function openEdit(bug) {
    if (!canEditActiveProject) return;
    setEditingBug(bug);
    setForm(formFromBug(bug));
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
      setFeedback("Crie um projeto antes de registrar bugs.");
      return;
    }

    if (!form.title.trim()) {
      setFeedback("Título é obrigatório.");
      return;
    }

    setIsSaving(true);

    try {
      const payload = payloadFromBugForm(form);
      const saved = editingBug
        ? await updateBug(editingBug.id, { ...editingBug, ...payload, projectId: activeProject.id })
        : await createBug(activeProject.id, payload);

      await createActivityEvent({
        projectId: activeProject.id,
        type: editingBug ? "bug.updated" : "bug.created",
        title: editingBug ? "Bug atualizado" : "Bug registrado",
        description: `${saved.title} está com severidade ${saved.severity}.`,
        entityType: "bug",
        entityId: saved.id,
        metadata: { status: saved.status, severity: saved.severity, priority: saved.priority },
      });

      setBugs((current) => {
        const withoutSaved = current.filter((bug) => bug.id !== saved.id);
        return [saved, ...withoutSaved];
      });
      closeModal();
    } catch (error) {
      setFeedback(bugWriteError(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingBug) return;

    setIsSaving(true);
    setFeedback("");

    try {
      await deleteBug(editingBug.id);
      await createActivityEvent({
        projectId: activeProject?.id,
        type: "bug.deleted",
        title: "Bug excluído",
        description: `${editingBug.title} foi removido do rastreio.`,
        entityType: "bug",
        entityId: editingBug.id,
      });
      setBugs((current) => current.filter((bug) => bug.id !== editingBug.id));
      closeModal();
    } catch (error) {
      setFeedback(bugWriteError(error));
    } finally {
      setIsSaving(false);
    }
  }

  function closeModal() {
    setIsModalOpen(false);
    setEditingBug(null);
    setForm(emptyBugForm);
    setFeedback("");
  }

  const visibleBugs = useMemo(() => {
    const searched = filterByQuery(bugs, searchQuery, ["title", "description", "status", "severity", "priority", "environment", "owner", "updatedAt"]);
    return searched.filter((bug) => {
      const statusMatch = filters.status === "all" || bug.status === filters.status;
      const severityMatch = filters.severity === "all" || bug.severity === filters.severity;
      const priorityMatch = filters.priority === "all" || bug.priority === filters.priority;
      const environmentMatch = filters.environment === "all" || bug.environment === filters.environment;
      return statusMatch && severityMatch && priorityMatch && environmentMatch;
    });
  }, [bugs, filters, searchQuery]);
  const stats = buildBugStats(bugs);
  const openBugs = bugs.filter((bug) => !/resolvido|fechado/i.test(bug.status)).length;
  const criticalBugs = bugs.filter((bug) => /crítica|critica/i.test(bug.severity)).length;

  return (
    <>
      <Hero
        kicker="SAÚDE TÉCNICA"
        title="Bugs"
        copy="Registre falhas, severidade e responsáveis por correção."
        pills={[
          [`${openBugs} bugs abertos`, "red"],
          [`${criticalBugs} críticos`, "amber"],
        ]}
      />

      <div className="data-source-row">
        <div className="data-source">
          {source === "database"
            ? searchQuery
              ? `${visibleBugs.length} bug(s) encontrado(s)`
              : "Bugs carregados do Supabase"
            : source === "loading"
              ? "Carregando bugs..."
              : "Base de bugs indisponível: nenhum dado falso será exibido"}
        </div>
        {canEditActiveProject && (
          <button className="btn primary" onClick={openCreate}>
            Novo bug
          </button>
        )}
      </div>

      <FilterPanel
        controls={[
          { id: "status", label: "Status", value: filters.status, onChange: (value) => setFilters((current) => ({ ...current, status: value })), options: buildOptions(bugs, "status", "todos") },
          { id: "severity", label: "Severidade", value: filters.severity, onChange: (value) => setFilters((current) => ({ ...current, severity: value })), options: buildOptions(bugs, "severity", "todas") },
          { id: "priority", label: "Prioridade", value: filters.priority, onChange: (value) => setFilters((current) => ({ ...current, priority: value })), options: buildOptions(bugs, "priority", "todas") },
          { id: "environment", label: "Ambiente", value: filters.environment, onChange: (value) => setFilters((current) => ({ ...current, environment: value })), options: buildOptions(bugs, "environment", "todos") },
        ]}
        onClear={() => setFilters({ status: "all", severity: "all", priority: "all", environment: "all" })}
        stats={stats}
      />
      <section className="panel table-panel">
        <PanelHeader kicker="RASTREIO TÉCNICO" title="Bugs do projeto" />
        <DataTable canEdit={canEditActiveProject} type="bugs" rows={visibleBugs} onEdit={openEdit} />
      </section>

      {isModalOpen && (
        <BugFormModal
          feedback={feedback}
          form={form}
          isSaving={isSaving}
          mode={editingBug ? "edit" : "create"}
          onChange={setForm}
          onClose={closeModal}
          onDelete={handleDelete}
          onSubmit={handleSubmit}
        />
      )}
    </>
  );
}

function bugWriteError(error) {
  return error.message.includes("row-level security")
    ? "O Supabase bloqueou a escrita. Confira as policies de bugs no arquivo supabase-bugs-schema.sql."
    : error.message;
}

function buildOptions(items, field, allLabel) {
  const values = Array.from(new Set(items.map((item) => item[field]).filter(Boolean)));
  return [{ value: "all", label: allLabel }, ...values.map((value) => ({ value, label: value }))];
}
