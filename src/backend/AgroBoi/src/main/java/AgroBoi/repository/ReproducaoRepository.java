package AgroBoi.repository;

import AgroBoi.domain.entity.Reproducao;

import java.time.LocalDate;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReproducaoRepository extends JpaRepository<Reproducao, Long> {
    @Query("select count(r) > 0 from Reproducao r where (r.matriz.id = :id and (r.dataEvento < :data or r.dataDesfecho < :data)) or (r.reprodutor.id = :id and r.dataEvento < :data)")
    boolean existeEventoAntes(@Param("id") Long id, @Param("data") LocalDate data);
    @Query("select count(r) > 0 from Reproducao r where (r.matriz.id = :id and (r.dataEvento > :data or r.dataDesfecho > :data)) or (r.reprodutor.id = :id and r.dataEvento > :data)")
    boolean existeEventoDepois(@Param("id") Long id, @Param("data") LocalDate data);
}
