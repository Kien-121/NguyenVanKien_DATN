package vn.edu.ntu.digital_library.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import java.time.LocalDateTime;

@Entity
@Table(name = "documents")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Document {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    private String author;

    @Column(length = 150)
    private String publisher;

    @Column(name = "publish_year")
    private Integer publishYear;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "category_id")
    @com.fasterxml.jackson.annotation.JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private Category category;

    @Column(name = "thumbnail_url")
    private String thumbnailUrl;

    @Builder.Default
    @Column(name = "view_count")
    private Integer viewCount = 0;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    // Phân loại quyền truy cập: "DRM_RESTRICTED" (Bản quyền DRM) hoặc "OPEN_ACCESS" (Tài liệu mở)
    @Column(name = "access_type", length = 30)
    @Builder.Default
    private String accessType = "DRM_RESTRICTED";

    // Giấy phép sử dụng (VD: "Bản quyền NTU", "CC BY 4.0 (Tài liệu mở)", "Public Domain")
    @Column(name = "license_type", length = 100)
    @Builder.Default
    private String licenseType = "Bản quyền nội bộ NTU";
}