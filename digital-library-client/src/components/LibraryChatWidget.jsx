import React, { useState, useRef, useEffect } from 'react';
import { libraryApi } from '../api/axiosClient';
import { MessageCircle, X, Send, Sparkles, BookOpen, Bot } from 'lucide-react';

const QUICK_PROMPTS = [
    'Có tài liệu nào về Công nghệ thông tin không?',
    'Tài liệu nào đang được đọc nhiều nhất?',
    'Tìm giúp tôi các đồ án tốt nghiệp'
];

export default function LibraryChatWidget({ onSelectDocument }) {
    const [isOpen, setIsOpen] = useState(false);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [messages, setMessages] = useState([
        {
            sender: 'ai',
            text: 'Xin chào! Mình là Thủ thư AI của Thư viện số NTU. Bạn đang cần tìm giáo trình, đồ án hay tài liệu thuộc chuyên ngành nào?',
            docs: []
        }
    ]);

    const chatEndRef = useRef(null);

    useEffect(() => {
        if (isOpen) {
            chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, isOpen]);

    const handleSend = async (e, customText = null) => {
        if (e) e.preventDefault();
        const text = (customText || input).trim();
        if (!text || loading) return;

        const nextMessages = [...messages, { sender: 'user', text }];
        setMessages(nextMessages);
        setInput('');
        setLoading(true);

        try {
            const res = await libraryApi.chatWithLibrary(text);
            setMessages([
                ...nextMessages,
                {
                    sender: 'ai',
                    text: res.data.reply,
                    docs: res.data.recommendedDocuments || []
                }
            ]);
        } catch (err) {
            setMessages([
                ...nextMessages,
                {
                    sender: 'ai',
                    text: 'Không thể kết nối tới Thủ thư AI lúc này. Vui lòng thử lại sau!',
                    docs: []
                }
            ]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 1045 }}>
            {/* Cửa sổ Chat khi mở */}
            {isOpen && (
                <div
                    className="card border-0 shadow-lg mb-3 overflow-hidden"
                    style={{
                        width: '370px',
                        maxWidth: 'calc(100vw - 32px)',
                        height: '510px',
                        borderRadius: '16px',
                        display: 'flex',
                        flexDirection: 'column',
                        border: '1px solid #334155'
                    }}
                >
                    {/* Header khung chat */}
                    <div
                        className="px-3 py-3 text-white d-flex justify-content-between align-items-center"
                        style={{ background: 'linear-gradient(90deg, #0b1f3a 0%, #1a3d6d 100%)', borderBottom: '2px solid #f59e0b' }}
                    >
                        <div className="d-flex align-items-center gap-2">
                            <div className="bg-warning text-dark p-1 rounded-circle d-flex align-items-center justify-content-center" style={{ width: '32px', height: '32px' }}>
                                <Bot size={18} />
                            </div>
                            <div style={{ lineHeight: 1.2 }}>
                                <div className="fw-bold small d-flex align-items-center gap-1">
                                    Thủ thư AI • NTU <Sparkles size={13} className="text-warning" />
                                </div>
                                <div style={{ fontSize: '11px', opacity: 0.8 }}>Tư vấn & Tìm kiếm tài liệu 24/7</div>
                            </div>
                        </div>
                        <button
                            className="btn btn-sm text-white p-1"
                            onClick={() => setIsOpen(false)}
                            title="Thu gọn"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    {/* Nội dung hội thoại */}
                    <div className="p-3 flex-grow-1 overflow-auto bg-light">
                        {messages.map((msg, idx) => (
                            <div key={idx} className={`d-flex flex-column mb-3 ${msg.sender === 'user' ? 'align-items-end' : 'align-items-start'}`}>
                                <div
                                    className={`px-3 py-2 rounded-3 small ${
                                        msg.sender === 'user'
                                            ? 'text-white'
                                            : 'bg-white text-dark border shadow-sm'
                                    }`}
                                    style={{
                                        maxWidth: '88%',
                                        whiteSpace: 'pre-line',
                                        backgroundColor: msg.sender === 'user' ? '#0f294a' : undefined
                                    }}
                                >
                                    {msg.text}
                                </div>

                                {/* Thẻ tài liệu gợi ý có thể bấm mở đọc ngay */}
                                {msg.docs && msg.docs.length > 0 && (
                                    <div className="mt-2 d-flex flex-column gap-2" style={{ width: '88%' }}>
                                        {msg.docs.map(doc => (
                                            <div
                                                key={doc.id}
                                                className="bg-white border rounded-3 p-2 shadow-sm d-flex justify-content-between align-items-center gap-2"
                                            >
                                                <div className="overflow-hidden">
                                                    <div className="fw-bold text-dark text-truncate" style={{ fontSize: '12px' }} title={doc.title}>
                                                        {doc.title}
                                                    </div>
                                                    <div className="text-muted text-truncate" style={{ fontSize: '11px' }}>
                                                        {doc.author} • {doc.category?.name || 'NTU'}
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-warning fw-bold text-dark text-nowrap d-flex align-items-center gap-1"
                                                    style={{ fontSize: '11px', padding: '4px 8px' }}
                                                    onClick={() => {
                                                        setIsOpen(false);
                                                        onSelectDocument(doc);
                                                    }}
                                                >
                                                    <BookOpen size={12} /> Mở đọc
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}

                        {loading && (
                            <div className="small text-muted fst-italic">
                                🤖 Thủ thư AI đang tìm tài liệu phù hợp...
                            </div>
                        )}
                        <div ref={chatEndRef} />
                    </div>

                    {/* Gợi ý câu hỏi nhanh */}
                    <div className="px-2 py-2 bg-white border-top d-flex gap-1 overflow-auto">
                        {QUICK_PROMPTS.map((q, i) => (
                            <button
                                key={i}
                                type="button"
                                className="btn btn-outline-secondary btn-sm text-nowrap rounded-pill"
                                style={{ fontSize: '11px', padding: '2px 10px' }}
                                disabled={loading}
                                onClick={() => handleSend(null, q)}
                            >
                                {q}
                            </button>
                        ))}
                    </div>

                    {/* Ô nhập tin nhắn */}
                    <form onSubmit={handleSend} className="p-2 bg-white border-top d-flex gap-2">
                        <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Hỏi tìm tài liệu, giáo trình..."
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            disabled={loading}
                        />
                        <button
                            type="submit"
                            className="btn btn-sm text-white px-3 d-flex align-items-center"
                            style={{ backgroundColor: '#0f294a' }}
                            disabled={loading || !input.trim()}
                        >
                            <Send size={14} />
                        </button>
                    </form>
                </div>
            )}

            {/* Nút bong bóng nổi góc dưới phải */}
            <div className="d-flex justify-content-end">
                <button
                    type="button"
                    onClick={() => setIsOpen(!isOpen)}
                    className="btn shadow-lg d-flex align-items-center gap-2 fw-bold text-dark rounded-pill px-3 py-2"
                    style={{
                        background: 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)',
                        border: '2px solid #ffffff',
                        height: '52px'
                    }}
                >
                    {isOpen ? (
                        <X size={22} />
                    ) : (
                        <>
                            <MessageCircle size={22} />
                            <span className="small">Hỏi Thủ thư AI</span>
                        </>
                    )}
                </button>
            </div>
        </div>
    );
}