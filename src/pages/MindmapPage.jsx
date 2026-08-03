import { Maximize2, Move, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { emptyMindmapNodeForm, formFromMindmapNode, MindmapNodeModal, payloadFromMindmapNodeForm } from "../components/MindmapNodeModal.jsx";
import { Hero } from "../components/ui.jsx";
import { useProjects } from "../contexts/ProjectContext.jsx";
import { useWorkspaceUi } from "../contexts/WorkspaceUiContext.jsx";
import { createActivityEvent } from "../services/activityApi.js";
import {
  createMindmapConnection,
  createMindmapNode,
  deleteMindmapConnection,
  deleteMindmapNode,
  getMindmapConnections,
  getMindmapNodes,
  updateMindmapNode,
} from "../services/mindmapApi.js";
import { filterByQuery } from "../utils/search.js";

export function MindmapPage() {
  const canvasRef = useRef(null);
  const panStartRef = useRef(null);
  const { activeProject, canEditActiveProject } = useProjects();
  const { searchQuery } = useWorkspaceUi();
  const [nodes, setNodes] = useState([]);
  const [connections, setConnections] = useState([]);
  const [source, setSource] = useState("loading");
  const [draggingId, setDraggingId] = useState(null);
  const [isPanning, setIsPanning] = useState(false);
  const [mode, setMode] = useState("move");
  const [view, setView] = useState({ zoom: 1, panX: 0, panY: 0 });
  const [connectionSourceId, setConnectionSourceId] = useState("");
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
      setConnections([]);
      setSource("database");
      return;
    }

    try {
      const [items, linkedItems] = await Promise.all([
        getMindmapNodes(activeProject.id),
        getMindmapConnections(activeProject.id).catch(() => []),
      ]);
      if (!active) return;

      setNodes(items);
      setConnections(linkedItems);
      setSource("database");
    } catch {
      if (!active) return;
      setNodes([]);
      setConnections([]);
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
      setConnections((current) => current.filter((connection) => connection.sourceNodeId !== editingNode.id && connection.targetNodeId !== editingNode.id));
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
    if (isPanning && panStartRef.current) {
      const nextPanX = panStartRef.current.panX + event.clientX - panStartRef.current.clientX;
      const nextPanY = panStartRef.current.panY + event.clientY - panStartRef.current.clientY;
      setView((current) => ({ ...current, panX: nextPanX, panY: nextPanY }));
      return;
    }

    if (!canEditActiveProject || mode !== "move" || !draggingId || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const worldX = (event.clientX - rect.left - view.panX) / view.zoom;
    const worldY = (event.clientY - rect.top - view.panY) / view.zoom;
    const x = clamp((worldX / rect.width) * 100, 8, 92);
    const y = clamp((worldY / rect.height) * 100, 8, 92);

    setNodes((current) => current.map((node) => (node.id === draggingId ? { ...node, x, y } : node)));
  }

  async function handlePointerUp() {
    if (isPanning) {
      setIsPanning(false);
      panStartRef.current = null;
      return;
    }

    if (!canEditActiveProject || mode !== "move" || !draggingId) return;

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

  async function handleConnectNode(targetNode) {
    if (!canEditActiveProject || mode !== "connect") return;

    if (!connectionSourceId) {
      setConnectionSourceId(targetNode.id);
      setFeedback("");
      return;
    }

    if (connectionSourceId === targetNode.id) {
      setConnectionSourceId("");
      setFeedback("Escolha outro no para concluir a conexao.");
      return;
    }

    const alreadyConnected = connections.some(
      (connection) => connection.sourceNodeId === connectionSourceId && connection.targetNodeId === targetNode.id,
    );

    if (alreadyConnected) {
      setConnectionSourceId("");
      setFeedback("Essa conexao ja existe.");
      return;
    }

    try {
      const saved = await createMindmapConnection(activeProject.id, {
        sourceNodeId: connectionSourceId,
        targetNodeId: targetNode.id,
      });

      await createActivityEvent({
        projectId: activeProject.id,
        type: "mindmap.connected",
        title: "Nos conectados",
        description: "Uma nova conexao foi criada no mapa mental.",
        entityType: "mindmap",
        entityId: saved.id,
      });

      setConnections((current) => [...current, saved]);
      setConnectionSourceId("");
      setFeedback("");
    } catch (error) {
      setFeedback(mindmapWriteError(error));
    }
  }

  async function handleDeleteConnection(connection) {
    if (!canEditActiveProject) return;

    try {
      await deleteMindmapConnection(connection.id);
      setConnections((current) => current.filter((item) => item.id !== connection.id));
      setFeedback("");
    } catch (error) {
      setFeedback(mindmapWriteError(error));
    }
  }

  function handleCanvasPointerDown(event) {
    if (event.target.closest?.(".mind-node") || event.target.closest?.(".mindmap-link")) return;

    setIsPanning(true);
    panStartRef.current = {
      clientX: event.clientX,
      clientY: event.clientY,
      panX: view.panX,
      panY: view.panY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleCanvasWheel(event) {
    if (!event.ctrlKey && !event.metaKey) return;

    event.preventDefault();
    const direction = event.deltaY > 0 ? -1 : 1;
    setView((current) => ({ ...current, zoom: clampZoom(current.zoom + direction * 0.1) }));
  }

  function zoomBy(delta) {
    setView((current) => ({ ...current, zoom: clampZoom(current.zoom + delta) }));
  }

  function resetView() {
    setView({ zoom: 1, panX: 0, panY: 0 });
  }

  const visibleNodes = useMemo(() => filterByQuery(nodes, searchQuery, ["title", "description", "category", "tone"]), [nodes, searchQuery]);
  const visibleNodeIds = useMemo(() => new Set(visibleNodes.map((node) => node.id)), [visibleNodes]);
  const visibleConnections = connections.filter(
    (connection) => visibleNodeIds.has(connection.sourceNodeId) && visibleNodeIds.has(connection.targetNodeId),
  );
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
          <button className={mode === "move" ? "active" : ""} onClick={() => { setMode("move"); setConnectionSourceId(""); }}>
            Mover
          </button>
          {canEditActiveProject && (
            <button className={mode === "connect" ? "active" : ""} onClick={() => { setMode("connect"); setConnectionSourceId(""); }}>
              Conectar
            </button>
          )}
          {canEditActiveProject && (
            <button className={mode === "edit" ? "active" : ""} onClick={() => { setMode("edit"); setConnectionSourceId(""); }}>
              Editar
            </button>
          )}
          <button>Categorias: {categories.length}</button>
        </div>
        {mode === "connect" && (
          <p className="map-helper">
            {connectionSourceId ? "Agora clique no conector de entrada do no de destino." : "Clique no conector de saida de um no para iniciar a ligacao."}
          </p>
        )}
        {feedback && <p className="form-feedback neutral-feedback map-feedback">{feedback}</p>}
        <div className="map-view-toolbar" aria-label="Controles de visualizacao do canvas">
          <button type="button" onClick={() => zoomBy(-0.15)} title="Reduzir zoom">
            <ZoomOut size={17} />
          </button>
          <strong>{Math.round(view.zoom * 100)}%</strong>
          <button type="button" onClick={() => zoomBy(0.15)} title="Ampliar zoom">
            <ZoomIn size={17} />
          </button>
          <button type="button" onClick={resetView} title="Resetar visualizacao">
            <Maximize2 size={17} />
          </button>
          <span title="Arraste o fundo do canvas para mover a area">
            <Move size={16} />
          </span>
        </div>
        <div
          ref={canvasRef}
          className={`canvas ${visibleNodes.length === 0 ? "empty-canvas" : ""} ${isPanning ? "panning" : ""} mode-${mode}`}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onWheel={handleCanvasWheel}
        >
          <div className="canvas-camera" style={{ transform: `translate(${view.panX}px, ${view.panY}px)` }}>
            <div className="canvas-world" style={{ transform: `scale(${view.zoom})` }}>
          <MindmapLines connections={visibleConnections} nodes={visibleNodes} onDeleteConnection={handleDeleteConnection} />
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
              connectionSourceId={connectionSourceId}
              mode={mode}
              node={node}
              isDragging={draggingId === node.id}
              onConnect={() => handleConnectNode(node)}
              onEdit={() => openEdit(node)}
              onPointerDown={(event) => {
                if (!canEditActiveProject || mode !== "move") return;
                event.currentTarget.setPointerCapture(event.pointerId);
                setDraggingId(node.id);
              }}
            />
          ))}
            </div>
          </div>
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

function MindmapLines({ connections, nodes, onDeleteConnection }) {
  if (connections.length === 0) return null;

  const nodesById = new Map(nodes.map((node) => [node.id, node]));

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="mindmap-connections">
      {connections.map((connection) => {
        const sourceNode = nodesById.get(connection.sourceNodeId);
        const targetNode = nodesById.get(connection.targetNodeId);

        if (!sourceNode || !targetNode) return null;

        const startX = clamp(sourceNode.x + 7, 0, 100);
        const startY = sourceNode.y;
        const endX = clamp(targetNode.x - 7, 0, 100);
        const endY = targetNode.y;
        const controlOffset = Math.max(10, Math.abs(endX - startX) * 0.42);
        const d = `M${startX} ${startY} C${startX + controlOffset} ${startY}, ${endX - controlOffset} ${endY}, ${endX} ${endY}`;

        return (
          <g key={connection.id} className={`mindmap-link ${connection.tone || "blue"}`}>
            <path d={d} />
            <circle
              cx={(startX + endX) / 2}
              cy={(startY + endY) / 2}
              r="1.25"
              tabIndex="0"
              role="button"
              onClick={() => onDeleteConnection(connection)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") onDeleteConnection(connection);
              }}
              aria-label="Remover conexao"
            />
          </g>
        );
      })}
    </svg>
  );
}

