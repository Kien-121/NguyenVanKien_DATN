import React, { useEffect, useState } from 'react';
import { libraryApi } from '../api/axiosClient';
import { BookMarked, Clock, CheckCircle2, AlertTriangle, RotateCcw, Hourglass, XCircle } from 'lucide-react';

export default function MyLoansTab({ currentUser, onOpenReader }) {
    const [myLoans, setMyLoans] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchMyLoans = async () => {
        setLoading(true);
        try {
            const res = await libraryApi.getUserLoans(currentUser.id);
            setMyLoans(res.data || []);
        } catch (err) {
            console.error('Lỗi tải phiếu mượn cá nhân:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (currentUser?.id) fetchMyLoans();
    }, [currentUser]);

    const handleRequestReturn = async (loanId, docTitle) => {
        if (!window.confirm(`Gửi yêu cầu trả tài liệu "${docTitle}" tới Thủ thư?`)) return;
        try {
            await libraryApi.requestReturnLoan(loanId);
            alert('Đã gửi yêu cầu trả sách! Vui lòng bàn giao sách tại quầy hoặc chờ Thủ thư xác nhận.');
            fetchMyLoans();
        } catch (err) {
            alert('Lỗi gửi yêu cầu trả: ' + (err.response?.data?.message || err.message));
        }
    };

    const renderStatusBadge = (status) => {
        switch (status) {
            case 'PENDING':
                return <span className="badge bg-warning text-dark d-inline-flex align-items-center gap-1"><Hourglass size={12} /> Chờ Thủ thư duyệt</span>;
            case 'BORROWED':
                return <span className="badge bg-primary-subtle text-primary d-inline-flex align-items-center gap-1"><Clock size={12} /> Đang mượn</span>;
            case 'RETURN_REQUESTED':
                return <span className="badge bg-info-subtle text-info-emphasis d-inline-flex align-items-center gap-1"><RotateCcw size={12} /> Đang chờ xác nhận trả</span>;
            case 'OVERDUE':
                return <span className="badge bg-danger-subtle text-danger d-inline-flex align-items-center gap-1"><AlertTriangle size={12} /> Quá hạn trả</span>;
            case 'RETURNED':
                return <span className="badge bg-success-subtle text-success d-inline-flex align-items-center gap-1"><CheckCircle2 size={12} /> Đã hoàn trả</span>;
            case 'REJECTED':
                return <span className="badge bg-danger text-white d-inline-flex align-items-center gap-1"><XCircle size={12} /> Bị từ chối</span>;
            default:
                return <span className="badge bg-secondary">{status}</span>;
        }
    };

    const activeStatuses = ['PENDING', 'BORROWED', 'OVERDUE', 'RETURN_REQUESTED'];
    const activeCount = myLoans.filter(l => activeStatuses.includes(l.status)).length;
    const overdueCount = myLoans.filter(l => l.status === 'OVERDUE').length;
    const maxQuota = currentUser?.role === 'LECTURER' ? 5 : 3;

    return (
        <div className="container py-4">
            <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                <div className="card-header text-white py-3 d-flex flex-wrap justify-content-between align-items-center gap-2" style={{ backgroundColor: '#0f294a' }}>
                    <h5 className="fw-bold mb-0 d-flex align-items-center gap-2">
                        <BookMarked size={20} className="text-warning" /> Danh sách Phiếu Mượn / Trả của tôi
                    </h5>
                    <div className="d-flex align-items-center gap-2">
                        <span className={`badge ${activeCount >= maxQuota ? 'bg-danger' : 'bg-light text-dark'} rounded-pill px-3 py-2`}>
                            Hạn mức đang dùng: {activeCount}/{maxQuota} cuốn
                        </span>
                        <span className="badge bg-warning text-dark rounded-pill px-3 py-2">
                            {myLoans.length} phiếu
                        </span>
                    </div>
                </div>

                {overdueCount > 0 && (
                    <div className="alert alert-danger rounded-0 m-0 py-2 px-4 small fw-semibold d-flex align-items-center gap-2">
                        <AlertTriangle size={16} /> Bạn đang có {overdueCount} tài liệu quá hạn. Hệ thống tạm khóa quyền mượn thêm cho đến khi bạn hoàn trả sách quá hạn!
                    </div>
                )}

                {overdueCount === 0 && activeCount >= maxQuota && (
                    <div className="alert alert-warning rounded-0 m-0 py-2 px-4 small fw-semibold d-flex align-items-center gap-2">
                        <AlertTriangle size={16} /> Bạn đã đạt hạn mức mượn tối đa ({maxQuota} tài liệu cùng lúc). Hãy hoàn trả bớt sách để mượn tài liệu mới.
                    </div>
                )}

                {loading ? (
                    <div className="text-center py-5 text-muted">Đang tải lịch sử mượn trả...</div>
                ) : myLoans.length === 0 ? (
                    <div className="text-center py-5 text-muted">
                        <BookMarked size={42} className="opacity-50 mb-2" />
                        <div className="fw-semibold">Bạn chưa có yêu cầu mượn tài liệu nào.</div>
                        <div className="small">Hãy quay lại tab "Kho Tài liệu nội bộ" và nhấn nút <strong>Mượn</strong> trên tài liệu cần mượn.</div>
                    </div>
                ) : (
                    <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0 small">
                            <thead className="table-light">
                                <tr>
                                    <th>Tài liệu</th>
                                    <th>Ngày đăng ký / mượn</th>
                                    <th>Hạn trả dự kiến</th>
                                    <th>Trạng thái</th>
                                    <th className="text-end">Thao tác</th>
                                </tr>
                            </thead>
                            <tbody>
                                {myLoans.map(loan => (
                                    <tr key={loan.id}>
                                        <td>
                                            <div className="fw-bold text-dark">{loan.document?.title}</div>
                                            <div className="text-muted" style={{ fontSize: '11px' }}>
                                                Tác giả: {loan.document?.author}
                                            </div>
                                            {loan.note && (
                                                <div
                                                    className={loan.status === 'REJECTED' ? 'text-danger fw-semibold mt-1' : 'text-muted mt-1'}
                                                    style={{ fontSize: '11px' }}
                                                >
                                                    {loan.status === 'REJECTED' ? `⚠️ ${loan.note}` : loan.note}
                                                </div>
                                            )}
                                        </td>
                                        <td>{new Date(loan.borrowDate).toLocaleDateString('vi-VN')}</td>
                                        <td>{new Date(loan.dueDate).toLocaleDateString('vi-VN')}</td>
                                        <td>{renderStatusBadge(loan.status)}</td>
                                        <td className="text-end text-nowrap">
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-outline-primary me-2"
                                                onClick={() => onOpenReader(loan.document)}
                                            >
                                                Đọc bản số
                                            </button>
                                            {(loan.status === 'BORROWED' || loan.status === 'OVERDUE') && (
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-warning fw-semibold text-dark"
                                                    onClick={() => handleRequestReturn(loan.id, loan.document?.title)}
                                                >
                                                    <RotateCcw size={13} className="me-1" /> Yêu cầu trả sách
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}