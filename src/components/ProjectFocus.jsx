import { ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Avatar, Badge, MiniStat, Progress, Tag, toneFor } from "./ui.jsx";

export function ProjectFocus({ project }) {
  const navigate = useNavigate();

  if (!project) {
    return (
      <article className="panel project-focus">
        <div className="project-focus-head">
          <Badge tone="blue">Workspace novo</Badge>
        </div>
        <h3>Crie seu primeiro projeto</h3>
        <p>Depois de criar um projeto, esta área passa a mostrar progresso, stack, responsáveis e próximos marcos reais.</p>
        <div className="card-actions">
          <button className="btn primary" onClick={() => navigate("/projetos")}>
            Criar projeto
          </button>
        </div>
      </article>
    );
  }

  const stack = Array.isArray(project.stack) ? project.stack : [];

  return (
    <article className="panel project-focus">
      <div className="project-focus-head">
        <Badge tone="blue">Projeto em foco</Badge>
        <div>
          <Badge tone={toneFor(project.status)}>{project.status}</Badge>
          <Badge tone="muted">{project.phase}</Badge>
        </div>
      </div>

      <h3>{project.name}</h3>
      <p>{project.description}</p>

      <div className="focus-content">
        <div className="inner-panel progress-panel">
          <div className="label-row">
            <span>PROGRESSO GERAL</span>
            <Badge tone="muted">Entrega em {project.deadline}</Badge>
          </div>
          <strong className="big-number">{project.progress}%</strong>
          <Progress value={project.progress} />
          <div className="mini-stats">
            <MiniStat label="FASE" value={project.phase} />
            <MiniStat label="TIME" value={project.team} />
            <MiniStat label="PRÓXIMO" value={project.nextStep} />
          </div>
        </div>

        <div className="inner-panel stack-panel">
          <span className="section-label">STACK PRINCIPAL</span>
          <div className="tag-list">
            {stack.length > 0 ? stack.map((item) => <Tag key={item}>{item}</Tag>) : <Tag>Sem stack</Tag>}
          </div>
          <span className="section-label">MEMBROS PRINCIPAIS</span>
          <div className="member-row">
            <Avatar>EU</Avatar>
            <button className="btn primary" onClick={() => navigate(`/projetos/${project.id}`)}>
              <ChevronRight size={18} />
              Abrir projeto
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
