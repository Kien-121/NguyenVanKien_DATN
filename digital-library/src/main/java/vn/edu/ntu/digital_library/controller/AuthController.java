package vn.edu.ntu.digital_library.controller;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.edu.ntu.digital_library.entity.User;
import vn.edu.ntu.digital_library.repository.UserRepository;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class AuthController {

    private final UserRepository userRepository;

    // Tự động tạo sẵn 4 tài khoản mẫu đại diện cho 4 Role để demo đồ án
    @PostConstruct
    public void initDefaultUsers() {
        createSampleUserIfNotExist("SV2026001", "Nguyễn Văn Kiên", "kiennv@ntu.edu.vn", "123456", "STUDENT");
        createSampleUserIfNotExist("GV2026001", "TS. Trần Văn Giảng", "giangtv@ntu.edu.vn", "123456", "LECTURER");
        createSampleUserIfNotExist("TT2026001", "Lê Thị Thủ Thư", "thuthu@ntu.edu.vn", "123456", "LIBRARIAN");
        createSampleUserIfNotExist("AD2026001", "Quản Trị Hệ Thống", "admin@ntu.edu.vn", "123456", "ADMIN");
    }

    private void createSampleUserIfNotExist(String code, String name, String email, String pass, String role) {
        if (!userRepository.existsByUserCode(code)) {
            userRepository.save(User.builder()
                    .userCode(code)
                    .fullName(name)
                    .email(email)
                    .passwordHash(pass)
                    .role(role)
                    .status("ACTIVE")
                    .build());
        }
    }

    // 1. API Đăng nhập bằng Mã SV/GV (userCode) hoặc Email
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> credentials) {
        String username = credentials.get("username");
        String password = credentials.get("password");

        if (username == null || password == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng nhập đầy đủ thông tin!"));
        }

        Optional<User> userOpt = userRepository.findByUserCode(username.trim());
        if (userOpt.isEmpty()) {
            userOpt = userRepository.findByEmail(username.trim());
        }

        if (userOpt.isEmpty() || !userOpt.get().getPasswordHash().equals(password)) {
            return ResponseEntity.status(401)
                    .body(Map.of("message", "Sai mã số/email hoặc mật khẩu!"));
        }

        User user = userOpt.get();
        if (!"ACTIVE".equalsIgnoreCase(user.getStatus())) {
            return ResponseEntity.status(403)
                    .body(Map.of("message", "Tài khoản của bạn đã bị khóa!"));
        }

        return ResponseEntity.ok(Map.of(
                "message", "Đăng nhập thành công!",
                "id", user.getId(),
                "userCode", user.getUserCode(),
                "fullName", user.getFullName(),
                "email", user.getEmail(),
                "role", user.getRole(),
                "status", user.getStatus()
        ));
    }

    // 2. API Lấy danh sách toàn bộ người dùng (Dành cho Admin)
    @GetMapping("/users")
    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    // 3. API Khóa / Mở khóa tài khoản người dùng (Dành cho Admin)
    @PutMapping("/users/{id}/toggle-status")
    public ResponseEntity<?> toggleUserStatus(@PathVariable Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng ID: " + id));
        String newStatus = "ACTIVE".equalsIgnoreCase(user.getStatus()) ? "LOCKED" : "ACTIVE";
        user.setStatus(newStatus);
        userRepository.save(user);
        return ResponseEntity.ok(user);
    }
}