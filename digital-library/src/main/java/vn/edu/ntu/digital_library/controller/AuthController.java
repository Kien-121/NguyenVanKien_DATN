package vn.edu.ntu.digital_library.controller;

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
@RequiredArgsConstructor
public class AuthController {

    private final UserRepository userRepository;

    // 1. API Đăng nhập bằng Mã SV/GV (userCode) hoặc Email
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> credentials) {
        String username = credentials.get("username"); // Có thể nhập SV2026001 hoặc email
        String password = credentials.get("password");

        Optional<User> userOpt = userRepository.findByUserCode(username);
        if (userOpt.isEmpty()) {
            userOpt = userRepository.findByEmail(username);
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
                "role", user.getRole()
        ));
    }

    // 2. API Tạo tài khoản mới (Dành cho Admin / Đăng ký)
    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody User newUser) {
        if (userRepository.existsByUserCode(newUser.getUserCode())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Mã người dùng đã tồn tại!"));
        }
        if (newUser.getRole() == null) newUser.setRole("STUDENT");
        if (newUser.getStatus() == null) newUser.setStatus("ACTIVE");

        User saved = userRepository.save(newUser);
        return ResponseEntity.ok(saved);
    }

    // 3. API Lấy danh sách toàn bộ người dùng (Cho trang Admin)
    @GetMapping("/users")
    public List<User> getAllUsers() {
        return userRepository.findAll();
    }
}