import { BookOpen, Bug, CheckCircle2, Columns3, FileText, FolderKanban, GitBranch, Network, X } from "lucide-react";
import { useNavigate } from "react-router-dom";

const flowSteps = [
  ["1", "Crie um projeto", "Cada tarefa, bug, wiki e repositorio nasce dentro de um projeto."],
  ["2", "Registre o trabalho", "Use tarefas para transformar ideias em entregas acompanhaveis."],
  ["3", "Acompanhe o fluxo", "Kanban, alertas e historico mostram o que mudou e o que precisa de atencao."],
];

const moduleCards = [
  { path: "/projetos", icon: FolderKanban, title: "Projetos", copy: "Organiza as frentes de trabalho e define o projeto ativo." },
  { path: "/tarefas", icon: CheckCircle2, title: "Tarefas", copy: "Lista prioridades, responsaveis, prazos e status." },
  { path: "/kanban", icon: Columns3, title: "Kanban", copy: "Mostra o andamento visual das tarefas do projeto atual." },
  { path: "/bugs", icon: Bug, title: "Bugs", copy: "Centraliza falhas, severidade, ambiente e responsavel." },
  { path: "/wiki", icon: BookOpen, title: "Wiki", copy: "Guarda decisoes, requisitos e contexto tecnico." },
  { path: "/github", icon: GitBranch, title: "GitHub", copy: "Conecta commits, issues e repositorios ao projeto." },
  { path: "/mapa-mental", icon: Network, title: "Mapa Mental", copy: "Estrutura ideias e relacoes entre modulos." },
  { path: "/historico", icon: FileText, title: "Historico", copy: "Exibe a linha do tempo das alteracoes do workspace." },
];

export function HelpModal({ currentPath, onClose }) {
  const navigate = useNavigate();

  function goTo(path) {
    navigate(path);
    onClose();
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="project-modal help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title">
        <div className="modal-head">
          <div>
            <span className="section-label">GUIA RAPIDO</span>
            <h3 id="help-title">Como usar o PGP</h3>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar guia">
            <X size={18} />
          </button>
        </div>

        <div className="help-content">
          <section className="help-flow">
            {flowSteps.map(([number, title, copy]) => (
              <article key={number}>
                <span>{number}</span>
                <div>
                  <strong>{title}</strong>
                  <p>{copy}</p>
                </div>
              </article>
            ))}
          </section>

          <section className="help-modules">
            {moduleCards.map(({ copy, icon: Icon, path, title }) => (
              <button key={path} className={currentPath === path ? "active" : ""} onClick={() => goTo(path)}>
                <Icon size={19} />
                <span>
                  <strong>{title}</strong>
                  <small>{copy}</small>
                </span>
              </button>
            ))}
          </section>

          <div className="help-actions">
            <button className="btn secondary" onClick={() => goTo("/visao-geral")}>
              Ir para visao geral
            </button>
            <button className="btn primary" onClick={() => goTo("/projetos")}>
              Comecar por projetos
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
