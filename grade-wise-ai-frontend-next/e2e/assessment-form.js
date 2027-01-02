import { instructor, mockApi } from "./mock-api.js";

export const CREATE = "/instructor/assessments/create";

export const saved = {
  id: 5, title: "Physics midterm", prompt: "Cover waves.", language: "en", max_attempts: 1, revision: 3, is_executed: true, external_links: [],
  question_blocks: [{ id: 11, question_type: "short_answer", question_count: 2, duration_per_question: 60, positive_marks: 2, negative_marks: 0 }],
};

/** A small server that keeps drafts, templates and assessments, shared by every browser that is given it. */
export function createServer() {
  const state = { draft: null, templates: [], created: [], updates: [], draftSaves: 0, answers: {} };
  const now = () => new Date().toISOString();
  const respond = (url, request) => {
    const method = request.method();
    const path = new URL(url).pathname.replace(/^.*\/api/, "");
    const body = () => request.postDataJSON();
    const custom = state.answers[`${method} ${path}`]?.(body);
    if (custom) return custom;

    if (path === "/assessment-drafts/mine") {
      if (method === "GET") return state.draft ?? { body: { data: null } };
      if (method === "DELETE") state.draft = null;
      if (method === "PUT") {
        const { content, revision } = body();
        if (state.draft && state.draft.revision !== revision) return { refusal: "This draft was changed somewhere else.", status: 409 };
        state.draftSaves += 1;
        state.draft = { content, revision: (state.draft?.revision ?? 0) + 1, updatedAt: now() };
        return { revision: state.draft.revision, updatedAt: state.draft.updatedAt };
      }
      return {};
    }
    const [, templateId] = /^\/assessment-templates(?:\/(\d+))?$/.exec(path) ?? [null, null];
    if (path.startsWith("/assessment-templates")) {
      if (method === "GET") return state.templates;
      if (method === "DELETE") state.templates = state.templates.filter(({ id }) => id !== Number(templateId));
      if (method === "PUT") state.templates = state.templates.map((item) => (item.id === Number(templateId) ? { ...item, ...body() } : item));
      if (method === "POST") {
        if (state.templates.some(({ name }) => name === body().name)) return { refusal: "You already have a template with this name.", status: 409 };
        state.templates = [...state.templates, { id: state.templates.length + 1, ...body(), updatedAt: now() }];
      }
      return {};
    }
    if (path === "/assessments" && method === "POST") {
      state.created.push(body());
      return { ...saved, title: body().title };
    }
    if (path === "/assessments") return [saved];
    if (path === "/assessments/5" && method === "PUT") {
      state.updates.push(body());
      return saved;
    }
    if (path === "/assessments/5") return saved;
  };
  return { state, open: (fixtures) => mockApi(fixtures, respond, instructor) };
}

/** Opens what a question block of the create and edit forms hides under "More options". */
export const openMore = (page, number = 1) =>
  page.getByRole("button", { name: `More options for question block ${number}`, exact: true }).click();
