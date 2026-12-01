(function (root, factory) {
  const exports = factory();
  if (typeof module === "object" && module.exports) module.exports = exports;
  else root.AgroBoiApi = exports.createApiClient({
    config: root.AGROBOI_CONFIG,
    fetch: root.fetch.bind(root),
    sessionStorage: root.sessionStorage,
    localStorage: root.localStorage,
    onUnauthorized: () => root.dispatchEvent(new CustomEvent("agroboi:unauthorized"))
  });
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";
  const SESSION_KEY = "agroboi_auth_v1";
  class ApiError extends Error {
    constructor(message, status = 0, code = "HTTP") {
      super(message); this.name = "ApiError"; this.status = status; this.code = code;
    }
  }

  function createApiClient(options) {
    const { config, fetch, sessionStorage, localStorage } = options;
    const now = options.now || Date.now;
    const notify = options.onUnauthorized || (() => {});
    const base = new URL(config.apiBaseUrl);
    if (!["http:", "https:"].includes(base.protocol) || base.username || base.password || base.search || base.hash) {
      throw new ApiError("Endereço da API inválido.", 0, "CONFIG");
    }
    const baseUrl = base.href.replace(/\/$/, "");
    const timeoutMs = Number(config.requestTimeoutMs) || 10000;

    function clearSession() {
      for (const storage of [sessionStorage, localStorage]) {
        try { storage.removeItem(SESSION_KEY); } catch { /* Armazenamento indisponível. */ }
      }
    }
    function getSession() {
      for (const storage of [sessionStorage, localStorage]) {
        let session;
        try { session = JSON.parse(storage.getItem(SESSION_KEY)); }
        catch { try { storage.removeItem(SESSION_KEY); } catch {} continue; }
        if (!session) continue;
        if (typeof session.token !== "string" || !session.token || !Number.isFinite(session.expiresAt)) {
          clearSession(); return null;
        }
        return session;
      }
      return null;
    }
    function expire(token) {
      // Uma resposta atrasada não deve encerrar uma sessão iniciada depois dela.
      if (getSession()?.token === token) { clearSession(); notify(); }
    }
    function validSession() {
      const session = getSession();
      if (session && session.expiresAt <= now()) { expire(session.token); return null; }
      return session;
    }
    function messageFor(status, payload) {
      if (status === 401) return "Sua sessão expirou ou não é mais válida. Entre novamente.";
      if (status === 403) return "Você não tem permissão para esta operação.";
      if (status >= 500) return "O servidor não conseguiu concluir a operação. Tente novamente.";
      if (typeof payload?.mensagem === "string" && payload.mensagem.trim()) return payload.mensagem;
      return ({400: "Confira os dados informados.", 404: "Registro não encontrado.",
        409: "O registro já existe ou está em uso."})[status] || "Não foi possível concluir a operação.";
    }

    async function request(path, { method = "GET", body, auth = true, token } = {}) {
      if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
        throw new ApiError("Caminho da API inválido.", 0, "CONFIG");
      }
      const url = new URL(baseUrl + path);
      if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname.replace(/\/$/, "") + "/")) {
        throw new ApiError("Caminho da API inválido.", 0, "CONFIG");
      }
      let bearer = token;
      if (auth && !bearer) bearer = validSession()?.token;
      if (auth && !bearer) throw new ApiError("Entre para continuar.", 401, "SESSION");
      const headers = { Accept: "application/json" };
      if (auth) headers.Authorization = "Bearer " + bearer;
      if (body !== undefined) headers["Content-Type"] = "application/json";
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(url.href, { method, headers, credentials: "omit", redirect: "error",
          signal: controller.signal, ...(body !== undefined ? {body: JSON.stringify(body)} : {}) });
        const text = response.status === 204 ? "" : await response.text();
        let payload = null;
        if (text) {
          try { payload = JSON.parse(text); }
          catch {
            if (response.ok) throw new ApiError("O servidor retornou uma resposta inválida.", response.status, "RESPONSE");
          }
        }
        if (!response.ok) {
          if (response.status === 401 && auth) expire(bearer);
          throw new ApiError(messageFor(response.status, payload), response.status);
        }
        return payload;
      } catch (error) {
        if (error instanceof ApiError) throw error;
        throw new ApiError(controller.signal.aborted ? "O servidor demorou para responder. Tente novamente."
          : "Não foi possível conectar ao servidor. Verifique a conexão e tente novamente.",
          0, controller.signal.aborted ? "TIMEOUT" : "NETWORK");
      } finally { clearTimeout(timer); }
    }

    async function login(email, senha, remember = false) {
      clearSession();
      let result;
      try { result = await request("/auth/login", {method: "POST", body: {email: email.trim(), senha}, auth: false}); }
      catch (error) {
        if (error.status === 401) throw new ApiError("E-mail ou senha inválidos.", 401, "LOGIN");
        throw error;
      }
      if (typeof result?.token !== "string" || !result.token || !Number.isFinite(result.expiraEmSegundos)
          || result.expiraEmSegundos <= 0) throw new ApiError("Resposta de login inválida.", 0, "RESPONSE");
      // Consulta a conta no backend, em vez de confiar em permissões salvas no navegador.
      const user = await request("/auth/me", {token: result.token});
      if (user?.perfil !== "ADMINISTRADOR" || !user.ativo) {
        throw new ApiError("Esta conta não tem acesso à gestão da fazenda.", 403, "FORBIDDEN");
      }
      const session = {token: result.token, expiresAt: now() + result.expiraEmSegundos * 1000};
      if (!Number.isFinite(session.expiresAt)) throw new ApiError("Validade de sessão inválida.", 0, "RESPONSE");
      try { (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(session)); }
      catch { clearSession(); throw new ApiError("Permita o armazenamento neste navegador para entrar.", 0, "STORAGE"); }
      return user;
    }
    async function me() {
      const user = await request("/auth/me");
      if (user?.perfil !== "ADMINISTRADOR" || !user.ativo) {
        clearSession(); throw new ApiError("Esta conta não tem acesso à gestão da fazenda.", 403, "FORBIDDEN");
      }
      return user;
    }
    return Object.freeze({request, login, me, getSession: validSession, logout: clearSession});
  }
  return {createApiClient, ApiError, SESSION_KEY};
});
