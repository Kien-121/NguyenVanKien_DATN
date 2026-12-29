import React, { useEffect, useState } from 'react';
import { libraryApi } from './api/axiosClient';
import OpenResourcesTab from './components/OpenResourcesTab';
import LibraryChatWidget from './components/LibraryChatWidget';
import CatalogAndUploadManager from './components/CatalogAndUploadManager';
import LoanAndStatsManager from './components/LoanAndStatsManager';
import MyLoansTab from './components/MyLoansTab';
import {
    BookOpen, Upload, Sparkles, Search, Trash2, Eye,
    FileText, Layers, LogOut, ShieldCheck, Lock, Unlock, UserCheck,
    MessageSquare, Send, Globe, Download, ArrowLeft, LayoutGrid, List,
    Filter, X, GraduationCap, CheckCircle2, FolderKanban, BarChart3,
    BookMarked
} from 'lucide-react';

// Tạo màu bìa sách trang nhã theo ID chuyên ngành
const COVER_GRADIENTS = [
    'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)',
    'linear-gradient(135deg, #065f46 0%, #10b981 100%)',
    'linear-gradient(135deg, #7c2d12 0%, #ea580c 100%)',
    'linear-gradient(135deg, #4c1d95 0%, #8b5cf6 100%)',
    'linear-gradient(135deg, #831843 0%, #ec4899 100%)'
];

