document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector(".login-box form");
  if (!form) return;

  // Crea un texto de estado debajo del botón para avisar si hubo error o éxito
  let statusMsg = document.getElementById("auth-status");
  if (!statusMsg) {
    statusMsg = document.createElement("p");
    statusMsg.id = "auth-status";
    statusMsg.style.marginTop = "14px";
    statusMsg.style.fontSize = "14px";
    statusMsg.style.textAlign = "center";
    statusMsg.style.color = "#ff4d94";
    form.appendChild(statusMsg);
  }

  const isSignup = window.location.pathname.toLowerCase().includes("signup");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const username = form.querySelector('input[name="username"]').value.trim();
    const password = form.querySelector('input[name="password"]').value;
    const submitBtn = form.querySelector('button[type="submit"]');

    submitBtn.disabled = true;
    statusMsg.style.color = "#ffffff";
    statusMsg.textContent = isSignup ? "Creando cuenta..." : "Iniciando sesión...";

    const endpoint = isSignup ? "/api/signup" : "/api/login";

    try {
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });

      const data = await res.json();

      if (!res.ok) {
        statusMsg.style.color = "#ff4d94";
        statusMsg.textContent = data.error || "Ocurrió un error.";
        submitBtn.disabled = false;
        return;
      }

      if (isSignup) {
        statusMsg.style.color = "#00ffa3";
        statusMsg.textContent = data.message || "¡Cuenta creada! Redirigiendo al login...";
        form.reset();
        setTimeout(() => {
          window.location.href = "../signin/index.html";
        }, 1800);
      } else {
        saveSession(data.token, data.user);
        statusMsg.style.color = "#00ffa3";
        statusMsg.textContent = `¡Bienvenido, ${data.user.username}!`;
        setTimeout(() => {
          window.location.href = "../../index.html";
        }, 700);
      }
    } catch {
      statusMsg.style.color = "#ff4d94";
      statusMsg.textContent = "No se pudo conectar con el servidor.";
      submitBtn.disabled = false;
    }
  });
});