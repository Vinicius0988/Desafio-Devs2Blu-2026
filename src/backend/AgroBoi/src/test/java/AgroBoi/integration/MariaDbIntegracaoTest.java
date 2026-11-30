package AgroBoi.integration;

import AgroBoi.domain.dto.request.*;
import AgroBoi.domain.entity.*;
import AgroBoi.domain.enums.*;
import AgroBoi.repository.*;
import AgroBoi.service.*;
import com.jayway.jsonpath.JsonPath;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers;
import org.springframework.test.context.*;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
@EnabledIfEnvironmentVariable(named = "AGROBOI_TEST_MARIADB", matches = "true")
class MariaDbIntegracaoTest {
    @DynamicPropertySource
    static void banco(DynamicPropertyRegistry registry) {
        String url = System.getenv("TEST_DB_URL");
        if (url == null || !url.matches("jdbc:mariadb://[A-Za-z0-9.-]+:[0-9]+/agroboi_test_[0-9a-f]{32}")) {
            throw new IllegalStateException("Execute scripts/test_mariadb.py: apenas banco descartável é permitido.");
        }
        registry.add("spring.datasource.url", () -> url);
        registry.add("spring.datasource.driver-class-name", () -> "org.mariadb.jdbc.Driver");
        registry.add("spring.datasource.username", () -> System.getenv("TEST_DB_USER"));
        registry.add("spring.datasource.password", () -> System.getenv("TEST_DB_PASSWORD"));
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
    }

    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate jdbc;
    @Autowired UsuarioRepository usuarios;
    @Autowired AnimalRepository animais;
    @Autowired VendaService vendas;
    @Autowired PasswordEncoder encoder;
    @MockitoSpyBean ItemVendaRepository itens;
    @MockitoSpyBean AnimalReferencia referencias;
    @jakarta.persistence.PersistenceContext jakarta.persistence.EntityManager em;
    MockMvc mvc;
    String auth;
    final LocalDate hoje = LocalDate.now();

    @BeforeEach void preparar() throws Exception {
        assertTrue(jdbc.queryForObject("SELECT DATABASE()", String.class).matches("agroboi_test_[0-9a-f]{32}"));
        for (String tabela : List.of("movimentacao", "item_venda", "venda", "pesagem", "registro_sanitario",
                "reproducao", "alimentacao", "despesa")) jdbc.update("DELETE FROM " + tabela);
        jdbc.update("UPDATE animal SET mae_id=NULL, pai_id=NULL");
        for (String tabela : List.of("animal", "raca", "fazenda", "usuario")) jdbc.update("DELETE FROM " + tabela);
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(SecurityMockMvcConfigurers.springSecurity()).build();
        Usuario u = new Usuario(); u.setNome("Teste isolado"); u.setEmail("admin@teste.invalid");
        u.setSenhaHash(encoder.encode("senha-de-teste")); usuarios.saveAndFlush(u);
        String login = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"admin@teste.invalid\",\"senha\":\"senha-de-teste\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        auth = "Bearer " + JsonPath.read(login, "$.token");
    }

    ResultActions gravar(String recurso, String json) throws Exception {
        return mvc.perform(post("/api/" + recurso).header("Authorization", auth)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }
    ResultActions ler(String recurso) throws Exception {
        return mvc.perform(get("/api/" + recurso).header("Authorization", auth));
    }
    long criado(String recurso, String json) throws Exception {
        String response = gravar(recurso, json).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(response, "$.id")).longValue();
    }
    long animal(String codigo, String sexo) throws Exception {
        return criado("animais", "{\"identificacao\":\"%s\",\"sexo\":\"%s\",\"dataNascimento\":\"%s\"}"
                .formatted(codigo, sexo, hoje.minusYears(4)));
    }
    int quantidade(String tabela) { return jdbc.queryForObject("SELECT COUNT(*) FROM " + tabela, Integer.class); }
    VendaRequest venda(long id) { return new VendaRequest(hoje, "Comprador teste", null, List.of(new ItemVendaRequest(id, new BigDecimal("4500.00")))); }

