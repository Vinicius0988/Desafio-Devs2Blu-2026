# Banco AgroBoi — MariaDB

O arquivo [agroboi_mariadb.sql](agroboi_mariadb.sql) contém a versão simplificada do banco, para MariaDB 10.6 ou superior.

Para entender a função de cada tabela e campo, consulte o [dicionário de dados](DICIONARIO_DE_DADOS.md).

Foram mantidas as 12 tabelas e os campos da modelagem, incluindo as referências de mãe e pai. O arquivo [agroboi_mer.mwb](agroboi_mer.mwb) é o modelo editável do MySQL Workbench; seus nomes de tabelas e colunas foram comparados com o SQL nesta revisão e coincidem. Essa comparação não valida tipos, restrições ou execução do esquema. Foram removidas as validações extensas em SQL, a chave estrangeira composta e os índices adicionais de consulta.

O banco utiliza apenas:

- IDs automáticos e chaves primárias; a fazenda tem ID fixo 1.
- Chaves estrangeiras simples, incluindo `animal.mae_id` e `animal.pai_id`.
- Campos obrigatórios e valores padrão.
- Unicidade de email, identificação do animal e nome da raça.
- Unicidade do animal na mesma venda e de movimentação por item vendido.
- Uma restrição curta, `CHECK (id = 1)`, para permitir somente uma fazenda.

As chaves estrangeiras bloqueiam a exclusão de registros referenciados. O MariaDB cria os índices necessários para essas chaves. Não há triggers, procedures ou índices adicionais de relatórios.

## Como executar

Abra o arquivo em um editor SQL conectado ao MariaDB e execute em um banco novo. O script cria e seleciona o banco `agroboi`; o usuário conectado precisa ter permissão para isso.

Depois, confira:

```sql
USE agroboi;
SHOW TABLES;
DESCRIBE animal;
```

O script deve ser executado uma vez. Ele não atualiza tabelas de uma versão anterior nem apaga dados existentes. Se a versão anterior já foi executada, será necessária uma migration para alterar aquele banco.

## Configuração da aplicação

O backend oferece perfis de banco `mariadb` (padrão) e `mysql`, combinados com `dev` ou `prod`. Sem perfis explícitos, usa `mariadb,dev`. O script desta pasta é destinado ao MariaDB; não é uma migration automática nem é executado ao iniciar o Spring.

No perfil `dev`, com `DDL_AUTO=update`, o Hibernate gera/ajusta tabelas a partir das entidades. Isso não garante a reprodução de todos os detalhes do script: por exemplo, o `CHECK (id = 1)` é explícito no SQL, enquanto o serviço também impõe a fazenda única. Enums e valores padrão podem ter representações diferentes.

Para usar o esquema manual, execute o script e configure `SPRING_PROFILES_ACTIVE=mariadb,dev` e `DDL_AUTO=validate` (ou `mariadb,prod`, que já usa `validate`). O SQL foi validado pelo Hibernate em um banco isolado no MariaDB 10.4.32; outras versões precisam de verificação própria. Não há ferramenta de migrations configurada.

A conexão usa `DB_URL` e credenciais obrigatórias `DB_USER`/`DB_PASSWORD`. Não há senha fixa no repositório. Veja o [passo a passo no IntelliJ](../docs/EXECUCAO_INTELLIJ.md). A troca do driver não transfere dados entre servidores.

## O que fica no backend

Os services validam valores positivos, campos vazios, formatos, tipos, datas e genealogia. Também impedem que um animal seja seu próprio pai ou mãe e verificam o sexo dos genitores.

Ao vender um animal, `VendaService` salva venda, itens, saídas e situação do animal na mesma transação, validando que a movimentação pertence ao mesmo animal do item e que ele está disponível para venda. O SQL simplificado não faz essas verificações automaticamente.

Alimentação sem `animal_id` refere-se ao rebanho inteiro. Despesa sem `animal_id` é geral da fazenda. Cadastre a fazenda com `id = 1` e dados reais; armazene somente o hash da senha do fazendeiro.

## Validação

Em 26/11/2026, consultas de leitura confirmaram o banco `agroboi` no MariaDB 10.4.32 do XAMPP, com as 12 tabelas e nomes de colunas correspondentes ao script. Na consulta, todas estavam vazias; foram identificadas 12 chaves primárias, 13 chaves estrangeiras, 5 restrições de unicidade e 1 CHECK. O script declara MariaDB 10.6 ou superior como alvo; a verificação local em 10.4.32 não estabelece compatibilidade completa entre versões.

O usuário confirmou a inicialização da aplicação após corrigir as variáveis no IntelliJ. Veja o [guia e os erros encontrados](../docs/EXECUCAO_INTELLIJ.md). Na mesma sessão, o usuário confirmou login, acesso autenticado, criação/listagem de raça e sucesso no teste solicitado de cadastro de animal pelo Swagger. Em 30/11/2026, os fluxos de manejo, venda, rollback e concorrência passaram na suíte opcional com MariaDB real, em banco descartável criado a partir deste script. A suíte padrão continua com H2. Consulte o [relatório de validação](../docs/VALIDACAO_MARIADB.md).

## Regras implementadas no backend

Consulte [Regras de negócio dos services](REGRAS_NEGOCIO.md) para validações, transações, decisões de histórico e execução dos testes.
