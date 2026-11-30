# Validação dos fluxos no MariaDB

Executada em 30/11/2026, no MariaDB 10.4.32 do XAMPP (`127.0.0.1:3306`). Foi utilizado um banco descartável com nome aleatório iniciado por `agroboi_test_`; o banco da fazenda `agroboi` não foi usado para as gravações dos testes.

## Resultado

Os **5 testes de integração com MariaDB passaram**, com os cenários abaixo:

| Cenário | Evidência verificada |
|---|---|
| Esquema | SQL oficial executado no banco novo; contexto Spring inicializado com `ddl-auto=validate`, sem alteração automática das tabelas |
| Fazenda e animais | Cadastro/consulta da fazenda, raça, pai, mãe e filha; referências devolvidas corretamente e atualização de nome |
| Manejo | Duas pesagens, vacinação, alimentação, reprodução e despesa gravadas e consultadas via API |
| Venda | Item, movimentação e situação VENDIDO persistidos; consulta da venda inclui o item |
| Dashboard e relatórios | Totais de rebanho, receita de 4500, despesa de 100 e saldo de 4400; ganho de peso de 2 kg e resultados sanitário/reprodutivo conferidos |
| Dados inválidos | Peso negativo, alimentação sem unidade, matriz macho, despesa zero, próxima aplicação anterior, identificação duplicada, mãe com sexo incompatível e raça inexistente rejeitados sem registros indevidos |
| Movimentações | Compra, saída, retorno e morte atualizam a situação; pesagem fora da fazenda e retorno de animal morto são bloqueados |
| Rollback | Falha simulada no segundo item, após persistir o primeiro, deixa zero vendas/itens/saídas e ambos os animais NA_FAZENDA |
| Concorrência | Duas transações concorrentes tentam vender o mesmo animal; apenas uma confirma, e a outra recebe rejeição de indisponibilidade. Há somente uma venda, um item e uma saída |

A suíte usa MockMvc com a cadeia de segurança, serviços transacionais reais e o driver MariaDB. Login e consultas REST fazem parte dos cenários de fluxo. A falha de persistência é injetada apenas no teste de rollback; o teste concorrente coordena duas threads nos serviços reais.

Isso valida os cenários descritos nessa versão do servidor. Não é um teste de carga, uma certificação de todas as versões MySQL/MariaDB ou um teste das telas no navegador. Nenhuma correção no código de produção foi necessária nesta etapa.

## Como repetir

Requisitos: servidor MariaDB ativo, cliente `mysql`/`mariadb`, Python 3 e JDK 21 ou superior. O usuário do banco precisa criar e remover bancos de teste. Execute da raiz do repositório, em ambiente de desenvolvimento/testes:

```powershell
# Ajuste para o JDK instalado.
$env:JAVA_HOME = 'C:/Program Files/Java/jdk-23'
$env:MARIADB_CLIENT = 'C:/xampp/mysql/bin/mysql.exe'
$env:TEST_DB_HOST = '127.0.0.1'
$env:TEST_DB_PORT = '3306'
$env:TEST_DB_USER = 'root'
$env:TEST_DB_PASSWORD = ''
python scripts/test_mariadb.py
```

Host, porta e usuário têm os padrões acima; a senha padrão do executor é vazia, apenas para facilitar o ambiente XAMPP local. Configure a senha real por ambiente em outro servidor. Essas variáveis são exclusivas do executor de testes, não substituem `DB_USER`/`DB_PASSWORD` da aplicação.

O executor:

1. Gera um nome `agroboi_test_<uuid>`, sem aceitar nome de banco existente como entrada.
2. Cria esse banco e aplica uma cópia do SQL oficial com o nome substituído em memória.
3. Executa apenas `MariaDbIntegracaoTest`, usando credenciais de teste e `validate`.
4. Remove somente o banco que acabou de criar, mesmo se Maven falhar, e devolve o código de saída do Maven.

O teste confere o padrão do nome antes de inicializar o contexto e novamente antes de limpar registros. Na execução padrão de `./mvnw.cmd test`, os cinco testes MariaDB são ignorados; os 61 testes anteriores continuam executando sem servidor externo. Não ative `AGROBOI_TEST_MARIADB` manualmente na configuração comum do IntelliJ; use o executor.

Se o processo for encerrado à força ou o servidor ficar indisponível durante a limpeza, pode restar um banco descartável. Verifique o nome impresso pelo executor antes de removê-lo. Não use nomes da fazenda em comandos de limpeza.

Os relatórios JUnit ficam em `src/backend/AgroBoi/target/surefire-reports`. O código da suíte e do executor fica versionado para permitir repetição.