    @Test void fluxoCompletoDeManejoVendaERelatorios() throws Exception {
        mvc.perform(put("/api/fazenda").header("Authorization", auth).contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"Fazenda Teste\",\"nomeResponsavel\":\"Responsavel\",\"uf\":\"sc\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(1));
        ler("fazenda").andExpect(status().isOk()).andExpect(jsonPath("$.uf").value("SC"));
        long raca = criado("racas", "{\"nome\":\"Nelore\"}");
        long mae = animal("MAE", "FEMEA"); long pai = animal("PAI", "MACHO");
        String cadastro = "{\"identificacao\":\"FILHA\",\"nome\":\"Filha\",\"sexo\":\"FEMEA\",\"dataNascimento\":\"%s\",\"racaId\":%d,\"maeId\":%d,\"paiId\":%d}"
                .formatted(hoje.minusYears(1), raca, mae, pai);
        long filha = criado("animais", cadastro);
        ler("animais/" + filha).andExpect(jsonPath("$.maeId").value(mae)).andExpect(jsonPath("$.paiId").value(pai));
        mvc.perform(put("/api/animais/" + filha).header("Authorization", auth).contentType(MediaType.APPLICATION_JSON)
                .content(cadastro.replace("Filha", "Nome alterado"))).andExpect(status().isOk()).andExpect(jsonPath("$.nome").value("Nome alterado"));
        criado("pesagens", "{\"animalId\":%d,\"dataHora\":\"%sT08:00:00\",\"pesoKg\":300}".formatted(filha, hoje.minusDays(2)));
        criado("pesagens", "{\"animalId\":%d,\"dataHora\":\"%sT08:00:00\",\"pesoKg\":302}".formatted(filha, hoje.minusDays(1)));
        criado("registros-sanitarios", "{\"animalId\":%d,\"tipo\":\"VACINA\",\"dataAplicacao\":\"%s\",\"descricao\":\"Vacina teste\",\"dose\":2,\"unidadeDose\":\"mL\",\"proximaAplicacao\":\"%s\"}".formatted(filha, hoje, hoje.plusDays(10)));
        criado("alimentacoes", "{\"animalId\":%d,\"data\":\"%s\",\"descricao\":\"Racao\",\"quantidade\":5,\"unidade\":\"kg\"}".formatted(filha, hoje));
        criado("reproducoes", "{\"matrizId\":%d,\"reprodutorId\":%d,\"tipo\":\"MONTA_NATURAL\",\"dataEvento\":\"%s\",\"resultado\":\"GESTANTE\",\"dataPrevistaParto\":\"%s\"}".formatted(mae, pai, hoje, hoje.plusDays(280)));
        criado("despesas", "{\"animalId\":%d,\"categoria\":\"ALIMENTACAO\",\"descricao\":\"Racao\",\"data\":\"%s\",\"valor\":100}".formatted(filha, hoje));
        for (String recurso : List.of("pesagens", "registros-sanitarios", "alimentacoes", "reproducoes", "despesas"))
            ler(recurso).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(recurso.equals("pesagens") ? 2 : 1));
        long venda = criado("vendas", "{\"data\":\"%s\",\"comprador\":\"Comprador teste\",\"itens\":[{\"animalId\":%d,\"valor\":4500}]}".formatted(hoje, filha));
        ler("vendas/" + venda).andExpect(jsonPath("$.itens.length()").value(1));
        ler("animais/" + filha).andExpect(jsonPath("$.situacao").value("VENDIDO"));
        assertEquals(1, quantidade("movimentacao")); assertEquals(1, quantidade("item_venda"));
        ler("dashboard").andExpect(jsonPath("$.totalBovinos").value(2)).andExpect(jsonPath("$.vendidos").value(1))
                .andExpect(jsonPath("$.receitasNoMes").value(4500)).andExpect(jsonPath("$.despesasNoMes").value(100));
        ler("relatorios/financeiro").andExpect(jsonPath("$.saldo").value(4400));
        ler("relatorios/rebanho").andExpect(jsonPath("$.porSituacao.VENDIDO").value(1));
        ler("relatorios/pesagens").andExpect(jsonPath("$.totalPesagens").value(2)).andExpect(jsonPath("$.animais[0].ganhoKg").value(2));
        ler("relatorios/vacinacao").andExpect(jsonPath("$.total").value(1));
        ler("relatorios/reproducao").andExpect(jsonPath("$.porResultado.GESTANTE").value(1));
    }

    @Test void rejeicoesNaoGravamDadosInvalidos() throws Exception {
        long id = animal("VALIDO", "MACHO");
        gravar("pesagens", "{\"animalId\":%d,\"dataHora\":\"%sT00:00:00\",\"pesoKg\":-1}".formatted(id, hoje)).andExpect(status().isBadRequest());
        gravar("alimentacoes", "{\"animalId\":%d,\"data\":\"%s\",\"descricao\":\"Racao\",\"quantidade\":5}".formatted(id, hoje)).andExpect(status().isBadRequest());
        gravar("reproducoes", "{\"matrizId\":%d,\"tipo\":\"INSEMINACAO\",\"dataEvento\":\"%s\"}".formatted(id, hoje)).andExpect(status().isBadRequest());
        gravar("despesas", "{\"categoria\":\"OUTRA\",\"descricao\":\"Teste\",\"data\":\"%s\",\"valor\":0}".formatted(hoje)).andExpect(status().isBadRequest());
        gravar("animais", "{\"identificacao\":\"valido\",\"sexo\":\"MACHO\"}").andExpect(status().isConflict());
        gravar("registros-sanitarios", "{\"animalId\":%d,\"tipo\":\"VACINA\",\"descricao\":\"Teste\",\"dataAplicacao\":\"%s\",\"proximaAplicacao\":\"%s\"}".formatted(id, hoje, hoje.minusDays(1))).andExpect(status().isBadRequest());
        gravar("animais", "{\"identificacao\":\"INVALIDO\",\"sexo\":\"FEMEA\",\"maeId\":%d}".formatted(id)).andExpect(status().isBadRequest());
        gravar("animais", "{\"identificacao\":\"INVALIDO\",\"sexo\":\"FEMEA\",\"racaId\":999999}").andExpect(status().isBadRequest());
        for (String tabela : List.of("pesagem", "alimentacao", "reproducao", "despesa", "registro_sanitario")) assertEquals(0, quantidade(tabela));
        assertEquals(1, quantidade("animal"));
    }

