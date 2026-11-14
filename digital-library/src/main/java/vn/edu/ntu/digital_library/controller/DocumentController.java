package vn.edu.ntu.digital_library.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.edu.ntu.digital_library.entity.*;
import vn.edu.ntu.digital_library.repository.AiDocumentInsightRepository;
import vn.edu.ntu.digital_library.repository.CategoryRepository;
import vn.edu.ntu.digital_library.repository.DocumentFileRepository;
import vn.edu.ntu.digital_library.repository.DocumentRepository;
import vn.edu.ntu.digital_library.service.GeminiAiService;
import vn.edu.ntu.digital_library.service.MinioService;
import vn.edu.ntu.digital_library.service.ReadingSessionService;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/documents")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class DocumentController {

    private final DocumentRepository documentRepository;
    private final DocumentFileRepository documentFileRepository;
    private final CategoryRepository categoryRepository;
    private final AiDocumentInsightRepository aiInsightRepository;
    private final MinioService minioService;
    private final GeminiAiService geminiAiService;
    private final ReadingSessionService readingSessionService;

    // 1. Lấy danh sách toàn bộ tài liệu
    @GetMapping
    public List<Document> getAllDocuments() {
        return documentRepository.findAll();
    }

    // 2. Upload tài liệu mới lên MinIO + Lưu MySQL
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public ResponseEntity<?> uploadDocument(
            @RequestParam("title") String title,
            @RequestParam("author") String author,
            @RequestParam(value = "publisher", required = false) String publisher,
            @RequestParam(value = "publishYear", required = false) Integer publishYear,
            @RequestParam("categoryId") Integer categoryId,
            @RequestParam("file") MultipartFile file
    ) {
        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy chuyên ngành có ID: " + categoryId));

        String minioObjectName = minioService.uploadFile(file, "pdfs");

        Document document = Document.builder()
                .title(title)
                .author(author)
                .publisher(publisher)
                .publishYear(publishYear)
                .category(category)
                .viewCount(0)
                .build();
        Document savedDoc = documentRepository.save(document);

        DocumentFile docFile = DocumentFile.builder()
                .document(savedDoc)
                .fileName(file.getOriginalFilename())
                .minioObjectName(minioObjectName)
                .fileFormat("PDF")
                .fileSize(file.getSize())
                .build();
        documentFileRepository.save(docFile);

        String readUrl = minioService.getPresignedUrl(minioObjectName, 15);

        Map<String, Object> response = new HashMap<>();
        response.put("message", "Upload tài liệu thành công!");
        response.put("documentId", savedDoc.getId());
        response.put("minioObjectName", minioObjectName);
        response.put("presignedReadUrl", readUrl);

        return ResponseEntity.ok(response);
    }

    // 3. API Kích hoạt Gemini AI đọc file PDF và tự động tóm tắt + trích xuất từ khóa
    @PostMapping("/{id}/analyze-ai")
    public ResponseEntity<?> generateAiInsight(@PathVariable Long id) {
        AiDocumentInsight insight = geminiAiService.analyzeAndSaveInsight(id);

        Map<String, Object> response = new HashMap<>();
        response.put("message", "Phân tích tài liệu bằng Gemini AI thành công!");
        response.put("documentId", id);
        response.put("summary", insight.getSummary());
        response.put("keywords", insight.getExtractedKeywords());
        response.put("generatedAt", insight.getGeneratedAt());

        return ResponseEntity.ok(response);
    }

    // 4. API Xem bản tóm tắt AI đã lưu của tài liệu
    @GetMapping("/{id}/ai-insight")
    public ResponseEntity<?> getAiInsight(@PathVariable Long id) {
        return aiInsightRepository.findByDocumentId(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.badRequest()
                        .body(Map.of("message", "Tài liệu này chưa được phân tích bởi AI.")));
    }

    // 5. API Mở phiên đọc sách trực tuyến (Lưu vào bảng reading_sessions + trả về link 15 phút)
    @PostMapping("/{id}/read-session")
    public ResponseEntity<?> openReadingSession(
            @PathVariable Long id,
            @RequestParam("userId") Long userId
    ) {
        ReadingSession session = readingSessionService.startOrRefreshReadingSession(userId, id);

        Map<String, Object> response = new HashMap<>();
        response.put("sessionId", session.getId());
        response.put("documentTitle", session.getDocument().getTitle());
        response.put("readerName", session.getUser().getFullName());
        response.put("viewCount", session.getDocument().getViewCount());
        response.put("presignedUrl", session.getPresignedUrl());
        response.put("expiresAt", session.getExpiresAt());

        return ResponseEntity.ok(response);
    }
    // 6. API Tìm kiếm và lọc sách theo chuyên ngành
    @GetMapping("/search")
    public List<Document> searchDocuments(
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "categoryId", required = false) Integer categoryId
    ) {
        return documentRepository.searchDocuments(keyword, categoryId);
    }

    // 7. API Xem chi tiết 1 cuốn sách (kèm bản tóm tắt AI nếu có)
    @GetMapping("/{id}")
    public ResponseEntity<?> getDocumentDetail(@PathVariable Long id) {
        Document doc = documentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài liệu ID: " + id));

        AiDocumentInsight insight = aiInsightRepository.findByDocumentId(id).orElse(null);

        Map<String, Object> response = new HashMap<>();
        response.put("document", doc);
        response.put("aiInsight", insight);
        return ResponseEntity.ok(response);
    }

    // 8. API Xóa tài liệu (Xóa đồng thời trên MinIO và MySQL)
    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<?> deleteDocument(@PathVariable Long id) {
        List<DocumentFile> files = documentFileRepository.findByDocumentId(id);
        for (DocumentFile f : files) {
            minioService.deleteFile(f.getMinioObjectName());
            documentFileRepository.delete(f);
        }
        aiInsightRepository.findByDocumentId(id).ifPresent(aiInsightRepository::delete);
        documentRepository.deleteById(id);

        return ResponseEntity.ok(Map.of("message", "Đã xóa tài liệu ID " + id + " thành công!"));
    }
}