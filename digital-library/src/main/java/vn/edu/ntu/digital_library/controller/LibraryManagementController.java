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

import java.time.Duration;
import java.time.LocalDate;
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

    // 2. Lập phiếu mượn tài liệu trực tiếp tại quầy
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

        String errorMsg = validateBorrowEligibility(user, documentId);
        if (errorMsg != null) {
            return ResponseEntity.badRequest().body(Map.of("message", errorMsg));
        }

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

        var categoryStats = categories.stream().map(cat -> {
            long count = docs.stream()
                    .filter(d -> d.getCategory() != null && Objects.equals(d.getCategory().getId(), cat.getId()))
                    .count();
            var item = new HashMap<String, Object>();
            item.put("categoryName", cat.getName());
            item.put("documentCount", count);
            return item;
        }).toList();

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

    // 5. Sinh viên / Giảng viên gửi yêu cầu mượn sách theo ngày tự chọn (Trạng thái: PENDING)
    @PostMapping("/loans/request")
    public ResponseEntity<?> requestLoan(@RequestBody Map<String, Object> payload) {
        Long userId = Long.valueOf(payload.get("userId").toString());
        Long documentId = Long.valueOf(payload.get("documentId").toString());
        String note = payload.get("note") != null ? payload.get("note").toString().trim() : "";

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài khoản độc giả!"));
        Document doc = documentRepository.findById(documentId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài liệu!"));

        String errorMsg = validateBorrowEligibility(user, documentId);
        if (errorMsg != null) {
            return ResponseEntity.badRequest().body(Map.of("message", errorMsg));
        }

        LocalDateTime startDateTime;
        LocalDateTime dueDateTime;

        if (payload.get("borrowDate") != null && payload.get("dueDate") != null) {
            LocalDate start = LocalDate.parse(payload.get("borrowDate").toString());
            LocalDate end = LocalDate.parse(payload.get("dueDate").toString());

            if (!end.isAfter(start)) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message", "Ngày hẹn trả phải sau ngày bắt đầu mượn ít nhất 1 ngày!"));
            }
            startDateTime = start.atStartOfDay();
            dueDateTime = end.atTime(23, 59, 59);
        } else {
            int days = payload.get("days") != null ? Integer.parseInt(payload.get("days").toString()) : 14;
            startDateTime = LocalDateTime.now();
            dueDateTime = LocalDateTime.now().plusDays(days);
        }

        long totalDays = Duration.between(
                startDateTime.toLocalDate().atStartOfDay(),
                dueDateTime.toLocalDate().atStartOfDay()
        ).toDays();

        BorrowRecord record = BorrowRecord.builder()
                .user(user)
                .document(doc)
                .borrowDate(startDateTime)
                .dueDate(dueDateTime)
                .status("PENDING")
                .note(note.isEmpty() ? "Độc giả đăng ký mượn trực tuyến (" + totalDays + " ngày)" : note)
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

        if (record.getDueDate() == null || !record.getDueDate().isAfter(LocalDateTime.now())) {
            long days = (record.getBorrowDate() != null && record.getDueDate() != null)
                    ? Duration.between(record.getBorrowDate(), record.getDueDate()).toDays()
                    : 14;
            if (days <= 0) days = 14;
            record.setBorrowDate(LocalDateTime.now());
            record.setDueDate(LocalDateTime.now().plusDays(days));
        }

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

    // 9. Thủ thư từ chối yêu cầu mượn kèm lý do (PENDING -> REJECTED)
    @PutMapping("/loans/{id}/reject")
    public ResponseEntity<?> rejectLoan(@PathVariable Long id,
                                        @RequestBody(required = false) Map<String, String> payload) {
        BorrowRecord record = borrowRecordRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy phiếu mượn ID: " + id));

        if (!"PENDING".equals(record.getStatus())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Chỉ có thể từ chối các phiếu đang ở trạng thái chờ duyệt!"));
        }

        String reason = (payload != null && payload.get("reason") != null && !payload.get("reason").trim().isEmpty())
                ? payload.get("reason").trim()
                : "Không đáp ứng điều kiện mượn theo quy định của thư viện";

        String oldNote = record.getNote();
        String updatedNote = (oldNote != null && !oldNote.isEmpty())
                ? "Từ chối: " + reason + " | Ghi chú ĐG: " + oldNote
                : "Từ chối: " + reason;

        record.setStatus("REJECTED");
        record.setNote(updatedNote);
        return ResponseEntity.ok(borrowRecordRepository.save(record));
    }

    // Hàm dùng chung kiểm tra điều kiện & hạn mức mượn sách của độc giả
    private String validateBorrowEligibility(User user, Long documentId) {
        if ("LOCKED".equalsIgnoreCase(user.getStatus())) {
            return "Tài khoản độc giả hiện đang bị khóa, không thể mượn tài liệu!";
        }

        List<BorrowRecord> userRecords = borrowRecordRepository.findByUserIdOrderByBorrowDateDesc(user.getId());
        LocalDateTime now = LocalDateTime.now();

        // 1. Cập nhật trạng thái quá hạn mới nhất của độc giả trước khi kiểm tra
        for (BorrowRecord r : userRecords) {
            if ("BORROWED".equals(r.getStatus()) && r.getDueDate() != null && r.getDueDate().isBefore(now)) {
                r.setStatus("OVERDUE");
                borrowRecordRepository.save(r);
            }
        }

        // 2. Chặn mượn nếu đang giữ tài liệu quá hạn
        long overdueCount = userRecords.stream()
                .filter(r -> "OVERDUE".equals(r.getStatus()))
                .count();
        if (overdueCount > 0) {
            return "Độc giả đang có " + overdueCount + " tài liệu quá hạn chưa hoàn trả. Vui lòng trả sách quá hạn trước khi mượn thêm!";
        }

        // 3. Chặn mượn trùng cuốn đang chờ duyệt hoặc đang mượn
        List<String> activeStatuses = List.of("PENDING", "BORROWED", "OVERDUE", "RETURN_REQUESTED");
        boolean alreadyActive = userRecords.stream()
                .anyMatch(r -> r.getDocument() != null
                        && Objects.equals(r.getDocument().getId(), documentId)
                        && activeStatuses.contains(r.getStatus()));
        if (alreadyActive) {
            return "Độc giả đã gửi yêu cầu hoặc đang mượn tài liệu này rồi!";
        }

        // 4. Kiểm tra hạn mức số lượng mượn tối đa cùng lúc (Sinh viên: 3 cuốn, Giảng viên: 5 cuốn)
        int maxQuota = "LECTURER".equalsIgnoreCase(user.getRole()) ? 5 : 3;
        long currentActiveCount = userRecords.stream()
                .filter(r -> activeStatuses.contains(r.getStatus()))
                .count();

        if (currentActiveCount >= maxQuota) {
            return "Đã đạt giới hạn mượn tối đa (" + currentActiveCount + "/" + maxQuota
                    + " tài liệu cùng lúc). Vui lòng hoàn trả bớt tài liệu trước khi mượn thêm!";
        }

        return null;
    }
}