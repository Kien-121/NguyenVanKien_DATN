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
import java.util.*;
import java.util.stream.Collectors;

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

    // Danh sách đầy đủ các model Gemini trên Google AI Studio để đảm bảo tỉ lệ kết nối thành công cao nhất
    private static final List<String> GEMINI_MODELS = List.of(
            "gemini-3.8-flash",
            "gemini-3.8-flash-lite",
            "gemini-2.5-flash",
            "gemini-2.0-flash",
            "gemini-2.0-flash-lite",
            "gemini-1.5-flash-latest"
    );

    private static final Set<String> VIETNAMESE_STOPWORDS = new HashSet<>(Arrays.asList(
            "là", "gì", "có", "bao", "nhiêu", "những", "các", "của", "trong", "cho", "với",
            "được", "như", "thế", "nào", "tại", "sao", "khi", "này", "đó", "về", "hay",
            "hoặc", "và", "thì", "mà", "ở", "đâu", "ai", "cái", "con", "người", "việt", "nam",
            "hỏi", "biết", "ãy", "hãy", "tôi", "bạn", "mình", "năm", "ngày", "tháng"
    ));

    /**
     * Quét văn bản xuyên suốt file PDF (đọc tối đa 40 trang) và LOẠI BỎ HOÀN TOÀN các dòng Mục lục (có dấu .....)
     */
    private String extractCleanTextFromPdf(String minioObjectName) {
        try (InputStream is = minioService.downloadFile(minioObjectName);
             PDDocument pdfDocument = PDDocument.load(is)) {

            int totalPages = pdfDocument.getNumberOfPages();
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setStartPage(1);
            stripper.setEndPage(Math.min(40, totalPages));

            String rawText = stripper.getText(pdfDocument);
            String[] lines = rawText.split("\\r?\\n");
            StringBuilder cleanLines = new StringBuilder();

            for (String line : lines) {
                String trimmed = line.trim();
                if (trimmed.isEmpty()) continue;

                // 1. Bỏ qua các dòng Mục lục có từ 4 dấu chấm liên tiếp trở lên (VD: "1.1 Tổng quan ........ 4")
                if (trimmed.contains("....") || trimmed.matches(".*\\.{3,}\\s*\\d+$")) {
                    continue;
                }
                // 2. Bỏ qua các dòng chỉ là số trang hoặc tiêu đề MỤC LỤC / DANH MỤC
                if (trimmed.matches("^\\d+$") || trimmed.matches("^\\d+\\s*/\\s*\\d+$")) {
                    continue;
                }
                if (trimmed.equalsIgnoreCase("MỤC LỤC")
                        || trimmed.equalsIgnoreCase("DANH MỤC HÌNH VẼ")
                        || trimmed.equalsIgnoreCase("DANH MỤC BẢNG BIỂU")
                        || trimmed.equalsIgnoreCase("DANH MỤC TỪ VIẾT TẮT")) {
                    continue;
                }

                cleanLines.append(trimmed).append("\n");
            }

            String cleanedText = cleanLines.toString().trim();
            log.info("===> Đã quét {} trang PDF (lọc sạch Mục lục), thu được {} ký tự nội dung thực tế.",
                    Math.min(40, totalPages), cleanedText.length());

            return cleanedText.length() > 18000 ? cleanedText.substring(0, 18000) : cleanedText;
        } catch (Exception e) {
            log.error("===> Không đọc được PDF từ MinIO: {}", e.getMessage());
            return "";
        }
    }

    /**
     * Bộ tổng hợp nội dung cốt lõi thông minh khi quét toàn bộ văn bản PDF
     * (Chỉ lấy các câu văn hoàn chỉnh có vị ngữ, tuyệt đối không lấy đầu mục rời rạc hay thông tin cá nhân)
     */
    private Map<String, String> synthesizePdfContentLocally(String cleanPdfText, Document doc) {
        if (cleanPdfText == null || cleanPdfText.isBlank()) {
            return Map.of(
                    "summary", "Tài liệu \"" + doc.getTitle() + "\" (Tác giả: " + doc.getAuthor() + ") hiện là bản quét hình ảnh chưa có lớp văn bản số hóa.",
                    "keywords", doc.getTitle() + ", " + doc.getAuthor() + ", Tài liệu số NTU"
            );
        }

        // Loại bỏ phần Quốc hiệu và các dòng kê khai thông tin hành chính cá nhân
        String textBody = cleanPdfText
                .replaceAll("(?i)TRƯỜNG ĐẠI HỌC NGUYỄN TRÃI.*", "")
                .replaceAll("(?i)CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM.*", "")
                .replaceAll("(?i)CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM.*", "")
                .replaceAll("(?i)Độc lập\\s*-\\s*Tự do\\s*-\\s*Hạnh phúc.*", "")
                .replaceAll("(?i)(Họ và tên|Ngày sinh|Giới tính|Số điện thoại|Email|Mã SV|Lớp|Khóa|Đơn vị công tác)\\s*:[^\\n]*", "")
                .replaceAll("\\.{3,}", " ");

        // Gom các dòng thành văn bản liền mạch và tách theo câu kết thúc bằng dấu chấm
        String normalized = textBody.replaceAll("\\r?\\n+", " ").replaceAll("\\s{2,}", " ").trim();
        String[] rawSentences = normalized.split("(?<=[.!?])\\s+");

        // Chọn lọc những câu văn thực sự mang hàm lượng kiến thức/mục tiêu/công nghệ (có độ dài >= 60 ký tự và không chứa số mục lục)
        List<String> coreSentences = new ArrayList<>();
        List<String> priorityTerms = List.of(
                "đề tài", "mục tiêu", "hệ thống", "xây dựng", "nghiên cứu", "ứng dụng",
                "giải pháp", "công nghệ", "quản lý", "thư viện", "sinh viên", "dữ liệu",
                "thiết kế", "chức năng", "quy định", "báo cáo", "kết quả"
        );

        for (String sen : rawSentences) {
            String s = sen.trim();
            // Bỏ qua các câu quá ngắn, câu chứa nhiều số đề mục kiểu "1.1.1", "1.1.2" hoặc dấu chấm lửng
            if (s.length() < 65 || s.length() > 380) continue;
            if (s.matches(".*\\b\\d+\\.\\d+\\.\\d+\\b.*")) continue;
            if (s.toLowerCase().contains("lời cảm ơn") || s.toLowerCase().contains("ký và ghi rõ họ tên")) continue;

            String lowerS = s.toLowerCase();
            boolean hasImportantTerm = priorityTerms.stream().anyMatch(lowerS::contains);
            if (hasImportantTerm) {
                coreSentences.add(s);
            }
            if (coreSentences.size() >= 6) break;
        }

        // Nếu tài liệu ngắn chưa đủ 6 câu theo từ khóa ưu tiên thì lấy các câu văn hoàn chỉnh đầu tiên
        if (coreSentences.size() < 3) {
            for (String sen : rawSentences) {
                String s = sen.trim();
                if (s.length() >= 55 && !s.matches(".*\\b\\d+\\.\\d+\\.\\d+\\b.*") && !coreSentences.contains(s)) {
                    coreSentences.add(s);
                }
                if (coreSentences.size() >= 5) break;
            }
        }

        String finalSummary;
        if (!coreSentences.isEmpty()) {
            finalSummary = String.join(" ", coreSentences);
        } else {
            finalSummary = normalized.substring(0, Math.min(700, normalized.length()));
        }

        // Trích xuất từ khóa chuyên ngành thực tế xuất hiện trong toàn bộ file PDF
        List<String> dictionary = List.of(
                "Đồ án tốt nghiệp", "Thư viện số", "Đại học Nguyễn Trãi", "Spring Boot",
                "ReactJS", "Cơ sở dữ liệu", "MySQL", "MinIO", "Gemini AI",
                "Quản lý tài liệu", "Bảo mật DRM", "Trí tuệ nhân tạo", "Phân tích thiết kế hệ thống",
                "RESTful API", "Quy định trình bày", "Bố cục báo cáo", "Công nghệ thông tin"
        );

        List<String> foundKeywords = new ArrayList<>();
        String lowerFull = normalized.toLowerCase();
        for (String term : dictionary) {
            if (lowerFull.contains(term.toLowerCase())) {
                foundKeywords.add(term);
            }
            if (foundKeywords.size() >= 6) break;
        }
        if (foundKeywords.size() < 3) {
            foundKeywords.add(doc.getTitle());
            foundKeywords.add(doc.getAuthor());
            foundKeywords.add("Nghiên cứu học thuật NTU");
        }

        return Map.of(
                "summary", finalSummary,
                "keywords", String.join(", ", foundKeywords)
        );
    }

    public AiDocumentInsight analyzeAndSaveInsight(Long documentId) {
        Document document = documentRepository.findById(documentId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài liệu ID: " + documentId));

        List<DocumentFile> files = documentFileRepository.findByDocumentId(documentId);
        if (files.isEmpty()) {
            throw new RuntimeException("Tài liệu chưa có file PDF trên MinIO!");
        }

        // 1. Quét toàn bộ văn bản thực tế từ file PDF (đã tự động xóa sạch phần Mục lục có dấu .....)
        String cleanPdfText = extractCleanTextFromPdf(files.get(0).getMinioObjectName());

        // 2. Tạo Prompt yêu cầu Gemini tổng hợp thành đoạn văn tóm tắt học thuật chuẩn mực
        String prompt = String.format("""
                Bạn là chuyên gia phân tích học thuật của Thư viện số Trường Đại học Nguyễn Trãi.
                Hãy đọc toàn bộ nội dung văn bản trích xuất từ tài liệu "%s" (Tác giả: %s) dưới đây:
                ================ NỘI DUNG TÀI LIỆU ================
                %s
                ===================================================
                
                YÊU CẦU BẮT BUỘC:
                1. "summary": Viết một đoạn văn tóm tắt tổng quan, mạch lạc, hoàn chỉnh (khoảng 130 - 200 từ bằng tiếng Việt) nêu bật mục tiêu của tài liệu/đề tài, các nội dung chính, nền tảng công nghệ và giải pháp được trình bày trong file. TUYỆT ĐỐI KHÔNG chép lại mục lục, không liệt kê số chương mục rời rạc hay các dấu chấm lửng (....), không chép số điện thoại/email cá nhân.
                2. "keywords": Trích xuất 5 đến 7 từ khóa chuyên ngành quan trọng nhất trong tài liệu (ngăn cách bởi dấu phẩy).
                
                Chỉ trả về duy nhất 1 đối tượng JSON hợp lệ:
                {"summary": "...", "keywords": "..."}
                """,
                document.getTitle(),
                document.getAuthor(),
                cleanPdfText.isEmpty() ? document.getTitle() : cleanPdfText
        );

        Map<String, Object> requestBody = Map.of(
                "contents", List.of(
                        Map.of("parts", List.of(Map.of("text", prompt)))
                )
        );

        RestClient restClient = RestClient.create();
        String summary = null;
        String keywords = null;

        // 3. Xoay vòng qua danh sách model Gemini
        for (String modelName : GEMINI_MODELS) {
            String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/"
                    + modelName + ":generateContent?key=" + apiKey.trim();
            try {
                log.info("===> Đang gửi văn bản PDF tới Google Gemini (Model: {})...", modelName);
                String rawResponse = restClient.post()
                        .uri(endpoint)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(requestBody)
                        .retrieve()
                        .body(String.class);

                JsonNode rootNode = objectMapper.readTree(rawResponse);
                String aiText = rootNode.path("candidates").get(0)
                        .path("content").path("parts").get(0)
                        .path("text").asText().trim();

                int firstBrace = aiText.indexOf('{');
                int lastBrace = aiText.lastIndexOf('}');
                if (firstBrace != -1 && lastBrace > firstBrace) {
                    aiText = aiText.substring(firstBrace, lastBrace + 1);
                }

                JsonNode resultJson = objectMapper.readTree(aiText);
                summary = resultJson.path("summary").asText();
                keywords = resultJson.path("keywords").asText();

                if (summary != null && !summary.isBlank()) {
                    log.info("===> Gemini Cloud ({}) đã tóm tắt thành công!", modelName);
                    break;
                }
            } catch (Exception ex) {
                log.warn("===> Model {} bận hoặc không khả dụng: {}", modelName, ex.getMessage());
            }
        }

        // 4. Nếu máy chủ Google quá tải 503, sử dụng bộ tổng hợp câu văn học thuật đã lọc sạch Mục lục
        if (summary == null || summary.isBlank()) {
            log.info("===> Kích hoạt bộ tổng hợp nội dung học thuật trực tiếp từ văn bản PDF đã làm sạch!");
            Map<String, String> localResult = synthesizePdfContentLocally(cleanPdfText, document);
            summary = localResult.get("summary");
            keywords = localResult.get("keywords");
        }

        // 5. Lưu kết quả vào MySQL
        AiDocumentInsight insight = aiInsightRepository.findByDocumentId(documentId)
                .orElse(AiDocumentInsight.builder().document(document).build());

        insight.setSummary(summary);
        insight.setExtractedKeywords(keywords);

        return aiInsightRepository.save(insight);
    }

    /**
     * Bộ lọc trả lời câu hỏi trực tiếp từ PDF (Có Guardrails chặn câu hỏi ngoài lề)
     */
    private String answerLocallyFromPdf(String cleanPdfText, String question, Document doc) {
        String refusalMessage = "Xin lỗi bạn, tôi là Trợ lý Học thuật của Thư viện số Trường Đại học Nguyễn Trãi. "
                + "Câu hỏi của bạn nằm ngoài phạm vi nội dung của tài liệu \"" + doc.getTitle() + "\" và nghiệp vụ thư viện. "
                + "Vui lòng chỉ đặt các câu hỏi xoay quanh nội dung chuyên môn của cuốn tài liệu này!";

        if (cleanPdfText == null || cleanPdfText.isBlank()) {
            return "Hiện tại không thể trích xuất lớp văn bản từ tài liệu \"" + doc.getTitle() + "\".";
        }

        String lowerQuestion = question.toLowerCase().trim();

        if (lowerQuestion.contains("thư viện") || lowerQuestion.contains("mượn sách")) {
            return "Thư viện số Trường Đại học Nguyễn Trãi hỗ trợ sinh viên và giảng viên tra cứu giáo trình, "
                    + "đọc trực tuyến bảo mật DRM (link tự hủy sau 15 phút) và tích hợp AI tóm tắt học thuật.";
        }

        List<String> meaningfulKeywords = Arrays.stream(lowerQuestion.replaceAll("[?.,!\"':;()]", " ").split("\\s+"))
                .filter(w -> w.length() > 2 && !VIETNAMESE_STOPWORDS.contains(w))
                .collect(Collectors.toList());

        if (meaningfulKeywords.isEmpty()) {
            return refusalMessage;
        }

        String cleanedPdf = cleanPdfText
                .replaceAll("(?i)CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", "")
                .replaceAll("(?i)CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM", "")
                .replaceAll("(?i)Độc lập\\s*-\\s*Tự do\\s*-\\s*Hạnh phúc", "")
                .replaceAll("\\r?\\n+", " ")
                .replaceAll("\\s{2,}", " ")
                .trim();

        String lowerPdf = cleanedPdf.toLowerCase();
        long matchedKeywordCount = meaningfulKeywords.stream()
                .filter(lowerPdf::contains)
                .count();

        double matchRatio = (double) matchedKeywordCount / meaningfulKeywords.size();
        if (matchedKeywordCount == 0 || matchRatio < 0.5) {
            return refusalMessage;
        }

        String[] sentences = cleanedPdf.split("(?<=[.!?])\\s+");
        List<String> matchedSentences = new ArrayList<>();

        for (String sentence : sentences) {
            String lowerSen = sentence.toLowerCase();
            int hit = 0;
            for (String kw : meaningfulKeywords) {
                if (lowerSen.contains(kw)) hit++;
            }
            if (hit >= Math.max(1, meaningfulKeywords.size() / 2) && sentence.trim().length() > 30) {
                matchedSentences.add(sentence.trim());
            }
            if (matchedSentences.size() >= 3) break;
        }

        if (!matchedSentences.isEmpty()) {
            return "Dựa trên nội dung tài liệu \"" + doc.getTitle() + "\":\n\n"
                    + String.join(" ", matchedSentences);
        }

        return refusalMessage;
    }

    public String askQuestionOnDocument(Long documentId, String question) {
        Document document = documentRepository.findById(documentId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài liệu ID: " + documentId));

        List<DocumentFile> files = documentFileRepository.findByDocumentId(documentId);
        if (files.isEmpty()) {
            throw new RuntimeException("Tài liệu chưa có file PDF trên MinIO!");
        }

        String cleanPdfText = extractCleanTextFromPdf(files.get(0).getMinioObjectName());

        String prompt = String.format("""
                Bạn là Trợ lý Học thuật AI chuyên trách của Thư viện số Trường Đại học Nguyễn Trãi (NTU).
                Bạn đang hỗ trợ sinh viên/giảng viên tìm hiểu cuốn tài liệu: "%s" (Tác giả: %s).
                
                ================ NỘI DUNG TÀI LIỆU ================
                %s
                ===================================================
                
                Câu hỏi của người dùng: "%s"
                
                QUY TẮC BẮT BUỘC (GUARDRAILS):
                1. CHỈ trả lời nếu câu hỏi liên quan trực tiếp đến nội dung văn bản tài liệu ở trên hoặc liên quan đến việc tra cứu/sử dụng Thư viện số Đại học Nguyễn Trãi.
                2. Nếu người dùng hỏi các kiến thức xã hội, địa lý, giải trí, thời tiết, toán học ngoài lề (ví dụ: "Việt Nam có bao nhiêu tỉnh thành?", "Hôm nay ăn gì?") hoặc bất kỳ chủ đề nào KHÔNG nằm trong tài liệu trên:
                   BẮT BUỘC TỪ CHỐI LỊCH SỰ theo đúng mẫu câu sau và KHÔNG giải thích câu hỏi đó:
                   "Xin lỗi bạn, tôi là Trợ lý Học thuật của Thư viện số Trường Đại học Nguyễn Trãi. Câu hỏi của bạn nằm ngoài phạm vi nội dung của tài liệu '%s' và nghiệp vụ thư viện. Vui lòng chỉ đặt các câu hỏi xoay quanh nội dung chuyên môn của tài liệu này!"
                """,
                document.getTitle(),
                document.getAuthor(),
                cleanPdfText.isEmpty() ? document.getTitle() : cleanPdfText,
                question,
                document.getTitle()
        );

        Map<String, Object> requestBody = Map.of(
                "contents", List.of(
                        Map.of("parts", List.of(Map.of("text", prompt)))
                )
        );

        RestClient restClient = RestClient.create();

        for (String modelName : GEMINI_MODELS) {
            String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/"
                    + modelName + ":generateContent?key=" + apiKey.trim();
            try {
                String rawResponse = restClient.post()
                        .uri(endpoint)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(requestBody)
                        .retrieve()
                        .body(String.class);

                JsonNode rootNode = objectMapper.readTree(rawResponse);
                String answer = rootNode.path("candidates").get(0)
                        .path("content").path("parts").get(0)
                        .path("text").asText().trim();

                if (!answer.isBlank()) {
                    return answer;
                }
            } catch (Exception ex) {
                log.warn("===> Model {} bận khi trả lời câu hỏi: {}", modelName, ex.getMessage());
            }
        }

        return answerLocallyFromPdf(cleanPdfText, question, document);
    }
    /**
     * Thủ thư AI tư vấn & tìm kiếm tài liệu trên toàn bộ kho Thư viện số NTU
     */
    public Map<String, Object> chatWithLibraryAssistant(String userMessage) {
        List<Document> allDocs = documentRepository.findAll();

        // 1. Xây dựng danh mục tóm tắt toàn bộ kho sách hiện có để nạp vào ngữ cảnh cho Gemini
        StringBuilder catalogContext = new StringBuilder();
        for (Document doc : allDocs) {
            String catName = doc.getCategory() != null ? doc.getCategory().getName() : "Chưa phân loại";
            String accessLabel = "OPEN_ACCESS".equalsIgnoreCase(doc.getAccessType()) ? "Tài liệu Mở (Tải được PDF)" : "Bảo mật DRM";
            String keywords = aiInsightRepository.findByDocumentId(doc.getId())
                    .map(AiDocumentInsight::getExtractedKeywords)
                    .orElse("");

            catalogContext.append(String.format(
                    "- [ID:%d] Tên: \"%s\" | Tác giả: %s | Khoa: %s | Năm: %s | Quyền: %s | Lượt đọc: %d | Từ khóa: %s\n",
                    doc.getId(), doc.getTitle(), doc.getAuthor(), catName,
                    doc.getPublishYear() != null ? doc.getPublishYear() : "N/A",
                    accessLabel, doc.getViewCount() != null ? doc.getViewCount() : 0, keywords
            ));
        }

        String prompt = String.format("""
                Bạn là Thủ thư AI của Thư viện số Trường Đại học Nguyễn Trãi (NTU).
                Dưới đây là danh sách toàn bộ tài liệu hiện đang có trong kho thư viện:
                ================ DANH MỤC KHO THƯ VIỆN ================
                %s
                =======================================================
                
                Câu hỏi của người dùng: "%s"
                
                QUY TẮC BẮT BUỘC:
                1. CHỈ trả lời các câu hỏi liên quan đến việc tìm kiếm, gợi ý tài liệu trong danh mục trên hoặc hướng dẫn sử dụng Thư viện số NTU (tài liệu DRM, tài liệu Mở OER, cách đọc & hỏi đáp AI).
                2. Khi gợi ý tài liệu, hãy nêu rõ Tên tài liệu, Tác giả, Khoa và lý do phù hợp. Nếu kho hiện chưa có tài liệu đúng chủ đề, hãy báo rõ và gợi ý người dùng chuyển sang tab "Học liệu Mở (OER)" để tra cứu thêm.
                3. Nếu câu hỏi hoàn toàn ngoài lề (thời tiết, địa lý, giải trí, toán học không liên quan...), hãy từ chối lịch sự và nhắc người dùng chỉ hỏi về tài liệu và nghiệp vụ Thư viện số NTU.
                4. Trả lời ngắn gọn, thân thiện, tối đa 150 từ bằng tiếng Việt.
                """,
                catalogContext.length() > 0 ? catalogContext.toString() : "Kho hiện chưa có tài liệu nào.",
                userMessage
        );

        Map<String, Object> requestBody = Map.of(
                "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt))))
        );

        RestClient restClient = RestClient.create();
        String aiReply = null;

        for (String modelName : GEMINI_MODELS) {
            String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/"
                    + modelName + ":generateContent?key=" + apiKey.trim();
            try {
                String rawResponse = restClient.post()
                        .uri(endpoint)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(requestBody)
                        .retrieve()
                        .body(String.class);

                JsonNode rootNode = objectMapper.readTree(rawResponse);
                String text = rootNode.path("candidates").get(0)
                        .path("content").path("parts").get(0)
                        .path("text").asText().trim();

                if (!text.isBlank()) {
                    aiReply = text;
                    break;
                }
            } catch (Exception ex) {
                log.warn("===> Model {} bận khi tư vấn thư viện: {}", modelName, ex.getMessage());
            }
        }

        // Lọc các tài liệu khớp để hiển thị thành thẻ bấm mở đọc ngay trong khung chat
        List<Document> matchedDocs = findMatchingDocumentsLocally(allDocs, userMessage);

        // Nếu Gemini Cloud đang quá tải 503 -> kích hoạt phản hồi thông minh từ danh mục thật trong MySQL
        if (aiReply == null || aiReply.isBlank()) {
            aiReply = buildLocalLibraryReply(allDocs, matchedDocs, userMessage);
        } else if (matchedDocs.isEmpty()) {
            // Kiểm tra xem câu trả lời của Gemini có nhắc đích danh cuốn nào trong kho không
            String lowerReply = aiReply.toLowerCase();
            for (Document doc : allDocs) {
                if (lowerReply.contains(doc.getTitle().toLowerCase())) {
                    matchedDocs.add(doc);
                }
                if (matchedDocs.size() >= 3) break;
            }
        }

        Map<String, Object> result = new HashMap<>();
        result.put("reply", aiReply);
        result.put("recommendedDocuments", matchedDocs);
        return result;
    }

    private List<Document> findMatchingDocumentsLocally(List<Document> allDocs, String query) {
        String lowerQ = query.toLowerCase();

        // Nếu hỏi sách đọc nhiều nhất / nổi bật
        if (lowerQ.contains("nhiều nhất") || lowerQ.contains("nổi bật") || lowerQ.contains("phổ biến") || lowerQ.contains("top")) {
            return allDocs.stream()
                    .sorted((a, b) -> Integer.compare(
                            b.getViewCount() != null ? b.getViewCount() : 0,
                            a.getViewCount() != null ? a.getViewCount() : 0))
                    .limit(3)
                    .collect(Collectors.toList());
        }

        // Nếu hỏi danh sách tài liệu mở
        if (lowerQ.contains("tài liệu mở") || lowerQ.contains("miễn phí") || lowerQ.contains("tải về")) {
            return allDocs.stream()
                    .filter(d -> "OPEN_ACCESS".equalsIgnoreCase(d.getAccessType()))
                    .limit(3)
                    .collect(Collectors.toList());
        }

        // Tìm khớp theo từ khóa chuyên môn trong tiêu đề, tác giả, khoa
        List<String> keywords = Arrays.stream(lowerQ.replaceAll("[?.,!\"']", " ").split("\\s+"))
                .filter(w -> w.length() > 1 && !VIETNAMESE_STOPWORDS.contains(w))
                .collect(Collectors.toList());

        List<Document> matched = new ArrayList<>();
        for (Document doc : allDocs) {
            String searchable = (doc.getTitle() + " " + doc.getAuthor() + " "
                    + (doc.getCategory() != null ? doc.getCategory().getName() : "")).toLowerCase();

            boolean hit = keywords.stream().anyMatch(searchable::contains);
            if (hit) {
                matched.add(doc);
            }
            if (matched.size() >= 3) break;
        }
        return matched;
    }

    private String buildLocalLibraryReply(List<Document> allDocs, List<Document> matchedDocs, String query) {
        String lowerQ = query.toLowerCase();

        if (!matchedDocs.isEmpty()) {
            String listText = matchedDocs.stream()
                    .map(d -> "• " + d.getTitle() + " (Tác giả: " + d.getAuthor() + ")")
                    .collect(Collectors.joining("\n"));
            return "Mình đã tìm thấy " + matchedDocs.size() + " tài liệu phù hợp trong kho Thư viện số NTU:\n"
                    + listText + "\nBạn có thể bấm trực tiếp vào thẻ tài liệu bên dưới để mở đọc ngay!";
        }

        if (lowerQ.contains("sách") || lowerQ.contains("tài liệu") || lowerQ.contains("giáo trình")
                || lowerQ.contains("đồ án") || lowerQ.contains("thư viện") || lowerQ.contains("gợi ý")) {
            return "Hiện kho Thư viện số NTU đang có " + allDocs.size() + " tài liệu học thuật. "
                    + "Bạn hãy thử nhập tên chuyên ngành (VD: Công nghệ thông tin, Ngôn ngữ Anh) hoặc chuyển sang tab 'Học liệu Mở (OER)' để tra cứu thêm hàng triệu sách quốc tế miễn phí!";
        }

        return "Xin lỗi bạn, mình là Thủ thư AI của Thư viện số Trường Đại học Nguyễn Trãi. "
                + "Mình chỉ hỗ trợ tìm kiếm tài liệu, giáo trình và hướng dẫn sử dụng thư viện. Bạn đang cần tìm tài liệu về môn học hay chuyên ngành nào?";
    }
}