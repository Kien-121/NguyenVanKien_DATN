package vn.edu.ntu.digital_library.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ntu.digital_library.entity.ReadingSession;

public interface SessionRepository extends JpaRepository<ReadingSession, Long> {
    void deleteByDocumentId(Long documentId);
}