import React, { useState, useEffect } from 'react';
import { libraryApi } from '../api/axiosClient';
import {
    BarChart3, BookCheck, Clock, AlertTriangle,
    PlusCircle, CheckCircle2, Users, Eye, BookOpen,
    Hourglass, RotateCcw, Check, XCircle
} from 'lucide-react';

const QUICK_REJECT_REASONS = [
    'Tài liệu bản cứng hiện đã hết tại kho lưu trữ',
    'Độc giả đang có phiếu mượn quá hạn chưa hoàn trả',
    'Tài liệu chỉ phục vụ đọc tại chỗ hoặc bản số DRM',
    'Thông tin đăng ký mượn chưa hợp lệ'
];

export default function LoanAndStatsManager({ documents }) {
    const [stats, setStats] = useState(null);
    const [loans, setLoans] = useState([]);
    const [filterStatus, setFilterStatus] = useState('ALL');
    const [loanForm, setLoanForm] = useState({
        userCode: '',
        documentId: documents[0]?.id || '',
        days: 14,
        note: ''
    });
    const [submitting, setSubmitting] = useState(false);

    // State Modal Từ chối phiếu mượn
    const [rejectModalLoan, setRejectModalLoan] = useState(null);
    const [rejectReason, setRejectReason] = useState('');
    const [rejecting, setRejecting] = useState(false);

    const loadData = async () => {
        try {
            const [statsRes, loansRes] = await Promise.all([
                libraryApi.getLibraryStats(),
                libraryApi.getAllLoans()
            ]);
            setStats(statsRes.data);
            setLoans(loansRes.data || []);
        } catch (err) {
            console.error('Lỗi tải dữ liệu thống kê & mượn trả:', err);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    useEffect(() => {
        if (!loanForm.documentId && documents?.length > 0) {
            setLoanForm(prev => ({ ...prev, documentId: documents[0].id }));
        }
    }, [documents]);

    const handleCreateLoan = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            await libraryApi.createLoan({
                ...loanForm,
                documentId: loanForm.documentId || documents[0]?.id
            });
            setLoanForm({ ...loanForm, userCode: '', note: '' });
            await loadData();
        } catch (err) {
            alert('Lỗi lập phiếu mượn: ' + (err.response?.data?.message || err.message));
        } finally {
            setSubmitting(false);
        }
    };

    const handleApproveLoan = async (loanId) => {
        try {
            await libraryApi.approveLoan(loanId);
            await loadData();
        } catch (err) {
            alert('Lỗi duyệt phiếu mượn: ' + (err.response?.data?.message || err.message));
        }
    };

    const handleConfirmReject = async (e) => {
        e.preventDefault();
        if (!rejectModalLoan) return;
        if (!rejectReason.trim()) {
            alert('Vui lòng nhập hoặc chọn lý do từ chối!');
            return;
        }
        setRejecting(true);
        try {
            await libraryApi.rejectLoan(rejectModalLoan.id, rejectReason.trim());
            setRejectModalLoan(null);
            setRejectReason('');
            await loadData();
        } catch (err) {
            alert('Lỗi từ chối phiếu mượn: ' + (err.response?.data?.message || err.message));
        } finally {
            setRejecting(false);
        }
    };

    const handleReturnLoan = async (loanId) => {
        if (!window.confirm('Xác nhận độc giả đã hoàn trả tài liệu này?')) return;
        try {
            await libraryApi.returnLoan(loanId);
            await loadData();
        } catch (err) {
            alert('Lỗi cập nhật trả sách: ' + (err.response?.data?.message || err.message));
        }
    };

    const pendingCount = loans.filter(l => l.status === 'PENDING').length;
    const returnReqCount = loans.filter(l => l.status === 'RETURN_REQUESTED').length;
    const rejectedCount = loans.filter(l => l.status === 'REJECTED').length;
    const filteredLoans = loans.filter(l => filterStatus === 'ALL' || l.status === filterStatus);
    const maxCategoryCount = stats?.categoryStats?.reduce((max, c) => Math.max(max, c.documentCount), 1) || 1;

    return (
        <div className="container py-4">
            {/* PHẦN 1: THỐNG KÊ TỔNG QUAN THƯ VIỆN */}
            {stats && (
                <>
                    <div className="row g-3 mb-4">
                        <div className="col-6 col-lg-3">
                            <div className="card border-0 shadow-sm rounded-4 p-3 h-100">
                                <div className="d-flex align-items-center gap-3">
                                    <div className="p-3 rounded-3 bg-primary-subtle text-primary"><BookOpen size={22} /></div>
                                    <div>
                                        <div className="fs-4 fw-bold">{stats.totalDocuments}</div>
                                        <div className="text-muted small">Tổng tài liệu ({stats.openAccessCount} Mở / {stats.drmCount} DRM)</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="col-6 col-lg-3">
                            <div className="card border-0 shadow-sm rounded-4 p-3 h-100">
                                <div className="d-flex align-items-center gap-3">
                                    <div className="p-3 rounded-3 bg-success-subtle text-success"><Eye size={22} /></div>
                                    <div>
                                        <div className="fs-4 fw-bold">{stats.totalViews}</div>
                                        <div className="text-muted small">Tổng lượt đọc trực tuyến</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="col-6 col-lg-3">
                            <div className="card border-0 shadow-sm rounded-4 p-3 h-100">
                                <div className="d-flex align-items-center gap-3">
                                    <div className="p-3 rounded-3 bg-warning-subtle text-warning-emphasis"><Clock size={22} /></div>
                                    <div>
                                        <div className="fs-4 fw-bold">{stats.activeLoans}</div>
                                        <div className="text-muted small">Đang mượn ({pendingCount} chờ duyệt / {stats.overdueLoans} quá hạn)</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="col-6 col-lg-3">
                            <div className="card border-0 shadow-sm rounded-4 p-3 h-100">
                                <div className="d-flex align-items-center gap-3">
                                    <div className="p-3 rounded-3 bg-info-subtle text-info-emphasis"><Users size={22} /></div>
                                    <div>
                                        <div className="fs-4 fw-bold">{stats.totalUsers}</div>
                                        <div className="text-muted small">Tài khoản độc giả & cán bộ</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* BIỂU ĐỒ PHÂN BỐ CHUYÊN NGÀNH & TOP TÀI LIỆU ĐỌC NHIỀU */}
                    <div className="row g-4 mb-4">
                        <div className="col-12 col-lg-6">
                            <div className="card border-0 shadow-sm rounded-4 p-3 h-100">
                                <h6 className="fw-bold mb-3 d-flex align-items-center gap-2">
                                    <BarChart3 size={18} className="text-primary" /> Phân bố tài liệu theo Chuyên ngành
                                </h6>
                                {stats.categoryStats.map((item, idx) => (
                                    <div key={idx} className="mb-3">
                                        <div className="d-flex justify-content-between small mb-1">
                                            <span className="fw-semibold">{item.categoryName}</span>
                                            <span className="text-muted">{item.documentCount} tài liệu</span>
                                        </div>
                                        <div className="progress" style={{ height: '8px' }}>
                                            <div
                                                className="progress-bar"
                                                style={{
                                                    width: `${(item.documentCount / maxCategoryCount) * 100}%`,
                                                    backgroundColor: '#0f294a'
                                                }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="col-12 col-lg-6">
                            <div className="card border-0 shadow-sm rounded-4 p-3 h-100">
                                <h6 className="fw-bold mb-3 d-flex align-items-center gap-2">
                                    <BookCheck size={18} className="text-warning" /> Top 5 Tài liệu được tra cứu nhiều nhất
                                </h6>
                                <ul className="list-group list-group-flush small">
                                    {stats.topDocuments.map((doc, idx) => (
                                        <li key={doc.id} className="list-group-item d-flex justify-content-between align-items-center px-0">
                                            <div className="text-truncate pe-2">
                                                <span className="badge bg-warning text-dark me-2">#{idx + 1}</span>
                                                <span className="fw-semibold">{doc.title}</span>
                                            </div>
                                            <span className="badge bg-light text-dark border text-nowrap">
                                                {doc.viewCount || 0} lượt đọc
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* PHẦN 2: QUẢN LÝ PHIẾU MƯỢN TRẢ TÀI LIỆU */}
            <div className="row g-4">
                {/* Form lập phiếu mượn trực tiếp tại quầy */}
                <div className="col-12 col-lg-4">
                    <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                        <div className="card-header text-white fw-bold py-3 d-flex align-items-center gap-2" style={{ backgroundColor: '#0f294a' }}>
                            <PlusCircle size={18} className="text-warning" /> Lập Phiếu mượn Trực tiếp
                        </div>
                        <div className="card-body">
                            <form onSubmit={handleCreateLoan}>
                                <div className="mb-2">
                                    <label className="form-label small fw-semibold">Mã Sinh viên / Giảng viên (*)</label>
                                    <input
                                        type="text"
                                        className="form-control form-control-sm"
                                        placeholder="VD: SV2026001"
                                        required
                                        value={loanForm.userCode}
                                        onChange={e => setLoanForm({ ...loanForm, userCode: e.target.value })}
                                    />
                                </div>
                                <div className="mb-2">
                                    <label className="form-label small fw-semibold">Tài liệu mượn (*)</label>
                                    <select
                                        className="form-select form-select-sm"
                                        required
                                        value={loanForm.documentId}
                                        onChange={e => setLoanForm({ ...loanForm, documentId: e.target.value })}
                                    >
                                        {documents.map(d => (
                                            <option key={d.id} value={d.id}>{d.title}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="mb-2">
                                    <label className="form-label small fw-semibold">Thời hạn mượn (ngày)</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="60"
                                        className="form-control form-control-sm"
                                        value={loanForm.days}
                                        onChange={e => setLoanForm({ ...loanForm, days: e.target.value })}
                                    />
                                </div>
                                <div className="mb-3">
                                    <label className="form-label small fw-semibold">Ghi chú</label>
                                    <input
                                        type="text"
                                        className="form-control form-control-sm"
                                        placeholder="Mượn nghiên cứu đồ án / bản cứng..."
                                        value={loanForm.note}
                                        onChange={e => setLoanForm({ ...loanForm, note: e.target.value })}
                                    />
                                </div>
                                <button
                                    type="submit"
                                    className="btn btn-sm btn-warning fw-bold w-100 py-2"
                                    disabled={submitting}
                                >
                                    {submitting ? 'Đang tạo phiếu...' : 'Xác nhận cho mượn'}
                                </button>
                            </form>
                        </div>
                    </div>
                </div>

                {/* Danh sách phiếu mượn trả & duyệt yêu cầu */}
                <div className="col-12 col-lg-8">
                    <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                        <div className="card-header bg-white py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
                            <span className="fw-bold">Danh sách Phiếu mượn trả ({filteredLoans.length})</span>
                            <div className="btn-group btn-group-sm flex-wrap">
                                {[
                                    { key: 'ALL', label: 'Tất cả' },
                                    { key: 'PENDING', label: `Chờ duyệt (${pendingCount})` },
                                    { key: 'BORROWED', label: 'Đang mượn' },
                                    { key: 'RETURN_REQUESTED', label: `Yêu cầu trả (${returnReqCount})` },
                                    { key: 'OVERDUE', label: 'Quá hạn' },
                                    { key: 'RETURNED', label: 'Đã trả' },
                                    { key: 'REJECTED', label: `Từ chối (${rejectedCount})` }
                                ].map(tab => (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        className={`btn ${filterStatus === tab.key ? 'btn-dark' : 'btn-outline-secondary'}`}
                                        onClick={() => setFilterStatus(tab.key)}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="table-responsive">
                            <table className="table table-hover align-middle mb-0 small">
                                <thead className="table-light">
                                    <tr>
                                        <th>Độc giả</th>
                                        <th>Tài liệu & Lý do/Ghi chú</th>
                                        <th>Hạn trả</th>
                                        <th>Trạng thái</th>
                                        <th className="text-end">Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredLoans.length === 0 ? (
                                        <tr>
                                            <td colSpan="5" className="text-center text-muted py-4">Chưa có phiếu mượn nào trong mục này.</td>
                                        </tr>
                                    ) : filteredLoans.map(loan => (
                                        <tr key={loan.id}>
                                            <td>
                                                <div className="fw-bold">{loan.user?.fullName}</div>
                                                <div className="text-muted" style={{ fontSize: '11px' }}>{loan.user?.userCode}</div>
                                            </td>
                                            <td>
                                                <div className="fw-semibold">{loan.document?.title}</div>
                                                {loan.note && (
                                                    <div
                                                        className={`fst-italic ${loan.status === 'REJECTED' ? 'text-danger fw-semibold' : 'text-muted'}`}
                                                        style={{ fontSize: '11px' }}
                                                    >
                                                        {loan.note}
                                                    </div>
                                                )}
                                            </td>
                                            <td>{new Date(loan.dueDate).toLocaleDateString('vi-VN')}</td>
                                            <td>
                                                {loan.status === 'PENDING' && (
                                                    <span className="badge bg-warning text-dark d-inline-flex align-items-center gap-1">
                                                        <Hourglass size={12} /> Chờ duyệt mượn
                                                    </span>
                                                )}
                                                {loan.status === 'BORROWED' && (
                                                    <span className="badge bg-primary-subtle text-primary d-inline-flex align-items-center gap-1">
                                                        <Clock size={12} /> Đang mượn
                                                    </span>
                                                )}
                                                {loan.status === 'RETURN_REQUESTED' && (
                                                    <span className="badge bg-info-subtle text-info-emphasis d-inline-flex align-items-center gap-1">
                                                        <RotateCcw size={12} /> SV yêu cầu trả
                                                    </span>
                                                )}
                                                {loan.status === 'OVERDUE' && (
                                                    <span className="badge bg-danger-subtle text-danger d-inline-flex align-items-center gap-1">
                                                        <AlertTriangle size={12} /> Quá hạn
                                                    </span>
                                                )}
                                                {loan.status === 'RETURNED' && (
                                                    <span className="badge bg-success-subtle text-success d-inline-flex align-items-center gap-1">
                                                        <CheckCircle2 size={12} /> Đã trả
                                                    </span>
                                                )}
                                                {loan.status === 'REJECTED' && (
                                                    <span className="badge bg-danger text-white d-inline-flex align-items-center gap-1">
                                                        <XCircle size={12} /> Đã từ chối
                                                    </span>
                                                )}
                                            </td>
                                            <td className="text-end text-nowrap">
                                                {loan.status === 'PENDING' && (
                                                    <div className="d-inline-flex gap-1">
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-primary fw-semibold d-inline-flex align-items-center gap-1"
                                                            onClick={() => handleApproveLoan(loan.id)}
                                                        >
                                                            <Check size={13} /> Duyệt
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-outline-danger fw-semibold d-inline-flex align-items-center gap-1"
                                                            onClick={() => {
                                                                setRejectModalLoan(loan);
                                                                setRejectReason('');
                                                            }}
                                                        >
                                                            <XCircle size={13} /> Từ chối
                                                        </button>
                                                    </div>
                                                )}
                                                {(loan.status === 'BORROWED' || loan.status === 'OVERDUE' || loan.status === 'RETURN_REQUESTED') && (
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-success fw-semibold"
                                                        onClick={() => handleReturnLoan(loan.id)}
                                                    >
                                                        Xác nhận trả
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>

            {/* MODAL NHẬP LÝ DO TỪ CHỐI PHIẾU MƯỢN */}
            {rejectModalLoan && (
                <div className="modal d-block" style={{ backgroundColor: 'rgba(15, 23, 42, 0.65)', zIndex: 1055 }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
                            <div className="modal-header bg-danger text-white">
                                <h6 className="modal-title fw-bold d-flex align-items-center gap-2">
                                    <XCircle size={18} /> Từ chối Yêu cầu Mượn Tài liệu
                                </h6>
                                <button
                                    type="button"
                                    className="btn-close btn-close-white"
                                    onClick={() => setRejectModalLoan(null)}
                                />
                            </div>
                            <form onSubmit={handleConfirmReject}>
                                <div className="modal-body p-4">
                                    <div className="p-3 bg-light rounded-3 mb-3 border small">
                                        <div><strong>Độc giả:</strong> {rejectModalLoan.user?.fullName} ({rejectModalLoan.user?.userCode})</div>
                                        <div><strong>Tài liệu:</strong> {rejectModalLoan.document?.title}</div>
                                    </div>

                                    <div className="mb-2">
                                        <label className="form-label small fw-bold">Chọn nhanh lý do phổ biến:</label>
                                        <div className="d-flex flex-wrap gap-1 mb-2">
                                            {QUICK_REJECT_REASONS.map((r, i) => (
                                                <button
                                                    key={i}
                                                    type="button"
                                                    className={`btn btn-sm ${rejectReason === r ? 'btn-danger' : 'btn-outline-secondary'}`}
                                                    style={{ fontSize: '11px' }}
                                                    onClick={() => setRejectReason(r)}
                                                >
                                                    {r}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="form-label small fw-bold">Lý do từ chối gửi tới độc giả (*)</label>
                                        <textarea
                                            rows="3"
                                            className="form-control"
                                            required
                                            placeholder="Nhập cụ thể lý do từ chối để sinh viên nắm thông tin..."
                                            value={rejectReason}
                                            onChange={e => setRejectReason(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="modal-footer bg-light">
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary btn-sm"
                                        onClick={() => setRejectModalLoan(null)}
                                    >
                                        Hủy bỏ
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn btn-danger btn-sm fw-bold px-4"
                                        disabled={rejecting || !rejectReason.trim()}
                                    >
                                        {rejecting ? 'Đang xử lý...' : 'Xác nhận Từ chối'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}