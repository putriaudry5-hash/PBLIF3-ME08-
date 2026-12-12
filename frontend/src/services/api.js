const API_BASE_URL = "/backend/api";
const BASE_URL = "/backend";

async function parseJsonSafe(response, fallbackMessage) {
  const rawText = await response.text();

  if (!rawText) {
    return null;
  }

  try {
    return JSON.parse(rawText);
  } catch {
    const cleanText = rawText
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    throw new Error(
      cleanText.slice(0, 180) ||
        `${fallbackMessage} (HTTP ${response.status})`
    );
  }
}

async function getCsrfToken() {
  let response;

  try {
    response = await fetch(`${BASE_URL}/auth/csrf`, {
      credentials: "include",
      headers: {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
    });
  } catch {
    throw new Error("Tidak dapat mengambil token keamanan dari Laravel.");
  }

  const data = await parseJsonSafe(
    response,
    "Gagal mengambil token keamanan Laravel"
  );

  if (!response.ok) {
    throw new Error(
      data?.message ||
        `Gagal mengambil token keamanan Laravel (${response.status}).`
    );
  }

  if (!data?.csrf_token) {
    throw new Error("Token CSRF tidak ditemukan pada respons server.");
  }

  return data.csrf_token;
}

export async function apiRequest(endpoint, options = {}) {
  const method = (options.method || "GET").toUpperCase();

  const headers = {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
    ...options.headers,
  };

  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    headers["X-CSRF-TOKEN"] = await getCsrfToken();
  }

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      method,
      credentials: "include",
      headers,
    });
  } catch {
    throw new Error("Tidak dapat terhubung ke Laravel.");
  }

  const result = await parseJsonSafe(
    response,
    "Respons server bukan JSON yang valid"
  );

  if (!response.ok) {
    const validationError = result?.errors
      ? Object.values(result.errors).flat()[0]
      : null;

    throw new Error(
      validationError ||
        result?.message ||
        `Terjadi kesalahan server (${response.status}).`
    );
  }

  return result;
}