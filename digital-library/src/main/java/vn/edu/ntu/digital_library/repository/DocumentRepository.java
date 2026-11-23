package vn.edu.ntu.digital_library.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.ntu.digital_library.entity.Document;
import java.util.List;

public interface DocumentRepository extends JpaRepository<Document, Long> {

    List<Document> findByCategoryId(Integer categoryId);

    // Tìm kiếm kết hợp: Từ khóa (Tên sách hoặc Tác giả) + Lọc theo Chuyên ngành
    @Query("SELECT d FROM Document d WHERE " +
            "(:categoryId IS NULL OR d.category.id = :categoryId) AND " +
            "(:keyword IS NULL OR :keyword = '' OR " +
            "LOWER(d.title) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
            "LOWER(d.author) LIKE LOWER(CONCAT('%', :keyword, '%'))) " +
            "ORDER BY d.createdAt DESC")
    List<Document> searchDocuments(
            @Param("keyword") String keyword,
            @Param("categoryId") Integer categoryId
    );

    // Lấy Top 5 tài liệu đọc nhiều nhất cho trang chủ / Dashboard
    List<Document> findTop5ByOrderByViewCountDesc();
    @Query("SELECT d FROM Document d WHERE " +
            "(:categoryId IS NULL OR d.category.id = :categoryId) AND " +
            "(:accessType IS NULL OR :accessType = '' OR d.accessType = :accessType) AND " +
            "(:keyword IS NULL OR :keyword = '' OR " +
            "LOWER(d.title) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
            "LOWER(d.author) LIKE LOWER(CONCAT('%', :keyword, '%'))) " +
            "ORDER BY d.createdAt DESC")
    List<Document> searchDocuments(
            @Param("keyword") String keyword,
            @Param("categoryId") Integer categoryId,
            @Param("accessType") String accessType
    );
}