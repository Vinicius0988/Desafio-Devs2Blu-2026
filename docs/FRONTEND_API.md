# Base do frontend integrada à API

## Como executar

1. Inicie o backend pelo IntelliJ com as variáveis do [guia de execução](EXECUCAO_INTELLIJ.md). O fazendeiro precisa ter perfil ADMINISTRADOR.
2. Confira `src/frontend/js/config.js`: `apiBaseUrl` aponta por padrão para `http://localhost:8080/api`. Ajuste o endereço se mudar o servidor/porta. Esse arquivo é público; nunca coloque o segredo JWT ou senhas nele.
3. A partir da raiz do repositório, sirva as páginas por HTTP:

```powershell
python -m http.server 5500 --bind 127.0.0.1 --directory src/frontend
```

4. Abra `http://127.0.0.1:5500` e informe o email e a senha do administrador.
5. O frontend faz login, consulta `/api/auth/me` e abre o dashboard. Não é necessário copiar tokens ou usar o Authorize do Swagger.

O CORS do backend deve permitir `http://127.0.0.1:5500` (já incluído no padrão de desenvolvimento). Se usar outro host/porta, ajuste `CORS_ORIGENS` e reinicie o backend. Abrir HTML por `file://` não é suportado.

## O que está integrado

- `config.js`: endereço público da API e timeout de 10 segundos.
- `api.js`: cliente HTTP compartilhado, JSON, token Bearer, timeout e erros consistentes.
- `login.js`: envio real de email/senha, estado de carregamento, bloqueio de envio duplicado e mensagens de falha.
- `session.js`: consulta da conta nas páginas protegidas, carregamento, tentativa novamente em falhas de conexão, sessão expirada e saída da conta.
- Todas as páginas existentes em `html`, exceto login, carregam a verificação de acesso antes de mostrar o conteúdo. O backend continua sendo a autoridade para as permissões.

Login e acesso à própria conta estão integrados. Cadastros de animais, manejo, financeiro e indicadores ainda usam dados locais/demonstrativos ou telas incompletas; sua integração é a próxima etapa. Os dados locais anteriores são preservados, inclusive ao sair da conta.

## Sessão e erros

Sem marcar **Manter conectado**, o token fica no `sessionStorage` da aba. Com a opção marcada, fica no `localStorage` até expirar ou sair da conta. Só token e validade são armazenados; senha e segredo de assinatura JWT nunca são salvos pelo frontend.

A validade inicial vem de `expiraEmSegundos` retornado pelo backend. A conta é consultada novamente ao abrir uma página protegida e ao voltar à aba. Respostas 401 limpam a sessão correspondente e levam ao login; respostas 403 exibem falta de permissão. Conta comum ou desativada não é aceita para abrir a gestão da fazenda. Uma falha de rede mantém a sessão e oferece tentar novamente.

A saída remove somente o armazenamento de autenticação. Tokens não são revogados no servidor por um endpoint de logout; uma cópia do token continua sujeita à expiração e às verificações de conta/perfil do backend. O armazenamento é acessível ao JavaScript da mesma origem, por isso conteúdo externo não deve ser inserido como HTML sem tratamento. Mensagens e nome de usuário são apresentados com `textContent`.

O cliente trata JSON de erro da aplicação, respostas vazias de 401/403, erro interno, resposta inválida e indisponibilidade/timeout. Não há repetição automática de operações de gravação. A recuperação de senha ainda não está implementada.

## Uso nas próximas telas

Carregue `config.js` e `api.js` antes dos scripts da tela. Nas páginas protegidas, use também `session.css` e `session.js`, mantendo `data-session="checking"` no elemento HTML.

```javascript
try {
  const animais = await window.AgroBoiApi.request('/animais');
  // Renderizar o resultado usando textContent para campos de texto.
} catch (error) {
  feedback.textContent = error.message;
}
```

Para gravações:

```javascript
const raca = await window.AgroBoiApi.request('/racas', {
  method: 'POST',
  body: { nome: 'Nelore' }
});
```

Esse segundo exemplo grava no banco; use-o somente no fluxo de cadastro correspondente. O cliente adiciona o token e `Content-Type` automaticamente. O evento `agroboi:authenticated` informa quando a verificação inicial da página terminou e permite carregar seus dados; os próximos scripts devem registrar o listener antes de disparar carregamentos dependentes de autenticação.

## Testes e resultado

Em 30/11/2026:

- 17 testes Node passaram, abrangendo cliente HTTP e contratos existentes.
- Teste de navegador Microsoft Edge com API simulada passou: login inválido, token automático, todas as páginas protegidas, persistência escolhida, logout, perfil comum, 401, expiração e recuperação de erro 503/rede.
- Teste de navegador contra backend Spring em execução passou: login, `/auth/me`, leitura de `/animais`, CORS e logout. Essa instância usou H2 em memória e conta exclusiva de teste; não gravou no MariaDB da fazenda e foi desligada ao final.

Da raiz do repositório:

```powershell
node --test src/frontend/tests/*.test.cjs
```

Os testes opcionais de navegador exigem Playwright e Microsoft Edge. É possível instalar Playwright em uma pasta temporária, sem adicionar dependências ao projeto:

```powershell
$browserCheckDir = Join-Path $env:TEMP 'agroboi-browser-check'
npm install --prefix $browserCheckDir --no-package-lock --no-audit --no-fund playwright
$env:PLAYWRIGHT_MODULE = Join-Path $browserCheckDir 'node_modules/playwright'
node src/frontend/tests/browser-session.cjs
```

Para o teste contra um backend já iniciado, configure as variáveis abaixo no terminal e permita sua origem no CORS do backend. Use uma conta de teste com perfil ADMINISTRADOR; o script faz somente login e leitura, sem cadastrar dados:

```powershell
$env:FRONTEND_TEST_API = 'http://localhost:8080/api'
$env:FRONTEND_TEST_PORT = '15500'
# Defina FRONTEND_TEST_EMAIL e FRONTEND_TEST_PASSWORD com a conta de teste.
# No backend, CORS_ORIGENS precisa incluir http://127.0.0.1:15500.
node src/frontend/tests/browser-live.cjs
```

O servidor estático e o navegador criados pelos scripts são encerrados automaticamente. A preparação e o desligamento do backend para `browser-live.cjs` ficam a cargo de quem executa o teste.