export default function App() {
    // 1. State Đăng nhập, Đăng ký & Phân quyền (RBAC)
    const [currentUser, setCurrentUser] = useState(() => {
        const saved = localStorage.getItem('ntu_user');
        return saved ? JSON.parse(saved) : null;
    });
    const [loginForm, setLoginForm] = useState({ username: '', password: '' });
    const [loginError, setLoginError] = useState('');
    const [loginLoading, setLoginLoading] = useState(false);
    const [authMode, setAuthMode] = useState('LOGIN'); // 'LOGIN' | 'REGISTER'
    const [registerForm, setRegisterForm] = useState({
        userCode: '',
        fullName: '',
        email: '',
        password: '',
        confirmPassword: '',
        role: 'STUDENT'
    });
    const [authSuccess, setAuthSuccess] = useState('');

    // State Điều hướng & Giao diện
    const [activeTab, setActiveTab] = useState('LIBRARY'); // 'LIBRARY' | 'OER' | 'CATALOG_MANAGE' | 'LOANS_STATS' | 'USERS'
    const [viewMode, setViewMode] = useState('GRID'); // 'GRID' | 'LIST'
    const [userList, setUserList] = useState([]);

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
    const [selectedAccessType, setSelectedAccessType] = useState('');
    const [loading, setLoading] = useState(false);

    // State Modal Upload nhanh
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [uploadForm, setUploadForm] = useState({
        title: '',
        author: '',
        publisher: 'ĐH Nguyễn Trãi',
        publishYear: 2026,
        categoryId: 1,
        accessType: 'DRM_RESTRICTED',
        licenseType: 'Bản quyền nội bộ NTU',
        file: null
    });
    const [uploading, setUploading] = useState(false);
    // Hàm hỗ trợ lấy ngày định dạng YYYY-MM-DD
    const getOffsetDateStr = (offsetDays = 0) => {
        const d = new Date();
        d.setDate(d.getDate() + offsetDays);
        return d.toISOString().split('T')[0];
    };

    // State Modal Sinh viên gửi yêu cầu mượn sách
    const [borrowModalDoc, setBorrowModalDoc] = useState(null);
    const [borrowStartDate, setBorrowStartDate] = useState(() => getOffsetDateStr(0));
    const [borrowEndDate, setBorrowEndDate] = useState(() => getOffsetDateStr(7));
    const [borrowNote, setBorrowNote] = useState('');
    const [sendingBorrow, setSendingBorrow] = useState(false);

    // Tính số ngày mượn tự động để hiển thị cho độc giả xem trước
    const calculatedBorrowDays = Math.round(
        (new Date(borrowEndDate) - new Date(borrowStartDate)) / (1000 * 60 * 60 * 24)
    );

    const handleSendBorrowRequest = async (e) => {
        e.preventDefault();
        if (!borrowModalDoc) return;
        if (calculatedBorrowDays <= 0) {
            alert('Ngày hẹn trả phải lớn hơn ngày bắt đầu mượn!');
            return;
        }
        setSendingBorrow(true);
        try {
            await libraryApi.requestLoan({
                userId: currentUser.id,
                documentId: borrowModalDoc.id,
                borrowDate: borrowStartDate,
                dueDate: borrowEndDate,
                note: borrowNote
            });
            alert(`Đã gửi yêu cầu mượn "${borrowModalDoc.title}" (${calculatedBorrowDays} ngày) thành công!`);
            setBorrowModalDoc(null);
            setBorrowNote('');
        } catch (err) {
            alert(err.response?.data?.message || 'Không thể gửi yêu cầu mượn!');
        } finally {
            setSendingBorrow(false);
        }
    };

    // State Phòng đọc (Reading Studio) & Trợ lý AI
    const [activeDoc, setActiveDoc] = useState(null);
    const [readingSession, setReadingSession] = useState(null);
    const [aiInsight, setAiInsight] = useState(null);
    const [aiLoading, setAiLoading] = useState(false);
    const [aiPanelTab, setAiPanelTab] = useState('SUMMARY'); // 'SUMMARY' | 'CHAT'
    const [chatMessages, setChatMessages] = useState([]);
    const [questionInput, setQuestionInput] = useState('');
    const [askingAi, setAskingAi] = useState(false);

    // State Bảo vệ DRM (Anti-Screenshot & Anti-Copy)
    const [isScreenBlurred, setIsScreenBlurred] = useState(false);
    const [drmWarning, setDrmWarning] = useState('');

    // Kiểm tra phân quyền an toàn (dùng ?. phòng trường hợp chưa đăng nhập)
    const role = currentUser?.role || 'STUDENT';
    const canUpload = ['ADMIN', 'LIBRARIAN', 'LECTURER'].includes(role);
    const canManageLibrary = ['ADMIN', 'LIBRARIAN'].includes(role);
    const canDelete = ['ADMIN', 'LIBRARIAN'].includes(role);
    const isAdmin = role === 'ADMIN';

    const roleBadgeInfo = {
        ADMIN: { label: 'Quản trị viên', color: 'bg-danger' },
        LIBRARIAN: { label: 'Thủ thư', color: 'bg-warning text-dark' },
        LECTURER: { label: 'Giảng viên', color: 'bg-info text-dark' },
        STUDENT: { label: 'Sinh viên', color: 'bg-success' }
    };

    useEffect(() => {
        if (currentUser) {
            fetchInitialData();
        }
    }, [currentUser]);

    // Tự động lọc khi người dùng click chọn Khoa hoặc Loại quyền ở Sidebar
    useEffect(() => {
        if (currentUser) {
            handleSearch();
        }
    }, [selectedCategory, selectedAccessType]);

    // Lớp bảo vệ DRM cho tài liệu bản quyền khi mở Phòng đọc
    useEffect(() => {
        if (!activeDoc || activeDoc.accessType === 'OPEN_ACCESS') {
            setIsScreenBlurred(false);
            return;
        }

        const handleWindowBlur = () => setIsScreenBlurred(true);
        const handleWindowFocus = () => setIsScreenBlurred(false);
        const handleKeyDown = (e) => {
            if (e.key === 'PrintScreen' || e.keyCode === 44) {
                setIsScreenBlurred(true);
                if (navigator.clipboard) {
                    navigator.clipboard.writeText('Tài liệu bản quyền Thư viện số ĐH Nguyễn Trãi - Nghiêm cấm sao chép!');
                }
                setDrmWarning('⚠️ Cảnh báo DRM: Hệ thống đã vô hiệu hóa thao tác chụp màn hình!');
                setTimeout(() => setDrmWarning(''), 4000);
            }
            if ((e.ctrlKey || e.metaKey) && ['c', 'p', 's', 'u'].includes(e.key.toLowerCase())) {
                if (document.activeElement?.tagName !== 'INPUT') {
                    e.preventDefault();
                    setDrmWarning(`⚠️ Cảnh báo DRM: Phím tắt (Ctrl + ${e.key.toUpperCase()}) bị khóa để bảo vệ bản quyền!`);
                    setTimeout(() => setDrmWarning(''), 3500);
                }
            }
        };

        window.addEventListener('blur', handleWindowBlur);
        window.addEventListener('focus', handleWindowFocus);
        window.addEventListener('keyup', handleKeyDown);
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('blur', handleWindowBlur);
            window.removeEventListener('focus', handleWindowFocus);
            window.removeEventListener('keyup', handleKeyDown);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [activeDoc]);

    const fetchInitialData = async () => {
        setLoading(true);
        try {
            const catRes = await libraryApi.getCategories();
            if (catRes.data?.length > 0) {
                setCategories(catRes.data);
                setUploadForm(prev => ({ ...prev, categoryId: catRes.data[0].id }));
            }
        } catch (err) {
            console.warn('Dùng danh sách Khoa mặc định:', err.message);
        }

        try {
            const docRes = await libraryApi.searchDocuments('', '', '');
            setDocuments(Array.isArray(docRes.data) ? docRes.data : (docRes.data?.content || []));
        } catch (err) {
            console.error('Lỗi tải tài liệu:', err.message);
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

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoginError('');
        setLoginLoading(true);
        try {
            const res = await libraryApi.login(loginForm.username, loginForm.password);
            setCurrentUser(res.data);
            localStorage.setItem('ntu_user', JSON.stringify(res.data));
        } catch (err) {
            setLoginError(err.response?.data?.message || 'Không thể kết nối tới máy chủ xác thực!');
        } finally {
            setLoginLoading(false);
        }
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        setLoginError('');
        setAuthSuccess('');

        if (registerForm.password !== registerForm.confirmPassword) {
            setLoginError('Mật khẩu xác nhận không khớp!');
            return;
        }
        if (registerForm.password.length < 6) {
            setLoginError('Mật khẩu phải có ít nhất 6 ký tự!');
            return;
        }

        setLoginLoading(true);
        try {
            const res = await libraryApi.register({
                userCode: registerForm.userCode,
                fullName: registerForm.fullName,
                email: registerForm.email,
                password: registerForm.password,
                role: registerForm.role
            });
            setAuthSuccess(res.data.message || 'Đăng ký thành công! Vui lòng đăng nhập.');
            setLoginForm({ username: registerForm.userCode.trim().toUpperCase(), password: '' });
            setRegisterForm({
                userCode: '',
                fullName: '',
                email: '',
                password: '',
                confirmPassword: '',
                role: 'STUDENT'
            });
            setAuthMode('LOGIN');
        } catch (err) {
            setLoginError(err.response?.data?.message || 'Đăng ký thất bại, vui lòng thử lại!');
        } finally {
            setLoginLoading(false);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('ntu_user');
        setCurrentUser(null);
        setActiveDoc(null);
        setActiveTab('LIBRARY');
    };

    const handleOpenUsersTab = async () => {
        setActiveTab('USERS');
        try {
            const res = await libraryApi.getAllUsers();
            setUserList(res.data || []);
        } catch (err) {
            alert('Không thể tải danh sách người dùng!');
        }
    };

    const handleToggleUserStatus = async (userId) => {
        try {
            await libraryApi.toggleUserStatus(userId);
            const res = await libraryApi.getAllUsers();
            setUserList(res.data || []);
        } catch (err) {
            alert('Lỗi cập nhật trạng thái tài khoản!');
        }
    };

    const handleChangeUserRole = async (userId, newRole, fullName) => {
        if (!window.confirm(`Xác nhận đổi vai trò của "${fullName}" sang ${newRole}?`)) return;
        try {
            await libraryApi.updateUserRole(userId, newRole);
            const res = await libraryApi.getAllUsers();
            setUserList(res.data || []);
        } catch (err) {
            alert('Lỗi cập nhật vai trò: ' + (err.response?.data?.message || err.message));
        }
    };

    const handleSearch = async (e) => {
        if (e) e.preventDefault();
        setLoading(true);
        try {
            const res = await libraryApi.searchDocuments(keyword, selectedCategory, selectedAccessType);
            setDocuments(Array.isArray(res.data) ? res.data : (res.data?.content || []));
        } catch (err) {
            console.error('Lỗi tìm kiếm:', err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleUploadSubmit = async (e) => {
        e.preventDefault();
        if (!uploadForm.file) return alert('Vui lòng chọn file PDF!');
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('title', uploadForm.title);
            formData.append('author', uploadForm.author);
            formData.append('publisher', uploadForm.publisher);
            formData.append('publishYear', uploadForm.publishYear);
            formData.append('categoryId', uploadForm.categoryId);
            formData.append('accessType', uploadForm.accessType);
            formData.append('licenseType', uploadForm.licenseType);
            formData.append('file', uploadForm.file);

            await libraryApi.uploadDocument(formData);
            alert('Đã tải tài liệu lên kho lưu trữ MinIO thành công!');
            setShowUploadModal(false);
            setUploadForm({
                title: '',
                author: '',
                publisher: 'ĐH Nguyễn Trãi',
                publishYear: 2026,
                categoryId: categories[0]?.id || 1,
                accessType: 'DRM_RESTRICTED',
                licenseType: 'Bản quyền nội bộ NTU',
                file: null
            });
            fetchInitialData();
        } catch (err) {
            alert('Lỗi upload: ' + (err.response?.data?.message || err.message));
        } finally {
            setUploading(false);
        }
    };

    const handleOpenReader = async (doc) => {
        setActiveDoc(doc);
        setReadingSession(null);
        setAiInsight(null);
        setChatMessages([]);
        setAiPanelTab('SUMMARY');
        setIsScreenBlurred(false);

        try {
            const sessionRes = await libraryApi.openReadingSession(doc.id, currentUser.id);
            setReadingSession(sessionRes.data);
            try {
                const aiRes = await libraryApi.getAiInsight(doc.id);
                setAiInsight(aiRes.data);
            } catch {
                setAiInsight(null);
            }
            fetchInitialData();
        } catch (err) {
            alert('Không thể mở phiên đọc tài liệu: ' + err.message);
        }
    };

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
            alert('Lỗi phân tích AI: ' + (err.response?.data?.message || err.message));
        } finally {
            setAiLoading(false);
        }
    };

    const handleAskQuestion = async (e, customQuestion = null) => {
        if (e) e.preventDefault();
        const q = (customQuestion || questionInput).trim();
        if (!q || !activeDoc) return;

        const updatedMessages = [...chatMessages, { sender: 'user', text: q }];
        setChatMessages(updatedMessages);
        setQuestionInput('');
        setAskingAi(true);

        try {
            const res = await libraryApi.askDocumentAi(activeDoc.id, q);
            setChatMessages([...updatedMessages, { sender: 'ai', text: res.data.answer }]);
        } catch (err) {
            setChatMessages([
                ...updatedMessages,
                { sender: 'ai', text: 'Không thể phản hồi lúc này: ' + (err.response?.data?.message || err.message) }
            ]);
        } finally {
            setAskingAi(false);
        }
    };

    const handleDelete = async (docId) => {
        if (!window.confirm('Bạn có chắc chắn muốn xóa tài liệu này khỏi hệ thống?')) return;
        try {
            await libraryApi.deleteDocument(docId);
            if (activeDoc?.id === docId) setActiveDoc(null);
            fetchInitialData();
        } catch (err) {
            alert('Lỗi xóa tài liệu: ' + err.message);
        }
    };

    // =========================================================================
    // 1. MÀN HÌNH ĐĂNG NHẬP & ĐĂNG KÝ (SPLIT-SCREEN)
    // =========================================================================
    if (!currentUser) {
        return (
            <div className="min-vh-100 d-flex">
                {/* Cột trái: Giới thiệu Thư viện Đại học */}
                <div className="col-lg-6 d-none d-lg-flex flex-column justify-content-between p-5 login-left-panel">
                    <div className="d-flex align-items-center gap-3">
                        <div className="bg-warning text-dark p-2 rounded-3">
                            <GraduationCap size={32} />
                        </div>
                        <div>
                            <div className="fw-bold fs-5 tracking-wide">ĐẠI HỌC NGUYỄN TRÃI</div>
                            <div className="small text-white-50">TRUNG TÂM THÔNG TIN - THƯ VIỆN SỐ</div>
                        </div>
                    </div>

                    <div className="my-auto py-5">
                        <span className="badge bg-warning text-dark px-3 py-2 mb-3 fw-bold">
                            CỔNG TRI THỨC SỐ & HỌC LIỆU MỞ NTU
                        </span>
                        <h1 className="display-5 fw-bold mb-4" style={{ lineHeight: 1.25 }}>
                            Tra cứu giáo trình, đọc trực tuyến bảo mật & nghiên cứu cùng Trợ lý AI.
                        </h1>
                        <div className="d-flex flex-column gap-3 text-white-50">
                            <div className="d-flex align-items-center gap-2 text-white">
                                <CheckCircle2 size={20} className="text-warning" />
                                <span>Kho giáo trình, đồ án chuẩn hóa lưu trữ trên nền tảng MinIO Cloud.</span>
                            </div>
                            <div className="d-flex align-items-center gap-2 text-white">
                                <CheckCircle2 size={20} className="text-warning" />
                                <span>Phân tách minh bạch giữa Tài liệu Bản quyền (DRM) & Học liệu Mở (OER).</span>
                            </div>
                            <div className="d-flex align-items-center gap-2 text-white">
                                <CheckCircle2 size={20} className="text-warning" />
                                <span>Tích hợp Gemini AI tóm tắt chuyên sâu và Hỏi - Đáp trực tiếp trên tài liệu.</span>
                            </div>
                        </div>
                    </div>

                    <div className="small text-white-50">
                        © 2026 Khoa Công nghệ Thông tin & Chuyển đổi số — Trường Đại học Nguyễn Trãi
                    </div>
                </div>

                {/* Cột phải: Form Đăng nhập & Đăng ký */}
                <div className="col-12 col-lg-6 d-flex align-items-center justify-content-center bg-white p-4 p-md-5">
                    <div style={{ maxWidth: '440px', width: '100%' }}>
                        {/* Thanh chuyển Tab Đăng nhập / Đăng ký */}
                        <div className="d-flex bg-light p-1 rounded-3 mb-4 border">
                            <button
                                type="button"
                                className={`btn btn-sm flex-grow-1 fw-bold py-2 rounded-2 ${
                                    authMode === 'LOGIN' ? 'text-white shadow-sm' : 'text-secondary'
                                }`}
                                style={authMode === 'LOGIN' ? { backgroundColor: '#0f294a' } : {}}
                                onClick={() => { setAuthMode('LOGIN'); setLoginError(''); setAuthSuccess(''); }}
                            >
                                Đăng nhập
                            </button>
                            <button
                                type="button"
                                className={`btn btn-sm flex-grow-1 fw-bold py-2 rounded-2 ${
                                    authMode === 'REGISTER' ? 'text-white shadow-sm' : 'text-secondary'
                                }`}
                                style={authMode === 'REGISTER' ? { backgroundColor: '#0f294a' } : {}}
                                onClick={() => { setAuthMode('REGISTER'); setLoginError(''); setAuthSuccess(''); }}
                            >
                                Đăng ký tài khoản
                            </button>
                        </div>

                        {loginError && <div className="alert alert-danger py-2 small fw-semibold">{loginError}</div>}
                        {authSuccess && <div className="alert alert-success py-2 small fw-semibold">{authSuccess}</div>}

                        {authMode === 'LOGIN' ? (
                            <>
                                <div className="mb-4">
                                    <h3 className="fw-bold text-dark mb-1">Đăng nhập Cổng Thư viện</h3>
                                    <p className="text-muted small">Sử dụng Mã sinh viên / Mã giảng viên hoặc Email đã đăng ký.</p>
                                </div>

                                <form onSubmit={handleLogin}>
                                    <div className="mb-3">
                                        <label className="form-label fw-semibold small text-secondary">Tài khoản đăng nhập</label>
                                        <input
                                            type="text"
                                            className="form-control form-control-lg fs-6 bg-light border-0"
                                            placeholder="Nhập mã số hoặc email..."
                                            required
                                            value={loginForm.username}
                                            onChange={e => setLoginForm({ ...loginForm, username: e.target.value })}
                                        />
                                    </div>
                                    <div className="mb-4">
                                        <label className="form-label fw-semibold small text-secondary">Mật khẩu</label>
                                        <input
                                            type="password"
                                            className="form-control form-control-lg fs-6 bg-light border-0"
                                            placeholder="Nhập mật khẩu..."
                                            required
                                            value={loginForm.password}
                                            onChange={e => setLoginForm({ ...loginForm, password: e.target.value })}
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        className="btn btn-lg w-100 fw-bold fs-6 text-white mb-3"
                                        style={{ backgroundColor: '#0f294a' }}
                                        disabled={loginLoading}
                                    >
                                        {loginLoading ? 'Đang xác thực...' : 'Đăng nhập vào Thư viện'}
                                    </button>
                                </form>

                                <div className="text-center small text-muted mt-3">
                                    Chưa có tài khoản thư viện?{' '}
                                    <button
                                        type="button"
                                        className="btn btn-link btn-sm p-0 fw-bold text-decoration-none"
                                        style={{ color: '#0f294a' }}
                                        onClick={() => { setAuthMode('REGISTER'); setLoginError(''); setAuthSuccess(''); }}
                                    >
                                        Đăng ký ngay
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="mb-3">
                                    <h3 className="fw-bold text-dark mb-1">Tạo tài khoản Thư viện</h3>
                                    <p className="text-muted small mb-0">Điền thông tin cá nhân để truy cập kho tài liệu số NTU.</p>
                                </div>

                                <form onSubmit={handleRegister}>
                                    <div className="row g-2 mb-2">
                                        <div className="col-6">
                                            <label className="form-label fw-semibold small text-secondary mb-1">Mã SV / Giảng viên (*)</label>
                                            <input
                                                type="text"
                                                className="form-control bg-light border-0"
                                                placeholder="VD: 2310900054"
                                                required
                                                value={registerForm.userCode}
                                                onChange={e => setRegisterForm({ ...registerForm, userCode: e.target.value })}
                                            />
                                        </div>
                                        <div className="col-6">
                                            <label className="form-label fw-semibold small text-secondary mb-1">Đối tượng (*)</label>
                                            <select
                                                className="form-select bg-light border-0"
                                                value={registerForm.role}
                                                onChange={e => setRegisterForm({ ...registerForm, role: e.target.value })}
                                            >
                                                <option value="STUDENT">Sinh viên</option>
                                                <option value="LECTURER">Giảng viên</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="mb-2">
                                        <label className="form-label fw-semibold small text-secondary mb-1">Họ và tên (*)</label>
                                        <input
                                            type="text"
                                            className="form-control bg-light border-0"
                                            placeholder="Nhập họ tên đầy đủ..."
                                            required
                                            value={registerForm.fullName}
                                            onChange={e => setRegisterForm({ ...registerForm, fullName: e.target.value })}
                                        />
                                    </div>

                                    <div className="mb-2">
                                        <label className="form-label fw-semibold small text-secondary mb-1">Email (*)</label>
                                        <input
                                            type="email"
                                            className="form-control bg-light border-0"
                                            placeholder="example@ntu.edu.vn"
                                            required
                                            value={registerForm.email}
                                            onChange={e => setRegisterForm({ ...registerForm, email: e.target.value })}
                                        />
                                    </div>

                                    <div className="row g-2 mb-4">
                                        <div className="col-6">
                                            <label className="form-label fw-semibold small text-secondary mb-1">Mật khẩu (*)</label>
                                            <input
                                                type="password"
                                                className="form-control bg-light border-0"
                                                placeholder="Tối thiểu 6 ký tự"
                                                required
                                                value={registerForm.password}
                                                onChange={e => setRegisterForm({ ...registerForm, password: e.target.value })}
                                            />
                                        </div>
                                        <div className="col-6">
                                            <label className="form-label fw-semibold small text-secondary mb-1">Nhập lại mật khẩu (*)</label>
                                            <input
                                                type="password"
                                                className="form-control bg-light border-0"
                                                placeholder="Xác nhận mật khẩu"
                                                required
                                                value={registerForm.confirmPassword}
                                                onChange={e => setRegisterForm({ ...registerForm, confirmPassword: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <button
                                        type="submit"
                                        className="btn btn-lg w-100 fw-bold fs-6 text-white mb-3"
                                        style={{ backgroundColor: '#0f294a' }}
                                        disabled={loginLoading}
                                    >
                                        {loginLoading ? 'Đang tạo tài khoản...' : 'Hoàn tất Đăng ký'}
                                    </button>
                                </form>

                                <div className="text-center small text-muted">
                                    Đã có tài khoản?{' '}
                                    <button
                                        type="button"
                                        className="btn btn-link btn-sm p-0 fw-bold text-decoration-none"
                                        style={{ color: '#0f294a' }}
                                        onClick={() => { setAuthMode('LOGIN'); setLoginError(''); }}
                                    >
                                        Quay lại Đăng nhập
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    // =========================================================================
    // 2. CHẾ ĐỘ PHÒNG ĐỌC CHUYÊN BIỆT (READING STUDIO + TRỢ LÝ AI)
    // =========================================================================
    if (activeDoc) {
        const isOpenDoc = activeDoc.accessType === 'OPEN_ACCESS';
        return (
            <div className="d-flex flex-column vh-100 overflow-hidden bg-dark">
                {/* Thanh công cụ trên cùng của Phòng đọc */}
                <header className="reading-studio-bar px-3 py-2 d-flex justify-content-between align-items-center">
                    <div className="d-flex align-items-center gap-3">
                        <button
                            className="btn btn-sm btn-outline-light d-flex align-items-center gap-1"
                            onClick={() => setActiveDoc(null)}
                        >
                            <ArrowLeft size={16} /> Quay lại Thư viện
                        </button>
                        <div>
                            <div className="fw-bold text-white d-flex align-items-center gap-2">
                                {activeDoc.title}
                                {isOpenDoc ? (
                                    <span className="badge bg-success" style={{ fontSize: '11px' }}>🌍 Tài liệu Mở</span>
                                ) : (
                                    <span className="badge bg-danger" style={{ fontSize: '11px' }}>🔒 Bảo mật DRM</span>
                                )}
                            </div>
                            <div className="small text-secondary" style={{ fontSize: '12px' }}>
                                Tác giả: {activeDoc.author} • {activeDoc.category?.name || 'NTU'}
                                {readingSession && !isOpenDoc && (
                                    <> • Phiên đọc bảo mật tự hủy lúc <strong className="text-warning">{new Date(readingSession.expiresAt).toLocaleTimeString()}</strong></>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="d-flex align-items-center gap-2">
                        {isOpenDoc && (
                            <a
                                href={libraryApi.getDownloadUrl(activeDoc.id)}
                                className="btn btn-sm btn-success fw-semibold d-flex align-items-center gap-1"
                            >
                                <Download size={15} /> Tải PDF miễn phí
                            </a>
                        )}
                        <span className="badge bg-secondary py-2 px-3">
                            {currentUser.fullName} ({currentUser.userCode})
                        </span>
                    </div>
                </header>

                {drmWarning && (
                    <div className="alert alert-danger rounded-0 m-0 py-2 text-center fw-bold small">
                        {drmWarning}
                    </div>
                )}

                {/* Không gian chia đôi 65% PDF / 35% Trợ lý AI */}
                <div className="row g-0 flex-grow-1 overflow-hidden">
                    {/* BÊN TRÁI: TRÌNH ĐỌC PDF */}
                    <div
                        className="col-lg-8 h-100 position-relative bg-secondary bg-opacity-25"
                        onContextMenu={(e) => {
                            if (!isOpenDoc) {
                                e.preventDefault();
                                setDrmWarning('⚠️ Chuột phải bị vô hiệu hóa đối với tài liệu bản quyền DRM!');
                                setTimeout(() => setDrmWarning(''), 3000);
                            }
                        }}
                    >
                        {readingSession?.presignedUrl ? (
                            <>
                                {!isOpenDoc && (
                                    <div
                                        className="position-absolute top-0 start-0 w-100 h-100 d-flex flex-wrap justify-content-around align-content-around"
                                        style={{ pointerEvents: 'none', zIndex: 10, opacity: 0.15 }}
                                    >
                                        {Array.from({ length: 12 }).map((_, idx) => (
                                            <div
                                                key={idx}
                                                className="fw-bold text-danger text-center p-3"
                                                style={{ transform: 'rotate(-26deg)', fontSize: '13px', userSelect: 'none' }}
                                            >
                                                NTU DRM • {currentUser.fullName} ({currentUser.userCode})<br />
                                                CẤM SAO CHÉP • {new Date().toLocaleDateString('vi-VN')}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {!isOpenDoc && isScreenBlurred && (
                                    <div
                                        className="position-absolute top-0 start-0 w-100 h-100 d-flex flex-column align-items-center justify-content-center bg-dark bg-opacity-75 text-white p-4 text-center"
                                        style={{ zIndex: 20, backdropFilter: 'blur(14px)' }}
                                        onClick={() => setIsScreenBlurred(false)}
                                    >
                                        <Lock size={48} className="text-warning mb-3" />
                                        <h5 className="fw-bold">CHẾ ĐỘ CHỐNG CHỤP MÀN HÌNH (DRM ACTIVE)</h5>
                                        <p className="small text-white-50 mb-3">
                                            Tài liệu tự động làm mờ khi bạn chuyển cửa sổ hoặc bật công cụ chụp ảnh màn hình.
                                        </p>
                                        <button className="btn btn-warning btn-sm fw-bold px-4">
                                            Nhấn vào đây để tiếp tục đọc
                                        </button>
                                    </div>
                                )}

                                <iframe
                                    src={isOpenDoc ? readingSession.presignedUrl : `${readingSession.presignedUrl}#toolbar=0&navpanes=0&scrollbar=1`}
                                    title="NTU PDF Studio"
                                    width="100%"
                                    height="100%"
                                    style={{
                                        border: 'none',
                                        filter: (!isOpenDoc && isScreenBlurred) ? 'blur(22px)' : 'none',
                                        transition: 'filter 0.2s ease'
                                    }}
                                />
                            </>
                        ) : (
                            <div className="h-100 d-flex align-items-center justify-content-center text-white-50">
                                Đang khởi tạo đường dẫn đọc trực tuyến từ kho MinIO...
                            </div>
                        )}
                    </div>

                    {/* BÊN PHẢI: TRỢ LÝ HỌC THUẬT GEMINI AI */}
                    <div className="col-lg-4 h-100 bg-white border-start d-flex flex-column">
                        <div className="p-3 border-bottom bg-light d-flex justify-content-between align-items-center">
                            <span className="fw-bold text-dark d-flex align-items-center gap-2">
                                <Sparkles size={18} className="text-warning" />
                                Trợ lý Nghiên cứu AI
                            </span>
                            <div className="btn-group btn-group-sm">
                                <button
                                    className={`btn ${aiPanelTab === 'SUMMARY' ? 'btn-primary' : 'btn-outline-secondary'}`}
                                    onClick={() => setAiPanelTab('SUMMARY')}
                                >
                                    Tóm tắt
                                </button>
                                <button
                                    className={`btn ${aiPanelTab === 'CHAT' ? 'btn-primary' : 'btn-outline-secondary'}`}
                                    onClick={() => setAiPanelTab('CHAT')}
                                >
                                    Hỏi - Đáp ({chatMessages.length})
                                </button>
                            </div>
                        </div>

                        {aiPanelTab === 'SUMMARY' && (
                            <div className="p-3 overflow-auto flex-grow-1">
                                {(canUpload || !aiInsight) && (
                                    <button
                                        className="btn btn-warning btn-sm w-100 fw-bold mb-3 d-flex align-items-center justify-content-center gap-2"
                                        onClick={() => handleTriggerAi(activeDoc.id)}
                                        disabled={aiLoading}
                                    >
                                        <Sparkles size={15} />
                                        {aiLoading ? 'AI đang đọc file PDF & phân tích...' : 'Phân tích / Cập nhật tóm tắt bằng AI'}
                                    </button>
                                )}

                                {aiInsight ? (
                                    <>
                                        <div className="small text-uppercase fw-bold text-primary mb-2">
                                            Tóm tắt nội dung cốt lõi
                                        </div>
                                        <div className="p-3 bg-light rounded-3 border small mb-4" style={{ lineHeight: 1.7, textAlign: 'justify' }}>
                                            {aiInsight.summary}
                                        </div>

                                        <div className="small text-uppercase fw-bold text-success mb-2">
                                            Từ khóa chuyên ngành
                                        </div>
                                        <div className="d-flex flex-wrap gap-2">
                                            {(aiInsight.extractedKeywords || '').split(',').map((kw, idx) => (
                                                <span key={idx} className="badge bg-success bg-opacity-10 text-success border border-success px-2 py-1">
                                                    #{kw.trim()}
                                                </span>
                                            ))}
                                        </div>
                                    </>
                                ) : (
                                    <div className="text-center py-5 text-muted small">
                                        <Sparkles size={36} className="text-warning mb-2 opacity-75" />
                                        <div>Tài liệu này chưa có bản tóm tắt AI.</div>
                                        <div>Hãy nhấn nút màu vàng phía trên để AI đọc nội dung file PDF!</div>
                                    </div>
                                )}
                            </div>
                        )}

                        {aiPanelTab === 'CHAT' && (
                            <div className="d-flex flex-column flex-grow-1 overflow-hidden p-3">
                                <div className="d-flex flex-wrap gap-1 mb-2">
                                    {[
                                        'Nội dung chính của tài liệu này là gì?',
                                        'Công nghệ hoặc phương pháp sử dụng trong bài?'
                                    ].map((q, i) => (
                                        <button
                                            key={i}
                                            className="btn btn-outline-secondary btn-sm py-1 px-2"
                                            style={{ fontSize: '11px' }}
                                            disabled={askingAi}
                                            onClick={() => handleAskQuestion(null, q)}
                                        >
                                            💡 {q}
                                        </button>
                                    ))}
                                </div>

                                <div className="flex-grow-1 overflow-auto bg-light rounded-3 border p-2 mb-2">
                                    {chatMessages.length === 0 ? (
                                        <div className="text-center text-muted small py-5 px-3">
                                            <MessageSquare size={32} className="mb-2 opacity-50" />
                                            <div>Đặt câu hỏi bất kỳ xoay quanh nội dung tài liệu <strong>{activeDoc.title}</strong>.</div>
                                        </div>
                                    ) : (
                                        chatMessages.map((msg, idx) => (
                                            <div key={idx} className={`d-flex mb-2 ${msg.sender === 'user' ? 'justify-content-end' : 'justify-content-start'}`}>
                                                <div
                                                    className={`px-3 py-2 rounded-3 small ${msg.sender === 'user' ? 'bg-primary text-white' : 'bg-white border text-dark shadow-sm'}`}
                                                    style={{ maxWidth: '88%', whiteSpace: 'pre-line' }}
                                                >
                                                    {msg.text}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                    {askingAi && (
                                        <div className="small text-muted fst-italic ps-2">🤖 AI đang tra cứu trong PDF...</div>
                                    )}
                                </div>

                                <form onSubmit={handleAskQuestion} className="input-group input-group-sm">
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder="Nhập câu hỏi về tài liệu này..."
                                        value={questionInput}
                                        onChange={e => setQuestionInput(e.target.value)}
                                        disabled={askingAi}
                                    />
                                    <button className="btn btn-primary fw-semibold" disabled={askingAi || !questionInput.trim()}>
                                        <Send size={14} />
                                    </button>
                                </form>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    // =========================================================================
    // 3. GIAO DIỆN CỔNG THƯ VIỆN SỐ CHÍNH
    // =========================================================================
    return (
        <div className="min-vh-100 d-flex flex-column">
            {/* Thanh điều hướng chính */}
            <nav className="navbar navbar-expand-lg navbar-dark ntu-navbar sticky-top py-2">
                <div className="container">
                    <div
                        className="navbar-brand d-flex align-items-center gap-2"
                        style={{ cursor: 'pointer' }}
                        onClick={() => setActiveTab('LIBRARY')}
                    >
                        <div className="bg-warning text-dark p-2 rounded-3 d-flex align-items-center">
                            <GraduationCap size={24} />
                        </div>
                        <div style={{ lineHeight: 1.15 }}>
                            <div className="fw-bold fs-6">THƯ VIỆN SỐ NTU</div>
                            <div style={{ fontSize: '11px', opacity: 0.75 }}>ĐẠI HỌC NGUYỄN TRÃI</div>
                        </div>
                    </div>

                    {/* Menu điều hướng trung tâm */}
                    <div className="d-flex flex-wrap align-items-center gap-1 mx-auto my-2 my-lg-0">
                        <button
                            type="button"
                            className={`btn btn-sm fw-semibold px-3 d-flex align-items-center gap-1 ${activeTab === 'LIBRARY' ? 'btn-warning text-dark' : 'text-white'}`}
                            onClick={() => setActiveTab('LIBRARY')}
                        >
                            <BookOpen size={16} /> Kho Tài liệu nội bộ
                        </button>
                        <button
                            type="button"
                            className={`btn btn-sm fw-semibold px-3 d-flex align-items-center gap-1 ${activeTab === 'OER' ? 'btn-warning text-dark' : 'text-white'}`}
                            onClick={() => setActiveTab('OER')}
                        >
                            <Globe size={16} /> Học liệu Mở (OER)
                        </button>
                        {!canManageLibrary && (
                            <button
                                type="button"
                                className={`btn btn-sm fw-semibold px-3 d-flex align-items-center gap-1 ${activeTab === 'MY_LOANS' ? 'btn-warning text-dark' : 'text-white'}`}
                                onClick={() => setActiveTab('MY_LOANS')}
                            >
                                <BookMarked size={16} /> Phiếu mượn của tôi
                            </button>
                        )}

                        {canManageLibrary && (
                            <>
                                <button
                                    type="button"
                                    className={`btn btn-sm fw-semibold px-3 d-flex align-items-center gap-1 ${activeTab === 'CATALOG_MANAGE' ? 'btn-warning text-dark' : 'text-white'}`}
                                    onClick={() => setActiveTab('CATALOG_MANAGE')}
                                >
                                    <FolderKanban size={16} /> Danh mục & Upload PDF
                                </button>
                                <button
                                    type="button"
                                    className={`btn btn-sm fw-semibold px-3 d-flex align-items-center gap-1 ${activeTab === 'LOANS_STATS' ? 'btn-warning text-dark' : 'text-white'}`}
                                    onClick={() => setActiveTab('LOANS_STATS')}
                                >
                                    <BarChart3 size={16} /> Mượn trả & Thống kê
                                </button>
                            </>
                        )}

                        {isAdmin && (
                            <button
                                type="button"
                                className={`btn btn-sm fw-semibold px-3 d-flex align-items-center gap-1 ${activeTab === 'USERS' ? 'btn-warning text-dark' : 'text-white'}`}
                                onClick={handleOpenUsersTab}
                            >
                                <ShieldCheck size={16} /> Quản trị User
                            </button>
                        )}
                    </div>

                    {/* Khu vực Tài khoản & Nút Upload */}
                    <div className="d-flex align-items-center gap-2">
                        {canUpload && (
                            <button
                                className="btn btn-sm btn-light fw-bold text-primary d-flex align-items-center gap-1 text-nowrap"
                                onClick={() => setShowUploadModal(true)}
                            >
                                <Upload size={15} /> Tải lên PDF
                            </button>
                        )}
                        <div className="bg-white bg-opacity-10 text-white px-3 py-1 rounded-pill d-flex align-items-center gap-2 small">
                            <UserCheck size={15} className="text-warning" />
                            <span className="fw-semibold d-none d-xl-inline">{currentUser.fullName}</span>
                            <span className={`badge ${roleBadgeInfo[role]?.color || 'bg-secondary'}`} style={{ fontSize: '10px' }}>
                                {roleBadgeInfo[role]?.label || role}
                            </span>
                        </div>
                        <button className="btn btn-sm btn-outline-light" onClick={handleLogout} title="Đăng xuất">
                            <LogOut size={15} />
                        </button>
                    </div>
                </div>
            </nav>

            {/* NỘI DUNG THEO TAB */}
            {activeTab === 'OER' && (
                <main className="container py-4 flex-grow-1">
                    <OpenResourcesTab />
                </main>
            )}
            {activeTab === 'MY_LOANS' && (
                <main className="flex-grow-1">
                    <MyLoansTab currentUser={currentUser} onOpenReader={handleOpenReader} />
                </main>
            )}

            {activeTab === 'CATALOG_MANAGE' && canManageLibrary && (
                <main className="flex-grow-1">
                    <CatalogAndUploadManager
                        documents={documents}
                        categories={categories}
                        onRefreshData={fetchInitialData}
                    />
                </main>
            )}

            {activeTab === 'LOANS_STATS' && canManageLibrary && (
                <main className="flex-grow-1">
                    <LoanAndStatsManager documents={documents} />
                </main>
            )}

            {activeTab === 'USERS' && isAdmin && (
                <main className="container py-4 flex-grow-1">
                    <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                        <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
                            <h5 className="fw-bold mb-0 d-flex align-items-center gap-2">
                                <ShieldCheck className="text-warning" /> Quản trị Tài khoản & Phân quyền Người dùng
                            </h5>
                            <span className="badge bg-primary rounded-pill px-3 py-2">{userList.length} tài khoản</span>
                        </div>
                        <div className="table-responsive">
                            <table className="table table-hover align-middle mb-0">
                                <thead className="table-light">
                                    <tr>
                                        <th>Mã số</th>
                                        <th>Họ và tên</th>
                                        <th>Email</th>
                                        <th>Vai trò</th>
                                        <th>Trạng thái</th>
                                        <th className="text-end">Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {userList.map(u => (
                                        <tr key={u.id}>
                                            <td className="fw-bold text-primary">{u.userCode}</td>
                                            <td className="fw-semibold">{u.fullName}</td>
                                            <td className="text-muted small">{u.email}</td>
                                            <td>
                                                {u.id === currentUser.id ? (
                                                    <span className={`badge ${roleBadgeInfo[u.role]?.color || 'bg-secondary'}`}>
                                                        {roleBadgeInfo[u.role]?.label || u.role} (Bạn)
                                                    </span>
                                                ) : (
                                                    <select
                                                        className="form-select form-select-sm fw-semibold"
                                                        style={{ maxWidth: '185px' }}
                                                        value={u.role}
                                                        onChange={(e) => handleChangeUserRole(u.id, e.target.value, u.fullName)}
                                                    >
                                                        <option value="STUDENT">Sinh viên (STUDENT)</option>
                                                        <option value="LECTURER">Giảng viên (LECTURER)</option>
                                                        <option value="LIBRARIAN">Thủ thư (LIBRARIAN)</option>
                                                        <option value="ADMIN">Quản trị viên (ADMIN)</option>
                                                    </select>
                                                )}
                                            </td>
                                            <td><span className={`badge ${u.status === 'ACTIVE' ? 'bg-success' : 'bg-secondary'}`}>{u.status}</span></td>
                                            <td className="text-end">
                                                {u.id !== currentUser.id && (
                                                    <button
                                                        className={`btn btn-sm ${u.status === 'ACTIVE' ? 'btn-outline-danger' : 'btn-outline-success'}`}
                                                        onClick={() => handleToggleUserStatus(u.id)}
                                                    >
                                                        {u.status === 'ACTIVE' ? <><Lock size={14} /> Khóa</> : <><Unlock size={14} /> Mở khóa</>}
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </main>
            )}

            {activeTab === 'LIBRARY' && (
                <main className="flex-grow-1">
                    {/* HERO BANNER TÌM KIẾM */}
                    <section className="ntu-hero">
                        <div className="container text-center">
                            <span className="badge bg-warning bg-opacity-25 text-warning border border-warning px-3 py-1 mb-2 fw-semibold">
                                CỔNG TRA CỨU HỌC LIỆU SỐ & TRỢ LÝ AI
                            </span>
                            <h2 className="fw-bold mb-2">Khám phá Kho Tri thức Đại học Nguyễn Trãi</h2>
                            <p className="text-white-50 mb-4 mx-auto" style={{ maxWidth: '640px' }}>
                                Tra cứu hàng nghìn giáo trình, đồ án tốt nghiệp và tài liệu mở với trải nghiệm đọc trực tuyến bảo mật & phân tích AI tức thì.
                            </p>

                            {/* Thanh tìm kiếm trung tâm */}
                            <form onSubmit={handleSearch} className="ntu-search-box mx-auto d-flex align-items-center gap-2" style={{ maxWidth: '760px' }}>
                                <Search size={20} className="text-muted ms-2" />
                                <input
                                    type="text"
                                    className="form-control border-0 fs-6"
                                    placeholder="Nhập tên giáo trình, đồ án tốt nghiệp hoặc tên tác giả..."
                                    value={keyword}
                                    onChange={(e) => setKeyword(e.target.value)}
                                />
                                {keyword && (
                                    <button type="button" className="btn btn-sm text-muted" onClick={() => setKeyword('')}>
                                        <X size={16} />
                                    </button>
                                )}
                                <button type="submit" className="btn btn-primary fw-bold px-4 py-2 rounded-3 text-nowrap" style={{ backgroundColor: '#0f294a', border: 'none' }}>
                                    Tìm kiếm
                                </button>
                            </form>
                        </div>
                    </section>

                    <div className="container" style={{ marginTop: '-26px', position: 'relative', zIndex: 5 }}>
                        {/* Thanh thống kê nhanh 4 chỉ số */}
                        {stats && (
                            <div className="row g-3 mb-4">
                                {[
                                    { label: 'Tổng tài liệu số', val: stats.totalDocuments, icon: <FileText size={24} className="text-primary" />, bg: 'bg-primary' },
                                    { label: 'Khoa / Chuyên ngành', val: stats.totalCategories, icon: <Layers size={24} className="text-success" />, bg: 'bg-success' },
                                    { label: 'Lượt đọc DRM', val: stats.totalReadingSessions, icon: <Eye size={24} className="text-warning" />, bg: 'bg-warning' },
                                    { label: 'Đã phân tích AI', val: stats.totalAiAnalyzed, icon: <Sparkles size={24} className="text-danger" />, bg: 'bg-danger' }
                                ].map((st, idx) => (
                                    <div className="col-6 col-md-3" key={idx}>
                                        <div className="ntu-stat-card p-3 d-flex align-items-center gap-3">
                                            <div className={`${st.bg} bg-opacity-10 p-3 rounded-3`}>{st.icon}</div>
                                            <div>
                                                <div className="fs-4 fw-bold text-dark lh-1">{st.val}</div>
                                                <div className="small text-muted mt-1">{st.label}</div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* BỐ CỤC 2 CỘT: SIDEBAR BỘ LỌC (TRÁI) + DANH MỤC TÀI LIỆU (PHẢI) */}
                        <div className="row g-4 pb-5">
                            {/* Cột trái: Bộ lọc */}
                            <aside className="col-lg-3">
                                <div className="filter-sidebar p-3 sticky-top" style={{ top: '80px' }}>
                                    <div className="fw-bold text-dark d-flex align-items-center gap-2 mb-3 pb-2 border-bottom">
                                        <Filter size={17} className="text-primary" /> Bộ lọc tài liệu
                                    </div>

                                    <div className="small fw-bold text-uppercase text-muted mb-2">Quyền truy cập</div>
                                    <div className="d-flex flex-column gap-1 mb-4">
                                        {[
                                            { val: '', label: '📚 Tất cả tài liệu' },
                                            { val: 'OPEN_ACCESS', label: '🌍 Tài liệu Mở (Tải PDF)' },
                                            { val: 'DRM_RESTRICTED', label: '🔒 Tài liệu Bản quyền (DRM)' }
                                        ].map(opt => (
                                            <button
                                                key={opt.val}
                                                className={`filter-item ${selectedAccessType === opt.val ? 'active' : ''}`}
                                                onClick={() => setSelectedAccessType(opt.val)}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="small fw-bold text-uppercase text-muted mb-2">Khoa / Chuyên ngành</div>
                                    <div className="d-flex flex-column gap-1">
                                        <button
                                            className={`filter-item ${selectedCategory === '' ? 'active' : ''}`}
                                            onClick={() => setSelectedCategory('')}
                                        >
                                            Tất cả chuyên ngành
                                        </button>
                                        {categories.map(cat => (
                                            <button
                                                key={cat.id}
                                                className={`filter-item ${String(selectedCategory) === String(cat.id) ? 'active' : ''}`}
                                                onClick={() => setSelectedCategory(cat.id)}
                                            >
                                                {cat.name}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </aside>

                            {/* Cột phải: Danh sách tài liệu */}
                            <section className="col-lg-9">
                                <div className="d-flex justify-content-between align-items-center mb-3">
                                    <div className="fw-bold text-dark">
                                        Hiển thị <span className="text-primary">{documents.length}</span> tài liệu học thuật
                                    </div>
                                    <div className="btn-group btn-group-sm bg-white shadow-sm rounded">
                                        <button
                                            className={`btn ${viewMode === 'GRID' ? 'btn-primary' : 'btn-outline-secondary border-0'}`}
                                            onClick={() => setViewMode('GRID')}
                                            title="Hiển thị dạng Lưới"
                                        >
                                            <LayoutGrid size={16} />
                                        </button>
                                        <button
                                            className={`btn ${viewMode === 'LIST' ? 'btn-primary' : 'btn-outline-secondary border-0'}`}
                                            onClick={() => setViewMode('LIST')}
                                            title="Hiển thị dạng Danh sách"
                                        >
                                            <List size={16} />
                                        </button>
                                    </div>
                                </div>

                                {loading ? (
                                    <div className="text-center py-5 text-muted">Đang tải danh mục tài liệu...</div>
                                ) : documents.length === 0 ? (
                                    <div className="bg-white rounded-4 p-5 text-center border">
                                        <BookOpen size={48} className="text-muted opacity-50 mb-3" />
                                        <h6 className="fw-bold text-dark">Chưa tìm thấy tài liệu phù hợp</h6>
                                        <p className="text-muted small mb-0">Hãy thử đổi từ khóa tìm kiếm hoặc bỏ chọn bộ lọc ở cột bên trái.</p>
                                    </div>
                                ) : viewMode === 'GRID' ? (
                                    <div className="row g-3">
                                        {documents.map((doc, idx) => {
                                            const isOpen = doc.accessType === 'OPEN_ACCESS';
                                            const gradient = COVER_GRADIENTS[(doc.category?.id || idx) % COVER_GRADIENTS.length];
                                            return (
                                                <div className="col-md-6 col-xl-4" key={doc.id}>
                                                    <div className="book-card h-100 d-flex flex-column">
                                                        <div className="book-cover" style={{ background: gradient }}>
                                                            <div className="d-flex justify-content-between align-items-start" style={{ zIndex: 2 }}>
                                                                <span className="badge bg-black bg-opacity-25 fw-semibold" style={{ fontSize: '10px' }}>
                                                                    {doc.category?.name || 'NTU Library'}
                                                                </span>
                                                                {isOpen ? (
                                                                    <span className="badge bg-success" style={{ fontSize: '10px' }}>🌍 Mở</span>
                                                                ) : (
                                                                    <span className="badge bg-warning text-dark" style={{ fontSize: '10px' }}>🔒 DRM</span>
                                                                )}
                                                            </div>
                                                            <div className="book-cover-title">{doc.title}</div>
                                                        </div>

                                                        <div className="p-3 d-flex flex-column flex-grow-1">
                                                            <div className="small text-muted mb-1">
                                                                Tác giả: <strong className="text-dark">{doc.author}</strong>
                                                            </div>
                                                            <div className="d-flex justify-content-between align-items-center small text-muted mb-3">
                                                                <span>Năm XB: {doc.publishYear || '2026'}</span>
                                                                <span className="d-flex align-items-center gap-1">
                                                                    <Eye size={13} /> {doc.viewCount} lượt đọc
                                                                </span>
                                                            </div>

                                                            <div className="mt-auto d-flex gap-2">
                                                                <button
                                                                    className="btn btn-sm btn-primary fw-semibold flex-grow-1 d-flex align-items-center justify-content-center gap-1"
                                                                    style={{ backgroundColor: '#0f294a', border: 'none' }}
                                                                    onClick={() => handleOpenReader(doc)}
                                                                >
                                                                    <BookOpen size={14} /> Đọc & Trợ lý AI
                                                                </button>
                                                                {!canManageLibrary && (
                                                                    <button
                                                                        type="button"
                                                                        className="btn btn-sm btn-outline-warning text-dark fw-semibold d-flex align-items-center gap-1"
                                                                        onClick={() => {
                                                                            setBorrowModalDoc(doc);
                                                                            setBorrowDays(14);
                                                                            setBorrowNote('');
                                                                        }}
                                                                        title="Gửi yêu cầu mượn tài liệu"
                                                                    >
                                                                        <BookMarked size={14} /> Mượn
                                                                    </button>
                                                                )}
                                                                {isOpen && (
                                                                    <a
                                                                        href={libraryApi.getDownloadUrl(doc.id)}
                                                                        className="btn btn-sm btn-outline-success"
                                                                        title="Tải PDF miễn phí"
                                                                    >
                                                                        <Download size={14} />
                                                                    </a>
                                                                )}
                                                                {canDelete && (
                                                                    <button
                                                                        className="btn btn-sm btn-outline-danger"
                                                                        onClick={() => handleDelete(doc.id)}
                                                                        title="Xóa tài liệu"
                                                                    >
                                                                        <Trash2 size={14} />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                                        <div className="table-responsive">
                                            <table className="table table-hover align-middle mb-0">
                                                <thead className="table-light">
                                                    <tr>
                                                        <th>Tài liệu</th>
                                                        <th>Chuyên ngành</th>
                                                        <th>Quyền</th>
                                                        <th>Lượt đọc</th>
                                                        <th className="text-end">Thao tác</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {documents.map(doc => (
                                                        <tr key={doc.id}>
                                                            <td>
                                                                <div className="fw-bold text-dark">{doc.title}</div>
                                                                <div className="small text-muted">{doc.author} ({doc.publishYear || '2026'})</div>
                                                            </td>
                                                            <td><span className="badge bg-light text-dark border">{doc.category?.name}</span></td>
                                                            <td>
                                                                {doc.accessType === 'OPEN_ACCESS'
                                                                    ? <span className="badge bg-success">🌍 Mở</span>
                                                                    : <span className="badge bg-warning text-dark">🔒 DRM</span>}
                                                            </td>
                                                            <td className="small text-muted">{doc.viewCount}</td>
                                                            <td className="text-end">
                                                                <div className="btn-group btn-group-sm">
                                                                    <button className="btn btn-primary" onClick={() => handleOpenReader(doc)}>Đọc & AI</button>
                                                                    {doc.accessType === 'OPEN_ACCESS' && (
                                                                        <a href={libraryApi.getDownloadUrl(doc.id)} className="btn btn-outline-success"><Download size={14} /></a>
                                                                    )}
                                                                    {canDelete && (
                                                                        <button className="btn btn-outline-danger" onClick={() => handleDelete(doc.id)}><Trash2 size={14} /></button>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </section>
                        </div>
                    </div>
                </main>
            )}

            {/* Footer chuẩn trường đại học */}
            <footer className="bg-white border-top py-3 mt-auto">
                <div className="container d-flex flex-wrap justify-content-between align-items-center small text-muted">
                    <div>© 2026 Trung tâm Thông tin - Thư viện Số Trường Đại học Nguyễn Trãi (NTU)</div>
                    <div>Nền tảng: Spring Boot 4 • ReactJS • MinIO Object Storage • Gemini AI</div>
                </div>
            </footer>

            {/* MODAL UPLOAD TÀI LIỆU MỚI */}
            {showUploadModal && canUpload && (
                <div className="modal d-block" style={{ backgroundColor: 'rgba(15, 23, 42, 0.65)', zIndex: 1050 }}>
                    <div className="modal-dialog modal-lg modal-dialog-centered">
                        <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
                            <div className="modal-header text-white" style={{ backgroundColor: '#0f294a' }}>
                                <h5 className="modal-title fw-bold d-flex align-items-center gap-2">
                                    <Upload size={20} className="text-warning" /> Tải lên Tài liệu Số mới (PDF)
                                </h5>
                                <button type="button" className="btn-close btn-close-white" onClick={() => setShowUploadModal(false)} />
                            </div>
                            <form onSubmit={handleUploadSubmit}>
                                <div className="modal-body p-4 row g-3">
                                    <div className="col-md-8">
                                        <label className="form-label small fw-bold">Tên giáo trình / Đồ án (*)</label>
                                        <input
                                            type="text"
                                            className="form-control"
                                            required
                                            placeholder="VD: Giáo trình Kỹ thuật phần mềm nâng cao"
                                            value={uploadForm.title}
                                            onChange={e => setUploadForm({ ...uploadForm, title: e.target.value })}
                                        />
                                    </div>
                                    <div className="col-md-4">
                                        <label className="form-label small fw-bold">Năm xuất bản</label>
                                        <input
                                            type="number"
                                            className="form-control"
                                            value={uploadForm.publishYear}
                                            onChange={e => setUploadForm({ ...uploadForm, publishYear: e.target.value })}
                                        />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label small fw-bold">Tác giả (*)</label>
                                        <input
                                            type="text"
                                            className="form-control"
                                            required
                                            placeholder="VD: Nguyễn Văn Kiên"
                                            value={uploadForm.author}
                                            onChange={e => setUploadForm({ ...uploadForm, author: e.target.value })}
                                        />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label small fw-bold">Khoa / Chuyên ngành (*)</label>
                                        <select
                                            className="form-select"
                                            value={uploadForm.categoryId}
                                            onChange={e => setUploadForm({ ...uploadForm, categoryId: e.target.value })}
                                        >
                                            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                        </select>
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label small fw-bold">Chế độ Bản quyền / Truy cập (*)</label>
                                        <select
                                            className="form-select"
                                            value={uploadForm.accessType}
                                            onChange={e => {
                                                const type = e.target.value;
                                                setUploadForm({
                                                    ...uploadForm,
                                                    accessType: type,
                                                    licenseType: type === 'OPEN_ACCESS' ? 'CC BY 4.0 (Tài liệu mở)' : 'Bản quyền nội bộ NTU'
                                                });
                                            }}
                                        >
                                            <option value="DRM_RESTRICTED">🔒 Tài liệu Bản quyền (Bật bảo vệ DRM)</option>
                                            <option value="OPEN_ACCESS">🌍 Tài liệu Mở - OER (Cho phép tải PDF)</option>
                                        </select>
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label small fw-bold">Tệp tin PDF (*)</label>
                                        <input
                                            type="file"
                                            accept="application/pdf"
                                            className="form-control"
                                            required
                                            onChange={e => setUploadForm({ ...uploadForm, file: e.target.files[0] })}
                                        />
                                    </div>
                                </div>
                                <div className="modal-footer bg-light">
                                    <button type="button" className="btn btn-outline-secondary" onClick={() => setShowUploadModal(false)}>Hủy bỏ</button>
                                    <button type="submit" className="btn btn-primary fw-bold px-4" style={{ backgroundColor: '#0f294a', border: 'none' }} disabled={uploading}>
                                        {uploading ? 'Đang tải lên MinIO...' : 'Lưu & Xuất bản tài liệu'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
            {/* MODAL SINH VIÊN GỬI YÊU CẦU MƯỢN SÁCH */}
            {/* MODAL SINH VIÊN GỬI YÊU CẦU MƯỢN SÁCH */}
            {borrowModalDoc && (
                <div className="modal d-block" style={{ backgroundColor: 'rgba(15, 23, 42, 0.65)', zIndex: 1055 }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
                            <div className="modal-header text-white" style={{ backgroundColor: '#0f294a' }}>
                                <h6 className="modal-title fw-bold d-flex align-items-center gap-2">
                                    <BookMarked size={18} className="text-warning" /> Đăng ký Mượn Tài liệu
                                </h6>
                                <button type="button" className="btn-close btn-close-white" onClick={() => setBorrowModalDoc(null)} />
                            </div>
                            <form onSubmit={handleSendBorrowRequest}>
                                <div className="modal-body p-4">
                                    <div className="p-3 bg-light rounded-3 mb-3 border">
                                        <div className="fw-bold text-dark">{borrowModalDoc.title}</div>
                                        <div className="small text-muted">
                                            Tác giả: {borrowModalDoc.author} • Độc giả: {currentUser.fullName} ({currentUser.userCode})
                                        </div>
                                    </div>

                                    <div className="row g-3 mb-3">
                                        <div className="col-6">
                                            <label className="form-label small fw-bold">Ngày bắt đầu mượn (*)</label>
                                            <input
                                                type="date"
                                                className="form-control"
                                                min={getOffsetDateStr(0)}
                                                required
                                                value={borrowStartDate}
                                                onChange={e => {
                                                    const newStart = e.target.value;
                                                    setBorrowStartDate(newStart);
                                                    if (borrowEndDate <= newStart) {
                                                        const nextDay = new Date(newStart);
                                                        nextDay.setDate(nextDay.getDate() + 1);
                                                        setBorrowEndDate(nextDay.toISOString().split('T')[0]);
                                                    }
                                                }}
                                            />
                                        </div>
                                        <div className="col-6">
                                            <label className="form-label small fw-bold">Ngày hẹn trả (*)</label>
                                            <input
                                                type="date"
                                                className="form-control"
                                                min={borrowStartDate || getOffsetDateStr(1)}
                                                required
                                                value={borrowEndDate}
                                                onChange={e => setBorrowEndDate(e.target.value)}
                                            />
                                        </div>
                                        <div className="col-12 mt-2">
                                            <div className="small text-primary fw-semibold">
                                                {calculatedBorrowDays > 0
                                                    ? `📅 Tổng thời gian đăng ký mượn: ${calculatedBorrowDays} ngày`
                                                    : '⚠️ Ngày hẹn trả phải sau ngày mượn'}
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="form-label small fw-bold">Ghi chú gửi Thủ thư</label>
                                        <input
                                            type="text"
                                            className="form-control"
                                            placeholder="VD: Mượn bản in / cấp quyền nghiên cứu đồ án..."
                                            value={borrowNote}
                                            onChange={e => setBorrowNote(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="modal-footer bg-light">
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary btn-sm"
                                        onClick={() => setBorrowModalDoc(null)}
                                    >
                                        Hủy
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn btn-warning btn-sm fw-bold text-dark px-4"
                                        disabled={sendingBorrow || calculatedBorrowDays <= 0}
                                    >
                                        {sendingBorrow ? 'Đang gửi...' : 'Gửi yêu cầu mượn'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Trợ lý Thủ thư AI nổi ở góc dưới bên phải */}
            <LibraryChatWidget onSelectDocument={handleOpenReader} />
        </div>
    );
}