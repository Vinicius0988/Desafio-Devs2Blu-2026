(function () {
  "use strict";
  const api = window.AgroBoiApi;
  const overlay = document.createElement("section");
  overlay.className = "session-overlay";
  overlay.setAttribute("aria-label", "Verificação de acesso");
  const message = document.createElement("p"); message.setAttribute("role", "status");
  message.textContent = "Verificando seu acesso…";
  const retry = document.createElement("button"); retry.type = "button"; retry.textContent = "Tentar novamente"; retry.hidden = true;
  const exit = document.createElement("button"); exit.type = "button"; exit.textContent = "Voltar ao login";
  overlay.append(message, retry, exit);
  document.body.append(overlay);
  let timer, checking = false;
  function goLogin(reason = "sessao") { window.location.replace("login.html?motivo=" + reason); }
  function logout() { clearTimeout(timer); api.logout(); window.location.replace("login.html"); }
  exit.addEventListener("click", logout);
  window.addEventListener("agroboi:unauthorized", () => goLogin());
  document.querySelectorAll('a[href="login.html"]').forEach(link => link.addEventListener("click", event => {
    event.preventDefault(); logout();
  }));
  const bar = document.createElement("div"); bar.className = "session-bar";
  const userName = document.createElement("span");
  const logoutButton = document.createElement("button"); logoutButton.type = "button"; logoutButton.textContent = "Sair da conta";
  logoutButton.addEventListener("click", logout);
  bar.append(userName, logoutButton); document.body.prepend(bar);

  async function check() {
    if (checking) return;
    if (!api.getSession()) { goLogin(); return; }
    checking = true;
    clearTimeout(timer);
    document.documentElement.dataset.session = "checking";
    overlay.hidden = false; retry.hidden = true; message.textContent = "Verificando seu acesso…";
    try {
      const user = await api.me();
      const session = api.getSession();
      if (!session) { goLogin(); return; }
      userName.textContent = user.nome;
      overlay.hidden = true;
      document.documentElement.dataset.session = "ready";
      // O limite evita overflow do setTimeout para tokens de longa duração.
      timer = setTimeout(check, Math.min(session.expiresAt - Date.now() + 50, 2147483647));
      window.dispatchEvent(new CustomEvent("agroboi:authenticated", {detail: user}));
    } catch (error) {
      if (error.status === 401) goLogin();
      else if (error.status === 403) { api.logout(); goLogin("permissao"); }
      else { message.textContent = error.message; retry.hidden = false; }
    } finally { checking = false; }
  }
  retry.addEventListener("click", check);
  window.addEventListener("pageshow", event => { if (event.persisted) check(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
  window.addEventListener("storage", check);
  check();
})();
