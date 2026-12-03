# Migrations do backend

O Flyway executa os arquivos de `src/main/resources/db/migration` antes da validação JPA, em `dev` e `prod`:

- `V1__criar_tabelas.sql`: cria as 12 tabelas, chaves estrangeiras, unicidades e a restrição da fazenda única, com base em `banco/agroboi_mariadb.sql`.
- `V2__carga_inicial.sql`: insere dados **fictícios**: fazenda, 5 raças, 4 animais (com genealogia e um vendido), 5 pesagens, registro sanitário, reprodução, alimentações, despesas, venda, item e movimentações coerentes com a venda.

O administrador continua sendo criado por `AdminInicial`, com `ADMIN_EMAIL` e `ADMIN_PASSWORD`. O SQL não inclui usuário ou senha. As datas da demonstração são fixas; os indicadores do mês atual podem não exibir esses registros.

## Banco novo

Crie somente o banco `agroboi` (UTF-8), configure a conexão e inicie o backend normalmente. Não execute o SQL manual antes. O usuário do banco precisa de permissões de criação de tabelas e gravação. O Compose cria o banco; as tabelas passam a ser criadas pelo backend.

O histórico fica em `flyway_schema_history`. Reiniciar não repete a carga. Hibernate usa `validate`, inclusive em desenvolvimento; `DDL_AUTO` deixou de ser usado. Para evoluir o esquema, adicione `V3__descricao.sql` e versões seguintes. Não edite migrations já aplicadas.

## Banco que já tem tabelas

O baseline automático fica desabilitado para não assumir que um esquema existente corresponde à V1. Faça backup e compare a estrutura com a V1 antes de adotar o Flyway. O baseline registra uma versão; ele **não corrige** tabelas diferentes.

Após conferir o esquema, escolha a situação:

- **Todas as 12 tabelas de negócio vazias:** na primeira inicialização, informe `SPRING_FLYWAY_BASELINE_ON_MIGRATE=true` e `SPRING_FLYWAY_BASELINE_VERSION=1`. A V1 será considerada existente e a V2 carregará a demonstração.
- **Já existem cadastros ou é um banco de uso real:** não carregue a demonstração. Na primeira inicialização, informe `SPRING_FLYWAY_BASELINE_ON_MIGRATE=true` e `SPRING_FLYWAY_BASELINE_VERSION=2`. Isso considera V1 e V2 atendidas sem executar seus scripts, preservando os dados existentes.

Remova essas duas variáveis após a primeira inicialização bem-sucedida. Não habilite baseline para um esquema desconhecido ou incompleto. A V2 usa IDs fixos e exige tabelas vazias; não deve ser executada sobre cadastros existentes.

Para um banco novo de uso real **sem dados fictícios**, execute primeiro o script manual `banco/agroboi_mariadb.sql`, confira a estrutura e adote baseline na versão 2 como acima. Em um banco novo vazio, baseline-on-migrate não pula migrations.

Volumes Docker anteriores podem já conter as tabelas criadas pelo script manual; siga a adoção acima. Não remova volumes para ativar migrations.

## Verificação

Execute `./mvnw.cmd -B -ntp test` na pasta do backend. `MigrationsIntegracaoTest` executa as duas migrations no H2 em modo MariaDB, valida o mapeamento JPA e verifica a carga e a ausência de repetição. Os demais testes mantêm seus bancos isolados gerados pelo Hibernate. A suíte MariaDB preexistente continua testando o SQL manual em banco descartável; o teste H2 não certifica todas as diferenças de MariaDB/MySQL.

Integração baseada na [documentação oficial de inicialização de banco do Spring Boot](https://docs.spring.io/spring-boot/how-to/data-initialization.html).
