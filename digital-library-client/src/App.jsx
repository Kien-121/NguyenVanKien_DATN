import React, { useEffect, useState } from 'react';
import { libraryApi } from './api/axiosClient';
import { BookOpen, Upload, Sparkles, Search, Trash2, Eye, FileText, Layers, Users } from 'lucide-react';

export default function App() {
    // Khởi tạo sẵn 5 Khoa của ĐH Nguyễn Trãi để ô chọn luôn hiển thị ngay lập tức
    const defaultCategories = [
        { id: 1, name: 'Khoa CNTT & Chuyển đổi số' },
        { id: 2, name: 'Khoa Quản trị kinh doanh' },
        { id: 3, name: 'Khoa Thiết kế đồ họa & Kiến trúc' },
        { id: 4, name: 'Khoa Ngôn ngữ & Văn hóa' },
        { id: 5, name: 'Khoa Tài chính - Kế toán' }
    ];

    const [stats, setStats] = useState(null);
    const [categories, setCategories] = useState(defaultCategories);
    const [documents, setDocuments] = useState([]);
    const [keyword, setKeyword] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('');
    const [loading, setLoading] = useState(false);

    // State cho Modal Upload tài liệu (mặc định chọn sẵn categoryId: 1)
    const [showUpload, setShowUpload] = useState(false);
    const [uploadForm, setUploadForm] = useState({
        title: '',
        author: '',
        publisher: 'ĐH Nguyễn Trãi',
        publishYear: 2026,
        categoryId: 1,
        file: null
    });
    const [uploading, setUploading] = useState(false);

    // State cho Khung đọc sách DRM & Gemini AI Insight
    const [activeDoc, setActiveDoc] = useState(null);
    const [readingSession, setReadingSession] = useState(null);
    const [aiInsight, setAiInsight] = useState(null);
    const [aiLoading, setAiLoading] = useState(false);

    useEffect(() => {
        fetchInitialData();
    }, []);

    // Tách riêng từng API để nếu 1 API lỗi thì các phần khác vẫn chạy bình thường
    const fetchInitialData = async () => {
        setLoading(true);
        try {
            const catRes = await libraryApi.getCategories();
            if (catRes.data && catRes.data.length > 0) {
                setCategories(catRes.data);
                setUploadForm(prev => ({ ...prev, categoryId: catRes.data[0].id }));
            }
        } catch (err) {
            console.warn('Đang dùng danh sách Khoa mặc định:', err.message);
        }

        try {
            const docRes = await libraryApi.searchDocuments('', '');
            setDocuments(docRes.data || []);
        } catch (err) {
            console.error('Lỗi tải danh sách tài liệu:', err.message);
        }

        try {
            const statsRes = await libraryApi.getStats();
            setStats(statsRes.data);
        } catch (err) {
            console.error('Lỗi tải thống kê:', err.message);
        } finally {
            setLoading(false);
        }
    };   
    

    // Xử lý tìm kiếm
    const handleSearch = async (e) => {
        if (e) e.preventDefault();
        setLoading(true);
        try {
            const res = await libraryApi.searchDocuments(keyword, selectedCategory);
            setDocuments(res.data);
        } catch (err) {
            alert('Không thể tìm kiếm tài liệu!');
        } finally {
            setLoading(false);
        }
    };

    // Xử lý Upload sách mới lên MinIO + MySQL
    const handleUploadSubmit = async (e) => {
        e.preventDefault();
        if (!uploadForm.file) {
            alert('Vui lòng chọn file PDF!');
            return;
        }
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('title', uploadForm.title);
            formData.append('author', uploadForm.author);
            formData.append('publisher', uploadForm.publisher);
            formData.append('publishYear', uploadForm.publishYear);
            formData.append('categoryId', uploadForm.categoryId);
            formData.append('file', uploadForm.file);

            await libraryApi.uploadDocument(formData);
            alert('Upload tài liệu lên MinIO thành công!');
            setShowUpload(false);
            setUploadForm({
                title: '',
                author: '',
                publisher: 'ĐH Nguyễn Trãi',
                publishYear: 2026,
                categoryId: categories[0]?.id || '',
                file: null
            });
            fetchInitialData();
        } catch (err) {
            alert('Lỗi upload: ' + (err.response?.data?.message || err.message));
        } finally {
            setUploading(false);
        }
    };

    // Mở phiên đọc sách trực tuyến (Presigned URL 15 phút)
    const handleOpenReader = async (doc) => {
        setActiveDoc(doc);
        setReadingSession(null);
        setAiInsight(null);

        try {
            // 1. Tạo phiên đọc DRM (Mặc định userId = 1 là Nguyễn Văn Kiên)
            const sessionRes = await libraryApi.openReadingSession(doc.id, 1);
            setReadingSession(sessionRes.data);

            // 2. Kiểm tra xem sách đã có bản tóm tắt AI chưa
            try {
                const aiRes = await libraryApi.getAiInsight(doc.id);
                setAiInsight(aiRes.data);
            } catch {
                setAiInsight(null); // Chưa phân tích AI
            }

            fetchInitialData(); // Cập nhật lại lượt xem
        } catch (err) {
            alert('Không thể mở phiên đọc sách (Hãy kiểm tra bảng users đã có id=1 chưa): ' + err.message);
        }
    };

    // Gọi Gemini AI phân tích tài liệu PDF
    const handleTriggerAi = async (docId) => {
        setAiLoading(true);
        try {
            const res = await libraryApi.analyzeWithAi(docId);
            setAiInsight({
                summary: res.data.summary,
                extractedKeywords: res.data.keywords,
                generatedAt: res.data.generatedAt
            });
            fetchInitialData();
        } catch (err) {
            alert('Lỗi gọi Gemini AI: ' + (err.response?.data?.message || err.message));
        } finally {
            setAiLoading(false);
        }
    };

    // Xóa tài liệu
    const handleDelete = async (docId) => {
        if (!window.confirm('Bạn có chắc chắn muốn xóa tài liệu này khỏi MinIO và MySQL?')) return;
        try {
            await libraryApi.deleteDocument(docId);
            if (activeDoc?.id === docId) setActiveDoc(null);
            fetchInitialData();
        } catch (err) {
            alert('Lỗi xóa tài liệu: ' + err.message);
        }
    };

    return (
        <div className="min-vh-100 bg-light">
            {/* Thanh điều hướng Header */}
            <nav className="navbar navbar-dark bg-primary shadow-sm py-3">
                <div className="container">
                    <span className="navbar-brand fw-bold d-flex align-items-center gap-2 fs-4">
                        <BookOpen size={28} />
                        THƯ VIỆN SỐ - ĐẠI HỌC NGUYỄN TRÃI (NTU)
                    </span>
                    <button
                        className="btn btn-light fw-semibold d-flex align-items-center gap-2 text-primary"
                        onClick={() => setShowUpload(!showUpload)}
                    >
                        <Upload size={18} />
                        {showUpload ? 'Đóng khung Upload' : 'Tải lên Giáo trình / Đồ án (PDF)'}
                    </button>
                </div>
            </nav>

            <div className="container py-4">
                {/* 1. Thống kê tổng quan Dashboard */}
                {stats && (
                    <div className="row g-3 mb-4">
                        <div className="col-md-3">
                            <div className="card border-0 shadow-sm h-100">
                                <div className="card-body d-flex align-items-center justify-content-between">
                                    <div>
                                        <div className="text-muted small fw-semibold">TỔNG TÀI LIỆU SỐ</div>
                                        <h3 className="fw-bold text-primary mb-0">{stats.totalDocuments}</h3>
                                    </div>
                                    <FileText size={36} className="text-primary opacity-75" />
                                </div>
                            </div>
                        </div>
                        <div className="col-md-3">
                            <div className="card border-0 shadow-sm h-100">
                                <div className="card-body d-flex align-items-center justify-content-between">
                                    <div>
                                        <div className="text-muted small fw-semibold">CHUYÊN NGÀNH</div>
                                        <h3 className="fw-bold text-success mb-0">{stats.totalCategories}</h3>
                                    </div>
                                    <Layers size={36} className="text-success opacity-75" />
                                </div>
                            </div>
                        </div>
                        <div className="col-md-3">
                            <div className="card border-0 shadow-sm h-100">
                                <div className="card-body d-flex align-items-center justify-content-between">
                                    <div>
                                        <div className="text-muted small fw-semibold">PHIÊN ĐỌC BẢO MẬT (DRM)</div>
                                        <h3 className="fw-bold text-warning mb-0">{stats.totalReadingSessions}</h3>
                                    </div>
                                    <Eye size={36} className="text-warning opacity-75" />
                                </div>
                            </div>
                        </div>
                        <div className="col-md-3">
                            <div className="card border-0 shadow-sm h-100">
                                <div className="card-body d-flex align-items-center justify-content-between">
                                    <div>
                                        <div className="text-muted small fw-semibold">ĐÃ PHÂN TÍCH GEMINI AI</div>
                                        <h3 className="fw-bold text-danger mb-0">{stats.totalAiAnalyzed}</h3>
                                    </div>
                                    <Sparkles size={36} className="text-danger opacity-75" />
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 2. Form Upload Tài liệu mới lên MinIO */}
                {showUpload && (
                    <div className="card border-primary shadow mb-4">
                        <div className="card-header bg-primary text-white fw-bold">
                            Tải tài liệu PDF mới lên Kho lưu trữ MinIO (Bucket: ntu-digital-library)
                        </div>
                        <div className="card-body">
                            <form onSubmit={handleUploadSubmit} className="row g-3">
                                <div className="col-md-4">
                                    <label className="form-label fw-semibold">Tên giáo trình / Tài liệu (*)</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        required
                                        value={uploadForm.title}
                                        onChange={e => setUploadForm({ ...uploadForm, title: e.target.value })}
                                        placeholder="VD: Giáo trình Lập trình Java Spring Boot"
                                    />
                                </div>
                                <div className="col-md-3">
                                    <label className="form-label fw-semibold">Tác giả (*)</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        required
                                        value={uploadForm.author}
                                        onChange={e => setUploadForm({ ...uploadForm, author: e.target.value })}
                                        placeholder="VD: Nguyễn Văn Kiên"
                                    />
                                </div>
                                <div className="col-md-3">
                                    <label className="form-label fw-semibold">Khoa / Chuyên ngành (*)</label>
                                    <select
                                        className="form-select"
                                        value={uploadForm.categoryId}
                                        onChange={e => setUploadForm({ ...uploadForm, categoryId: e.target.value })}
                                        required
                                    >
                                        {categories.map(cat => (
                                            <option key={cat.id} value={cat.id}>{cat.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="col-md-2">
                                    <label className="form-label fw-semibold">Năm XB</label>
                                    <input
                                        type="number"
                                        className="form-control"
                                        value={uploadForm.publishYear}
                                        onChange={e => setUploadForm({ ...uploadForm, publishYear: e.target.value })}
                                    />
                                </div>
                                <div className="col-md-9">
                                    <label className="form-label fw-semibold">Chọn file PDF (*)</label>
                                    <input
                                        type="file"
                                        accept="application/pdf"
                                        className="form-control"
                                        required
                                        onChange={e => setUploadForm({ ...uploadForm, file: e.target.files[0] })}
                                    />
                                </div>
                                <div className="col-md-3 d-flex align-items-end">
                                    <button type="submit" className="btn btn-success w-100 fw-bold" disabled={uploading}>
                                        {uploading ? 'Đang đẩy lên MinIO...' : 'Lưu & Đẩy lên MinIO'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* 3. Thanh tìm kiếm và lọc chuyên ngành */}
                <div className="card border-0 shadow-sm mb-4">
                    <div className="card-body">
                        <form onSubmit={handleSearch} className="row g-2">
                            <div className="col-md-6">
                                <input
                                    type="text"
                                    className="form-control"
                                    placeholder="Nhập tên sách, giáo trình hoặc tên tác giả..."
                                    value={keyword}
                                    onChange={(e) => setKeyword(e.target.value)}
                                />
                            </div>
                            <div className="col-md-4">
                                <select
                                    className="form-select"
                                    value={selectedCategory}
                                    onChange={(e) => setSelectedCategory(e.target.value)}
                                >
                                    <option value="">-- Tất cả Khoa / Chuyên ngành --</option>
                                    {categories.map(c => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="col-md-2">
                                <button type="submit" className="btn btn-primary w-100 d-flex align-items-center justify-content-center gap-2">
                                    <Search size={18} /> Tìm kiếm
                                </button>
                            </div>
                        </form>
                    </div>
                </div>

                {/* 4. Danh sách tài liệu & Không gian đọc sách DRM + AI */}
                <div className="row g-4">
                    {/* Cột trái: Danh sách tài liệu */}
                    <div className={activeDoc ? "col-lg-5" : "col-lg-12"}>
                        <div className="card border-0 shadow-sm">
                            <div className="card-header bg-white fw-bold py-3">
                                Danh mục Tài liệu số ({documents.length} tài liệu)
                            </div>
                            <div className="table-responsive">
                                <table className="table table-hover align-middle mb-0">
                                    <thead className="table-light">
                                        <tr>
                                            <th>ID</th>
                                            <th>Tên tài liệu</th>
                                            <th>Chuyên ngành</th>
                                            <th>Lượt đọc</th>
                                            <th className="text-end">Thao tác</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {documents.map(doc => (
                                            <tr key={doc.id} className={activeDoc?.id === doc.id ? "table-primary" : ""}>
                                                <td className="fw-bold">#{doc.id}</td>
                                                <td>
                                                    <div className="fw-semibold text-dark">{doc.title}</div>
                                                    <small className="text-muted">Tác giả: {doc.author} ({doc.publishYear || 'N/A'})</small>
                                                </td>
                                                <td>
                                                    <span className="badge bg-info text-dark">
                                                        {doc.category?.name || 'Chưa phân loại'}
                                                    </span>
                                                </td>
                                                <td>
                                                    <span className="badge bg-secondary">{doc.viewCount} lượt</span>
                                                </td>
                                                <td className="text-end">
                                                    <div className="btn-group btn-group-sm">
                                                        <button
                                                            className="btn btn-primary d-flex align-items-center gap-1"
                                                            onClick={() => handleOpenReader(doc)}
                                                        >
                                                            <BookOpen size={15} /> Đọc & AI
                                                        </button>
                                                        <button
                                                            className="btn btn-outline-danger"
                                                            onClick={() => handleDelete(doc.id)}
                                                            title="Xóa tài liệu"
                                                        >
                                                            <Trash2 size={15} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                        {documents.length === 0 && (
                                            <tr>
                                                <td colSpan="5" className="text-center py-4 text-muted">
                                                    Chưa có tài liệu nào. Hãy bấm nút "Tải lên Giáo trình" ở góc trên bên phải!
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Cột phải: Khung đọc PDF (MinIO Presigned URL) & Tóm tắt Gemini AI */}
                    {activeDoc && (
                        <div className="col-lg-7">
                            {/* Khối 1: Gemini AI Insights */}
                            <div className="card border-0 shadow-sm mb-3">
                                <div className="card-header bg-dark text-white d-flex justify-content-between align-items-center py-2">
                                    <span className="fw-bold d-flex align-items-center gap-2">
                                        <Sparkles size={18} className="text-warning" />
                                        Trợ lý Học thuật Gemini AI — Phân tích nội dung
                                    </span>
                                    <button
                                        className="btn btn-sm btn-warning fw-semibold"
                                        onClick={() => handleTriggerAi(activeDoc.id)}
                                        disabled={aiLoading}
                                    >
                                        {aiLoading ? 'Đang đọc PDF & Phân tích...' : '✨ Tóm tắt lại bằng Gemini AI'}
                                    </button>
                                </div>
                                <div className="card-body">
                                    {aiInsight ? (
                                        <>
                                            <h6 className="fw-bold text-primary mb-1">Tóm tắt nội dung cốt lõi:</h6>
                                            <p className="text-dark mb-3" style={{ lineHeight: '1.6', textAlign: 'justify' }}>
                                                {aiInsight.summary}
                                            </p>
                                            <h6 className="fw-bold text-success mb-2">Từ khóa chuyên ngành trích xuất:</h6>
                                            <div className="d-flex flex-wrap gap-2">
                                                {(aiInsight.extractedKeywords || '').split(',').map((kw, idx) => (
                                                    <span key={idx} className="badge bg-success bg-opacity-10 text-success border border-success px-2 py-1">
                                                        #{kw.trim()}
                                                    </span>
                                                ))}
                                            </div>
                                        </>
                                    ) : (
                                        <div className="text-center py-3 text-muted">
                                            Tài liệu <strong>{activeDoc.title}</strong> chưa có bản tóm tắt AI.
                                            Hãy nhấn nút <strong>"✨ Tóm tắt lại bằng Gemini AI"</strong> ở góc phải!
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Khối 2: Trình đọc PDF trực tuyến từ MinIO Presigned URL */}
                            <div className="card border-0 shadow-sm">
                                <div className="card-header bg-white d-flex justify-content-between align-items-center">
                                    <div>
                                        <span className="fw-bold text-primary">Đang đọc: {activeDoc.title}</span>
                                        {readingSession && (
                                            <div className="small text-muted">
                                                Người đọc: <strong>{readingSession.readerName}</strong> | Link DRM tự hủy lúc: <strong>{new Date(readingSession.expiresAt).toLocaleTimeString()}</strong>
                                            </div>
                                        )}
                                    </div>
                                    <button className="btn btn-sm btn-outline-secondary" onClick={() => setActiveDoc(null)}>
                                        Đóng khung đọc
                                    </button>
                                </div>
                                <div className="card-body p-0">
                                    {readingSession?.presignedUrl ? (
                                        <iframe
                                            src={readingSession.presignedUrl}
                                            title="PDF Reader"
                                            width="100%"
                                            height="600px"
                                            style={{ border: 'none' }}
                                        />
                                    ) : (
                                        <div className="p-5 text-center text-muted">
                                            Đang khởi tạo đường dẫn bảo mật Presigned URL từ MinIO...
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}