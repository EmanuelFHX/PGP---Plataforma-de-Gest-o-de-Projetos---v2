import { useEffect, useMemo, useRef, useState } from "react";
import { emptyMindmapNodeForm, formFromMindmapNode, MindmapNodeModal, payloadFromMindmapNodeForm } from "../components/MindmapNodeModal.jsx";
import { Hero } from "../components/ui.jsx";
import { useProjects } from "../contexts/ProjectContext.jsx";
import { useWorkspaceUi } from "../contexts/WorkspaceUiContext.jsx";
import { createActivityEvent } from "../services/activityApi.js";
import { createMindmapNode, deleteMindmapNode, getMindmapNodes, updateMindmapNode } from "../services/mindmapApi.js";
import { filterByQuery } from "../utils/search.js";

export function MindmapPage() {
  const canvasRef = useRef(null);
  const { activeProject, canEditActiveProject } = useProjects();
  const { searchQuery } = useWorkspaceUi();
  const [nodes, setNodes] = useState([]);
  const [source, setSource] = useState("loading");
  const [draggingId, setDraggingId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNode, setEditingNode] = useState(null);
  const [form, setForm] = useState(emptyMindmapNodeForm);
  const [feedback, setFeedback] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;

    loadNodes(active);

    function handleTopbarAction(event) {
      if (event.detail === "Novo nó" && canEditActiveProject) {
        openCreate();
      }
    }

    window.addEventListener("pgp:topbar-action", handleTopbarAction);

    return () => {
      active = false;
      window.removeEventListener("pgp:topbar-action", handleTopbarAction);
    };
  }, [activeProject?.id, canEditActiveProject]);

  async function loadNodes(active = true) {
    if (!activeProject) {
      setNodes([]);
      setSource("database");
      return;
    }

    try {
      const items = await getMindmapNodes(activeProject.id);
      if (!active) return;

      setNodes(items);
      setSource("database");
    } catch {
      if (!active) return;
      setNodes([]);
      setSource("unavailable");
    }
  }

  function openCreate() {
    if (!canEditActiveProject) return;
    setEditingNode(null);
    setForm(emptyMindmapNodeForm);
    setFeedback("");
    setIsModalOpen(true);
  }

  function openEdit(node) {
    if (!canEditActiveProject) return;
    setEditingNode(node);
    setForm(formFromMindmapNode(node));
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
      setFeedback("Crie ou selecione um projeto antes de criar nós.");
      return;
    }

    if (!form.title.trim()) {
      setFeedback("Título é obrigatório.");
      return;
    }

    setIsSaving(true);

    try {
      const payload = payloadFromMindmapNodeForm(form);
      const saved = editingNode
        ? await updateMindmapNode(editingNode.id, { ...editingNode, ...payload, projectId: activeProject.id })
        : await createMindmapNode(activeProject.id, payload);

      await createActivityEvent({
        projectId: activeProject.id,
        type: editingNode ? "mindmap.updated" : "mindmap.created",
        title: editingNode ? "Nó do mapa atualizado" : "Nó do mapa criado",
        description: `${saved.title} foi salvo em ${saved.category}.`,
        entityType: "mindmap",
        entityId: saved.id,
        metadata: { category: saved.category },
      });

      setNodes((current) => {
        const withoutSaved = current.filter((node) => node.id !== saved.id);
        return [...withoutSaved, saved];
      });
      closeModal();
    } catch (error) {
      setFeedback(mindmapWriteError(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingNode) return;

    setIsSaving(true);
    setFeedback("");

    try {
      await deleteMindmapNode(editingNode.id);
      await createActivityEvent({
        projectId: activeProject?.id,
        type: "mindmap.deleted",
        title: "Nó do mapa excluído",
        description: `${editingNode.title} foi removido do mapa mental.`,
        entityType: "mindmap",
        entityId: editingNode.id,
      });
      setNodes((current) => current.filter((node) => node.id !== editingNode.id));
      closeModal();
    } catch (error) {
      setFeedback(mindmapWriteError(error));
    } finally {
      setIsSaving(false);
    }
  }

  function closeModal() {
    setIsModalOpen(false);
    setEditingNode(null);
    setForm(emptyMindmapNodeForm);
    setFeedback("");
  }

  function handlePointerMove(event) {
    if (!canEditActiveProject || !draggingId || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const x = clamp(((event.clientX - rect.left) / rect.width) * 100, 8, 92);
    const y = clamp(((event.clientY - rect.top) / rect.height) * 100, 8, 92);

    setNodes((current) => current.map((node) => (node.id === draggingId ? { ...node, x, y } : node)));
  }

  async function handlePointerUp() {
    if (!canEditActiveProject || !draggingId) return;

    const movedNode = nodes.find((node) => node.id === draggingId);
    setDraggingId(null);

    if (!movedNode || !activeProject) return;

    try {
      const saved = await updateMindmapNode(movedNode.id, { ...movedNode, projectId: activeProject.id });
      await createActivityEvent({
        projectId: activeProject.id,
        type: "mindmap.moved",
        title: "Nó reposicionado",
        description: `${saved.title} mudou de posição no mapa mental.`,
        entityType: "mindmap",
        entityId: saved.id,
      });
      setNodes((current) => current.map((node) => (node.id === saved.id ? saved : node)));
    } catch (error) {
      setFeedback(mindmapWriteError(error));
      setEditingNode(movedNode);
      setForm(formFromMindmapNode(movedNode));
      setIsModalOpen(true);
    }
  }

  const visibleNodes = useMemo(() => filterByQuery(nodes, searchQuery, ["title", "description", "category", "tone"]), [nodes, searchQuery]);
  const categories = Array.from(new Set(nodes.map((node) => node.category || "Geral")));

  return (
    <>
      <Hero
        kicker="PLANEJAMENTO VISUAL"
        title="Mapa mental"
        copy="Ideias, módulos e conexões do projeto em um canvas livre."
        pills={[
          [`${activeProject ? 1 : 0} mapa ativo`, "blue"],
          [`${nodes.length} nós conectados`, "cyan"],
        ]}
      />

      <div className="data-source-row">
        <div className="data-source">
          {source === "database"
            ? searchQuery
              ? `${visibleNodes.length} nó(s) encontrado(s)`
              : "Mapa mental carregado do Supabase"
            : source === "loading"
              ? "Carregando mapa mental..."
              : "Base do mapa indisponível: nenhum dado falso será exibido"}
        </div>
        {canEditActiveProject && (
          <button className="btn primary" onClick={openCreate}>
            Novo nó
          </button>
        )}
      </div>

      <section className="panel map-panel">
        <div className="tool-row">
          <button className="active">Mover</button>
          {canEditActiveProject && <button>Editar</button>}
          <button>Categorias: {categories.length}</button>
        </div>
        <div
          ref={canvasRef}
          className={`canvas ${visibleNodes.length === 0 ? "empty-canvas" : ""}`}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <MindmapLines nodes={visibleNodes} />
          {visibleNodes.length === 0 && (
            <div className="map-empty-state">
              <strong>{searchQuery ? "Nenhum nó encontrado" : "Nenhum nó real criado"}</strong>
              <p>{searchQuery ? "Ajuste a busca para localizar outro ponto do mapa." : "Crie o primeiro nó para começar a estruturar ideias do projeto."}</p>
            </div>
          )}
          {visibleNodes.map((node) => (
            <MindNode
              key={node.id}
              canEdit={canEditActiveProject}
              node={node}
              isDragging={draggingId === node.id}
              onEdit={() => openEdit(node)}
              onPointerDown={(event) => {
                if (!canEditActiveProject) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                setDraggingId(node.id);
              }}
            />
          ))}
        </div>
      </section>

      {isModalOpen && (
        <MindmapNodeModal
          feedback={feedback}
          form={form}
          isSaving={isSaving}
          mode={editingNode ? "edit" : "create"}
          onChange={setForm}
          onClose={closeModal}
          onDelete={handleDelete}
          onSubmit={handleSubmit}
        />
      )}
    </>
  );
}

function MindmapLines({ nodes }) {
  if (nodes.length < 2) return null;

  const [first, ...rest] = nodes;

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
      {rest.map((node) => (
        <path key={`${first.id}-${node.id}`} d={`M${first.x} ${first.y} L${node.x} ${node.y}`} />
      ))}
    </svg>
  );
}

function MindNode({ canEdit, node, isDragging, onEdit, onPointerDown }) {
  return (
    <article
      className={`mind-node ${node.tone || ""} ${isDragging ? "dragging" : ""}`}
      style={{ left: `${node.x}%`, top: `${node.y}%` }}
      onPointerDown={onPointerDown}
    >
      <span>{node.category}</span>
      <strong>{node.title}</strong>
      <p>{node.description}</p>
      {canEdit && (
        <button
          onClick={(event) => {
            event.stopPropagation();
            onEdit();
          }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          Editar
        </button>
      )}
    </article>
  );
}

function clamp(value, min, max) {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function mindmapWriteError(error) {
  return error.message.includes("row-level security")
    ? "O Supabase bloqueou a escrita. Confira as policies do mapa mental no arquivo supabase-mindmap-schema.sql."
    : error.message;
}
