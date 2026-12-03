package AgroBoi.repository;

import AgroBoi.domain.entity.RegistroSanitario;

import java.time.LocalDate;

import org.springframework.data.jpa.repository.JpaRepository;

public interface RegistroSanitarioRepository extends JpaRepository<RegistroSanitario, Long> {
    long countByProximaAplicacaoBefore(LocalDate data);
    long countByProximaAplicacaoBetween(LocalDate inicio, LocalDate fim);
    boolean existsByAnimalIdAndDataAplicacaoBefore(Long animalId, LocalDate data);
    boolean existsByAnimalIdAndDataAplicacaoAfter(Long animalId, LocalDate data);
}
