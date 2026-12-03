# Passo a passo para executar o AgroBoi

Execute nesta ordem: **iniciar o banco → criar o database → configurar o backend → iniciar o backend e aguardar as migrations → iniciar o frontend → fazer login**.

Este guia é para desenvolvimento local no Windows, com dados fictícios de demonstração. O caminho principal usa MariaDB local, IntelliJ e Python para servir o frontend. Os caminhos de terminal partem da raiz do repositório, onde estão `README.md`, `compose.yaml` e a pasta `src`.

## 1 Preparar as ferramentas

Tenha instalados:

- JDK 21, com `JAVA_HOME` apontando para a pasta do JDK.
- IntelliJ IDEA para executar o backend, ou um terminal PowerShell.
- MariaDB em execução local, ou Docker Desktop para a alternativa do passo 2.
- Python 3 para servir as páginas do frontend.

Confira no terminal:

```powershell
java -version
python --version
```

O projeto inclui Maven Wrapper. A primeira execução precisa de acesso à internet para baixar dependências. O frontend é HTML, CSS e JavaScript: não precisa de `npm install` nem de compilação.

## 2 Iniciar o servidor de banco

Escolha **uma** das opções abaixo.

### Opção A MariaDB local ou XAMPP

Inicie o serviço MariaDB. No XAMPP, ele pode aparecer com o nome **MySQL**. Confira a porta real e as credenciais no seu ambiente; os exemplos a seguir usam `127.0.0.1:3306`.

Abra um cliente SQL, como o editor de banco do IntelliJ, HeidiSQL ou phpMyAdmin, e conecte-se a esse servidor. Continue no passo 3.

### Opção B MariaDB pelo Docker Compose

Inicie o Docker Desktop. Em um PowerShell na raiz do projeto, substitua os valores de exemplo e execute:

```powershell
$env:DB_ROOT_PASSWORD = 'SUBSTITUA_PELA_SENHA_ROOT_DO_BANCO'
$env:DB_USER = 'agroboi_app'
$env:DB_PASSWORD = 'SUBSTITUA_PELA_SENHA_DO_USUARIO_DO_BANCO'
docker compose up -d mariadb
docker compose ps
```

Aguarde o serviço ficar `healthy`. Se necessário, acompanhe com `docker compose logs -f mariadb`; `Ctrl+C` encerra apenas o acompanhamento dos logs.

O Compose publica o banco em `127.0.0.1:3307` e, em um volume novo, cria automaticamente o database `agroboi` e o usuário informado. No passo 4, use a porta **3307** e as mesmas credenciais. As variáveis desse terminal não são transferidas automaticamente para o IntelliJ.

Em volumes já existentes, mudar essas variáveis não redefine usuários ou senhas. Use as credenciais com que o volume foi inicializado e confira a situação das tabelas no passo 3.

## 3 Criar o database e verificar se já existem tabelas

No cliente SQL conectado ao servidor escolhido, execute:

```sql
CREATE DATABASE IF NOT EXISTS agroboi
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE agroboi;
SHOW TABLES;
```

No Docker com volume novo, o database já terá sido criado pelo Compose. Nesse caso, basta conferir `USE agroboi; SHOW TABLES;` com uma conta autorizada.

O usuário que o backend usará precisa de acesso a `agroboi`, com permissões para criar e alterar tabelas e ler/gravar dados. `CREATE DATABASE` não cria uma conta de banco.

**Se não houver tabelas:** avance para o passo 4. Não execute os `CREATE TABLE` manualmente nem o arquivo `banco/agroboi_mariadb.sql`: a V1 fará isso ao iniciar o backend. A V2 carregará os dados fictícios.

**Se já houver tabelas e existir `flyway_schema_history`:** mantenha o histórico e inicie normalmente com a versão correspondente do projeto. Não configure baseline para contornar erros de validação.

**Se já houver tabelas, mas não existir `flyway_schema_history`:** faça backup e confira se as 12 tabelas correspondem à [V1](../src/backend/AgroBoi/src/main/resources/db/migration/V1__criar_tabelas.sql). Depois acrescente às variáveis do passo 4, apenas para a primeira inicialização:

| Situação do banco conferido | `SPRING_FLYWAY_BASELINE_ON_MIGRATE` | `SPRING_FLYWAY_BASELINE_VERSION` |
|---|---|---|
| Todas as 12 tabelas de negócio vazias e deseja carregar a demonstração | `true` | `1` |
| Já existem cadastros ou deseja preservar o banco sem dados fictícios | `true` | `2` |

Baseline registra que o esquema já existe; não cria colunas faltantes nem corrige diferenças. Remova essas duas variáveis depois da primeira inicialização bem-sucedida. Se o esquema for diferente, siga o [guia de migrations](../src/backend/AgroBoi/MIGRATIONS.md) antes de continuar.

## 4 Configurar o backend e as environment variables

### Preparar a execução no IntelliJ

