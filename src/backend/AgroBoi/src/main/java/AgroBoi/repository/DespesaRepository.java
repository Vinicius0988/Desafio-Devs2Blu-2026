package AgroBoi.repository;

import AgroBoi.domain.entity.Despesa;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface DespesaRepository extends JpaRepository<Despesa, Long> {
    List<Despesa> findByDataBetween(LocalDate inicio, LocalDate fim);
}
