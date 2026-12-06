const CACHE_KEY = "villanos_members_cache";
const CACHE_TTL = 5 * 60 * 1000; // 5 minutos

async function fetchFactionMembers() {
  try {
    const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
    if (cached && Date.now() - cached.ts < CACHE_TTL) {
      return cached.members;
    }
  } catch {}

  const res = await fetch(`${API_BASE_URL}/api/members`);
  if (!res.ok) throw new Error("Error cargando miembros");
  const data = await res.json();
  const members = data.members || [];

  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), members }));
  } catch {}

  return members;
}

document.addEventListener("DOMContentLoaded", async () => {
  const grid = document.querySelector(".jugadores-grid");
  if (!grid) return;

  const statTexts = document.querySelectorAll(".estadisticas .e-cuadro .ec-textos p");

  const ROLE_STYLES = {
    leader: {
      cssClass: "lider",
      icon: "fa-solid fa-crown",
      label: "Lider"
    },
    "co-leader": {
      cssClass: "colider",
      icon: "fa-solid fa-shield",
      label: "Co-lider"
    },
    capitan: {
      cssClass: "capitan",
      icon: "fa-solid fa-flag",
      label: "Capitan"
    },
    miembro: {
      cssClass: "miembro",
      icon: "fa-solid fa-user",
      label: "Miembro"
    }
  };

  try {
    const members = await fetchFactionMembers();

    // Actualizar estadísticas (solo Miembros y Co-líderes; el Líder queda fijo como en el HTML)
    if (statTexts.length >= 2) {
      const coLeaders = members.filter((m) => (m.role || "").toLowerCase() === "co-leader");
      const coLeaderNames = coLeaders.map((c) => c.username).join(", ");

      statTexts[0].textContent = String(members.length);
      statTexts[1].textContent = coLeaders.length > 0
        ? `${coLeaders.length} (${coLeaderNames})`
        : "0";
    }

    if (members.length === 0) {
      grid.innerHTML = `<p style="color:#ccc; text-align:center; grid-column:1/-1;">No hay miembros activos en la faction todavía.</p>`;
      return;
    }

    grid.innerHTML = members.map((member) => {
      const rawRole = (member.role || "miembro").toLowerCase();
      const info = ROLE_STYLES[rawRole] || ROLE_STYLES.miembro;
      const lowerName = encodeURIComponent(member.username.toLowerCase());
      const safeUser = escapeMemberHtml(member.username);

      return `
        <div class="jugador">
          <div class="jugador-avatar">
            <img src="https://mc-heads.net/head/${lowerName}/64" alt="${safeUser}" title="Cabeza de ${safeUser}">
          </div>
          <div class="jugador-textos">
            <h3>${safeUser}</h3>
            <span class="${info.cssClass}"><i class="${info.icon}"></i> ${info.label}</span>
          </div>
        </div>
      `;
    }).join("");
  } catch {
    grid.innerHTML = `<p style="color:#ff4d94; text-align:center; grid-column:1/-1;">No se pudo cargar la lista de miembros.</p>`;
  }
});

function escapeMemberHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}