1. Abra `src/backend/AgroBoi` como projeto Maven ou importe seu `pom.xml`.
2. Selecione JDK 21 no SDK do projeto e no executor Maven. Use Maven Wrapper e recarregue o projeto Maven.
3. Em **Run > Edit Configurations**, crie uma configuração **Application**.
4. Use a classe principal `AgroBoi.AgroBoiApplication` e o módulo do backend.
5. Defina `src/backend/AgroBoi` como diretório de trabalho e JDK 21 como JRE.
6. Abra **Environment variables** e use o editor em tabela, com uma variável por linha.

### Gerar o segredo JWT

No PowerShell, execute uma vez e copie o resultado para `JWT_SECRET`:

```powershell
$jwtBytes = New-Object byte[] 48
$jwtRandom = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$jwtRandom.GetBytes($jwtBytes)
[Convert]::ToBase64String($jwtBytes)
$jwtRandom.Dispose()
```

Guarde e reutilize esse valor nas próximas execuções. Trocar o segredo invalida os tokens de login anteriores.

### Preencher as variáveis

| Nome | Valor ou orientação |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `mariadb,dev` |
| `DB_URL` | MariaDB local: `jdbc:mariadb://127.0.0.1:3306/agroboi`; Docker: `jdbc:mariadb://127.0.0.1:3307/agroboi` |
| `DB_USER` | Usuário do banco; no exemplo Docker, `agroboi_app` |
| `DB_PASSWORD` | Senha desse usuário do banco |
| `JWT_SECRET` | Resultado gerado acima; mínimo de 32 bytes UTF-8 |
| `ADMIN_EMAIL` | Email que você escolher para entrar na aplicação |
| `ADMIN_PASSWORD` | Senha que você escolher para esse login; não é a senha do banco |
| `CORS_ORIGENS` | `http://localhost:5500,http://127.0.0.1:5500` |
| `PORT` | `8080` |
| `JWT_EXPIRACAO_MINUTOS` | `480` |

Se seu MariaDB local usa uma senha vazia, mantenha a variável `DB_PASSWORD` cadastrada com o valor vazio no IntelliJ, sem aspas nem a palavra `null`. Use isso somente se corresponder à conta real do seu banco.

Não coloque essas variáveis em **Program arguments** ou **VM options**. O backend não lê `.env` automaticamente. Não salve senhas nem o segredo JWT em arquivos versionados. `DDL_AUTO` não é necessário: o Flyway aplica as migrations e o Hibernate valida as tabelas.

Se preferir o campo de texto do IntelliJ, use este modelo para MariaDB local e substitua os cinco campos iniciados por `SUBSTITUA`:

```text
SPRING_PROFILES_ACTIVE=mariadb,dev;DB_URL=jdbc:mariadb://127.0.0.1:3306/agroboi;DB_USER=SUBSTITUA_USUARIO;DB_PASSWORD=SUBSTITUA_SENHA_BANCO;JWT_SECRET=SUBSTITUA_SEGREDO_JWT;ADMIN_EMAIL=admin@agroboi.local;ADMIN_PASSWORD=SUBSTITUA_SENHA_LOGIN;CORS_ORIGENS=http://localhost:5500,http://127.0.0.1:5500;PORT=8080;JWT_EXPIRACAO_MINUTOS=480
```

Use seu próprio email se desejar e ajuste a porta para 3307 no Docker. Se uma senha contiver ponto e vírgula, prefira o editor em tabela.

Para um servidor **MySQL**, use `SPRING_PROFILES_ACTIVE=mysql,dev` e `DB_URL=jdbc:mysql://127.0.0.1:3306/agroboi`. Não combine os perfis `mysql` e `mariadb`.

## 5 Iniciar o backend e aguardar as migrations

No IntelliJ, salve a configuração e clique em **Run**. Aguarde a mensagem `Started AgroBoiApplication` e confira se não há erro de inicialização.

Em um banco novo, a ordem automática é:

1. Flyway executa `V1__criar_tabelas.sql` e cria as 12 tabelas.
2. Flyway executa `V2__carga_inicial.sql` e insere fazenda, raças, animais e registros fictícios de manejo e venda.
3. Hibernate valida a estrutura das tabelas.
4. O backend provisiona o administrador usando `ADMIN_EMAIL` e `ADMIN_PASSWORD`, se o email ainda não existir.

Reiniciar o backend não repete a carga. Alterar `ADMIN_PASSWORD` nas variáveis não muda a senha de um usuário já cadastrado. Após o primeiro provisionamento, você pode remover `ADMIN_EMAIL` e `ADMIN_PASSWORD`; a conta continua no banco.

Para conferir o banco no cliente SQL:

```sql
USE agroboi;
SHOW TABLES;
SELECT version, description, success
FROM flyway_schema_history
ORDER BY installed_rank;
SELECT COUNT(*) AS total_animais FROM animal;
```

Em um banco novo com a demonstração, haverá 12 tabelas de negócio mais o histórico do Flyway, versões 1 e 2 aplicadas e 4 animais. Bancos adotados por baseline podem ter registros diferentes no histórico e não receber a carga.

### Alternativa para iniciar pelo PowerShell

Use esta opção em vez do Run do IntelliJ. Na raiz do projeto, preencha as variáveis **no mesmo terminal** em que executará o Maven:

