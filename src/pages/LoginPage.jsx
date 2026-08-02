import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { hasSupabaseConfig, supabase } from "../services/supabaseClient.js";

export function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, isLoading } = useAuth();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [feedback, setFeedback] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const from = location.state?.from?.pathname || "/visao-geral";

  if (!isLoading && isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback("");

    if (!hasSupabaseConfig) {
      setFeedback("Configure o Supabase em .env.local antes de entrar.");
      return;
    }

    if (!email.trim() || password.length < 6) {
      setFeedback("Informe um e-mail válido e uma senha com pelo menos 6 caracteres.");
      return;
    }

    setIsSubmitting(true);

    try {
      const credentials = { email: email.trim(), password };
      const result =
        mode === "login"
          ? await supabase.auth.signInWithPassword(credentials)
          : await supabase.auth.signUp(credentials);

      if (result.error) {
        throw result.error;
      }

      if (mode === "signup" && !result.data.session) {
        setFeedback("Conta criada. Confirme seu e-mail antes de entrar.");
        return;
      }

      navigate(from, { replace: true });
    } catch (error) {
      setFeedback(authErrorMessage(error.message));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">P</span>
          <div>
            <strong>PGP</strong>
            <span>Workspace de projetos</span>
          </div>
        </div>

        <div className="auth-copy">
          <span className="section-label">ACESSO</span>
          <h1>{mode === "login" ? "Entrar no PGP" : "Criar conta"}</h1>
          <p>{mode === "login" ? "Acesse seu workspace para gerenciar projetos, tarefas e fluxo." : "Crie uma conta para salvar seus projetos com segurança."}</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            E-mail
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@email.com" />
          </label>
          <label>
            Senha
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="mínimo 6 caracteres" />
          </label>

          {feedback && <p className="form-feedback">{feedback}</p>}

          <button className="btn primary" disabled={isSubmitting}>
            {isSubmitting ? "Aguarde..." : mode === "login" ? "Entrar" : "Criar conta"}
          </button>
        </form>

        <button className="auth-switch" onClick={() => setMode(mode === "login" ? "signup" : "login")}>
          {mode === "login" ? "Criar nova conta" : "Já tenho conta"}
        </button>
      </section>
    </main>
  );
}

function authErrorMessage(message) {
  if (/invalid login credentials/i.test(message)) {
    return "E-mail ou senha inválidos.";
  }

  if (/already registered|user already registered/i.test(message)) {
    return "Esse e-mail já possui conta.";
  }

  return message;
}
