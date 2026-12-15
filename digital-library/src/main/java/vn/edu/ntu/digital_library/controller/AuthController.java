package vn.edu.ntu.digital_library.controller;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;
import vn.edu.ntu.digital_library.entity.User;
import vn.edu.ntu.digital_library.repository.UserRepository;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class AuthController {

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private static final Set<String> VALID_ROLES = Set.of("STUDENT", "LECTURER", "LIBRARIAN", "ADMIN");

    // Tự động khởi tạo tài khoản mẫu & chuyển đổi mật khẩu chữ thường cũ sang BCrypt
    @PostConstruct
    public void initDefaultUsers() {
        createSampleUserIfNotExist("SV2026001", "Nguyễn Văn Kiên", "kiennv@ntu.edu.vn", "123456", "STUDENT");
        createSampleUserIfNotExist("GV2026001", "TS. Trần Văn Giảng", "giangtv@ntu.edu.vn", "123456", "LECTURER");
        createSampleUserIfNotExist("TT2026001", "Lê Thị Thủ Thư", "thuthu@ntu.edu.vn", "123456", "LIBRARIAN");
        createSampleUserIfNotExist("AD2026001", "Quản Trị Hệ Thống", "admin@ntu.edu.vn", "123456", "ADMIN");

        migratePlainTextPasswords();
    }

    private void createSampleUserIfNotExist(String code, String name, String email, String rawPass, String role) {
        if (!userRepository.existsByUserCode(code)) {
            userRepository.save(User.builder()
                    .userCode(code)
                    .fullName(name)
                    .email(email)
                    .passwordHash(passwordEncoder.encode(rawPass))
                    .role(role)
                    .status("ACTIVE")
                    .build());
        }
    }

    // Tự động mã hóa các mật khẩu cũ chưa ở định dạng BCrypt ($2a$, $2b$, $2y$)
    private void migratePlainTextPasswords() {
        List<User> allUsers = userRepository.findAll();
        for (User user : allUsers) {
            String currentHash = user.getPasswordHash();
            if (currentHash != null && !currentHash.startsWith("$2a$") && !currentHash.startsWith("$2b$") && !currentHash.startsWith("$2y$")) {
                user.setPasswordHash(passwordEncoder.encode(currentHash));
                userRepository.save(user);
            }
        }
    }

    // 1. API Đăng nhập (So khớp mật khẩu bằng BCrypt)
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

        if (userOpt.isEmpty() || !passwordEncoder.matches(password, userOpt.get().getPasswordHash())) {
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

    // 2. API Đăng ký tài khoản mới (Mã hóa mật khẩu bằng BCrypt trước khi lưu)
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

        String safeRole = "LECTURER".equals(requestedRole) ? "LECTURER" : "STUDENT";

        User newUser = User.builder()
                .userCode(userCode)
                .fullName(fullName)
                .email(email)
                .passwordHash(passwordEncoder.encode(password))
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

    // 3. API Lấy danh sách toàn bộ người dùng (Dành cho Admin)
    @GetMapping("/users")
    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    // 4. API Khóa / Mở khóa tài khoản người dùng (Dành cho Admin)
    @PutMapping("/users/{id}/toggle-status")
    public ResponseEntity<?> toggleUserStatus(@PathVariable Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng ID: " + id));
        String newStatus = "ACTIVE".equalsIgnoreCase(user.getStatus()) ? "LOCKED" : "ACTIVE";
        user.setStatus(newStatus);
        userRepository.save(user);
        return ResponseEntity.ok(user);
    }

    // 5. API Thay đổi Vai trò (Role) người dùng (Dành cho Admin)
    @PutMapping("/users/{id}/role")
    public ResponseEntity<?> updateUserRole(
            @PathVariable Long id,
            @RequestBody Map<String, String> payload
    ) {
        String newRole = payload.get("role") != null ? payload.get("role").trim().toUpperCase() : "";
        if (!VALID_ROLES.contains(newRole)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vai trò không hợp lệ!"));
        }

        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng ID: " + id));

        user.setRole(newRole);
        User updated = userRepository.save(user);

        return ResponseEntity.ok(Map.of(
                "message", "Đã cập nhật vai trò cho " + updated.getFullName() + " thành " + newRole,
                "user", updated
        ));
    }
}