```powershell
$env:SPRING_PROFILES_ACTIVE = 'mariadb,dev'
$env:DB_URL = 'jdbc:mariadb://127.0.0.1:3306/agroboi'
$env:DB_USER = 'SUBSTITUA_USUARIO'
$env:DB_PASSWORD = 'SUBSTITUA_SENHA_BANCO'
$env:JWT_SECRET = 'SUBSTITUA_PELO_SEGREDO_GERADO_NO_PASSO_4'
$env:ADMIN_EMAIL = 'admin@agroboi.local'
$env:ADMIN_PASSWORD = 'SUBSTITUA_SENHA_LOGIN'
$env:CORS_ORIGENS = 'http://localhost:5500,http://127.0.0.1:5500'
$env:PORT = '8080'
$env:JWT_EXPIRACAO_MINUTOS = '480'
Set-Location src/backend/AgroBoi
.\mvnw.cmd spring-boot:run
```

Ajuste a conexão para o servidor escolhido. Para bancos sem senha, prefira a configuração no IntelliJ: versões antigas do PowerShell podem remover uma variável ao atribuir uma string vazia. Se o Maven Wrapper falhar e você tiver Maven instalado, use `mvn spring-boot:run` nessa mesma pasta. Deixe o terminal do backend aberto.

## 6 Conferir a API

Abra [Swagger UI](http://localhost:8080/swagger-ui.html). Para conferir o login antes de abrir as telas:

1. Execute `POST /api/auth/login` com o email e a senha configurados para o administrador.
2. Copie o campo `token` da resposta.
3. Clique em **Authorize** e cole somente o token, sem escrever `Bearer`.
4. Execute `GET /api/auth/me` e `GET /api/animais`.

O login deve retornar um token e as consultas autenticadas devem responder com sucesso. Mantenha o backend em execução para o próximo passo.

## 7 Iniciar o frontend

Abra **outro terminal** na raiz do repositório e execute:

```powershell
python -m http.server 5500 --bind 127.0.0.1 --directory src/frontend
```

Se o Python estiver disponível somente pelo launcher do Windows, substitua `python` por `py -3`.

Deixe esse terminal aberto e acesse [AgroBoi no navegador](http://127.0.0.1:5500). A página inicial redireciona para `html/login.html`. Não abra o HTML com duplo clique ou por `file://`.

O arquivo [config.js](../src/frontend/js/config.js) aponta a API para `http://localhost:8080/api`. Se mudar `PORT` no backend, ajuste também essa URL. Se mudar a porta do frontend, atualize `CORS_ORIGENS` no backend e reinicie-o.

## 8 Fazer login e conferir as telas

Entre com o email e a senha definidos em `ADMIN_EMAIL` e `ADMIN_PASSWORD`. Se a conta já existia, use a senha original dela. Não há cadastro público de usuários.

Confira as telas de fazenda, raças, animais e financeiro. Em um banco novo, os registros da carga são fictícios; as datas são fixas e os indicadores filtrados pelo mês atual podem não incluir esses registros.

## 9 Encerrar e executar novamente

Para encerrar, pare primeiro o frontend com `Ctrl+C`, depois o backend com **Stop** no IntelliJ ou `Ctrl+C` no terminal. Pare o banco por último. No Docker, use `docker compose stop mariadb` na raiz do projeto; esse comando mantém o volume e os dados.

Nas próximas execuções, a ordem é: iniciar o banco, iniciar o backend com as variáveis salvas, aguardar a inicialização, iniciar o frontend e fazer login. Não recrie as tabelas nem execute novamente a carga SQL manualmente.

## Problemas mais comuns

| Sintoma | O que conferir |
|---|---|
| `Connection refused` | Serviço do banco iniciado e porta correta: 3306 local ou 3307 no Compose |
| `Unknown database 'agroboi'` | Execute o `CREATE DATABASE` do passo 3 no servidor da conexão |
| `Access denied` | Usuário, senha e permissões em `agroboi` |
| Placeholder `DB_USER` ou `DB_PASSWORD` não resolvido | Variáveis na configuração de execução correta |
| Flyway informa esquema não vazio sem histórico | Siga a adoção por baseline do passo 3 |
| Flyway informa checksum diferente | Confira se uma migration já aplicada foi editada; não apague o histórico para forçar a execução |
| Falha em `JWT_SECRET` | Segredo preenchido com pelo menos 32 bytes |
| Porta 8080 ocupada | Pare a instância anterior antes de iniciar outra |
| Login retorna 401 | Credenciais do usuário existente e provisionamento inicial |
| Frontend não conecta ou apresenta erro de CORS | Backend ativo, `config.js` correto e origem do frontend em `CORS_ORIGENS` |
| `release version 21 not supported` | JDK 21 no projeto e no executor Maven |

Para mais detalhes, consulte [execução no IntelliJ](EXECUCAO_INTELLIJ.md), [migrations](../src/backend/AgroBoi/MIGRATIONS.md) e [integração do frontend](FRONTEND_API.md).
