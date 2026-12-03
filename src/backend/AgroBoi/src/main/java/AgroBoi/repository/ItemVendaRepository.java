package AgroBoi.repository;

import AgroBoi.domain.entity.Itemvenda;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ItemVendaRepository extends JpaRepository<Itemvenda, Long> {
    List<Itemvenda> findByVendaId(Long vendaId);
    List<Itemvenda> findByVendaDataBetween(LocalDate inicio, LocalDate fim);
}
