import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getProjectMembers } from "../services/projectMembersApi.js";
import { getProjects } from "../services/projectsApi.js";
import { useAuth } from "./AuthContext.jsx";

const STORAGE_KEY = "pgp.activeProjectId";
const ProjectContext = createContext(null);

export function ProjectProvider({ children }) {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [activeProjectId, setActiveProjectIdState] = useState(() => localStorage.getItem(STORAGE_KEY) || "");
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [activeProjectMembers, setActiveProjectMembers] = useState([]);
  const [projectSource, setProjectSource] = useState("loading");

  const refreshProjects = useCallback(async (active = true) => {
    setIsLoadingProjects(true);

    try {
      const items = await getProjects();
      if (!active) return;

      setProjects(items);
      setProjectSource("database");
      setActiveProjectIdState((current) => {
        const stored = localStorage.getItem(STORAGE_KEY) || current;
        const nextId = items.some((project) => project.id === stored) ? stored : items[0]?.id || "";
        persistActiveProjectId(nextId);
        return nextId;
      });
    } catch {
      if (!active) return;
      setProjects([]);
      setProjectSource("unavailable");
    } finally {
      if (active) setIsLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    refreshProjects(active);

    return () => {
      active = false;
    };
  }, [refreshProjects, user?.id]);

  const setActiveProjectId = useCallback((projectId) => {
    persistActiveProjectId(projectId);
    setActiveProjectIdState(projectId);
  }, []);

  const activeProject = useMemo(
    () => projects.find((project) => project.id === activeProjectId) ?? projects[0] ?? null,
    [activeProjectId, projects],
  );

  useEffect(() => {
    let active = true;

    if (!activeProject?.id) {
      setActiveProjectMembers([]);
      return undefined;
    }

    getProjectMembers(activeProject.id)
      .then((members) => {
        if (active) setActiveProjectMembers(members);
      })
      .catch(() => {
        if (active) setActiveProjectMembers([]);
      });

    return () => {
      active = false;
    };
  }, [activeProject?.id]);

  const activeProjectRole = useMemo(() => {
    if (!activeProject || !user?.email) return "viewer";
    if (activeProject.ownerId === user.id) return "owner";

    const member = activeProjectMembers.find((item) => item.status === "active" && item.email.toLowerCase() === user.email.toLowerCase());
    return member?.role || "viewer";
  }, [activeProject, activeProjectMembers, user?.email, user?.id]);

  const canEditActiveProject = activeProjectRole === "owner" || activeProjectRole === "editor";
  const canManageActiveProject = activeProjectRole === "owner";

  const value = useMemo(
    () => ({
      activeProject,
      activeProjectId: activeProject?.id || "",
      activeProjectMembers,
      activeProjectRole,
      canEditActiveProject,
      canManageActiveProject,
      isLoadingProjects,
      projectSource,
      projects,
      refreshProjects,
      setActiveProjectId,
    }),
    [
      activeProject,
      activeProjectMembers,
      activeProjectRole,
      canEditActiveProject,
      canManageActiveProject,
      isLoadingProjects,
      projectSource,
      projects,
      refreshProjects,
      setActiveProjectId,
    ],
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProjects() {
  const context = useContext(ProjectContext);

  if (!context) {
    throw new Error("useProjects deve ser usado dentro de ProjectProvider.");
  }

  return context;
}

function persistActiveProjectId(projectId) {
  if (projectId) {
    localStorage.setItem(STORAGE_KEY, projectId);
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}
