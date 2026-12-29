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
import java.util.regex.Pattern;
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
    private final RestClient restClient = RestClient.create();
    private volatile String cachedWorkingModel = null;

    @Value("${gemini.api.key}")
    private String apiKey;

    private static final List<String> GEMINI_MODELS = List.of(
            "gemini-3.5-flash-lite",
            "gemini-3.6-flash",
            "gemini-3.8-flash",
            "gemini-helium"
    );

    private static final Set<String> VIETNAMESE_STOPWORDS = new HashSet<>(Arrays.asList(
            "là", "gì", "có", "bao", "nhiêu", "những", "các", "của", "trong", "cho", "với",
            "được", "như", "thế", "nào", "tại", "sao", "khi", "này", "đó", "về", "hay",
            "hoặc", "và", "thì", "mà", "ở", "đâu", "ai", "cái", "con", "người", "việt", "nam",
            "hỏi", "biết", "ãy", "hãy", "tôi", "bạn", "mình", "năm", "ngày", "tháng"
    ));

    private String callGeminiApi(String prompt, String logContext, int maxOutputTokens) {
        return callGeminiApi(prompt, logContext, maxOutputTokens, false);
    }

    /**
     * Hàm gọi Google Gemini API dùng chung (tái sử dụng RestClient, cache model hoạt động & hỗ trợ JSON mode)
     */
    private String callGeminiApi(String prompt, String logContext, int maxOutputTokens, boolean jsonMode) {
        if (apiKey == null || apiKey.isBlank()) {
            log.error("===> Chưa cấu hình gemini.api.key trong application.properties!");
            return null;
        }

        Map<String, Object> genConfig = new HashMap<>();
        genConfig.put("temperature", 0.4);
        genConfig.put("maxOutputTokens", maxOutputTokens);
        if (jsonMode) {
            genConfig.put("responseMimeType", "application/json");
        }

        Map<String, Object> requestBody = Map.of(
                "contents", List.of(
                        Map.of("parts", List.of(Map.of("text", prompt)))
                ),
                "generationConfig", genConfig
        );

        List<String> modelsToTry = new ArrayList<>();
        if (cachedWorkingModel != null) {
            modelsToTry.add(cachedWorkingModel);
        }
        for (String m : GEMINI_MODELS) {
            if (!m.equals(cachedWorkingModel)) {
                modelsToTry.add(m);
            }
        }

        for (String modelName : modelsToTry) {
            String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/"
                    + modelName + ":generateContent?key=" + apiKey.trim();
            try {
                String rawResponse = this.restClient.post()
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
                    cachedWorkingModel = modelName;
                    log.info("===> Gemini ({}) phản hồi thành công cho [{}]", modelName, logContext);
                    return text;
                }
            } catch (org.springframework.web.client.RestClientResponseException ex) {
                if (modelName.equals(cachedWorkingModel)) {
                    cachedWorkingModel = null;
                }
                log.warn("===> Model {} từ chối [{}] - HTTP {}",
                        modelName, logContext, ex.getStatusCode());
            } catch (Exception ex) {
                if (modelName.equals(cachedWorkingModel)) {
                    cachedWorkingModel = null;
                }
                log.warn("===> Model {} lỗi kết nối [{}]: {}",
                        modelName, logContext, ex.getMessage());
            }
        }
        return null;
    }

    /**
     * Quét văn bản xuyên suốt file PDF (đọc tối đa 40 trang) và loại bỏ phần Mục lục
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

                if (trimmed.contains("....") || trimmed.matches(".*\\.{3,}\\s*\\d+$")) {
                    continue;
                }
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
            return cleanedText.length() > 18000 ? cleanedText.substring(0, 18000) : cleanedText;
        } catch (Exception e) {
            log.error("===> Không đọc được PDF từ MinIO: {}", e.getMessage());
            return "";
        }
    }

    private Map<String, String> synthesizePdfContentLocally(String cleanPdfText, Document doc) {
        if (cleanPdfText == null || cleanPdfText.isBlank()) {
            return Map.of(
                    "summary", "Tài liệu \"" + doc.getTitle() + "\" (Tác giả: " + doc.getAuthor() + ") hiện là bản quét hình ảnh chưa có lớp văn bản số hóa.",
                    "keywords", doc.getTitle() + ", " + doc.getAuthor() + ", Tài liệu số NTU"
            );
        }

        String textBody = cleanPdfText
                .replaceAll("(?i)TRƯỜNG ĐẠI HỌC NGUYỄN TRÃI.*", "")
                .replaceAll("(?i)CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM.*", "")
                .replaceAll("(?i)CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM.*", "")
                .replaceAll("(?i)Độc lập\\s*-\\s*Tự do\\s*-\\s*Hạnh phúc.*", "")
                .replaceAll("(?i)(Họ và tên|Ngày sinh|Giới tính|Số điện thoại|Email|Mã SV|Lớp|Khóa|Đơn vị công tác)\\s*:[^\\n]*", "")
                .replaceAll("\\.{3,}", " ");

        String normalized = textBody.replaceAll("\\r?\\n+", " ").replaceAll("\\s{2,}", " ").trim();
        String[] rawSentences = normalized.split("(?<=[.!?])\\s+");

        List<String> coreSentences = new ArrayList<>();
        List<String> priorityTerms = List.of(
                "đề tài", "mục tiêu", "hệ thống", "xây dựng", "nghiên cứu", "ứng dụng",
                "giải pháp", "công nghệ", "quản lý", "thư viện", "sinh viên", "dữ liệu",
                "thiết kế", "chức năng", "quy định", "báo cáo", "kết quả"
        );

        for (String sen : rawSentences) {
            String s = sen.trim();
            if (s.length() < 65 || s.length() > 380) continue;
            if (s.matches(".*\\b\\d+\\.\\d+\\.\\d+\\b.*")) continue;
            if (s.toLowerCase().contains("lời cảm ơn") || s.toLowerCase().contains("ký và ghi rõ họ tên")) continue;

            String lowerS = s.toLowerCase();
            if (priorityTerms.stream().anyMatch(lowerS::contains)) {
                coreSentences.add(s);
            }
            if (coreSentences.size() >= 6) break;
        }

        if (coreSentences.size() < 3) {
            for (String sen : rawSentences) {
                String s = sen.trim();
                if (s.length() >= 55 && !s.matches(".*\\b\\d+\\.\\d+\\.\\d+\\b.*") && !coreSentences.contains(s)) {
                    coreSentences.add(s);
                }
                if (coreSentences.size() >= 5) break;
            }
        }

        String finalSummary = !coreSentences.isEmpty()
                ? String.join(" ", coreSentences)
                : normalized.substring(0, Math.min(700, normalized.length()));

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

        String cleanPdfText = extractCleanTextFromPdf(files.get(0).getMinioObjectName());

        String prompt = String.format("""
                Bạn là chuyên gia phân tích học thuật của Thư viện số Trường Đại học Nguyễn Trãi.
                Hãy đọc toàn bộ nội dung văn bản trích xuất từ tài liệu "%s" (Tác giả: %s) dưới đây:
                ================ NỘI DUNG TÀI LIỆU ================
                %s
                ===================================================
                
                YÊU CẦU BẮT BUỘC:
                1. "summary": Viết một đoạn văn tóm tắt tổng quan, mạch lạc, hoàn chỉnh (khoảng 130 - 200 từ bằng tiếng Việt) nêu bật mục tiêu của tài liệu/đề tài, các nội dung chính, nền tảng công nghệ và giải pháp được trình bày trong file. TUYỆT ĐỐI KHÔNG chép lại mục lục, không liệt kê số chương mục rời rạc hay các dấu chấm lửng (....).
                2. "keywords": Trích xuất 5 đến 7 từ khóa chuyên ngành quan trọng nhất trong tài liệu (ngăn cách bởi dấu phẩy).
                
                Chỉ trả về duy nhất 1 đối tượng JSON hợp lệ:
                {"summary": "...", "keywords": "..."}
                """,
                document.getTitle(),
                document.getAuthor(),
                cleanPdfText.isEmpty() ? document.getTitle() : cleanPdfText
        );

        String aiText = callGeminiApi(prompt, "Tóm tắt PDF #" + documentId, 1200, true);
        String summary = null;
        String keywords = null;

        if (aiText != null) {
            try {
                int firstBrace = aiText.indexOf('{');
                int lastBrace = aiText.lastIndexOf('}');
                if (firstBrace != -1 && lastBrace > firstBrace) {
                    aiText = aiText.substring(firstBrace, lastBrace + 1);
                }
                JsonNode resultJson = objectMapper.readTree(aiText);
                summary = resultJson.path("summary").asText();
                keywords = resultJson.path("keywords").asText();
            } catch (Exception e) {
                log.warn("===> Không parse được JSON tóm tắt từ Gemini: {}", e.getMessage());
            }
        }

        if (summary == null || summary.isBlank()) {
            Map<String, String> localResult = synthesizePdfContentLocally(cleanPdfText, document);
            summary = localResult.get("summary");
            keywords = localResult.get("keywords");
        }

        AiDocumentInsight insight = aiInsightRepository.findByDocumentId(documentId)
                .orElse(AiDocumentInsight.builder().document(document).build());

        insight.setSummary(summary);
        insight.setExtractedKeywords(keywords);

        return aiInsightRepository.save(insight);
    }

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
                    + "đọc trực tuyến bảo mật DRM và tích hợp AI tóm tắt học thuật.";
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
                
                QUY TẮC BẮT BUỘC:
                1. CHỈ trả lời nếu câu hỏi liên quan trực tiếp đến nội dung văn bản tài liệu ở trên hoặc liên quan đến việc tra cứu/sử dụng Thư viện số Đại học Nguyễn Trãi.
                2. Nếu người dùng hỏi các chủ đề hoàn toàn KHÔNG nằm trong tài liệu trên:
                   BẮT BUỘC từ chối lịch sự theo mẫu:
                   "Xin lỗi bạn, tôi là Trợ lý Học thuật của Thư viện số Trường Đại học Nguyễn Trãi. Câu hỏi của bạn nằm ngoài phạm vi nội dung của tài liệu '%s' và nghiệp vụ thư viện. Vui lòng chỉ đặt các câu hỏi xoay quanh nội dung chuyên môn của tài liệu này!"
                """,
                document.getTitle(),
                document.getAuthor(),
                cleanPdfText.isEmpty() ? document.getTitle() : cleanPdfText,
                question,
                document.getTitle()
        );

        String answer = callGeminiApi(prompt, "Hỏi đáp PDF #" + documentId, 800, false);
        if (answer != null && !answer.isBlank()) {
            return answer;
        }

        return answerLocallyFromPdf(cleanPdfText, question, document);
    }

    public Map<String, Object> chatWithLibraryAssistant(String userMessage) {
        List<Document> allDocs = new ArrayList<>(documentRepository.findAll());

        // Sắp xếp sẵn theo lượt đọc giảm dần để AI nhận diện ngay tài liệu nổi bật nhất
        allDocs.sort((a, b) -> Integer.compare(
                b.getViewCount() != null ? b.getViewCount() : 0,
                a.getViewCount() != null ? a.getViewCount() : 0
        ));

        Map<Long, String> keywordsByDocId = new HashMap<>();
        for (AiDocumentInsight insight : aiInsightRepository.findAll()) {
            if (insight.getDocument() != null && insight.getExtractedKeywords() != null) {
                keywordsByDocId.put(insight.getDocument().getId(), insight.getExtractedKeywords());
            }
        }

        StringBuilder catalogContext = new StringBuilder();
        for (Document doc : allDocs) {
            String catName = doc.getCategory() != null ? doc.getCategory().getName() : "Chung";
            String accessLabel = "OPEN_ACCESS".equalsIgnoreCase(doc.getAccessType()) ? "Mở" : "DRM";
            int views = doc.getViewCount() != null ? doc.getViewCount() : 0;
            String keywords = keywordsByDocId.getOrDefault(doc.getId(), "");

            catalogContext.append(String.format(
                    "[ID:%d] %s | TG:%s | Khoa:%s | Quyền:%s | Lượt đọc:%d | Từ khóa:%s\n",
                    doc.getId(), doc.getTitle(), doc.getAuthor(), catName, accessLabel, views, keywords
            ));
        }

        String prompt = String.format("""
                Bạn là Thủ thư AI của Thư viện số ĐH Nguyễn Trãi (NTU).
                Kho tài liệu hiện có (đã xếp theo lượt đọc giảm dần):
                %s
                
                Câu hỏi: "%s"
                
                Quy tắc:
                - Trả lời ngắn gọn, tự nhiên, chính xác bằng tiếng Việt (tối đa 120 từ).
                - Nếu hỏi kiến thức chung hoặc trò chuyện ngoài kho sách: trả lời bình thường và để "recommendedDocIds": [].
                - Nếu tìm sách/giáo trình hoặc hỏi tài liệu đọc nhiều nhất: dựa vào danh sách và chỉ số "Lượt đọc" ở trên để tư vấn, đồng thời đưa tối đa 3 ID phù hợp nhất vào "recommendedDocIds".
                - Trả về đúng cấu trúc JSON: {"reply": "...", "recommendedDocIds": []}
                """,
                catalogContext.length() > 0 ? catalogContext.toString() : "Trống",
                userMessage
        );

        String rawAiResponse = callGeminiApi(prompt, "Thủ thư AI", 1200, true);
        String aiReply = null;
        List<Document> matchedDocs = new ArrayList<>();

        if (rawAiResponse != null && !rawAiResponse.isBlank()) {
            String cleanedJson = rawAiResponse.replace("```json", "").replace("```", "").trim();
            try {
                int firstBrace = cleanedJson.indexOf('{');
                int lastBrace = cleanedJson.lastIndexOf('}');
                if (firstBrace != -1 && lastBrace > firstBrace) {
                    cleanedJson = cleanedJson.substring(firstBrace, lastBrace + 1);
                }

                JsonNode root = objectMapper.readTree(cleanedJson);
                aiReply = root.path("reply").asText("").trim();

                Set<Long> recIds = new HashSet<>();
                JsonNode idsNode = root.path("recommendedDocIds");
                if (idsNode.isArray()) {
                    for (JsonNode idItem : idsNode) {
                        recIds.add(idItem.asLong());
                    }
                }

                if (!recIds.isEmpty()) {
                    matchedDocs = allDocs.stream()
                            .filter(d -> recIds.contains(d.getId()))
                            .limit(3)
                            .collect(Collectors.toList());
                }
            } catch (Exception e) {
                int replyIdx = cleanedJson.indexOf("\"reply\"");
                if (replyIdx != -1) {
                    int colonIdx = cleanedJson.indexOf(':', replyIdx);
                    String extracted = cleanedJson.substring(colonIdx + 1)
                            .replaceAll("^\\s*\"", "")
                            .replaceAll("\"\\s*,?\\s*\"recommendedDocIds\".*$", "")
                            .replaceAll("\"\\s*}?\\s*$", "")
                            .trim();
                    aiReply = extracted.isEmpty() ? null : extracted;
                } else {
                    aiReply = cleanedJson;
                }
            }
        }

        if (aiReply == null || aiReply.isBlank()) {
            matchedDocs = findMatchingDocumentsLocally(allDocs, userMessage);
            aiReply = buildLocalLibraryReply(allDocs, matchedDocs, userMessage);
        }

        Map<String, Object> result = new HashMap<>();
        result.put("reply", aiReply);
        result.put("recommendedDocuments", matchedDocs);
        return result;
    }

    private List<Document> findMatchingDocumentsLocally(List<Document> allDocs, String query) {
        String lowerQ = query.toLowerCase();

        if (lowerQ.contains("nhiều nhất") || lowerQ.contains("nổi bật") || lowerQ.contains("phổ biến") || lowerQ.contains("top")) {
            return allDocs.stream()
                    .sorted((a, b) -> Integer.compare(
                            b.getViewCount() != null ? b.getViewCount() : 0,
                            a.getViewCount() != null ? a.getViewCount() : 0))
                    .limit(3)
                    .collect(Collectors.toList());
        }

        if (lowerQ.contains("tài liệu mở") || lowerQ.contains("miễn phí") || lowerQ.contains("tải về")) {
            return allDocs.stream()
                    .filter(d -> "OPEN_ACCESS".equalsIgnoreCase(d.getAccessType()))
                    .limit(3)
                    .collect(Collectors.toList());
        }

        List<String> keywords = Arrays.stream(lowerQ.replaceAll("[?.,!\"'_\\-]", " ").split("\\s+"))
                .filter(w -> w.length() > 2 && !VIETNAMESE_STOPWORDS.contains(w))
                .collect(Collectors.toList());

        List<Document> matched = new ArrayList<>();
        for (Document doc : allDocs) {
            String searchable = (doc.getTitle() + " " + doc.getAuthor() + " "
                    + (doc.getCategory() != null ? doc.getCategory().getName() : ""))
                    .toLowerCase()
                    .replace('_', ' ');

            boolean hit = keywords.stream().anyMatch(kw ->
                    Pattern.compile("\\b" + Pattern.quote(kw) + "\\b", Pattern.UNICODE_CHARACTER_CLASS)
                            .matcher(searchable)
                            .find()
            );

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
                    + "Bạn hãy thử nhập tên chuyên ngành (VD: Công nghệ thông tin, Tài chính ngân hàng) hoặc chuyển sang tab 'Học liệu Mở (OER)' để tra cứu thêm!";
        }

        return "Hiện kết nối tới máy chủ Gemini AI đang tạm gián đoạn (vui lòng kiểm tra cấu hình gemini.api.key). "
                + "Trong lúc chờ kết nối lại, mình vẫn có thể hỗ trợ bạn tìm giáo trình, đồ án trong kho Thư viện số NTU!";
    }
}