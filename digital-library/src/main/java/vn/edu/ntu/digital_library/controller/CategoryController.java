package vn.edu.ntu.digital_library.controller;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import vn.edu.ntu.digital_library.entity.Category;
import vn.edu.ntu.digital_library.repository.CategoryRepository;

import java.util.List;

@RestController
@RequestMapping("/api/categories")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class CategoryController {

    private final CategoryRepository categoryRepository;

    // Tự động khởi tạo 5 Khoa của ĐH Nguyễn Trãi nếu bảng categories trong MySQL đang trống
    @PostConstruct
    public void initDefaultCategories() {
        if (categoryRepository.count() == 0) {
            categoryRepository.saveAll(List.of(
                    Category.builder().name("Khoa CNTT & Chuyển đổi số").build(),
                    Category.builder().name("Khoa Quản trị kinh doanh").build(),
                    Category.builder().name("Khoa Thiết kế đồ họa & Kiến trúc").build(),
                    Category.builder().name("Khoa Ngôn ngữ & Văn hóa").build(),
                    Category.builder().name("Khoa Tài chính - Kế toán").build()
            ));
        }
    }

    @GetMapping
    public List<Category> getAllCategories() {
        return categoryRepository.findAll();
    }
}