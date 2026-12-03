package AgroBoi.repository;

import AgroBoi.domain.entity.Pesagem;

import java.time.LocalDateTime;

import org.springframework.data.jpa.repository.JpaRepository;

public interface PesagemRepository extends JpaRepository<Pesagem, Long> {
    long countByDataHoraBetween(LocalDateTime inicio, LocalDateTime fim);
    boolean existsByAnimalIdAndDataHoraBefore(Long animalId, LocalDateTime data);
    boolean existsByAnimalIdAndDataHoraAfter(Long animalId, LocalDateTime data);
}
