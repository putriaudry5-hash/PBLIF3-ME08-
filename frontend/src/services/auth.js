const BASE_URL = "/backend";

function formatFallbackError(rawText, status, fallbackLabel) {
  const cleanText = String(rawText || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (status === 502) {
    return "Server backend belum aktif atau sedang bermasalah (HTTP 502). Pastikan server Laravel berjalan.";
  }

  return (
    cleanText.slice(0, 300) ||
    `${fallbackLabel} bukan JSON valid (HTTP ${status}).`
  );
}

async function parseJsonSafe(response, fallbackLabel = "Respons server") {
  const rawText = await response.text();

  if (!rawText) {
    return {};
  }

  try {
    return JSON.parse(rawText);
  } catch {
    throw new Error(
      formatFallbackError(rawText, response.status, fallbackLabel)
    );
  }
}

export async function loginInternal(email, password, remember = false) {
  let csrfResponse;

  try {
    csrfResponse = await fetch(`${BASE_URL}/auth/csrf`, {
      credentials: "include",
      headers: {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
    });
  } catch {
    throw new Error(
      "Tidak dapat terhubung ke server untuk mengambil token CSRF."
    );
  }

  const csrfData = await parseJsonSafe(csrfResponse, "Respons token CSRF");

  if (!csrfResponse.ok) {
    throw new Error(
      csrfData?.message ||
        `Gagal mengambil token keamanan Laravel (HTTP ${csrfResponse.status}).`
    );
  }

  if (!csrfData?.csrf_token) {
    throw new Error("Token CSRF tidak ditemukan pada respons server.");
  }

  let response;

  try {
    response = await fetch(`${BASE_URL}/login/internal`, {
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        "X-CSRF-TOKEN": csrfData.csrf_token,
      },
      body: JSON.stringify({
        email,
        password,
        remember,
      }),
    });
  } catch {
    throw new Error("Tidak dapat terhubung ke server saat proses login.");
  }

  const result = await parseJsonSafe(response, "Respons login");

  if (!response.ok) {
    const validationError = result?.errors
      ? Object.values(result.errors).flat()[0]
      : null;

    throw new Error(
      validationError ||
        result?.message ||
        `Login gagal (HTTP ${response.status}).`
    );
  }

  return result;
}