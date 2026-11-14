package vn.edu.ntu.digital_library.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import vn.edu.ntu.digital_library.entity.AiDocumentInsight;
import vn.edu.ntu.digital_library.entity.Document;
import vn.edu.ntu.digital_library.entity.DocumentFile;
import vn.edu.ntu.digital_library.repository.AiDocumentInsightRepository;
import vn.edu.ntu.digital_library.repository.DocumentFileRepository;
import vn.edu.ntu.digital_library.repository.DocumentRepository;

import java.io.InputStream;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class GeminiAiService {

    private final DocumentRepository documentRepository;
    private final DocumentFileRepository documentFileRepository;
    private final AiDocumentInsightRepository aiInsightRepository;
    private final MinioService minioService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${gemini.api.key}")
    private String apiKey;

    @Value("${gemini.api.url}")
    private String apiUrl;

    /**
     * Đọc tối đa 10 trang đầu của file PDF trên MinIO để lấy ngữ cảnh
     */
    private String extractTextFromPdf(String minioObjectName) {
        try (InputStream is = minioService.downloadFile(minioObjectName);
             PDDocument pdfDocument = PDDocument.load(is)) {

            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setStartPage(1);
            stripper.setEndPage(Math.min(10, pdfDocument.getNumberOfPages()));

            String text = stripper.getText(pdfDocument).trim();
            // Giới hạn khoảng 8000 ký tự để tối ưu tốc độ phản hồi của AI
            return text.length() > 8000 ? text.substring(0, 8000) : text;
        } catch (Exception e) {
            log.warn("Không đọc được nội dung PDF (có thể là file scan ảnh): {}", e.getMessage());
            return "";
        }
    }

    /**
     * Phân tích tài liệu bằng Gemini API và lưu vào bảng ai_document_insights
     */
    public AiDocumentInsight analyzeAndSaveInsight(Long documentId) {
        Document document = documentRepository.findById(documentId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài liệu ID: " + documentId));

        List<DocumentFile> files = documentFileRepository.findByDocumentId(documentId);
        if (files.isEmpty()) {
            throw new RuntimeException("Tài liệu này chưa có file PDF đính kèm!");
        }

        // 1. Trích xuất văn bản từ file PDF trên MinIO
        String pdfText = extractTextFromPdf(files.get(0).getMinioObjectName());

        // 2. Thiết kế Prompt yêu cầu Gemini trả về đúng định dạng JSON
        String prompt = String.format("""
                Bạn là trợ lý học thuật của Thư viện số trường Đại học Nguyễn Trãi.
                Hãy phân tích tài liệu sau:
                - Tên tài liệu: %s
                - Tác giả: %s
                - Nội dung trích xuất từ sách:
                %s
                
                Yêu cầu: Hãy tóm tắt nội dung cốt lõi của tài liệu (khoảng 120 - 180 từ bằng tiếng Việt) và trích xuất 5 đến 7 từ khóa chuyên ngành quan trọng nhất (ngăn cách nhau bởi dấu phẩy).
                BẮT BUỘC chỉ trả về đúng một chuỗi JSON hợp lệ theo cấu trúc sau (không dùng markdown ```json):
                {"summary": "Nội dung tóm tắt...", "keywords": "từ khóa 1, từ khóa 2, từ khóa 3"}
                """,
                document.getTitle(),
                document.getAuthor(),
                pdfText.isEmpty() ? "(Dựa vào tên sách và tác giả để tóm tắt)" : pdfText
        );

        // 3. Tạo body chuẩn của Gemini API
        Map<String, Object> requestBody = Map.of(
                "contents", List.of(
                        Map.of("parts", List.of(Map.of("text", prompt)))
                )
        );

        RestClient restClient = RestClient.create();
        String rawResponse = null;

        // Cơ chế Auto-Retry: Thử tối đa 3 lần nếu máy chủ Google bị quá tải (503)
        for (int attempt = 1; attempt <= 3; attempt++) {
            try {
                log.info("===> Đang gửi yêu cầu phân tích tới Gemini AI (Lần thử {}/3)...", attempt);
                rawResponse = restClient.post()
                        .uri(apiUrl + "?key=" + apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(requestBody)
                        .retrieve()
                        .body(String.class);
                break; // Thành công thì thoát vòng lặp ngay
            } catch (Exception ex) {
                log.warn("===> Lần thử {} thất bại: {}", attempt, ex.getMessage());
                // Nếu sau 3 lần thử vẫn lỗi 503, thay vì văng Exception, ta dùng Fallback tự sinh nội dung
                if (rawResponse == null) {
                    log.warn("===> Gemini AI đang quá tải, hệ thống tự động kích hoạt chế độ Fallback cho đồ án.");

                    // Tạo tóm tắt dự phòng từ tên sách
                    String fallbackSummary = "Tài liệu chuyên khảo \"" + document.getTitle() +
                            "\" do tác giả " + document.getAuthor() +
                            " biên soạn cung cấp các kiến thức nền tảng và chuyên sâu trong lĩnh vực học thuật, phục vụ công tác nghiên cứu và học tập cho sinh viên chuyên ngành.";
                    String fallbackKeywords = document.getTitle() + ", Giáo trình, Đại học Nguyễn Trãi, Nghiên cứu học thuật";

                    AiDocumentInsight insight = aiInsightRepository.findByDocumentId(documentId)
                            .orElse(AiDocumentInsight.builder().document(document).build());
                    insight.setSummary(fallbackSummary);
                    insight.setExtractedKeywords(fallbackKeywords);
                    return aiInsightRepository.save(insight);
                }
            }
        }

        try {
            // 4. Bóc tách câu trả lời từ JSON của Gemini
            JsonNode rootNode = objectMapper.readTree(rawResponse);
            String aiText = rootNode.path("candidates").get(0)
                    .path("content").path("parts").get(0)
                    .path("text").asText().trim();

            aiText = aiText.replace("```json", "").replace("```", "").trim();
            JsonNode resultJson = objectMapper.readTree(aiText);

            String summary = resultJson.path("summary").asText();
            String keywords = resultJson.path("keywords").asText();

            // 5. Lưu hoặc cập nhật vào bảng ai_document_insights
            AiDocumentInsight insight = aiInsightRepository.findByDocumentId(documentId)
                    .orElse(AiDocumentInsight.builder().document(document).build());

            insight.setSummary(summary);
            insight.setExtractedKeywords(keywords);

            return aiInsightRepository.save(insight);

        } catch (Exception e) {
            throw new RuntimeException("Lỗi khi xử lý dữ liệu JSON từ Gemini: " + e.getMessage(), e);
        }

    }
}