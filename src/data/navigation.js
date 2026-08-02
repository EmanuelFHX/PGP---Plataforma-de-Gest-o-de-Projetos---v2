import {
  Bell,
  BookOpen,
  Bug,
  Clock3,
  Columns3,
  Edit3,
  FolderKanban,
  GitBranch,
  Home,
  ListChecks,
  Network,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";

export const navItems = [
  { id: "overview", label: "Visao Geral", icon: Home, path: "/visao-geral" },
  { id: "projects", label: "Projetos", icon: FolderKanban, path: "/projetos" },
  { id: "tasks", label: "Tarefas", icon: ListChecks, path: "/tarefas" },
  { id: "kanban", label: "Kanban", icon: Columns3, path: "/kanban" },
  { id: "bugs", label: "Bugs", icon: Bug, path: "/bugs" },
  { id: "wiki", label: "Wiki", icon: BookOpen, path: "/wiki" },
  { id: "github", label: "GitHub", icon: GitBranch, path: "/github" },
  { id: "mindmap", label: "Mapa Mental", icon: Network, path: "/mapa-mental" },
  { id: "history", label: "Historico", icon: Clock3, path: "/historico" },
];

export const viewMeta = {
  "/visao-geral": {
    crumb: "WORKSPACE - OPERACAO",
    title: "Visao Geral",
    search: "Buscar projeto, tarefa ou documentacao",
    actions: ["Alertas", "Criar"],
  },
  "/projetos": {
    crumb: "WORKSPACE - PORTFOLIO",
    title: "Projetos",
    search: "Buscar por nome, stack ou status",
    actions: ["Filtrar", "Novo projeto"],
  },
  "/tarefas": {
    crumb: "PROJETO ATUAL - TAREFAS",
    title: "Tarefas",
    search: "Buscar tarefa, tag ou responsavel",
    actions: ["Filtrar", "Nova tarefa"],
  },
  "/kanban": {
    crumb: "PROJETO ATUAL - KANBAN",
    title: "Kanban",
    search: "Buscar tarefa dentro do board",
    actions: ["Filtrar", "Nova tarefa"],
  },
  "/bugs": {
    crumb: "PROJETO ATUAL - BUGS",
    title: "Bugs",
    search: "Buscar bug, ID ou ambiente",
    actions: ["Filtrar", "Novo bug"],
  },
  "/wiki": {
    crumb: "PROJETO ATUAL - WIKI",
    title: "Wiki",
    search: "Buscar pagina, decisao ou arquitetura",
    actions: ["Nova secao", "Nova pagina"],
  },
  "/github": {
    crumb: "PROJETO ATUAL - GITHUB",
    title: "GitHub",
    search: "Buscar commit, PR ou issue",
    actions: ["Conectar", "Sincronizar"],
  },
  "/mapa-mental": {
    crumb: "PROJETO ATUAL - MAPA MENTAL",
    title: "Mapa Mental",
    search: "",
    actions: ["Ferramentas", "Novo no"],
  },
  "/historico": {
    crumb: "WORKSPACE - HISTORICO",
    title: "Historico",
    search: "Buscar evento, usuario ou projeto",
    actions: [],
  },
};

export function detailMeta(projectName = "Projeto") {
  return {
    crumb: `PROJETOS - ${projectName}`,
    title: "Detalhe do Projeto",
    search: "Buscar tarefa, bug ou documentacao",
    actions: ["Editar", "Nova tarefa"],
  };
}

export function buttonIcon(action) {
  if (action.includes("Filtr")) return SlidersHorizontal;
  if (action.includes("Alert")) return Bell;
  if (action.includes("Edit")) return Edit3;
  if (action.includes("Conect")) return GitBranch;
  if (action.includes("Ferrament")) return Search;
  return Plus;
}
