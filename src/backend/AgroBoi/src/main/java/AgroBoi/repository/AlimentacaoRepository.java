package AgroBoi.repository;

import AgroBoi.domain.entity.Alimentacao;

import java.time.LocalDate;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AlimentacaoRepository extends JpaRepository<Alimentacao, Long> {
    boolean existsByAnimalIdAndDataBefore(Long animalId, LocalDate data);
    boolean existsByAnimalIdAndDataAfter(Long animalId, LocalDate data);
}
