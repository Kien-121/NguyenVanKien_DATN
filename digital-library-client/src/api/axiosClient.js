import axios from 'axios';

const axiosClient = axios.create({
    baseURL: 'http://localhost:8080/api',
});

export const libraryApi = {
    // 1. Thống kê Dashboard
    getStats: () => axiosClient.get('/dashboard/stats'),

    // 2. Chuyên ngành (Categories)
    getCategories: () => axiosClient.get('/categories'),

    // 3. Tìm kiếm & Lọc tài liệu
    searchDocuments: (keyword = '', categoryId = '') => {
        const params = {};
        if (keyword) params.keyword = keyword;
        if (categoryId) params.categoryId = categoryId;
        return axiosClient.get('/documents/search', { params });
    },

    // 4. Upload tài liệu PDF lên MinIO + MySQL
    uploadDocument: (formData) => axiosClient.post('/documents', formData, ),

    // 5. Kích hoạt Gemini AI tóm tắt sách
    analyzeWithAi: (docId) => axiosClient.post(`/documents/${docId}/analyze-ai`),

    // 6. Xem bản tóm tắt AI đã lưu
    getAiInsight: (docId) => axiosClient.get(`/documents/${docId}/ai-insight`),

    // 7. Mở phiên đọc sách bảo mật DRM (Presigned URL 15 phút)
    openReadingSession: (docId, userId = 1) =>
        axiosClient.post(`/documents/${docId}/read-session?userId=${userId}`),

    // 8. Xóa tài liệu
    deleteDocument: (docId) => axiosClient.delete(`/documents/${docId}`),
};

export default axiosClient;