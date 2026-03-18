
import React, { useState, useMemo } from 'react';
import type { HistoryItem } from '../types';
import Icon from './Icon';

interface HistoryPanelProps {
    history: HistoryItem[];
    onSelectHistoryItem: (item: HistoryItem) => void;
    onDeleteHistoryItem: (id: string) => void;
    onClearHistory: () => void;
    currentSelectedHistoryId: string | null;
}

const HistoryPanel: React.FC<HistoryPanelProps> = ({ history, onSelectHistoryItem, onDeleteHistoryItem, onClearHistory, currentSelectedHistoryId }) => {
    const [searchTerm, setSearchTerm] = useState('');

    const filteredHistory = useMemo(() => {
        if (!searchTerm.trim()) return history;
        const term = searchTerm.toLowerCase();
        return history.filter(item => {
            const name = (item.shortName || "").toLowerCase();
            const prompt = (item.originalPrompt || item.rawInput || "").toLowerCase();
            const bg = (item.script.backgroundDescription || "").toLowerCase();
            return name.includes(term) || prompt.includes(term) || bg.includes(term);
        });
    }, [history, searchTerm]);

    return (
        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-6 space-y-4 lg:sticky lg:top-8 h-[calc(100vh-64px)] overflow-y-auto shadow-2xl flex flex-col">
            <div className="flex justify-between items-center mb-4 border-b border-gray-700 pb-4 shrink-0">
                <h2 className="text-xl font-bold text-cyan-400 flex items-center gap-3">
                    <Icon type="history" className="h-6 w-6" />
                    Lịch sử Kịch bản
                </h2>
                <button
                    onClick={onClearHistory}
                    className="text-red-400 hover:text-red-300 text-xs px-3 py-1.5 bg-red-900/20 hover:bg-red-900/30 border border-red-900/50 rounded-lg transition-all font-bold"
                >
                    Xóa tất cả
                </button>
            </div>

            {/* Search Bar */}
            <div className="relative shrink-0 mb-4">
                <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Tìm kiếm kịch bản..."
                    className="w-full bg-gray-900 border border-gray-700 rounded-lg py-2 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all placeholder-gray-600"
                />
                <div className="absolute right-3 top-2.5 text-gray-600">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                </div>
            </div>

            {filteredHistory.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-gray-500 space-y-3 flex-grow">
                    <Icon type="history" className="h-12 w-12 opacity-10" />
                    <p className="text-sm italic">{searchTerm ? 'Không tìm thấy kết quả.' : 'Chưa có kịch bản nào.'}</p>
                </div>
            ) : (
                <ul className="space-y-4 flex-grow">
                    {filteredHistory.map((item) => {
                        const segmentCount = item.script.segments.length;
                        const previewText = item.type === 'fix' 
                            ? item.rawInput 
                            : (item.originalPrompt || item.script.backgroundDescription || "");

                        return (
                            <li key={item.id} className="relative group">
                                <button
                                    onClick={() => onSelectHistoryItem(item)}
                                    className={`w-full text-left p-4 rounded-xl transition-all duration-300
                                        ${item.id === currentSelectedHistoryId 
                                            ? 'bg-cyan-900/30 border-cyan-500 text-white shadow-xl shadow-cyan-500/10 ring-1 ring-cyan-500' 
                                            : 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700 hover:border-gray-600'
                                        } border flex flex-col gap-3 overflow-hidden`}
                                >
                                    <div className="flex justify-between items-start gap-3">
                                        <div className="min-w-0">
                                            <p className="text-base font-bold text-gray-100 truncate group-hover:text-cyan-400 transition-colors">
                                                {item.shortName || (item.type === 'fix' ? "Bản sửa kịch bản" : "Kịch bản mới")}
                                            </p>
                                            <p className="text-[10px] text-gray-500 font-mono mt-0.5 uppercase tracking-tighter">
                                                {new Date(item.timestamp).toLocaleString('vi-VN')}
                                            </p>
                                        </div>
                                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                                            <span className={`px-2 py-0.5 text-[9px] font-black uppercase rounded-sm ${item.type === 'fix' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' : 'bg-green-500/10 text-green-400 border border-green-500/30'}`}>
                                                {item.type === 'fix' ? 'FIX' : 'CREATE'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Info Grid */}
                                    <div className="grid grid-cols-3 gap-2 py-2 border-y border-gray-700/50">
                                        <div className="flex flex-col items-center justify-center">
                                            <span className="text-[9px] text-gray-500 font-bold uppercase">Phân đoạn</span>
                                            <span className="text-xs font-black text-cyan-400">{segmentCount}</span>
                                        </div>
                                        <div className="flex flex-col items-center justify-center border-x border-gray-700/50 px-2">
                                            <span className="text-[9px] text-gray-500 font-bold uppercase">Ngôn ngữ</span>
                                            <span className="text-xs font-black text-gray-300">{item.dialogueLanguage === 'English' ? 'EN' : 'VN'}</span>
                                        </div>
                                        <div className="flex flex-col items-center justify-center">
                                            <span className="text-[9px] text-gray-500 font-bold uppercase">Loại</span>
                                            <span className="text-xs font-black text-gray-300">{item.is3DMode ? '3D' : 'Real'}</span>
                                        </div>
                                    </div>

                                    {/* Compact Preview */}
                                    <div className="bg-gray-900/40 rounded-lg p-2.5 text-xs text-gray-400 border border-gray-700/30 italic leading-tight line-clamp-2">
                                        {previewText}
                                    </div>

                                    {/* Footer Tags */}
                                    <div className="flex flex-wrap gap-1.5">
                                        {item.isIllustrativeVideoMode && (
                                            <span className="px-1.5 py-0.5 bg-purple-900/20 text-purple-300 text-[9px] font-bold rounded border border-purple-500/20">
                                                MINH HỌA
                                            </span>
                                        )}
                                        {item.isImproveDialogueMode && (
                                            <span className="px-1.5 py-0.5 bg-yellow-900/20 text-yellow-300 text-[9px] font-bold rounded border border-yellow-500/20">
                                                TỐI ƯU
                                            </span>
                                        )}
                                        {item.characterReferenceImageUrl && (
                                            <span className="px-1.5 py-0.5 bg-pink-900/20 text-pink-300 text-[9px] font-bold rounded border border-pink-500/20">
                                                ẢNH THAM CHIẾU
                                            </span>
                                        )}
                                    </div>
                                </button>
                                
                                {/* Individual Delete Button */}
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onDeleteHistoryItem(item.id);
                                    }}
                                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 p-1.5 text-gray-500 hover:text-red-400 bg-gray-900/80 rounded-md transition-all z-10 hover:scale-110"
                                    title="Xóa kịch bản này"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
};

export default HistoryPanel;
