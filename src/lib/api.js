const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api"
).replace(/\/+$/, "");

export const TOKEN_KEY = "auth_token";
const USER_KEY = "auth_user";

export function getToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser() {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveAuth({ token, user }) {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  if (user) window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

async function apiRequest(endpoint, { method = "GET", body, token } = {}) {
  const headers = {
    Accept: "application/json",
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    const error = new Error(
      `Unable to reach the server at ${API_BASE_URL}. Make sure the Laravel backend is running.`
    );
    error.status = 0;
    error.errors = {};
    throw error;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data.message || `Request failed with status ${response.status}.`
    );
    error.status = response.status;
    error.errors = data.errors || {};
    throw error;
  }

  return data;
}

export function registerUser({ name, email, password, password_confirmation }) {
  return apiRequest("/register", {
    method: "POST",
    body: { name, email, password, password_confirmation },
  });
}

export function loginUser({ email, password }) {
  return apiRequest("/login", {
    method: "POST",
    body: { email, password },
  });
}

export function getCurrentUser(token) {
  return apiRequest("/user", {
    method: "GET",
    token,
  });
}

export function logoutUser(token) {
  return apiRequest("/logout", {
    method: "POST",
    token,
  });
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      qs.set(key, String(value));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : "";
}

function normalizeNullable(obj, keys) {
  const result = { ...obj };
  keys.forEach((key) => {
    if (result[key] === "") {
      result[key] = null;
    }
  });
  return result;
}

// Contacts API
export function getContacts(token, params = {}) {
  return apiRequest(`/contacts${buildQuery(params)}`, {
    method: "GET",
    token,
  });
}

export function getContact(token, id) {
  return apiRequest(`/contacts/${id}`, {
    method: "GET",
    token,
  });
}

export function createContact(token, payload) {
  return apiRequest("/contacts", {
    method: "POST",
    token,
    body: normalizeNullable(payload, [
      "email",
      "phone",
      "company",
      "job_title",
    ]),
  });
}

export function updateContact(token, id, payload) {
  return apiRequest(`/contacts/${id}`, {
    method: "PUT",
    token,
    body: normalizeNullable(payload, [
      "email",
      "phone",
      "company",
      "job_title",
    ]),
  });
}

export function deleteContact(token, id) {
  return apiRequest(`/contacts/${id}`, {
    method: "DELETE",
    token,
  });
}

// Tasks API
export function getTasks(token, params = {}) {
  return apiRequest(`/tasks${buildQuery(params)}`, {
    method: "GET",
    token,
  });
}

export function getTask(token, id) {
  return apiRequest(`/tasks/${id}`, {
    method: "GET",
    token,
  });
}

export function createTask(token, payload) {
  return apiRequest("/tasks", {
    method: "POST",
    token,
    body: normalizeNullable(
      { ...payload, contact_id: Number(payload.contact_id) },
      ["description", "due_date"]
    ),
  });
}

export function updateTask(token, id, payload) {
  const body = { ...payload };
  if (body.contact_id !== undefined && body.contact_id !== "") {
    body.contact_id = Number(body.contact_id);
  }
  return apiRequest(`/tasks/${id}`, {
    method: "PUT",
    token,
    body: normalizeNullable(body, ["description", "due_date"]),
  });
}

export function deleteTask(token, id) {
  return apiRequest(`/tasks/${id}`, {
    method: "DELETE",
    token,
  });
}
