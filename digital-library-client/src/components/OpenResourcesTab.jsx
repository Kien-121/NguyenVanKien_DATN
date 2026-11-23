import React, { useState } from 'react';
import axios from 'axios';
import { Globe, Search, ExternalLink, BookOpen, Award } from 'lucide-react';

const TRUSTED_OER_PORTALS = [
    {
        name: 'VOER - Học liệu Mở Việt Nam',
        desc: 'Kho tài liệu giáo dục mở tiếng Việt lớn nhất (Toán, CNTT, Kinh tế, Ngoại ngữ).',
        url: 'https://voer.edu.vn/',
        badge: 'Việt Nam'
    },
    {
        name: 'OpenStax (Rice University)',
        desc: 'Giáo trình đại học chuẩn quốc tế miễn phí tải PDF theo giấy phép CC BY 4.0.',
        url: 'https://openstax.org/subjects',
        badge: 'Giáo trình PDF'
    },
    {
        name: 'MIT OpenCourseWare',
        desc: 'Toàn bộ bài giảng, slide và đề thi mở từ Viện Công nghệ Massachusetts (MIT).',
        url: 'https://ocw.mit.edu/',
        badge: 'Bài giảng ĐH'
    },
    {
        name: 'DOAJ - Open Access Journals',
        desc: 'Hơn 20.000 tạp chí nghiên cứu khoa học truy cập mở có bình duyệt.',
        url: 'https://doaj.org/',
        badge: 'Nghiên cứu'
    }
];

export default function OpenResourcesTab() {
    const [query, setQuery] = useState('computer science');
    const [books, setBooks] = useState([]);
    const [searching, setSearching] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);

    // Gọi trực tiếp Open Library Public API (Miễn phí, không cần API Key)
    const handleSearchOpenLibrary = async (e) => {
        if (e) e.preventDefault();
        if (!query.trim()) return;
        setSearching(true);
        setHasSearched(true);
        try {
            const res = await axios.get('https://openlibrary.org/search.json', {
                params: { q: query.trim(), limit: 12 }
            });
            setBooks(res.data?.docs || []);
        } catch (err) {
            alert('Không thể kết nối tới kho Open Library lúc này: ' + err.message);
        } finally {
            setSearching(false);
        }
    };

    return (
        <div>
            {/* 1. Danh sách các cổng Học liệu Mở (OER) liên kết uy tín */}
            <div className="card border-0 shadow-sm mb-4">
                <div className="card-header bg-success text-white fw-bold d-flex align-items-center gap-2 py-3">
                    <Globe size={20} />
                    Cổng Liên kết Kho Học liệu Mở Quốc tế & Việt Nam (OER - Creative Commons)
                </div>
                <div className="card-body">
                    <div className="row g-3">
                        {TRUSTED_OER_PORTALS.map((portal, idx) => (
                            <div className="col-md-3" key={idx}>
                                <div className="card h-100 border border-success border-opacity-25 bg-light">
                                    <div className="card-body d-flex flex-column">
                                        <div className="d-flex justify-content-between align-items-start mb-2">
                                            <span className="badge bg-success">{portal.badge}</span>
                                            <Award size={18} className="text-success" />
                                        </div>
                                        <h6 className="fw-bold text-dark">{portal.name}</h6>
                                        <p className="text-muted small flex-grow-1">{portal.desc}</p>
                                        <a
                                            href={portal.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="btn btn-sm btn-outline-success fw-semibold d-flex align-items-center justify-content-center gap-1"
                                        >
                                            Truy cập kho mở <ExternalLink size={14} />
                                        </a>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* 2. Công cụ tra cứu trực tiếp sách mở từ Open Library API */}
            <div className="card border-0 shadow-sm">
                <div className="card-header bg-white fw-bold py-3 d-flex justify-content-between align-items-center">
                    <span className="d-flex align-items-center gap-2 text-primary">
                        <BookOpen size={20} />
                        Tra cứu trực tuyến Kho Sách Mở Toàn cầu (Open Library API)
                    </span>
                    <span className="badge bg-info text-dark">Miễn phí truy cập • Không giới hạn DRM</span>
                </div>
                <div className="card-body">
                    <form onSubmit={handleSearchOpenLibrary} className="row g-2 mb-4">
                        <div className="col-md-9">
                            <input
                                type="text"
                                className="form-control"
                                placeholder="Nhập từ khóa tiếng Anh hoặc tên môn học (VD: java programming, artificial intelligence, database)..."
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                            />
                        </div>
                        <div className="col-md-3">
                            <button type="submit" className="btn btn-success w-100 fw-semibold d-flex align-items-center justify-content-center gap-2" disabled={searching}>
                                <Search size={18} />
                                {searching ? 'Đang tra cứu...' : 'Tìm sách Mở toàn cầu'}
                            </button>
                        </div>
                    </form>

                    {!hasSearched && (
                        <div className="text-center py-4 text-muted">
                            Nhấn nút <strong>"Tìm sách Mở toàn cầu"</strong> để tra cứu trực tiếp từ thư viện mở OpenLibrary.org!
                        </div>
                    )}

                    {hasSearched && !searching && books.length === 0 && (
                        <div className="text-center py-4 text-muted">
                            Không tìm thấy đầu sách mở nào khớp với từ khóa "{query}".
                        </div>
                    )}

                    <div className="row g-3">
                        {books.map((book, idx) => (
                            <div className="col-md-4 col-lg-3" key={book.key || idx}>
                                <div className="card h-100 shadow-sm border-0">
                                    <div
                                        className="bg-light d-flex align-items-center justify-content-center"
                                        style={{ height: '180px', overflow: 'hidden' }}
                                    >
                                        {book.cover_i ? (
                                            <img
                                                src={`https://covers.openlibrary.org/b/id/${book.cover_i}-M.jpg`}
                                                alt={book.title}
                                                style={{ height: '100%', objectFit: 'cover' }}
                                            />
                                        ) : (
                                            <BookOpen size={48} className="text-secondary opacity-50" />
                                        )}
                                    </div>
                                    <div className="card-body d-flex flex-column p-3">
                                        <h6 className="fw-bold text-dark text-truncate" title={book.title}>
                                            {book.title}
                                        </h6>
                                        <div className="small text-muted mb-1 text-truncate">
                                            Tác giả: {book.author_name ? book.author_name[0] : 'Đang cập nhật'}
                                        </div>
                                        <div className="small text-muted mb-3">
                                            Năm XB đầu: <strong>{book.first_publish_year || 'N/A'}</strong>
                                        </div>
                                        <a
                                            href={`https://openlibrary.org${book.key}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="btn btn-sm btn-primary mt-auto d-flex align-items-center justify-content-center gap-1"
                                        >
                                            Đọc trên OpenLibrary <ExternalLink size={14} />
                                        </a>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}