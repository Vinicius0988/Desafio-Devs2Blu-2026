package AgroBoi.repository;

import AgroBoi.domain.entity.Animal;
import AgroBoi.domain.enums.Sexo;
import AgroBoi.domain.enums.StatusAnimal;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AnimalRepository extends JpaRepository<Animal, Long> {
    Optional<Animal> findByIdentificacaoIgnoreCase(String identificacao);
    long countBySituacao(StatusAnimal situacao);
    long countBySituacaoAndSexo(StatusAnimal situacao, Sexo sexo);
    long countByDataNascimentoBetween(LocalDate inicio, LocalDate fim);
    List<Animal> findBySituacao(StatusAnimal situacao);
    /** Pesquisa (RF15) por identificação, nome ou nome da raça, sem diferenciar maiúsculas. */
    @Query("select a from Animal a left join a.raca r where lower(a.identificacao) like lower(concat('%', :busca, '%')) or lower(coalesce(a.nome, '')) like lower(concat('%', :busca, '%')) or lower(coalesce(r.nome, '')) like lower(concat('%', :busca, '%')) order by a.identificacao")
    List<Animal> pesquisar(@Param("busca") String busca);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Animal a where a.id = :id")
    Optional<Animal> buscarComBloqueio(@Param("id") Long id);
}
