import React, { useState } from 'react';
import { libraryApi } from '../api/axiosClient';
import {
    FolderPlus, UploadCloud, FileText, Trash2, Edit3,
    CheckCircle, Lock, Globe, Sparkles, Database
} from 'lucide-react';

export default function CatalogAndUploadManager({ documents, categories, onRefreshData }) {
    // State quản lý Danh mục
    const [catForm, setCatForm] = useState({ id: null, name: '', description: '' });
    const [catLoading, setCatLoading] = useState(false);

    // State Upload tài liệu PDF lên MinIO
    const [uploadForm, setUploadForm] = useState({
        title: '',
        author: '',
        publisher: 'NXB Đại học Quốc gia',
        publishYear: new Date().getFullYear(),
        categoryId: categories[0]?.id || '',
        accessType: 'DRM_RESTRICTED',
        licenseType: 'Bản quyền nội bộ NTU'
    });
    const [pdfFile, setPdfFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [uploadResult, setUploadResult] = useState(null);
    const [analyzingId, setAnalyzingId] = useState(null);

    // Xử lý Thêm / Cập nhật Danh mục
    const handleSaveCategory = async (e) => {
        e.preventDefault();
        if (!catForm.name.trim()) return;
        setCatLoading(true);
        try {
            if (catForm.id) {
                await libraryApi.updateCategory(catForm.id, catForm);
            } else {
                await libraryApi.createCategory(catForm);
            }
            setCatForm({ id: null, name: '', description: '' });
            await onRefreshData();
        } catch (err) {
            alert('Lỗi lưu danh mục: ' + (err.response?.data?.message || err.message));
        } finally {
            setCatLoading(false);
        }
    };

    const handleDeleteCategory = async (id, name) => {
        if (!window.confirm(`Xóa chuyên ngành "${name}"? Lưu ý: Cần chuyển hết sách thuộc chuyên ngành này trước.`)) return;
        try {
            await libraryApi.deleteCategory(id);
            await onRefreshData();
        } catch (err) {
            alert('Không thể xóa chuyên ngành đang có tài liệu!');
        }
    };

    // Xử lý Upload PDF lên MinIO + Lưu MySQL
    const handleUploadPdf = async (e) => {
        e.preventDefault();
        if (!pdfFile) {
            alert('Vui lòng chọn tệp PDF cần tải lên MinIO!');
            return;
        }
        const formData = new FormData();
        formData.append('title', uploadForm.title);
        formData.append('author', uploadForm.author);
        formData.append('publisher', uploadForm.publisher);
        formData.append('publishYear', uploadForm.publishYear);
        formData.append('categoryId', uploadForm.categoryId || categories[0]?.id);
        formData.append('accessType', uploadForm.accessType);
        formData.append('licenseType', uploadForm.licenseType);
        formData.append('file', pdfFile);

        setUploading(true);
        setUploadResult(null);
        try {
            const res = await libraryApi.uploadDocument(formData);
            setUploadResult(res.data);
            setUploadForm({
                ...uploadForm,
                title: '',
                author: ''
            });
            setPdfFile(null);
            await onRefreshData();
        } catch (err) {
            alert('Lỗi tải tệp lên MinIO: ' + (err.response?.data?.message || err.message));
        } finally {
            setUploading(false);
        }
    };

    const handleTriggerAi = async (docId) => {
        setAnalyzingId(docId);
        try {
            await libraryApi.analyzeDocumentAi(docId);
            alert('Gemini AI đã đọc và tóm tắt xong tài liệu!');
            await onRefreshData();
        } catch (err) {
            alert('Lỗi phân tích AI: ' + (err.response?.data?.message || err.message));
        } finally {
            setAnalyzingId(null);
        }
    };

    const handleDeleteDoc = async (docId, title) => {
        if (!window.confirm(`Xóa vĩnh viễn "${title}" khỏi MinIO và MySQL?`)) return;
        try {
            await libraryApi.deleteDocument(docId);
            await onRefreshData();
        } catch (err) {
            alert('Lỗi xóa tài liệu: ' + err.message);
        }
    };

    return (
        <div className="container py-4">
            <div className="row g-4">
                {/* CỘT TRÁI: QUẢN LÝ DANH MỤC CHUYÊN NGÀNH */}
                <div className="col-12 col-lg-4">
                    <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                        <div className="card-header text-white fw-bold py-3 d-flex align-items-center gap-2" style={{ backgroundColor: '#0f294a' }}>
                            <FolderPlus size={18} className="text-warning" />
                            Quản lý Danh mục Chuyên ngành
                        </div>
                        <div className="card-body">
                            <form onSubmit={handleSaveCategory} className="mb-4">
                                <div className="mb-2">
                                    <label className="form-label small fw-semibold">Tên chuyên ngành / Khoa (*)</label>
                                    <input
                                        type="text"
                                        className="form-control form-control-sm"
                                        placeholder="VD: Công nghệ thông tin"
                                        required
                                        value={catForm.name}
                                        onChange={e => setCatForm({ ...catForm, name: e.target.value })}
                                    />
                                </div>
                                <div className="mb-3">
                                    <label className="form-label small fw-semibold">Mô tả ngắn</label>
                                    <input
                                        type="text"
                                        className="form-control form-control-sm"
                                        placeholder="Ghi chú phạm vi học liệu..."
                                        value={catForm.description || ''}
                                        onChange={e => setCatForm({ ...catForm, description: e.target.value })}
                                    />
                                </div>
                                <div className="d-flex gap-2">
                                    <button type="submit" className="btn btn-sm btn-warning fw-bold flex-grow-1" disabled={catLoading}>
                                        {catForm.id ? 'Cập nhật danh mục' : '+ Thêm chuyên ngành'}
                                    </button>
                                    {catForm.id && (
                                        <button
                                            type="button"
                                            className="btn btn-sm btn-outline-secondary"
                                            onClick={() => setCatForm({ id: null, name: '', description: '' })}
                                        >
                                            Hủy
                                        </button>
                                    )}
                                </div>
                            </form>

                            <h6 className="fw-bold small text-uppercase text-muted mb-2">Danh sách chuyên ngành ({categories.length})</h6>
                            <div className="list-group list-group-flush border rounded-3 overflow-hidden">
                                {categories.map(cat => (
                                    <div key={cat.id} className="list-group-item d-flex justify-content-between align-items-center py-2">
                                        <div>
                                            <div className="fw-semibold small">{cat.name}</div>
                                            {cat.description && <div className="text-muted" style={{ fontSize: '11px' }}>{cat.description}</div>}
                                        </div>
                                        <div className="d-flex gap-1">
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-light p-1"
                                                title="Sửa"
                                                onClick={() => setCatForm({ id: cat.id, name: cat.name, description: cat.description || '' })}
                                            >
                                                <Edit3 size={14} className="text-primary" />
                                            </button>
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-light p-1"
                                                title="Xóa"
                                                onClick={() => handleDeleteCategory(cat.id, cat.name)}
                                            >
                                                <Trash2 size={14} className="text-danger" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* CỘT PHẢI: TẢI TỆP PDF LÊN MINIO & QUẢN LÝ KHO SÁCH */}
                <div className="col-12 col-lg-8">
                    <div className="card border-0 shadow-sm rounded-4 overflow-hidden mb-4">
                        <div className="card-header text-white fw-bold py-3 d-flex justify-content-between align-items-center" style={{ backgroundColor: '#0f294a' }}>
                            <span className="d-flex align-items-center gap-2">
                                <UploadCloud size={19} className="text-warning" />
                                Tải tệp PDF lên MinIO Storage & Biên mục Sách
                            </span>
                            <span className="badge bg-warning text-dark d-flex align-items-center gap-1">
                                <Database size={12} /> Bucket: ntu-digital-library
                            </span>
                        </div>
                        <div className="card-body">
                            {uploadResult && (
                                <div className="alert alert-success py-2 small d-flex align-items-center gap-2">
                                    <CheckCircle size={16} />
                                    <div>
                                        <strong>Upload MinIO thành công!</strong> Object Path: <code>{uploadResult.minioObjectName}</code>
                                    </div>
                                </div>
                            )}

                            <form onSubmit={handleUploadPdf}>
                                <div className="row g-3">
                                    <div className="col-md-8">
                                        <label className="form-label small fw-semibold">Tên giáo trình / Tài liệu (*)</label>
                                        <input
                                            type="text"
                                            className="form-control form-control-sm"
                                            placeholder="Nhập nhan đề tài liệu..."
                                            required
                                            value={uploadForm.title}
                                            onChange={e => setUploadForm({ ...uploadForm, title: e.target.value })}
                                        />
                                    </div>
                                    <div className="col-md-4">
                                        <label className="form-label small fw-semibold">Chuyên ngành (*)</label>
                                        <select
                                            className="form-select form-select-sm"
                                            required
                                            value={uploadForm.categoryId}
                                            onChange={e => setUploadForm({ ...uploadForm, categoryId: e.target.value })}
                                        >
                                            <option value="">-- Chọn chuyên ngành --</option>
                                            {categories.map(c => (
                                                <option key={c.id} value={c.id}>{c.name}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="col-md-5">
                                        <label className="form-label small fw-semibold">Tác giả (*)</label>
                                        <input
                                            type="text"
                                            className="form-control form-control-sm"
                                            placeholder="Họ tên tác giả..."
                                            required
                                            value={uploadForm.author}
                                            onChange={e => setUploadForm({ ...uploadForm, author: e.target.value })}
                                        />
                                    </div>
                                    <div className="col-md-4">
                                        <label className="form-label small fw-semibold">Nhà xuất bản</label>
                                        <input
                                            type="text"
                                            className="form-control form-control-sm"
                                            value={uploadForm.publisher}
                                            onChange={e => setUploadForm({ ...uploadForm, publisher: e.target.value })}
                                        />
                                    </div>
                                    <div className="col-md-3">
                                        <label className="form-label small fw-semibold">Năm XB</label>
                                        <input
                                            type="number"
                                            className="form-control form-control-sm"
                                            value={uploadForm.publishYear}
                                            onChange={e => setUploadForm({ ...uploadForm, publishYear: e.target.value })}
                                        />
                                    </div>

                                    <div className="col-md-6">
                                        <label className="form-label small fw-semibold">Chính sách bản quyền (*)</label>
                                        <select
                                            className="form-select form-select-sm"
                                            value={uploadForm.accessType}
                                            onChange={e => setUploadForm({
                                                ...uploadForm,
                                                accessType: e.target.value,
                                                licenseType: e.target.value === 'OPEN_ACCESS' ? 'Tài liệu Mở (Creative Commons)' : 'Bản quyền nội bộ NTU'
                                            })}
                                        >
                                            <option value="DRM_RESTRICTED">🔒 Bản quyền DRM (Chỉ đọc trực tuyến)</option>
                                            <option value="OPEN_ACCESS">🌐 Tài liệu Mở (Cho phép tải PDF)</option>
                                        </select>
                                    </div>

                                    <div className="col-md-6">
                                        <label className="form-label small fw-semibold">Chọn tệp định dạng PDF (*)</label>
                                        <input
                                            type="file"
                                            accept="application/pdf"
                                            className="form-control form-control-sm"
                                            required
                                            onChange={e => setPdfFile(e.target.files[0])}
                                        />
                                    </div>

                                    <div className="col-12 d-flex justify-content-between align-items-center pt-2">
                                        <span className="text-muted small">
                                            {pdfFile ? `Đã chọn: ${pdfFile.name} (${(pdfFile.size / 1024 / 1024).toFixed(2)} MB)` : 'Hỗ trợ tệp PDF tối đa 50MB'}
                                        </span>
                                        <button
                                            type="submit"
                                            className="btn btn-sm text-white fw-bold px-4 py-2"
                                            style={{ backgroundColor: '#0f294a' }}
                                            disabled={uploading}
                                        >
                                            {uploading ? 'Đang đẩy tệp lên MinIO...' : 'Lưu & Tải lên MinIO'}
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>

                    {/* BẢNG DANH MỤC TÀI LIỆU HIỆN CÓ */}
                    <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                        <div className="card-header bg-white py-3 fw-bold d-flex justify-content-between align-items-center">
                            <span className="d-flex align-items-center gap-2">
                                <FileText size={18} className="text-primary" />
                                Kho Tài liệu số đã lưu trữ ({documents.length})
                            </span>
                        </div>
                        <div className="table-responsive">
                            <table className="table table-hover align-middle mb-0 small">
                                <thead className="table-light">
                                    <tr>
                                        <th>Tên tài liệu</th>
                                        <th>Chuyên ngành</th>
                                        <th>Quyền</th>
                                        <th className="text-end">Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {documents.map(doc => (
                                        <tr key={doc.id}>
                                            <td>
                                                <div className="fw-bold">{doc.title}</div>
                                                <div className="text-muted" style={{ fontSize: '11px' }}>
                                                    Tác giả: {doc.author} • {doc.viewCount || 0} lượt đọc
                                                </div>
                                            </td>
                                            <td><span className="badge bg-secondary">{doc.category?.name || 'N/A'}</span></td>
                                            <td>
                                                {doc.accessType === 'OPEN_ACCESS' ? (
                                                    <span className="badge bg-success-subtle text-success d-inline-flex align-items-center gap-1">
                                                        <Globe size={11} /> Mở
                                                    </span>
                                                ) : (
                                                    <span className="badge bg-warning-subtle text-warning-emphasis d-inline-flex align-items-center gap-1">
                                                        <Lock size={11} /> DRM
                                                    </span>
                                                )}
                                            </td>
                                            <td className="text-end text-nowrap">
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-primary me-1"
                                                    disabled={analyzingId === doc.id}
                                                    onClick={() => handleTriggerAi(doc.id)}
                                                    title="Tóm tắt bằng Gemini AI"
                                                >
                                                    <Sparkles size={13} /> {analyzingId === doc.id ? 'Đang chạy...' : 'AI Tóm tắt'}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-danger"
                                                    onClick={() => handleDeleteDoc(doc.id, doc.title)}
                                                    title="Xóa khỏi MinIO & MySQL"
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}