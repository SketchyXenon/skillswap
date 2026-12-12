const TOKEN_KEY = "skillswap_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

// DRF paginates list endpoints; flatten { results: [...] } responses.
function unpage(data) {
  return Array.isArray(data) ? data : (data.results ?? data);
}

export async function api(path, { method = "GET", body, confirmed = false } = {}) {
  const headers = {};
  const requestBody = confirmed
    ? { ...(body && typeof body === "object" && !Array.isArray(body) ? body : {}), confirm_action: true }
    : body;
  if (requestBody !== undefined) headers["Content-Type"] = "application/json";
  if (confirmed) headers["X-Confirm-Action"] = "true";
  const token = getToken();
  if (token) headers["Authorization"] = `Token ${token}`;
  const response = await fetch(
    `${import.meta.env.VITE_API_BASE_URL || ""}/api${path}`,
    {
      method,
      headers,
      body: requestBody === undefined ? undefined : JSON.stringify(requestBody),
    },
  );
  let data = {};
  try {
    data = await response.json();
  } catch {
    /* empty body */
  }
  if (!response.ok) {
    const message =
      data.detail ||
      Object.values(data)[0] ||
      `Request failed (${response.status})`;
    const error = new Error(Array.isArray(message) ? message[0] : message);
    error.status = response.status;
    error.fields = data;
    throw error;
  }
  return response.headers.get("content-type")?.includes("json")
    ? unpage(data)
    : data;
}
