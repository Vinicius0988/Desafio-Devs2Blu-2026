# Frontend integrado à API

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

As telas usam a API para consultar e salvar dados: fazenda, raças, animais, alimentação, saúde, pesagens, reprodução, despesas, vendas, movimentações, dashboard e relatórios. Os HTMLs e estilos da `main` foram preservados na conciliação de 02/12/2026, incluindo menus laterais, cartões, tabelas e janelas de cadastro.

| Tela | Operações e adaptações |
|---|---|
| Minha fazenda e raças | Cadastro único da propriedade e manutenção das raças; seleção pelo nome |
| Rebanho e cadastro de bovinos | Mesmos registros da API, com raça, mãe e pai; sexo e nascimento bloqueados ao editar; sem exclusão de animais |
| Alimentação | Animal opcional para registro geral; quantidade/unidade; totais separados por unidade; custos no Financeiro |
| Saúde | Tipo, aplicação, dose/unidade e próxima aplicação; indicadores calculados com registros reais |
| Pesagens | Seleção de animal, data e hora, peso e comparação entre registros |
| Reprodução | Matriz/reprodutor por seleção, referência externa alternativa, resultado e data do desfecho |
| Financeiro | Despesas editáveis e vendas com vários animais; venda confirmada preservada, sem edição/exclusão |
| Movimentações | Entradas e saídas conforme as regras do backend, sem alteração/exclusão do histórico |
| Dashboard | Indicadores da API, distribuição atual do rebanho por situação e últimos cadastros com peso consultado |
| Relatórios | Cartões e barras do resumo, tabela financeira e os cinco relatórios detalhados com período quando aplicável |

Os dados locais antigos permanecem preservados, sem leitura, alteração ou migração automática. `localStorage`/`sessionStorage` continuam sendo usados apenas para a sessão de autenticação.

O contrato atual não possui finalidade do animal, lote de alimentação, custo dentro da alimentação nem receitas genéricas (por exemplo, leite). Esses campos demonstrativos não são enviados nem simulados como salvos. Peso pertence à tela Pesagens, despesas ao Financeiro e situação do animal muda por venda/movimentação. O gráfico histórico ilustrativo foi substituído pela distribuição atual, pois não existe endpoint de evolução mensal do rebanho.

## Sessão e erros

Sem marcar **Manter conectado**, o token fica no `sessionStorage` da aba. Com a opção marcada, fica no `localStorage` até expirar ou sair da conta. Só token e validade são armazenados; senha e segredo de assinatura JWT nunca são salvos pelo frontend.

A validade inicial vem de `expiraEmSegundos` retornado pelo backend. A conta é consultada novamente ao abrir uma página protegida e ao voltar à aba. Respostas 401 limpam a sessão correspondente e levam ao login; respostas 403 exibem falta de permissão. Conta comum ou desativada não é aceita para abrir a gestão da fazenda. Uma falha de rede mantém a sessão e oferece tentar novamente.

A saída remove somente o armazenamento de autenticação. Tokens não são revogados no servidor por um endpoint de logout; uma cópia do token continua sujeita à expiração e às verificações de conta/perfil do backend. O armazenamento é acessível ao JavaScript da mesma origem, por isso conteúdo externo não deve ser inserido como HTML sem tratamento. Mensagens e nome de usuário são apresentados com `textContent`.

O cliente trata JSON de erro da aplicação, respostas vazias de 401/403, erro interno, resposta inválida e indisponibilidade/timeout. Não há repetição automática de operações de gravação. A recuperação de senha ainda não está implementada.

## Organização e manutenção das telas

A integração separa os componentes visuais dos comportamentos:

- Os arquivos HTML/CSS mantêm menus, cartões, tabelas e janelas de cada página.
- `ui.js` implementa seleção de referências, preenchimento, carregamento, mensagens, foco e operações dos formulários.
- `domain.js` define os campos aceitos pela API, os vínculos com os elementos de cada página, filtros e indicadores.
- Os scripts de cadastro de cada tela iniciam seu adaptador após autenticar. Dashboard e relatórios possuem scripts próprios.
- `integracao.css` complementa os estilos existentes para novos campos, sessão e janelas; não substitui os temas das páginas.

`cadastro.html` mantém a janela de cadastro de bovinos e compartilha os dados reais com `animais.html`. Não há dois bancos ou cadastros independentes.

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


## Conciliação validada em 02/12/2026

A branch `Vhs0808/concilia-frontend-api` parte da `main` em `2d2c8b8`, incluindo a configuração Docker. Ela substitui a solução visual da antiga branch de integração, sem mesclar seus HTMLs genéricos. Não faça outro merge da antiga branch sobre esta para "completar" a integração: as funcionalidades já foram reaplicadas nos componentes atuais.

Validações executadas:

- 17 testes Node de contrato e cliente HTTP.
- Teste de sessão no Edge com API simulada, incluindo todas as páginas protegidas.
- `browser-conciliacao.cjs` contra Spring real com H2 em memória: fazenda, raça, duplicidade, pais/filha, edição e campos imutáveis, cadastro em janela, pesagens, saúde, alimentação (edição/exclusão), reprodução e rejeição de reprodutor duplo, despesa, venda múltipla, saída/retorno, dashboard e cinco relatórios.
- Recuperação de falha de rede, logout e bloqueio de acesso sem sessão.
- Revisão visual de desktop e celular, incluindo as janelas de reprodução e venda; verificação automatizada da largura de todas as páginas em 390 px.
- Conferência de que dados antigos do navegador permanecem intactos e não substituem os registros da API.

O teste de conciliação **grava dados e exclui registros de alimentação**. Use exclusivamente banco descartável. Exemplo de backend temporário, em um terminal separado na pasta `src/backend/AgroBoi`, com JDK 21 ou superior:

