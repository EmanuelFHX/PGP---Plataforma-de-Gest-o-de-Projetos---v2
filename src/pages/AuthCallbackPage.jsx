import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { saveGithubProviderToken } from "../services/githubConnectionsApi.js";
import { hasSupabaseConfig, supabase } from "../services/supabaseClient.js";

const GITHUB_FEEDBACK_KEY = "pgp:github-oauth-feedback";

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [message, setMessage] = useState("Finalizando conexao...");

  useEffect(() => {
    let active = true;

    finishCallback()
      .catch((error) => {
        localStorage.setItem(GITHUB_FEEDBACK_KEY, error.message);
      })
      .finally(() => {
        if (active) navigate("/github", { replace: true });
      });

    return () => {
      active = false;
    };
  }, [navigate]);

  async function finishCallback() {
    if (!hasSupabaseConfig) throw new Error("Supabase nao configurado.");

    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");

    if (code) {
      setMessage("Validando retorno do GitHub...");
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) throw new Error(error.message);

      if (data.session?.provider_token) {
        setMessage("Salvando conexao GitHub...");
        const connection = await saveGithubProviderToken(data.session);
        localStorage.setItem(GITHUB_FEEDBACK_KEY, `Conta GitHub conectada como ${connection?.username || "usuario GitHub"}.`);
        return;
      }
    }

    const { data } = await supabase.auth.getSession();
    if (data.session?.provider_token) {
      setMessage("Salvando conexao GitHub...");
      const connection = await saveGithubProviderToken(data.session);
      localStorage.setItem(GITHUB_FEEDBACK_KEY, `Conta GitHub conectada como ${connection?.username || "usuario GitHub"}.`);
      return;
    }

    throw new Error("GitHub vinculado, mas o Supabase nao retornou provider_token para salvar a conexao.");
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <span className="section-label">GITHUB</span>
        <h1>{message}</h1>
        <p>Aguarde enquanto o PGP conclui a integracao.</p>
      </section>
    </main>
  );
}
