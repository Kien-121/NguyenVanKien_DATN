package vn.edu.ntu.digital_library.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ntu.digital_library.entity.BorrowRecord;
import java.util.List;

public interface BorrowRecordRepository extends JpaRepository<BorrowRecord, Long> {
    List<BorrowRecord> findAllByOrderByBorrowDateDesc();
    List<BorrowRecord> findByUserIdOrderByBorrowDateDesc(Long userId);
    long countByStatus(String status);
    void deleteByDocumentId(Long documentId);
}