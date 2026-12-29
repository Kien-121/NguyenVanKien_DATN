import axios from 'axios';

const axiosClient = axios.create({
    baseURL: 'http://localhost:8080/api',
});

export const libraryApi = {
    // 0. Xác thực & Quản lý người dùng (Auth & RBAC)
    login: (username, password) => axiosClient.post('/auth/login', { username, password }),
    register: (data) => axiosClient.post('/auth/register', data),
    getAllUsers: () => axiosClient.get('/auth/users'),
    toggleUserStatus: (userId) => axiosClient.put(`/auth/users/${userId}/toggle-status`),
    updateUserRole: (userId, role) => axiosClient.put(`/auth/users/${userId}/role`, { role }),
    // 1. Thống kê Dashboard
    getStats: () => axiosClient.get('/dashboard/stats'),

    // 2. Chuyên ngành (Categories)
    getCategories: () => axiosClient.get('/categories'),

    // 3. Lấy danh sách & Tìm kiếm tài liệu
    getAllDocuments: () => axiosClient.get('/documents'),

    searchDocuments: (keyword = '', categoryId = '', accessType = '') => {
        if (!keyword && !categoryId && !accessType) {
            return axiosClient.get('/documents');
        }
        const params = {};
        if (keyword) params.keyword = keyword;
        if (categoryId) params.categoryId = categoryId;
        if (accessType) params.accessType = accessType;
        return axiosClient.get('/documents/search', { params });
    },

    // 4. Upload tài liệu PDF lên MinIO + MySQL
    uploadDocument: (formData) => axiosClient.post('/documents', formData),

    // 5. Kích hoạt Gemini AI tóm tắt sách
    analyzeWithAi: (docId) => axiosClient.post(`/documents/${docId}/analyze-ai`),

    // 6. Xem bản tóm tắt AI đã lưu
    getAiInsight: (docId) => axiosClient.get(`/documents/${docId}/ai-insight`),

    // 7. Mở phiên đọc sách bảo mật DRM (Presigned URL 15 phút)
    openReadingSession: (docId, userId) =>
        axiosClient.post(`/documents/${docId}/read-session?userId=${userId}`),

    // 8. Xóa tài liệu
    deleteDocument: (docId) => axiosClient.delete(`/documents/${docId}`),

    // 9. Chat Hỏi - Đáp trực tiếp với nội dung file PDF
    askDocumentAi: (docId, question) =>
        axiosClient.post(`/documents/${docId}/ask-ai`, { question }),
    // 10. Đường dẫn tải file PDF trực tiếp cho Tài liệu Mở (OPEN_ACCESS)
    getDownloadUrl: (docId) => `http://localhost:8080/api/documents/${docId}/download`,
    // 11. Thủ thư AI tư vấn & tìm tài liệu
    chatWithLibrary: (message) => axiosClient.post('/documents/library-chat', { message }),
    // 12. Quản lý Danh mục chuyên ngành
    getCategories: () => axiosClient.get('/categories'),
    createCategory: (data) => axiosClient.post('/categories', data),
    updateCategory: (id, data) => axiosClient.put(`/categories/${id}`, data),
    deleteCategory: (id) => axiosClient.delete(`/categories/${id}`),

 // 13. Quản lý Phiếu mượn trả & Thống kê thư viện
    getAllLoans: () => axiosClient.get('/management/loans'),
    createLoan: (data) => axiosClient.post('/management/loans', data),
    returnLoan: (id) => axiosClient.put(`/management/loans/${id}/return`),
    getLibraryStats: () => axiosClient.get('/management/stats'),
    requestLoan: (data) => axiosClient.post('/management/loans/request', data),
    getUserLoans: (userId) => axiosClient.get(`/management/loans/user/${userId}`),
    approveLoan: (id) => axiosClient.put(`/management/loans/${id}/approve`),
    requestReturnLoan: (id) => axiosClient.put(`/management/loans/${id}/request-return`),
    rejectLoan: (id, reason) => axiosClient.put(`/management/loans/${id}/reject`, { reason }),
};

export default axiosClient;