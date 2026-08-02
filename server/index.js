import http from "node:http";
import { db, parseProject } from "./db.js";

const PORT = Number(process.env.PGP_API_PORT || 3333);

const jsonHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8",
};

const server = http.createServer(async (request, response) => {
  if (request.method === "OPTIONS") {
    response.writeHead(204, jsonHeaders);
    response.end();
    return;
  }

  try {
    const url = new URL(request.url, `http://${request.headers.host}`);

    if (url.pathname === "/api/health") {
      send(response, 200, { ok: true, service: "pgp-api" });
      return;
    }

    if (url.pathname === "/api/projects" && request.method === "GET") {
      const rows = db.prepare("SELECT * FROM projects ORDER BY created_at ASC").all();
      send(response, 200, rows.map(parseProject));
      return;
    }

    if (url.pathname === "/api/projects" && request.method === "POST") {
      const payload = await readJson(request);
      const project = normalizeProject(payload);

      db.prepare(`
        INSERT INTO projects (
          id, name, description, status, progress, deadline, phase, team, next_step, stack, metric, secondary_action
        ) VALUES (
          @id, @name, @description, @status, @progress, @deadline, @phase, @team, @next_step, @stack, @metric, @secondary_action
        )
      `).run(project);

      send(response, 201, findProject(project.id));
      return;
    }

    const projectMatch = url.pathname.match(/^\/api\/projects\/([^/]+)$/);

    if (projectMatch && request.method === "GET") {
      const project = findProject(projectMatch[1]);
      if (!project) {
        send(response, 404, { error: "Projeto não encontrado." });
        return;
      }
      send(response, 200, project);
      return;
    }

    if (projectMatch && request.method === "PUT") {
      const id = projectMatch[1];
      const current = findProject(id);
      if (!current) {
        send(response, 404, { error: "Projeto não encontrado." });
        return;
      }

      const payload = await readJson(request);
      const project = normalizeProject({ ...current, ...payload, id });

      db.prepare(`
        UPDATE projects
        SET name = @name,
            description = @description,
            status = @status,
            progress = @progress,
            deadline = @deadline,
            phase = @phase,
            team = @team,
            next_step = @next_step,
            stack = @stack,
            metric = @metric,
            secondary_action = @secondary_action,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = @id
      `).run(project);

      send(response, 200, findProject(id));
      return;
    }

    if (projectMatch && request.method === "DELETE") {
      db.prepare("DELETE FROM projects WHERE id = ?").run(projectMatch[1]);
      send(response, 204);
      return;
    }

    send(response, 404, { error: "Rota não encontrada." });
  } catch (error) {
    send(response, 500, { error: error.message });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`PGP API running at http://127.0.0.1:${PORT}`);
});

function findProject(id) {
  const row = db.prepare("SELECT * FROM projects WHERE id = ?").get(id);
  return row ? parseProject(row) : null;
}

function normalizeProject(payload) {
  const id = String(payload.id || slugify(payload.name || "projeto")).trim();
  const name = String(payload.name || "").trim();
  const description = String(payload.description || "").trim();

  if (!id || !name || !description) {
    throw new Error("Projeto precisa de id, nome e descrição.");
  }

  return {
    id,
    name,
    description,
    status: String(payload.status || "Planejamento"),
    progress: clamp(Number(payload.progress || 0), 0, 100),
    deadline: String(payload.deadline || "sem definição"),
    phase: String(payload.phase || "Planejamento"),
    team: String(payload.team || "0 membros"),
    next_step: String(payload.nextStep || payload.next_step || "Definir próximo marco"),
    stack: JSON.stringify(Array.isArray(payload.stack) ? payload.stack : []),
    metric: String(payload.metric || ""),
    secondary_action: String(payload.secondaryAction || payload.secondary_action || "Detalhes"),
  };
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(new Error("JSON inválido."));
      }
    });
    request.on("error", reject);
  });
}

function send(response, status, payload) {
  response.writeHead(status, jsonHeaders);
  response.end(payload === undefined ? "" : JSON.stringify(payload));
}

function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function clamp(value, min, max) {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}
