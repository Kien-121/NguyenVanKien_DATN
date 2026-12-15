package vn.edu.ntu.digital_library.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.edu.ntu.digital_library.entity.BorrowRecord;
import vn.edu.ntu.digital_library.entity.Category;
import vn.edu.ntu.digital_library.entity.Document;
import vn.edu.ntu.digital_library.entity.User;
import vn.edu.ntu.digital_library.repository.AiDocumentInsightRepository;
import vn.edu.ntu.digital_library.repository.BorrowRecordRepository;
import vn.edu.ntu.digital_library.repository.CategoryRepository;
import vn.edu.ntu.digital_library.repository.DocumentRepository;
import vn.edu.ntu.digital_library.repository.UserRepository;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/management")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class LibraryManagementController {

    private final BorrowRecordRepository borrowRecordRepository;
    private final DocumentRepository documentRepository;
    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final AiDocumentInsightRepository aiInsightRepository;

    // 1. Lấy danh sách toàn bộ phiếu mượn trả (Tự động cập nhật trạng thái quá hạn)
    @GetMapping("/loans")
    public List<BorrowRecord> getAllLoans() {
        List<BorrowRecord> records = borrowRecordRepository.findAllByOrderByBorrowDateDesc();
        LocalDateTime now = LocalDateTime.now();
        for (BorrowRecord r : records) {
            if ("BORROWED".equals(r.getStatus()) && r.getDueDate() != null && r.getDueDate().isBefore(now)) {
                r.setStatus("OVERDUE");
                borrowRecordRepository.save(r);
            }
        }
        return records;
    }

    // 2. Lập phiếu mượn tài liệu mới
    @PostMapping("/loans")
    public ResponseEntity<?> createLoan(@RequestBody Map<String, Object> payload) {
        if (payload.get("userCode") == null || payload.get("documentId") == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng nhập đầy đủ mã độc giả và tài liệu!"));
        }

        String userCode = payload.get("userCode").toString().trim().toUpperCase();
        Long documentId = Long.valueOf(payload.get("documentId").toString());
        int days = payload.get("days") != null ? Integer.parseInt(payload.get("days").toString()) : 14;
        String note = payload.get("note") != null ? payload.get("note").toString().trim() : "";

        User user = userRepository.findByUserCode(userCode)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy độc giả có mã: " + userCode));
        Document doc = documentRepository.findById(documentId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài liệu ID: " + documentId));

        BorrowRecord record = BorrowRecord.builder()
                .user(user)
                .document(doc)
                .borrowDate(LocalDateTime.now())
                .dueDate(LocalDateTime.now().plusDays(days))
                .status("BORROWED")
                .note(note)
                .build();

        return ResponseEntity.ok(borrowRecordRepository.save(record));
    }

    // 3. Xác nhận hoàn trả tài liệu
    @PutMapping("/loans/{id}/return")
    public ResponseEntity<?> returnDocument(@PathVariable Long id) {
        BorrowRecord record = borrowRecordRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy phiếu mượn ID: " + id));
        record.setStatus("RETURNED");
        record.setReturnDate(LocalDateTime.now());
        return ResponseEntity.ok(borrowRecordRepository.save(record));
    }

    // 4. Thống kê tổng hợp toàn thư viện
    @GetMapping("/stats")
    public ResponseEntity<?> getLibraryStatistics() {
        List<Document> docs = documentRepository.findAll();
        List<Category> categories = categoryRepository.findAll();
        List<BorrowRecord> loans = getAllLoans();

        long totalViews = docs.stream()
                .mapToLong(d -> d.getViewCount() != null ? d.getViewCount() : 0)
                .sum();
        long openAccessCount = docs.stream()
                .filter(d -> "OPEN_ACCESS".equalsIgnoreCase(d.getAccessType()))
                .count();
        long drmCount = docs.size() - openAccessCount;

        // Thống kê số lượng tài liệu theo từng chuyên ngành
        // Thống kê số lượng tài liệu theo từng chuyên ngành
        var categoryStats = categories.stream().map(cat -> {
            long count = docs.stream()
                    .filter(d -> d.getCategory() != null && Objects.equals(d.getCategory().getId(), cat.getId()))
                    .count();
            var item = new HashMap<String, Object>();
            item.put("categoryName", cat.getName());
            item.put("documentCount", count);
            return item;
        }).toList();

        // Top 5 tài liệu có lượt đọc cao nhất
        List<Document> topDocuments = docs.stream()
                .sorted((a, b) -> Integer.compare(
                        b.getViewCount() != null ? b.getViewCount() : 0,
                        a.getViewCount() != null ? a.getViewCount() : 0))
                .limit(5)
                .collect(Collectors.toList());

        Map<String, Object> stats = new HashMap<>();
        stats.put("totalDocuments", docs.size());
        stats.put("totalCategories", categories.size());
        stats.put("totalUsers", userRepository.count());
        stats.put("totalViews", totalViews);
        stats.put("aiAnalyzedCount", aiInsightRepository.count());
        stats.put("openAccessCount", openAccessCount);
        stats.put("drmCount", drmCount);
        stats.put("activeLoans", loans.stream().filter(l -> "BORROWED".equals(l.getStatus())).count());
        stats.put("overdueLoans", loans.stream().filter(l -> "OVERDUE".equals(l.getStatus())).count());
        stats.put("returnedLoans", loans.stream().filter(l -> "RETURNED".equals(l.getStatus())).count());
        stats.put("categoryStats", categoryStats);
        stats.put("topDocuments", topDocuments);

        return ResponseEntity.ok(stats);
    }
    // 5. Sinh viên / Giảng viên gửi yêu cầu mượn sách (Trạng thái: PENDING)
    @PostMapping("/loans/request")
    public ResponseEntity<?> requestLoan(@RequestBody Map<String, Object> payload) {
        Long userId = Long.valueOf(payload.get("userId").toString());
        Long documentId = Long.valueOf(payload.get("documentId").toString());
        int days = payload.get("days") != null ? Integer.parseInt(payload.get("days").toString()) : 14;
        String note = payload.get("note") != null ? payload.get("note").toString().trim() : "";

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài khoản độc giả!"));
        Document doc = documentRepository.findById(documentId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài liệu!"));

        // Kiểm tra xem độc giả đã có phiếu đang chờ duyệt hoặc đang mượn cuốn này chưa
        boolean alreadyActive = borrowRecordRepository.findByUserIdOrderByBorrowDateDesc(userId).stream()
                .anyMatch(r -> Objects.equals(r.getDocument().getId(), documentId)
                        && List.of("PENDING", "BORROWED", "OVERDUE", "RETURN_REQUESTED").contains(r.getStatus()));

        if (alreadyActive) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Bạn đã gửi yêu cầu hoặc đang mượn tài liệu này rồi!"));
        }

        BorrowRecord record = BorrowRecord.builder()
                .user(user)
                .document(doc)
                .borrowDate(LocalDateTime.now())
                .dueDate(LocalDateTime.now().plusDays(days))
                .status("PENDING")
                .note(note.isEmpty() ? "Sinh viên đăng ký mượn trực tuyến (" + days + " ngày)" : note)
                .build();

        return ResponseEntity.ok(borrowRecordRepository.save(record));
    }

    // 6. Lấy danh sách phiếu mượn của riêng 1 độc giả
    @GetMapping("/loans/user/{userId}")
    public List<BorrowRecord> getLoansByUser(@PathVariable Long userId) {
        return borrowRecordRepository.findByUserIdOrderByBorrowDateDesc(userId);
    }

    // 7. Thủ thư duyệt yêu cầu mượn của sinh viên (PENDING -> BORROWED)
    @PutMapping("/loans/{id}/approve")
    public ResponseEntity<?> approveLoan(@PathVariable Long id) {
        BorrowRecord record = borrowRecordRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy phiếu mượn ID: " + id));
        long days = java.time.Duration.between(record.getBorrowDate(), record.getDueDate()).toDays();
        if (days <= 0) days = 14;

        record.setBorrowDate(LocalDateTime.now());
        record.setDueDate(LocalDateTime.now().plusDays(days));
        record.setStatus("BORROWED");
        return ResponseEntity.ok(borrowRecordRepository.save(record));
    }

    // 8. Sinh viên gửi yêu cầu trả sách (BORROWED / OVERDUE -> RETURN_REQUESTED)
    @PutMapping("/loans/{id}/request-return")
    public ResponseEntity<?> requestReturnDocument(@PathVariable Long id) {
        BorrowRecord record = borrowRecordRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy phiếu mượn ID: " + id));
        record.setStatus("RETURN_REQUESTED");
        return ResponseEntity.ok(borrowRecordRepository.save(record));
    }
}