package vn.edu.ntu.digital_library.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.HttpHeaders;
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
import vn.edu.ntu.digital_library.repository.BorrowRecordRepository;
import vn.edu.ntu.digital_library.repository.SessionRepository;


import java.io.InputStream;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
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
    private final SessionRepository sessionRepository;
    private final BorrowRecordRepository borrowRecordRepository;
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
            @RequestParam(value = "accessType", defaultValue = "DRM_RESTRICTED") String accessType,
            @RequestParam(value = "licenseType", defaultValue = "Bản quyền nội bộ NTU") String licenseType,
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
                .accessType(accessType)
                .licenseType(licenseType)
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

    // 6. API Tìm kiếm và lọc sách theo chuyên ngành & quyền truy cập (DRM / Mở)
    @GetMapping("/search")
    public List<Document> searchDocuments(
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "categoryId", required = false) Integer categoryId,
            @RequestParam(value = "accessType", required = false) String accessType
    ) {
        if ((keyword == null || keyword.trim().isEmpty())
                && categoryId == null
                && (accessType == null || accessType.trim().isEmpty())) {
            return documentRepository.findAll();
        }
        return documentRepository.searchDocuments(
                (keyword != null && !keyword.trim().isEmpty()) ? keyword.trim() : null,
                categoryId,
                (accessType != null && !accessType.trim().isEmpty()) ? accessType.trim() : null
        );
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

    // 8. API Xóa tài liệu (Xóa đồng thời dữ liệu liên quan trên MinIO và MySQL)
    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<?> deleteDocument(@PathVariable Long id) {
        if (!documentRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }

        // 1. Xóa các phiên đọc (reading_sessions) đang tham chiếu tới tài liệu này
        var sessions = sessionRepository.findAll().stream()
                .filter(s -> s.getDocument() != null && id.equals(s.getDocument().getId()))
                .toList();
        sessionRepository.deleteAll(sessions);

        // 2. Xóa các phiếu mượn (borrow_records) nếu có tham chiếu tới tài liệu này
        var loans = borrowRecordRepository.findAll().stream()
                .filter(l -> l.getDocument() != null && id.equals(l.getDocument().getId()))
                .toList();
        borrowRecordRepository.deleteAll(loans);

        // 3. Xóa tệp PDF trên MinIO và bảng document_files (bỏ qua nếu file không còn trên MinIO)
        List<DocumentFile> files = documentFileRepository.findByDocumentId(id);
        for (DocumentFile f : files) {
            try {
                minioService.deleteFile(f.getMinioObjectName());
            } catch (Exception ignored) {
            }
            documentFileRepository.delete(f);
        }

        // 4. Xóa bản tóm tắt AI nếu có
        aiInsightRepository.findByDocumentId(id).ifPresent(aiInsightRepository::delete);

        // Đẩy các lệnh xóa bảng con xuống MySQL trước khi xóa bản ghi cha
        documentRepository.flush();
        documentRepository.deleteById(id);

        return ResponseEntity.ok(Map.of("message", "Đã xóa tài liệu ID " + id + " thành công!"));
    }

    // 9. API Hỏi - Đáp trực tiếp với nội dung tài liệu PDF bằng Gemini AI
    @PostMapping("/{id}/ask-ai")
    public ResponseEntity<?> askAiAboutDocument(
            @PathVariable Long id,
            @RequestBody Map<String, String> payload
    ) {
        String question = payload.get("question");
        if (question == null || question.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng nhập câu hỏi!"));
        }

        String answer = geminiAiService.askQuestionOnDocument(id, question.trim());

        Map<String, Object> response = new HashMap<>();
        response.put("documentId", id);
        response.put("question", question);
        response.put("answer", answer);
        return ResponseEntity.ok(response);
    }

    // 10. API Tải xuống PDF trực tiếp (Chỉ áp dụng cho Tài liệu Mở - OPEN_ACCESS)
    @GetMapping("/{id}/download")
    public ResponseEntity<?> downloadOpenDocument(@PathVariable Long id) {
        Document doc = documentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài liệu ID: " + id));

        if (!"OPEN_ACCESS".equalsIgnoreCase(doc.getAccessType())) {
            return ResponseEntity.status(403).body(
                    Map.of("message", "Tài liệu này thuộc diện bản quyền DRM, không được phép tải xuống!")
            );
        }

        List<DocumentFile> files = documentFileRepository.findByDocumentId(id);
        if (files.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        DocumentFile docFile = files.get(0);
        InputStream is = minioService.downloadFile(docFile.getMinioObjectName());
        String encodedFileName = URLEncoder.encode(docFile.getFileName(), StandardCharsets.UTF_8)
                .replace("+", "%20");

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename*=UTF-8''" + encodedFileName)
                .contentType(MediaType.APPLICATION_PDF)
                .body(new InputStreamResource(is));
    }
    // 11. API Thủ thư AI tư vấn & tìm kiếm tài liệu toàn thư viện
    @PostMapping("/library-chat")
    public ResponseEntity<?> chatWithLibrary(@RequestBody Map<String, String> payload) {
        String message = payload.get("message");
        if (message == null || message.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng nhập nội dung cần hỏi!"));
        }
        return ResponseEntity.ok(geminiAiService.chatWithLibraryAssistant(message.trim()));
    }

}