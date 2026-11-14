package vn.edu.ntu.digital_library.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ntu.digital_library.entity.Document;
import vn.edu.ntu.digital_library.entity.DocumentFile;
import vn.edu.ntu.digital_library.entity.ReadingSession;
import vn.edu.ntu.digital_library.entity.User;
import vn.edu.ntu.digital_library.repository.DocumentFileRepository;
import vn.edu.ntu.digital_library.repository.DocumentRepository;
import vn.edu.ntu.digital_library.repository.ReadingSessionRepository;
import vn.edu.ntu.digital_library.repository.UserRepository;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ReadingSessionService {

    private final ReadingSessionRepository readingSessionRepository;
    private final DocumentRepository documentRepository;
    private final DocumentFileRepository documentFileRepository;
    private final UserRepository userRepository;
    private final MinioService minioService;

    private static final int EXPIRY_MINUTES = 15; // Link đọc sách tự hủy sau 15 phút

    @Transactional
    public ReadingSession startOrRefreshReadingSession(Long userId, Long documentId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng ID: " + userId));

        Document document = documentRepository.findById(documentId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài liệu ID: " + documentId));

        List<DocumentFile> files = documentFileRepository.findByDocumentId(documentId);
        if (files.isEmpty()) {
            throw new RuntimeException("Tài liệu chưa có file vật lý trên MinIO!");
        }

        // 1. Tạo đường dẫn Presigned URL có hạn 15 phút từ MinIO
        String presignedUrl = minioService.getPresignedUrl(files.get(0).getMinioObjectName(), EXPIRY_MINUTES);
        LocalDateTime expiresAt = LocalDateTime.now().plusMinutes(EXPIRY_MINUTES);

        // 2. Tăng lượt xem tài liệu thêm 1
        document.setViewCount(document.getViewCount() + 1);
        documentRepository.save(document);

        // 3. Kiểm tra nếu đã có phiên đọc thì cập nhật link mới, chưa có thì tạo mới
        ReadingSession session = readingSessionRepository.findByUserIdAndDocumentId(userId, documentId)
                .orElse(ReadingSession.builder()
                        .user(user)
                        .document(document)
                        .build());

        session.setPresignedUrl(presignedUrl);
        session.setExpiresAt(expiresAt);

        return readingSessionRepository.save(session);
    }
}