    @Test void movimentacoesRespeitamSituacaoEHistorico() throws Exception {
        long id = animal("MOVIMENTO", "FEMEA");
        criado("movimentacoes", "{\"animalId\":%d,\"tipo\":\"ENTRADA\",\"motivo\":\"COMPRA\",\"data\":\"%s\"}".formatted(id, hoje.minusDays(3)));
        criado("movimentacoes", "{\"animalId\":%d,\"tipo\":\"SAIDA\",\"motivo\":\"OUTRO\",\"data\":\"%s\",\"observacoes\":\"Transferencia teste\"}".formatted(id, hoje.minusDays(2)));
        ler("animais/" + id).andExpect(jsonPath("$.situacao").value("SAIDA_OUTRA"));
        gravar("pesagens", "{\"animalId\":%d,\"dataHora\":\"%sT08:00:00\",\"pesoKg\":300}".formatted(id, hoje.minusDays(1))).andExpect(status().isBadRequest());
        criado("movimentacoes", "{\"animalId\":%d,\"tipo\":\"ENTRADA\",\"motivo\":\"COMPRA\",\"data\":\"%s\"}".formatted(id, hoje));
        criado("movimentacoes", "{\"animalId\":%d,\"tipo\":\"SAIDA\",\"motivo\":\"MORTE\",\"data\":\"%s\"}".formatted(id, hoje));
        ler("animais/" + id).andExpect(jsonPath("$.situacao").value("MORTO"));
        gravar("movimentacoes", "{\"animalId\":%d,\"tipo\":\"ENTRADA\",\"motivo\":\"COMPRA\",\"data\":\"%s\"}".formatted(id, hoje)).andExpect(status().isBadRequest());
        assertEquals(4, quantidade("movimentacao")); assertEquals(0, quantidade("pesagem"));
    }

    @Test void falhaDepoisDoPrimeiroItemDesfazVendaInteira() throws Exception {
        long a = animal("A", "FEMEA"); long b = animal("B", "MACHO"); AtomicInteger chamadas = new AtomicInteger();
        doAnswer(invocation -> {
            if (chamadas.incrementAndGet() == 2) throw new IllegalStateException("Falha simulada no segundo item");
            Itemvenda item = invocation.getArgument(0); em.persist(item); em.flush(); return item;
        }).when(itens).save(any(Itemvenda.class));
        var request = new VendaRequest(hoje, "Comprador", null, List.of(new ItemVendaRequest(a, BigDecimal.TEN), new ItemVendaRequest(b, BigDecimal.TEN)));
        assertThrows(IllegalStateException.class, () -> vendas.salvar(request));
        assertEquals(2, chamadas.get());
        for (String tabela : List.of("venda", "item_venda", "movimentacao")) assertEquals(0, quantidade(tabela));
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM animal WHERE situacao='NA_FAZENDA'", Integer.class));
    }

    @Test void duasVendasConcorrentesConfirmamSomenteUma() throws Exception {
        long id = animal("CONCORRENTE", "MACHO");
        CountDownLatch primeiroBloqueou = new CountDownLatch(1), segundoTentou = new CountDownLatch(1);
        AtomicInteger chamadas = new AtomicInteger();
        doAnswer(invocation -> {
            boolean primeira = chamadas.incrementAndGet() == 1;
            if (!primeira) segundoTentou.countDown();
            Object animal = invocation.callRealMethod();
            if (primeira) {
                primeiroBloqueou.countDown();
                assertTrue(segundoTentou.await(10, TimeUnit.SECONDS));
            }
            return animal;
        }).when(referencias).buscarId(id);
        ExecutorService executor = Executors.newFixedThreadPool(2);
        try {
            Callable<Boolean> tentativa = () -> {
                try { vendas.salvar(venda(id)); return true; }
                catch (RegraNegocioException e) { assertTrue(e.getMessage().contains("indisponível")); return false; }
            };
            Future<Boolean> primeira = executor.submit(tentativa);
            assertTrue(primeiroBloqueou.await(10, TimeUnit.SECONDS));
            Future<Boolean> segunda = executor.submit(tentativa);
            assertTrue(primeira.get(20, TimeUnit.SECONDS)); assertFalse(segunda.get(20, TimeUnit.SECONDS));
        } finally { executor.shutdownNow(); assertTrue(executor.awaitTermination(10, TimeUnit.SECONDS)); }
        assertEquals(1, quantidade("venda")); assertEquals(1, quantidade("item_venda")); assertEquals(1, quantidade("movimentacao"));
        assertEquals(StatusAnimal.VENDIDO, animais.findById(id).orElseThrow().getSituacao());
    }
}
