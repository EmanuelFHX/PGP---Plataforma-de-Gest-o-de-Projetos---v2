import { lazy } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./contexts/AuthContext.jsx";
import { ProjectProvider } from "./contexts/ProjectContext.jsx";
import { AppLayout } from "./layouts/AppLayout.jsx";
import { AuthCallbackPage } from "./pages/AuthCallbackPage.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";

const BugsPage = lazy(() => import("./pages/BugsPage.jsx").then((module) => ({ default: module.BugsPage })));
const GithubPage = lazy(() => import("./pages/GithubPage.jsx").then((module) => ({ default: module.GithubPage })));
const HistoryPage = lazy(() => import("./pages/HistoryPage.jsx").then((module) => ({ default: module.HistoryPage })));
const KanbanPage = lazy(() => import("./pages/KanbanPage.jsx").then((module) => ({ default: module.KanbanPage })));
const MindmapPage = lazy(() => import("./pages/MindmapPage.jsx").then((module) => ({ default: module.MindmapPage })));
const OverviewPage = lazy(() => import("./pages/OverviewPage.jsx").then((module) => ({ default: module.OverviewPage })));
const ProjectDetailPage = lazy(() => import("./pages/ProjectDetailPage.jsx").then((module) => ({ default: module.ProjectDetailPage })));
const ProjectsPage = lazy(() => import("./pages/ProjectsPage.jsx").then((module) => ({ default: module.ProjectsPage })));
const TasksPage = lazy(() => import("./pages/TasksPage.jsx").then((module) => ({ default: module.TasksPage })));
const WikiPage = lazy(() => import("./pages/WikiPage.jsx").then((module) => ({ default: module.WikiPage })));

function App() {
  return (
    <Routes>
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route
          element={
            <ProjectProvider>
              <AppLayout />
            </ProjectProvider>
          }
        >
          <Route index element={<Navigate to="/visao-geral" replace />} />
          <Route path="/visao-geral" element={<OverviewPage />} />
          <Route path="/projetos" element={<ProjectsPage />} />
          <Route path="/projetos/:projectId" element={<ProjectDetailPage />} />
          <Route path="/tarefas" element={<TasksPage />} />
          <Route path="/kanban" element={<KanbanPage />} />
          <Route path="/bugs" element={<BugsPage />} />
          <Route path="/wiki" element={<WikiPage />} />
          <Route path="/github" element={<GithubPage />} />
          <Route path="/mapa-mental" element={<MindmapPage />} />
          <Route path="/historico" element={<HistoryPage />} />
          <Route path="*" element={<Navigate to="/visao-geral" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}

function ProtectedRoute() {
  const location = useLocation();
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <span className="section-label">PGP</span>
          <h1>Carregando sessão</h1>
          <p>Validando acesso ao workspace.</p>
        </section>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

export default App;
