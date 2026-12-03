package AgroBoi.repository;

import AgroBoi.domain.entity.Movimentacao;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface MovimentacaoRepository extends JpaRepository<Movimentacao, Long> {
    List<Movimentacao> findByAnimalIdOrderByDataAscIdAsc(Long animalId);
    List<Movimentacao> findTop10ByOrderByDataDescIdDesc();
}