function MindNode({ canEdit, connectionSourceId, mode, node, isDragging, onConnect, onEdit, onPointerDown }) {
  const isConnectionSource = connectionSourceId === node.id;

  return (
    <article
      className={`mind-node ${node.tone || ""} ${isDragging ? "dragging" : ""} ${isConnectionSource ? "connecting" : ""}`}
      style={{ left: `${node.x}%`, top: `${node.y}%` }}
      onClick={() => {
        if (canEdit && mode === "edit") onEdit();
      }}
      onPointerDown={onPointerDown}
    >
      {canEdit && mode === "connect" && (
        <>
          <button
            type="button"
            className="node-connector input"
            onClick={(event) => {
              event.stopPropagation();
              onConnect();
            }}
            onPointerDown={(event) => event.stopPropagation()}
            aria-label={`Conectar entrada de ${node.title}`}
          />
          <button
            type="button"
            className="node-connector output"
            onClick={(event) => {
              event.stopPropagation();
              onConnect();
            }}
            onPointerDown={(event) => event.stopPropagation()}
            aria-label={`Conectar saida de ${node.title}`}
          />
        </>
      )}
      <span>{node.category}</span>
      <strong>{node.title}</strong>
      <p>{node.description}</p>
      {canEdit && mode !== "connect" && (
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

function clampZoom(value) {
  if (Number.isNaN(value)) return 1;
  return Math.min(2.4, Math.max(0.45, value));
}

function mindmapWriteError(error) {
  return error.message.includes("row-level security")
    ? "O Supabase bloqueou a escrita. Confira as policies do mapa mental no arquivo supabase-mindmap-schema.sql."
    : error.message;
}
