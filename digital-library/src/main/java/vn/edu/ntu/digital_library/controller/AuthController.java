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
    // 1b. API Đăng ký tài khoản mới (Mặc định STUDENT hoặc LECTURER)
    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody Map<String, String> payload) {
        String userCode = payload.get("userCode") != null ? payload.get("userCode").trim().toUpperCase() : "";
        String fullName = payload.get("fullName") != null ? payload.get("fullName").trim() : "";
        String email = payload.get("email") != null ? payload.get("email").trim().toLowerCase() : "";
        String password = payload.get("password") != null ? payload.get("password") : "";
        String requestedRole = payload.get("role") != null ? payload.get("role").trim().toUpperCase() : "STUDENT";

        if (userCode.isEmpty() || fullName.isEmpty() || email.isEmpty() || password.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng điền đầy đủ thông tin bắt buộc!"));
        }
        if (password.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("message", "Mật khẩu phải có ít nhất 6 ký tự!"));
        }
        if (userRepository.existsByUserCode(userCode)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Mã sinh viên/giảng viên này đã tồn tại!"));
        }
        if (userRepository.findByEmail(email).isPresent()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Email này đã được đăng ký tài khoản!"));
        }

        // Chỉ cho phép tự đăng ký vai trò Sinh viên hoặc Giảng viên để đảm bảo an toàn phân quyền
        String safeRole = "LECTURER".equals(requestedRole) ? "LECTURER" : "STUDENT";

        User newUser = User.builder()
                .userCode(userCode)
                .fullName(fullName)
                .email(email)
                .passwordHash(password)
                .role(safeRole)
                .status("ACTIVE")
                .build();

        User saved = userRepository.save(newUser);

        return ResponseEntity.ok(Map.of(
                "message", "Đăng ký tài khoản thành công! Bạn có thể đăng nhập ngay.",
                "id", saved.getId(),
                "userCode", saved.getUserCode(),
                "fullName", saved.getFullName(),
                "role", saved.getRole()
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