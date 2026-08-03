import { CircleHelp, LogOut, Search, Settings2 } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { NotificationsMenu } from "../components/NotificationsMenu.jsx";
import { HelpModal } from "../components/HelpModal.jsx";
import { ProfileModal } from "../components/ProfileModal.jsx";
import { SettingsModal } from "../components/SettingsModal.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useProjects } from "../contexts/ProjectContext.jsx";
import { useWorkspaceUi, WorkspaceUiProvider } from "../contexts/WorkspaceUiContext.jsx";
import pgpLogo from "../assets/pgp-logo-transparente.png";
import { buttonIcon, detailMeta, navItems, viewMeta } from "../data/navigation.js";
import { getPendingProjectInvites, respondProjectInvite } from "../services/projectMembersApi.js";
import { profileInitials, profileName } from "../services/profilesApi.js";
import { supabase } from "../services/supabaseClient.js";
import { defaultWorkspaceSettings, getWorkspaceSettings, saveWorkspaceSettings } from "../services/workspaceSettingsApi.js";

const SETTINGS_KEY = "pgp:workspace-settings";

export function AppLayout() {
  const location = useLocation();
  const { activeProject, activeProjectRole, canEditActiveProject, canManageActiveProject, refreshProjects } = useProjects();
  const { profile, setProfile, user } = useAuth();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settings, setSettings] = useState(loadWorkspaceSettings);
  const [settingsFeedback, setSettingsFeedback] = useState("");
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [pendingInvites, setPendingInvites] = useState([]);
  const isProjectDetail = isProjectDetailPath(location.pathname);
  const meta = isProjectDetail ? detailMeta(activeProject?.name || "Projeto") : viewMeta[location.pathname] ?? viewMeta["/visao-geral"];

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    let active = true;

    getWorkspaceSettings()
      .then((nextSettings) => {
        if (active) setSettings(nextSettings);
      })
      .catch(() => {
        if (active) setSettingsFeedback("Nao foi possivel carregar as configuracoes do workspace.");
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    if (!user?.email) {
      setPendingInvites([]);
      return undefined;
    }

    getPendingProjectInvites(user.email)
      .then((invites) => {
        if (active) setPendingInvites(invites);
      })
      .catch(() => {
        if (active) setPendingInvites([]);
      });

    return () => {
      active = false;
    };
  }, [user?.email, isSettingsOpen]);

  function resetSettings() {
    localStorage.removeItem(SETTINGS_KEY);
    setSettings(defaultWorkspaceSettings);
  }

  async function handleSaveSettings(nextSettings) {
    setIsSavingSettings(true);
    setSettingsFeedback("");

    try {
      const savedSettings = await saveWorkspaceSettings(nextSettings);
      setSettings(savedSettings);
      return true;
    } catch (error) {
      setSettings(nextSettings);
      setSettingsFeedback(settingsError(error));
      return false;
    } finally {
      setIsSavingSettings(false);
    }
  }

  async function handleInviteResponse(inviteId, accepted) {
    await respondProjectInvite(inviteId, accepted);
    setPendingInvites((current) => current.filter((invite) => invite.id !== inviteId));
    if (accepted) refreshProjects();
  }

  return (
    <div className={`app-shell ${settings.compactDensity ? "compact-density" : ""}`}>
      <Sidebar
        pathname={location.pathname}
        onOpenHelp={() => setIsHelpOpen(true)}
        onOpenProfile={() => setIsProfileOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        profile={profile}
        settings={settings}
        user={user}
      />
      <main className="main">
        <WorkspaceUiProvider scope={location.pathname}>
          <Topbar meta={meta} onInviteResponse={handleInviteResponse} />
          <PendingInvitesNotice invites={pendingInvites} onRespond={handleInviteResponse} />
          <ProjectRoleNotice
            isProjectScoped={isProjectScopedPath(location.pathname)}
            project={activeProject}
            role={activeProjectRole}
            canEdit={canEditActiveProject}
            canManage={canManageActiveProject}
          />
          <section className="page">
            <Suspense fallback={<ContentLoading />}>
              <Outlet />
            </Suspense>
          </section>
        </WorkspaceUiProvider>
      </main>
      {isProfileOpen && <ProfileModal profile={profile} user={user} onClose={() => setIsProfileOpen(false)} onSaved={setProfile} />}
      {isHelpOpen && <HelpModal currentPath={location.pathname} onClose={() => setIsHelpOpen(false)} />}
      {isSettingsOpen && (
        <SettingsModal
          feedback={settingsFeedback}
          isSaving={isSavingSettings}
          pendingInvites={pendingInvites}
          profile={profile}
          settings={settings}
          user={user}
          onClose={() => setIsSettingsOpen(false)}
          onOpenProfile={() => {
            setIsSettingsOpen(false);
            setIsProfileOpen(true);
          }}
          onRespondInvite={handleInviteResponse}
          onReset={resetSettings}
          onSaved={handleSaveSettings}
        />
      )}
    </div>
  );
}

function PendingInvitesNotice({ invites, onRespond }) {
  if (!invites.length) return null;

  const firstInvite = invites[0];
  const extraCount = invites.length - 1;

  return (
    <div className="pending-invite-notice">
      <div>
        <strong>Convite pendente</strong>
        <span>
          Voce foi convidado para o projeto {firstInvite.projectId}
          {extraCount > 0 ? ` e mais ${extraCount} projeto${extraCount === 1 ? "" : "s"}.` : "."}
        </span>
      </div>
      <div>
        <button className="btn secondary" onClick={() => onRespond(firstInvite.id, false)}>
          Recusar
        </button>
        <button className="btn primary" onClick={() => onRespond(firstInvite.id, true)}>
          Aceitar
        </button>
      </div>
    </div>
  );
}

