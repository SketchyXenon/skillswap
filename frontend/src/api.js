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

const errorFieldLabels = {
  non_field_errors: '',
  detail: '',
  password_confirm: 'Confirm password',
  student_id: 'Student ID',
  skill_id: 'Skill',
  requested_offer_id: 'Requested offer',
  offered_offer_id: 'Your offer',
  scheduled_at: 'Session time',
  duration_mins: 'Session length',
  confirm_action: 'Confirmation',
}

function humanizeErrorField(key) {
  if (Object.hasOwn(errorFieldLabels, key)) return errorFieldLabels[key]
  return key.replace(/_id$/, '').replaceAll('_', ' ').replace(/^\w/, (letter) => letter.toUpperCase())
}

function formatErrorDetails(value, label = '') {
  if (Array.isArray(value)) {
    return value.map((item) => formatErrorDetails(item, label)).filter(Boolean).join(' ')
  }
  if (value && typeof value === 'object') {
    return Object.entries(value)
      .map(([key, item]) => formatErrorDetails(item, humanizeErrorField(key) || label))
      .filter(Boolean)
      .filter((message, index, messages) => messages.indexOf(message) === index)
      .join(' ')
  }
  if (value == null || value === '') return ''
  const message = String(value)
  return label ? `${label}: ${message}` : message
}

function errorGuidance(status) {
  if (status === 401) return 'Sign in again, then try once more.'
  if (status === 403) return 'Check that you are using the account involved in this action.'
  if (status === 404) return 'Refresh the page and check whether the item is still available.'
  if (status === 409) return 'Choose another action based on the reason above.'
  if (status === 429) return 'Wait a moment before trying again.'
  if (status >= 500) return 'Try again in a moment.'
  return ''
}

export async function api(path, { method = "GET", body, confirmed = false, raw = false } = {}) {
  const headers = {};
  const requestBody = confirmed
    ? { ...(body && typeof body === "object" && !Array.isArray(body) ? body : {}), confirm_action: true }
    : body;
  if (requestBody !== undefined) headers["Content-Type"] = "application/json";
  if (confirmed) headers["X-Confirm-Action"] = "true";
  const token = getToken();
  if (token) headers["Authorization"] = `Token ${token}`;
  let response;
  try {
    response = await fetch(
      `${import.meta.env.VITE_API_BASE_URL || ""}/api${path}`,
      {
        method,
        headers,
        body: requestBody === undefined ? undefined : JSON.stringify(requestBody),
      },
    );
  } catch (cause) {
    const error = new Error("We couldn't reach the SkillSwap server. Check your connection and try again.", { cause });
    error.title = 'Connection problem';
    throw error;
  }
  let data = {};
  try {
    data = await response.json();
  } catch {
    /* empty body */
  }
  if (!response.ok) {
    const details = formatErrorDetails(data?.detail ?? data);
    const titles = {
      400: 'Please check your details',
      401: 'Please sign in again',
      403: 'You can’t do that',
      404: 'We couldn’t find that item',
      409: 'This change can’t be made',
      429: 'Please wait a moment',
    };
    const error = new Error(details || `The request could not be completed (${response.status}).`);
    error.status = response.status;
    error.fields = data;
    error.title = response.status >= 500
      ? 'Something went wrong'
      : titles[response.status] || 'Unable to complete this action';
    error.nextStep = errorGuidance(response.status);
    throw error;
  }
  return response.headers.get("content-type")?.includes("json")
    ? (raw ? data : unpage(data))
    : data;
}
