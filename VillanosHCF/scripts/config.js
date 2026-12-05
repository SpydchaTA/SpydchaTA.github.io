const API_BASE_URL = "https://villanos-hcf-api.sporestudios9.workers.dev";

function saveSession(token, user) {
  localStorage.setItem("vhcf_token", token);
  localStorage.setItem("vhcf_user", JSON.stringify(user));
}

function getToken() {
  return localStorage.getItem("vhcf_token");
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("vhcf_user") || "null");
  } catch {
    return null;
  }
}

function clearSession() {
  localStorage.removeItem("vhcf_token");
  localStorage.removeItem("vhcf_user");
}