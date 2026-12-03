package AgroBoi.repository;

import AgroBoi.domain.entity.Raca;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface RacaRepository extends JpaRepository<Raca, Long> {
    Optional<Raca> findByNomeIgnoreCase(String nome);
}
