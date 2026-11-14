package vn.edu.ntu.digital_library.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.ntu.digital_library.repository.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DocumentRepository documentRepository;
    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final ReadingSessionRepository readingSessionRepository;
    private final AiDocumentInsightRepository aiInsightRepository;

    @GetMapping("/stats")
    public Map<String, Object> getSystemStatistics() {
        Map<String, Object> stats = new HashMap<>();
        stats.put("totalDocuments", documentRepository.count());
        stats.put("totalUsers", userRepository.count());
        stats.put("totalCategories", categoryRepository.count());
        stats.put("totalReadingSessions", readingSessionRepository.count());
        stats.put("totalAiAnalyzed", aiInsightRepository.count());
        stats.put("topDocuments", documentRepository.findTop5ByOrderByViewCountDesc());
        return stats;
    }
}