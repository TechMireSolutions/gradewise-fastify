export const student = { id: 1, name: "Student", email: "student@example.test", role: "student", verified: true };
export const instructor = { id: 2, name: "Teacher", email: "teacher@example.test", role: "instructor", verified: true };

const NOTHING_TO_REVIEW = { total: 0, isHolding: false, refusal: null, answers: [] };

/**
 * Signs `user` in and answers every API call with the data `respond(url,
 * request)` returns or resolves to, or fails it for `{ networkError: true }` / `{ refusal: "…", status }`.
 * `{ body }` is sent as it is, for the endpoints that put nothing under `data`.
 */
export async function mockApi({ page, context, baseURL }, respond, user = student) {
  await context.addCookies([{ name: "gradewise_token", value: "test", url: baseURL }]);
  await page.addInitScript((signedIn) => {
    localStorage.setItem("auth-storage", JSON.stringify({ state: { user: signedIn }, version: 0 }));
  }, user);
  await page.route(/\/api\//, async (route) => {
    const request = route.request();
    const url = request.url();
    const headers = {
      "access-control-allow-origin": baseURL,
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type",
      "access-control-allow-methods": "GET,POST,PUT,DELETE",
    };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (url.endsWith("/auth/me")) {
      return route.fulfill({ status: 200, headers, json: { success: true, user } });
    }
    const data = (await respond(url, request)) ?? (url.endsWith("/reviews") ? NOTHING_TO_REVIEW : {});
    if (data.networkError) return route.abort("connectionfailed");
    if (data.refusal) {
      return route.fulfill({ status: data.status ?? 400, headers, json: { success: false, message: data.refusal } });
    }
    const json = data.body ? { success: true, ...data.body } : { success: true, data };
    return route.fulfill({ status: 200, headers, json });
  });
}