function ContentLoading() {
  return (
    <section className="panel content-loading">
      <span className="section-label">PGP</span>
      <h2>Carregando modulo</h2>
      <p>Preparando a tela solicitada.</p>
    </section>
  );
}

function ProjectRoleNotice({ canEdit, canManage, isProjectScoped, project, role }) {
  if (!isProjectScoped || !project) return null;

  const label = canManage ? "Dono" : canEdit ? "Editor" : "Somente leitura";
  const copy = canManage
    ? "Voce pode editar projeto, membros e conteudo."
    : canEdit
      ? "Voce pode criar e editar conteudo deste projeto."
      : "Voce pode acompanhar este projeto, mas nao alterar conteudo.";

  return (
    <div className={`role-notice ${role}`}>
      <strong>{label}</strong>
      <span>{copy}</span>
    </div>
  );
}

function Sidebar({ pathname, onOpenHelp, onOpenProfile, onOpenSettings, profile, settings, user }) {
  const navigate = useNavigate();
  const userLabel = profileName(profile, user);
  const userSubtitle = profile?.username ? `@${profile.username}` : profile?.roleTitle || user?.email || "Workspace principal";

  return (
    <aside className="sidebar">
      <button className="brand" onClick={() => navigate(settings.startRoute)}>
        <img className="brand-logo" src={pgpLogo} alt="PGP" />
      </button>

      <nav className="nav-list">
        {navItems.map(({ id, label, icon: Icon, path }) => (
          <NavLink
            key={id}
            to={path}
            className={({ isActive }) => `nav-item ${isActive || (id === "projects" && pathname.startsWith("/projetos/")) ? "active" : ""}`}
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button className="settings" onClick={onOpenHelp}>
          <CircleHelp size={18} />
          Guia rapido
        </button>
        <button className="settings" onClick={onOpenSettings}>
          <Settings2 size={18} />
          Configurações
        </button>
        <button className="profile-card" onClick={onOpenProfile}>
          <span className={`avatar ${profile?.avatarUrl ? "image" : ""}`}>
            {profile?.avatarUrl ? <img src={profile.avatarUrl} alt="" /> : profileInitials(profile, user)}
          </span>
          <span>
            <strong>{userLabel}</strong>
            <small>{userSubtitle}</small>
          </span>
        </button>
        <button className="settings" onClick={() => supabase?.auth.signOut()}>
          <LogOut size={18} />
          Sair
        </button>
      </div>
    </aside>
  );
}

function Topbar({ meta, onInviteResponse }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { activeProjectId, canEditActiveProject, canManageActiveProject, projects, setActiveProjectId } = useProjects();
  const { user } = useAuth();
  const { searchQuery, setSearchQuery } = useWorkspaceUi();
  const visibleActions = meta.actions.filter((action) => shouldShowAction(action, { canEditActiveProject, canManageActiveProject }));
  const actionButtons = visibleActions.filter((action) => !action.includes("Alert"));

  function handleProjectChange(event) {
    const nextProjectId = event.target.value;
    setActiveProjectId(nextProjectId);

    if (isProjectDetailPath(location.pathname)) {
      navigate(`/projetos/${nextProjectId}`);
    }
  }

  return (
    <header className="topbar">
      <div className="title-block">
        <p>{meta.crumb}</p>
      </div>
      <div className="topbar-actions">
        {projects.length > 0 && (
          <label className="project-switcher">
            <span>Projeto</span>
            <select value={activeProjectId} onChange={handleProjectChange}>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {meta.search && (
          <label className="search">
            <Search size={18} />
            <input value={searchQuery} placeholder={meta.search} onChange={(event) => setSearchQuery(event.target.value)} />
          </label>
        )}
        <NotificationsMenu projects={projects} user={user} onInviteResponse={onInviteResponse} />
        {actionButtons.map((action, index) => {
          const Icon = buttonIcon(action);
          const isSync = action.includes("Sincron");

          return (
            <button
              key={action}
              className={index === actionButtons.length - 1 ? "btn primary" : "btn secondary"}
              onClick={() => window.dispatchEvent(new CustomEvent("pgp:topbar-action", { detail: action }))}
            >
              {isSync ? <span className="refresh-icon">↻</span> : <Icon size={index === actionButtons.length - 1 ? 20 : 18} />}
              <span>{action}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
}

function isProjectDetailPath(pathname) {
  return /^\/projetos\/[^/]+$/.test(pathname);
}

function isProjectScopedPath(pathname) {
  return (
    isProjectDetailPath(pathname) ||
    ["/tarefas", "/kanban", "/bugs", "/wiki", "/github", "/mapa-mental"].includes(pathname)
  );
}

function shouldShowAction(action, permissions) {
  if (action === "Novo projeto" || action === "Criar" || action.includes("Filtr") || action.includes("Alert")) {
    return true;
  }

  if (action === "Editar") {
    return permissions.canManageActiveProject;
  }

  return permissions.canEditActiveProject;
}

function loadWorkspaceSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
    return { ...defaultWorkspaceSettings, ...saved };
  } catch {
    return defaultWorkspaceSettings;
  }
}

function settingsError(error) {
  if (error.message.includes("workspace_settings")) {
    return "Tabela workspace_settings ainda nao existe. Rode o SQL indicado no final.";
  }

  if (error.message.includes("row-level security")) {
    return "O Supabase bloqueou a acao. Atualize as politicas de workspace_settings.";
  }

  return error.message;
}
