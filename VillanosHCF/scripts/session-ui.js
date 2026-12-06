const ROLE_CONFIG = {
  usuario: {
    label: "Usuario",
    level: 1,
    bg: "rgba(255, 255, 255, 0.1)",
    color: "#cccccc",
    border: "rgba(255, 255, 255, 0.25)"
  },
  miembro: {
    label: "Miembro",
    level: 2,
    bg: "rgba(0, 229, 255, 0.14)",
    color: "#00e5ff",
    border: "rgba(0, 229, 255, 0.5)"
  },
  capitan: {
    label: "Capitán",
    level: 3,
    bg: "rgba(180, 77, 255, 0.18)",
    color: "#d580ff",
    border: "rgba(180, 77, 255, 0.6)"
  },
  "co-leader": {
    label: "Co-Leader",
    level: 4,
    bg: "rgba(255, 0, 119, 0.18)",
    color: "#ff4da6",
    border: "rgba(255, 0, 119, 0.65)"
  },
  leader: {
    label: "Leader",
    level: 5,
    bg: "rgba(255, 196, 0, 0.18)",
    color: "#ffd633",
    border: "rgba(255, 196, 0, 0.7)"
  }
};

function getRoleInfo(rawRole, inFaction) {
  const normalized = String(rawRole || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (normalized === "coleader") return ROLE_CONFIG["co-leader"];
  if (normalized === "member") return inFaction ? ROLE_CONFIG.miembro : ROLE_CONFIG.usuario;
  if (ROLE_CONFIG[normalized]) return ROLE_CONFIG[normalized];

  return inFaction ? ROLE_CONFIG.miembro : ROLE_CONFIG.usuario;
}

const SESSION_SYNC_INTERVAL_MS = 15 * 60 * 1000; // 15 minutos

function isTokenLocallyValid(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64));
    return Boolean(payload.exp && Date.now() < payload.exp);
  } catch {
    return false;
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  const headerActions = document.querySelector(".boton-header");
  if (!headerActions) return;

  const token = getToken();
  let user = getStoredUser();

  // 1. Si no hay sesión o el JWT ya expiró por fecha, limpiamos sin gastar peticiones
  if (!token || !user || !isTokenLocallyValid(token)) {
    if (token || user) clearSession();
    applyRolePermissions(null);
    return;
  }

  // 2. Pintamos la UI al instante desde localStorage
  renderLoggedUser(headerActions, user);
  applyRolePermissions(user);

  // 3. Revisamos cuándo fue la última sincronización con Cloudflare
  const lastSync = Number(localStorage.getItem("villanos_last_sync") || 0);
  const needsSync = Date.now() - lastSync > SESSION_SYNC_INTERVAL_MS;

  if (!needsSync) return; // Ahorra la petición al Worker

  try {
    const res = await fetch(`${API_BASE_URL}/api/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) {
      clearSession();
      window.location.reload();
      return;
    }

    const data = await res.json();
    if (data.user) {
      saveSession(token, data.user);
      localStorage.setItem("villanos_last_sync", String(Date.now()));
      renderLoggedUser(headerActions, data.user);
      applyRolePermissions(data.user);
    }
  } catch {
    // Mantiene la sesión local si falla la red temporalmente
  }
});

function renderLoggedUser(container, user) {
  const safeName = encodeURIComponent(user.username.toLowerCase());
  const avatarUrl = `https://mc-heads.net/avatar/${safeName}/32`;
  const roleInfo = getRoleInfo(user.role, user.in_faction);

  container.innerHTML = `
    <div class="usuario-logueado" style="position:relative; display:flex; align-items:center; gap:10px;">
      <img 
        src="${avatarUrl}" 
        alt="${escapeHtml(user.username)}" 
        width="32" 
        height="32" 
        style="border-radius:6px; image-rendering:pixelated; border:1px solid #ff0077;"
      >
      <div style="display:flex; align-items:center; gap:7px;">
        <span style="color:#ffffff; font-weight:600; font-size:15px;">
          ${escapeHtml(user.username)}
        </span>
        <span 
          class="user-role-badge"
          style="background:${roleInfo.bg}; color:${roleInfo.color}; border:1px solid ${roleInfo.border}; font-size:11px; font-weight:700; padding:2px 7px; border-radius:999px; letter-spacing:0.3px; text-transform:uppercase;"
        >
          ${roleInfo.label}
        </span>
      </div>
      <button 
        id="btn-user-settings" 
        type="button" 
        title="Ajustes de cuenta"
        style="background:transparent; border:1px solid #ff0077; color:#ffffff; width:34px; height:34px; border-radius:8px; cursor:pointer; display:flex; align-items:center; justify-content:center; font-size:16px;"
      >
        <i class="bi bi-gear-fill"></i>
      </button>

      <div 
        id="user-settings-modal" 
        style="display:none; position:absolute; top:44px; right:0; width:235px; background:#120d1d; border:1px solid #ff0077; border-radius:10px; padding:10px; box-shadow:0 8px 24px rgba(0,0,0,0.65); z-index:999;"
      >
        <button 
          id="btn-logout" 
          type="button"
          style="width:100%; background:transparent; border:none; color:#ffffff; padding:8px 10px; border-radius:6px; cursor:pointer; text-align:left; font-size:14px; font-weight:600; display:flex; align-items:center; gap:8px;"
        >
          <i class="bi bi-box-arrow-right" style="color:#00e5ff;"></i> Cerrar sesión
        </button>

        <hr style="border:none; border-top:1px solid rgba(255,255,255,0.1); margin:6px 0;">

        <button 
          id="btn-show-delete" 
          type="button"
          style="width:100%; background:transparent; border:none; color:#ff4d94; padding:8px 10px; border-radius:6px; cursor:pointer; text-align:left; font-size:14px; font-weight:600; display:flex; align-items:center; gap:8px;"
        >
          <i class="bi bi-trash3-fill"></i> Borrar usuario
        </button>

        <form id="form-delete-account" style="display:none; margin-top:8px; padding-top:8px; border-top:1px solid rgba(255,0,119,0.3);">
          <label style="display:block; color:#ccc; font-size:12px; margin-bottom:5px;">
            Confirma tu contraseña:
          </label>
          <input 
            id="delete-password-input" 
            type="password" 
            required 
            placeholder="Contraseña"
            style="width:100%; box-sizing:border-box; background:#09060f; border:1px solid #ff0077; color:#ffffff; padding:6px 8px; border-radius:6px; font-size:13px; margin-bottom:8px;"
          >
          <button 
            type="submit"
            style="width:100%; background:#ff0055; border:none; color:#ffffff; padding:7px; border-radius:6px; cursor:pointer; font-size:13px; font-weight:700;"
          >
            Confirmar eliminación
          </button>
          <p id="delete-status-msg" style="margin:6px 0 0; font-size:12px; color:#ff4d94; text-align:center;"></p>
        </form>
      </div>
    </div>
  `;

  const settingsBtn = document.getElementById("btn-user-settings");
  const modal = document.getElementById("user-settings-modal");
  const logoutBtn = document.getElementById("btn-logout");
  const showDeleteBtn = document.getElementById("btn-show-delete");
  const deleteForm = document.getElementById("form-delete-account");
  const deleteInput = document.getElementById("delete-password-input");
  const deleteStatus = document.getElementById("delete-status-msg");

  settingsBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = modal.style.display === "block";
    modal.style.display = isOpen ? "none" : "block";
    if (isOpen) {
      deleteForm.style.display = "none";
      deleteStatus.textContent = "";
      deleteForm.reset();
    }
  });

  document.addEventListener("click", (e) => {
    if (!modal.contains(e.target) && e.target !== settingsBtn) {
      modal.style.display = "none";
    }
  });

  logoutBtn.addEventListener("click", () => {
    clearSession();
    window.location.reload();
  });

  showDeleteBtn.addEventListener("click", () => {
    const visible = deleteForm.style.display === "block";
    deleteForm.style.display = visible ? "none" : "block";
    if (!visible) deleteInput.focus();
  });

  deleteForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const password = deleteInput.value;
    const submitBtn = deleteForm.querySelector('button[type="submit"]');

    submitBtn.disabled = true;
    deleteStatus.style.color = "#ffffff";
    deleteStatus.textContent = "Eliminando cuenta...";

    try {
      const res = await fetch(`${API_BASE_URL}/api/delete-account`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`
        },
        body: JSON.stringify({ password })
      });

      const data = await res.json();

      if (!res.ok) {
        deleteStatus.style.color = "#ff4d94";
        deleteStatus.textContent = data.error || "No se pudo borrar la cuenta.";
        submitBtn.disabled = false;
        return;
      }

      deleteStatus.style.color = "#00ffa3";
      deleteStatus.textContent = "Cuenta eliminada.";
      clearSession();
      setTimeout(() => {
        window.location.reload();
      }, 800);
    } catch {
      deleteStatus.style.color = "#ff4d94";
      deleteStatus.textContent = "Error de conexión.";
      submitBtn.disabled = false;
    }
  });
}

function applyRolePermissions(user) {
  const userLevel = user ? getRoleInfo(user.role, user.in_faction).level : 0;

  // Todo elemento con data-faction-only="true" se muestra desde Miembro (nivel 2) en adelante
  document.querySelectorAll('[data-faction-only="true"]').forEach((el) => {
    el.style.display = userLevel >= ROLE_CONFIG.miembro.level ? "" : "none";
  });

  // También permite restringir por rango exacto mínimo: ej. data-min-role="capitan" o "co-leader"
  document.querySelectorAll("[data-min-role]").forEach((el) => {
    const requiredRole = getRoleInfo(el.getAttribute("data-min-role"), true);
    el.style.display = userLevel >= requiredRole.level ? "" : "none";
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}