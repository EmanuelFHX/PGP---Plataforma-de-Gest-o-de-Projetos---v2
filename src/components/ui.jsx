import { ChevronRight } from "lucide-react";

export function Hero({ kicker, title, copy, pills }) {
  return (
    <section className="hero">
      <div>
        <p className="kicker">{kicker}</p>
        <h2>{title}</h2>
        <p>{copy}</p>
      </div>
      {pills?.length > 0 && (
        <div className="hero-pills">
          {pills.map(([text, tone]) => (
            <Badge key={text} tone={tone}>
              {text}
            </Badge>
          ))}
        </div>
      )}
    </section>
  );
}

export function PanelHeader({ kicker, title, action, onAction }) {
  return (
    <div className="panel-header">
      <div>
        <span className="section-label">{kicker}</span>
        <h3>{title}</h3>
      </div>
      {action && (
        <button className="btn secondary" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  );
}

export function SummaryCard({ label, value, copy, compact = false }) {
  return (
    <article className={`summary-card ${compact ? "compact" : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {copy && <small>{copy}</small>}
    </article>
  );
}

export function MiniStat({ label, value }) {
  return (
    <div className="mini-stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function Progress({ value }) {
  return (
    <div className="progress">
      <i style={{ width: `${Number(value || 0)}%` }} />
    </div>
  );
}

export function Badge({ children, tone = "muted" }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function Tag({ children }) {
  return <span className="tag">{children}</span>;
}

export function Avatar({ children, tone = "blue" }) {
  return <span className={`avatar ${tone}`}>{children}</span>;
}

export function Note({ title, children }) {
  return (
    <article className="note">
      <span>{title}</span>
      <p>{children}</p>
    </article>
  );
}

export function Deadline({ title, copy, badge, tone = "amber" }) {
  return (
    <article className="deadline">
      <div>
        <strong>{title}</strong>
        {copy && <p>{copy}</p>}
      </div>
      <Badge tone={tone}>{badge}</Badge>
    </article>
  );
}

export function ModuleCard({ kicker, title, text, action, icon: Icon, onClick }) {
  return (
    <article className="panel module-card">
      <Icon size={22} />
      <span className="section-label">{kicker}</span>
      <h3>{title}</h3>
      <p>{text}</p>
      <button className="btn secondary" onClick={onClick}>
        <ChevronRight size={18} />
        {action}
      </button>
    </article>
  );
}

export function toneFor(text = "") {
  if (/risco|crítica|critica|urgente|atrasada/i.test(text)) return "red";
  if (/alta|média|media|prior|planejamento|backlog/i.test(text)) return "amber";
  if (/teste|andamento|correção|correcao|análise|analise|exploração|exploracao/i.test(text)) return "cyan";
  if (/conclu|validado/i.test(text)) return "green";
  return "muted";
}
