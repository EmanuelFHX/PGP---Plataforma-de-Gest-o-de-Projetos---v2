import { ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useProjects } from "../contexts/ProjectContext.jsx";
import { getProfilesForProject, profileInitials, profileName } from "../services/profilesApi.js";
import { Avatar, Badge, MiniStat, Progress, Tag, toneFor } from "./ui.jsx";

export function ProjectFocus({ project }) {
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const { activeProjectMembers } = useProjects();
  const [memberProfiles, setMemberProfiles] = useState([]);

  useEffect(() => {
    let active = true;

    if (!project?.id) {
      setMemberProfiles([]);
      return undefined;
    }

    getProfilesForProject({
      ownerId: project.ownerId,
      memberEmails: activeProjectMembers.map((member) => member.email),
    })
      .then((profiles) => {
        if (active) setMemberProfiles(profiles);
      })
      .catch(() => {
        if (active) setMemberProfiles([]);
      });

    return () => {
      active = false;
    };
  }, [activeProjectMembers, project?.id, project?.ownerId]);

  const stack = Array.isArray(project?.stack) ? project.stack : [];
  const participants = useMemo(
    () => buildParticipants({ currentProfile: profile, members: activeProjectMembers, ownerId: project?.ownerId, profiles: memberProfiles, user }),
    [activeProjectMembers, memberProfiles, profile, project?.ownerId, user],
  );
  const teamLabel = `${participants.length} pessoa${participants.length === 1 ? "" : "s"}`;

  if (!project) {
    return (
      <article className="panel project-focus">
        <div className="project-focus-head">
          <Badge tone="blue">Workspace novo</Badge>
        </div>
        <h3>Crie seu primeiro projeto</h3>
        <p>Depois de criar um projeto, esta area passa a mostrar progresso, stack, responsaveis e proximos marcos reais.</p>
        <div className="card-actions">
          <button className="btn primary" onClick={() => navigate("/projetos")}>
            Criar projeto
          </button>
        </div>
      </article>
    );
  }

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
            <MiniStat label="TIME" value={teamLabel} />
            <MiniStat label="PROXIMO" value={project.nextStep} />
          </div>
        </div>

        <div className="inner-panel stack-panel">
          <span className="section-label">STACK PRINCIPAL</span>
          <div className="tag-list">
            {stack.length > 0 ? stack.map((item) => <Tag key={item}>{item}</Tag>) : <Tag>Sem stack</Tag>}
          </div>
          <span className="section-label">MEMBROS PRINCIPAIS</span>
          <div className="member-row">
            <ParticipantStack participants={participants} />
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

function ParticipantStack({ participants }) {
  const visible = participants.slice(0, 3);
  const hiddenCount = Math.max(0, participants.length - visible.length);

  return (
    <span className="participant-stack" aria-label={`${participants.length} participantes`}>
      {visible.map((participant) => (
        <ParticipantAvatar key={participant.key} participant={participant} />
      ))}
      {hiddenCount > 0 && (
        <span className="avatar muted more" title={`${hiddenCount} participante${hiddenCount === 1 ? "" : "s"} a mais`}>
          +{hiddenCount}
        </span>
      )}
    </span>
  );
}

function ParticipantAvatar({ participant }) {
  if (participant.avatarUrl) {
    return (
      <span className={`avatar ${participant.tone} image`} title={participant.name}>
        <img src={participant.avatarUrl} alt="" />
      </span>
    );
  }

  return (
    <Avatar tone={participant.tone}>
      <span title={participant.name}>{participant.initials}</span>
    </Avatar>
  );
}

function buildParticipants({ currentProfile, members, ownerId, profiles, user }) {
  const byEmail = new Map();

  for (const item of profiles) {
    if (item.email) byEmail.set(item.email.toLowerCase(), item);
  }

  if (currentProfile?.email) {
    byEmail.set(currentProfile.email.toLowerCase(), currentProfile);
  }

  const ownerProfile = profiles.find((item) => item.id === ownerId) || (user?.id === ownerId ? currentProfile : null);
  const ownerEmail = ownerProfile?.email || (user?.id === ownerId ? user?.email : "");
  const participants = [
    {
      key: ownerId || ownerEmail || "owner",
      avatarUrl: ownerProfile?.avatarUrl || "",
      initials: profileInitials(ownerProfile, { email: ownerEmail || "Dono" }),
      name: profileName(ownerProfile, { email: ownerEmail }) || "Dono do projeto",
      tone: "blue",
    },
  ];

  for (const member of members.filter((item) => item.status === "active")) {
    const memberProfile = byEmail.get(member.email.toLowerCase());

    participants.push({
      key: member.id,
      avatarUrl: memberProfile?.avatarUrl || "",
      initials: profileInitials(memberProfile, { email: member.email }),
      name: profileName(memberProfile, { email: member.email }),
      tone: member.role === "viewer" ? "muted" : "green",
    });
  }

  return participants;
}