```powershell
# Segredo exclusivo do teste descartável; não utilizar em produção.
$env:JWT_SECRET = 'segredo-exclusivo-para-teste-descartavel-agroboi-2026-1234567890'
./mvnw.cmd -B -ntp '-Dspring-boot.run.useTestClasspath=true' '-Dspring-boot.run.profiles=test' '-Dspring-boot.run.arguments=--server.port=18080 --spring.datasource.url=jdbc:h2:mem:frontend-concilia --spring.datasource.driver-class-name=org.h2.Driver --spring.datasource.username=sa --spring.datasource.password= --spring.jpa.hibernate.ddl-auto=create-drop --agroboi.admin.email=browser@teste.invalid --agroboi.admin.senha=senha-exclusiva-teste --agroboi.cors.origens=http://127.0.0.1:15500' spring-boot:run
```

A conta e o segredo do perfil `test` são exclusivos desse ambiente descartável. Com a API iniciada, execute na raiz do repositório, após configurar o Playwright conforme acima:

```powershell
$env:FRONTEND_TEST_DISPOSABLE = 'true'
$env:FRONTEND_TEST_API = 'http://localhost:18080/api'
$env:FRONTEND_TEST_PORT = '15500'
$env:FRONTEND_TEST_EMAIL = 'browser@teste.invalid'
$env:FRONTEND_TEST_PASSWORD = 'senha-exclusiva-teste'
node src/frontend/tests/browser-conciliacao.cjs
```

Encerre o backend temporário ao terminar. Não execute esse teste contra o banco da fazenda. A verificação com H2 não substitui a homologação final do navegador com MariaDB, reinicialização do backend e outros navegadores. O banco real não foi alterado nesta conciliação.


## Correção dos menus de manejo

Saúde, alimentação e pesagens carregavam `dashboard.css`, mas seus menus usavam classes diferentes (`side-nav`, `nav-label` e links sem `nav-link`). A estrutura foi alinhada ao Dashboard, incluindo marca, item ativo e rodapé. No celular, o menu aberto fica acima da barra de sessão e possui botão de fechar.

O teste `browser-session.cjs` passou a conferir altura e alinhamento de cada link, destaque da página atual, abertura/fechamento e navegação em 390 px. A verificação de alinhamento reproduziu o erro antes da correção e passou nas três telas após o ajuste. Os testes usam API simulada e não alteram o banco.


## Padrão visual das telas internas

As 12 páginas autenticadas compartilham `css/app.css`, seguindo o padrão aprovado de Saúde e vacinação: barra de sessão ocupando a largura do conteúdo, cabeçalho com navegação/data/usuário, título e ação principal, cartões simples, painel de listagem com filtros e tabela. Todas carregam as fontes DM Sans e Manrope. Login conserva sua apresentação específica.

A estrutura comum é `main.main-content.app-main`, `header.topbar` e `section.page-content`. Dentro do conteúdo ficam `page-heading`, `summary-grid`, `summary-card` e `panel`. Nas listas, use `list-heading`, `list-tools` e `table-scroll`. O botão de cadastro fica no título da página. Indicadores com quatro cartões usam `summary-grid--four`; gráficos e relatórios conservam seus componentes específicos dentro do mesmo padrão.

As janelas usam `app-modal-backdrop` e `panel.app-modal`. Os modos de abertura (`hidden`, `open` e `show`) e os IDs dos formulários foram preservados para manter a integração. O cadastro inline de Rebanho continua usando `form-panel`. No celular, os filtros mantêm altura de 40 px, os cartões ficam em coluna e tabelas extensas rolam dentro do painel.

As telas internas não carregam mais folhas de estilo individuais, incluindo `animais.css` e `manejo.css`. Para alterar o padrão visual, edite `app.css`; os campos e mensagens gerados pela API ficam em `integracao.css`. Evite reintroduzir regras por página para cabeçalhos, cartões ou tabelas. A marca continua em `brand.css`, inclusive no login.

Validação: 17 testes Node; comparação automatizada dos estilos, cabeçalhos, margens e filtros das 12 telas no Edge; abertura e fechamento dos formulários em desktop e celular; capturas revisadas; e fluxos de cadastro, edição/exclusão permitidas, vendas, movimentações, dashboard e cinco relatórios contra Spring com H2 descartável. Essa verificação não altera o banco da fazenda e não substitui a homologação com MariaDB. Use Ctrl+F5 após atualizar os arquivos se aparecerem estilos antigos.


## Menu lateral compartilhado

Todas as 12 páginas autenticadas usam o mesmo menu, renderizado por `navigation.js` antes da inicialização de `session.js`. Assim, marca, links, ícones, ordem dos itens, rodapé e saída da conta são definidos uma única vez. Cadastro de bovinos destaca Rebanho como seção atual.

`navigation.css` é carregado por último e define o fundo `#142d22`, largura de 252 px, fontes, alturas dos itens, destaque e rolagem. Seu escopo `#sidebar` mantém a navegação independente dos componentes de conteúdo. O recuo do conteúdo acompanha a largura do menu em desktop e passa a zero até 760 px.

No celular, todas as telas têm o mesmo botão de abrir, painel com largura de 252 px, botão de fechar, fechamento por Escape ou clique fora e restauração do foco. O conteúdo de fundo fica inativo enquanto o menu está aberto.

O teste de navegador compara estilos, links e posições em todas as páginas; verifica menu e recuo em 1280 e 1000 px; e abertura/fechamento em 390 px. As verificações de sessão, logout, formulários de manejo e equivalência visual entre as telas continuam passando. As capturas de desktop e celular foram revisadas.
