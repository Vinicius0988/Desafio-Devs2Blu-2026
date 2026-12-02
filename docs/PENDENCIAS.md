# Lista de tarefas do AgroBoi

Atualizada em 02/12/2026 com base no código local e nos testes manuais confirmados pelo responsável em 26/11/2026. A validação MariaDB de 30/11/2026 passou nos 5 testes de integração em banco isolado; veja o [relatório](VALIDACAO_MARIADB.md).

## Concluído

- [x] Entidades, repositories, DTOs e regras de negócio nos services.
- [x] Controllers REST, mapeamento de DTOs e tratamento das exceções previstas.
- [x] Login JWT e provisionamento inicial do administrador.
- [x] Cadastro pela API desabilitado e operações da fazenda restritas a ADMINISTRADOR.
- [x] Perfis MariaDB/MySQL e desenvolvimento/produção; credenciais externas, segredo JWT obrigatório e CORS explícito.
- [x] Dashboard e relatórios implementados no backend.
- [x] Guia de execução no IntelliJ e diagnóstico dos erros encontrados.
- [x] Conexão local com MariaDB do XAMPP e conferência dos nomes das 12 tabelas e respectivas colunas.
- [x] Inicialização, login, acesso autenticado, criação/listagem de raça e teste de cadastro de animal confirmados manualmente pelo usuário.

## Ordem de execução

### 1. Validação do backend no banco real — concluída nos cenários previstos

- [x] Testar cadastro/consulta da fazenda, vínculos de raça e parentesco, alterações permitidas e rejeição de dados inválidos.
- [x] Testar pesagens, saúde, alimentação, reprodução e despesas.
- [x] Registrar venda e conferir itens, saída, situação do animal e valores financeiros.
- [x] Testar falha durante venda e verificar rollback, além de tentativas concorrentes de vender o mesmo animal, em banco separado de testes.
- [x] Conferir dashboard e relatórios com os registros criados.
- [x] Registrar resultados e eventuais diferenças do esquema/servidor real. A conferência de tabelas e colunas não comprova compatibilidade completa.

Os cenários passaram no MariaDB 10.4.32 usando o SQL oficial e validação do Hibernate. A execução incluiu falha parcial de venda e duas tentativas concorrentes. As telas foram integradas e conciliadas com o novo visual em 02/12/2026; a homologação final com MariaDB permanece na etapa 4.

### 2. Base do frontend — concluída

- [x] Implementar `api.js` com endereço configurável da API e chamadas HTTP.
- [x] Integrar login, envio automático do token e consulta da própria conta.
- [x] Tratar sessão expirada, logout e respostas 401/403.
- [x] Exibir erros e carregamento no login e na verificação de sessão; disponibilizar tratamento compartilhado para as próximas telas.

Validado com 17 testes Node, navegador com API simulada e navegador contra Spring/H2, sem inserir token manualmente. Veja [Frontend/API](FRONTEND_API.md). Os formulários de negócio e indicadores também foram integrados na etapa 3.

### 3. Integrar e conciliar as telas — concluída

- [x] Fazenda e raças.
- [x] Animais e seus relacionamentos.
- [x] Pesagens, saúde e alimentação.
- [x] Reprodução.
- [x] Despesas e vendas.
- [x] Dashboard e relatórios.

Menus, cartões, tabelas e janelas da nova main foram preservados; cadastros e indicadores usam a API. Movimentações também foram integradas. Dados locais antigos permanecem preservados, sem migração automática. A interface atual usa HTML/CSS/JavaScript; esta lista não pressupõe migração para Angular.

### 4. Validar o fluxo completo pelo navegador

- [x] Testar login, cadastro, manejo e venda pela interface contra Spring/H2.
- [ ] Homologar os novos formulários no navegador com MariaDB e conferir outros navegadores.
- [x] Conferir persistência após recarregar a página no teste integrado.
- [ ] Conferir persistência após reiniciar o backend com MariaDB.
- [x] Conferir mensagens para dados inválidos e falha de conexão com Spring; permissão e expiração com API simulada.
- [x] Conferir que a interface respeita exclusões e alterações bloqueadas pelos services.

### 5. Preparar backup e restauração

- [ ] Definir como gerar, armazenar e manter os backups.
- [ ] Restaurar uma cópia em banco separado e conferir os registros.
- [ ] Documentar o procedimento antes do uso operacional com dados reais.

### 6. Complementos condicionados ao escopo da entrega

- [ ] Estorno de vendas e correção de movimentações com consistência do histórico.
- [ ] Correção segura de sexo/nascimento de animais, revalidando histórico e descendentes.

Esses fluxos estão bloqueados atualmente. Se forem obrigatórios na entrega, implementá-los antes dos testes finais do navegador.

## Versionamento

Manter branches `Vhs0808/`, commits com a autoria configurada e testes adequados a cada mudança. Esta lista não faz push nem integração automática. Confirmar a publicação e integração dos commits documentais ao retomar o trabalho em outra branch.

## Referências

- [Estado geral e execução](../README.md).
- [Guia IntelliJ](EXECUCAO_INTELLIJ.md).
- [Regras de negócio](../banco/REGRAS_NEGOCIO.md).
