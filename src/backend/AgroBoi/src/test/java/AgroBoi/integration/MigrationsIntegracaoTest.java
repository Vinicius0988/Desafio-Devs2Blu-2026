package AgroBoi.integration;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:agroboi-migrations;MODE=MariaDB;DB_CLOSE_DELAY=-1",
    "spring.flyway.enabled=true",
    "spring.jpa.hibernate.ddl-auto=validate"
})
@ActiveProfiles("test")
class MigrationsIntegracaoTest {
    @Autowired Flyway flyway;
    @Autowired JdbcTemplate jdbc;

    @Test void criaEsquemaCompativelComJpaECargaCoerenteSemRepetir() {
        assertEquals(2, flyway.info().applied().length);
        assertEquals(5, quantidade("raca"));
        assertEquals(4, quantidade("animal"));
        assertEquals(0, quantidade("usuario"));
        for (String tabela : new String[]{"fazenda", "pesagem", "registro_sanitario",
                "reproducao", "alimentacao", "despesa", "venda", "item_venda", "movimentacao"}) {
            assertTrue(quantidade(tabela) > 0, tabela);
        }
        assertEquals(1, jdbc.queryForObject("""
            SELECT COUNT(*) FROM item_venda i
            JOIN animal a ON a.id = i.animal_id
            JOIN movimentacao m ON m.item_venda_id = i.id AND m.animal_id = a.id
            WHERE a.situacao = 'VENDIDO' AND m.tipo = 'SAIDA' AND m.motivo = 'VENDA'
            """, Integer.class));
        assertEquals(1L, jdbc.queryForObject("SELECT mae_id FROM animal WHERE id = 3", Long.class));
        assertEquals(0, flyway.migrate().migrationsExecuted);
        assertEquals(4, quantidade("animal"));
        assertEquals(5, quantidade("movimentacao"));
    }

    private int quantidade(String tabela) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + tabela, Integer.class);
    }
}
