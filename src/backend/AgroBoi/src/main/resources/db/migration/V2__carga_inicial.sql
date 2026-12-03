-- Dados ficticios de demonstracao. Requer tabelas de negocio vazias.
-- O administrador e provisionado pelo backend com ADMIN_EMAIL/ADMIN_PASSWORD.
INSERT INTO fazenda (id, nome, nome_responsavel, municipio, uf, endereco)
VALUES (1, 'Fazenda Demonstracao AgroBoi', 'Responsavel de demonstracao', 'Blumenau', 'SC', 'Endereco ficticio - area rural');

INSERT INTO raca (id, nome) VALUES
(1, 'Nelore'), (2, 'Angus'), (3, 'Hereford'), (4, 'Brahman'), (5, 'Girolando');

INSERT INTO animal (id, identificacao, nome, sexo, data_nascimento, raca_id, situacao) VALUES
(1, 'DEMO-001', 'Estrela', 'FEMEA', '2021-03-10', 1, 'NA_FAZENDA'),
(2, 'DEMO-002', 'Trovao', 'MACHO', '2020-06-15', 1, 'NA_FAZENDA'),
(3, 'DEMO-003', 'Aurora', 'FEMEA', '2025-02-10', 1, 'NA_FAZENDA'),
(4, 'DEMO-004', 'Valente', 'MACHO', '2023-05-20', 2, 'VENDIDO');
UPDATE animal SET mae_id = 1, pai_id = 2 WHERE id = 3;

INSERT INTO movimentacao (animal_id, tipo, motivo, data, origem_destino) VALUES
(1, 'ENTRADA', 'COMPRA', '2023-01-10', 'Fornecedor ficticio'),
(2, 'ENTRADA', 'COMPRA', '2023-01-10', 'Fornecedor ficticio'),
(3, 'ENTRADA', 'NASCIMENTO', '2025-02-10', 'Fazenda Demonstracao AgroBoi'),
(4, 'ENTRADA', 'COMPRA', '2024-01-15', 'Fornecedor ficticio');

INSERT INTO pesagem (animal_id, data_hora, peso_kg) VALUES
(1, '2026-10-01 08:00:00', 480.000),
(2, '2026-10-01 08:15:00', 720.000),
(3, '2026-10-01 08:30:00', 280.000),
(3, '2026-11-01 08:30:00', 298.500),
(4, '2026-10-01 08:45:00', 510.000);

INSERT INTO registro_sanitario (animal_id, tipo, data_aplicacao, descricao, dose, unidade_dose, proxima_aplicacao)
VALUES (3, 'VACINA', '2026-10-10', 'Registro ficticio de vacinacao', 2.000, 'mL', '2027-04-10');

INSERT INTO reproducao (matriz_id, reprodutor_id, tipo, data_evento, resultado, data_prevista_parto)
VALUES (1, 2, 'MONTA_NATURAL', '2026-09-01', 'GESTANTE', '2027-06-08');

INSERT INTO alimentacao (animal_id, data, descricao, quantidade, unidade) VALUES
(NULL, '2026-11-01', 'Silagem para o rebanho - demonstracao', 60.000, 'kg'),
(3, '2026-11-01', 'Suplementacao individual - demonstracao', 2.500, 'kg');

INSERT INTO despesa (animal_id, categoria, descricao, data, valor) VALUES
(NULL, 'ALIMENTACAO', 'Compra ficticia de silagem', '2026-11-01', 850.00),
(3, 'SAUDE', 'Vacinacao ficticia', '2026-10-10', 45.00),
(NULL, 'MANUTENCAO', 'Reparo ficticio de cerca', '2026-11-05', 320.00);

INSERT INTO venda (id, data, comprador, observacoes)
VALUES (1, '2026-11-10', 'Comprador de demonstracao', 'Venda ficticia para demonstracao');
INSERT INTO item_venda (id, venda_id, animal_id, valor) VALUES (1, 1, 4, 6500.00);
INSERT INTO movimentacao (animal_id, tipo, motivo, data, item_venda_id, origem_destino)
VALUES (4, 'SAIDA', 'VENDA', '2026-11-10', 1, 'Comprador de demonstracao');
