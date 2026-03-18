
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { fixScript, updateScriptWithChanges, createScript, fixSegmentDialogue, generateCharacterReferenceImage } from './services/geminiService';
import type { ProcessedScript, Segment, CharacterProfile, HistoryItem } from './types';
import Spinner from './components/Spinner';
import Icon from './components/Icon';
import CreateScriptPanel from './components/CreateScriptPanel';
import HistoryPanel from './components/HistoryPanel';
import MeasureDurationPanel from './components/MeasureDurationPanel';
import { v4 as uuidv4 } from 'uuid';
import EditorPanel from './components/EditorPanel';

const getHistoryFromLocalStorage = (): HistoryItem[] => {
    try {
        const history = localStorage.getItem('scriptHistory');
        return history ? JSON.parse(history) : [];
    } catch (e) {
        return [];
    }
};

const saveHistoryToLocalStorage = (history: HistoryItem[]) => {
    try {
        localStorage.setItem('scriptHistory', JSON.stringify(history));
    } catch (e) {}
};

const generateAutomaticShortName = (
    script: ProcessedScript,
    rawInput: string | undefined,
    originalPrompt: string | undefined,
    type: 'fix' | 'create'
): string => {
    if (script.shortName) return `${type === 'create' ? 'Tạo' : 'Fix'}: ${script.shortName}`;
    const baseText = originalPrompt || rawInput || script.backgroundDescription || "";
    if (baseText) {
        const words = baseText.split(/\s+/).filter(w => w.length > 0);
        let name = words.slice(0, 8).join(' ');
        if (name.length > 50) name = name.substring(0, 50) + "...";
        return `${type === 'create' ? 'Tạo' : 'Fix'}: ${name}`;
    }
    return `${type === 'create' ? 'Tạo mới' : 'Fix'} - ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
};

const countWords = (text: string | undefined): number => {
    if (!text) return 0;
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
};

const SegmentCard: React.FC<{ segment: Segment; index: number; onFixDialogue: (index: number) => void; isFixing: boolean }> = ({ segment, index, onFixDialogue, isFixing }) => {
    const [copied, setCopied] = useState(false);
    
    const wordCount = countWords(segment.lời_thoại);
    let wordCountColor = "text-yellow-500"; // Default / Low
    if (wordCount >= 25 && wordCount <= 35) {
        wordCountColor = "text-green-400"; // Perfect
    } else if (wordCount > 35) {
        wordCountColor = "text-red-400"; // Too high
    }

    const handleCopy = () => {
        const textToCopy = `${segment.title}\nBối cảnh: ${segment.bối_cảnh}\nNhân vật: ${segment.nhân_vật}\nCamera: ${segment.camera_directions}\nLời thoại: ${segment.lời_thoại}`.trim();
        navigator.clipboard.writeText(textToCopy);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="bg-gray-800 rounded-lg p-5 border border-gray-700 space-y-4 transition-all hover:border-cyan-500/50 hover:shadow-xl hover:shadow-cyan-500/5 relative">
            {isFixing && (
                 <div className="absolute inset-0 bg-gray-900/60 z-10 flex items-center justify-center rounded-lg backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-2">
                        <Spinner />
                        <span className="text-cyan-400 font-bold text-sm animate-pulse">Đang tối ưu lời thoại...</span>
                    </div>
                </div>
            )}
            
            <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold text-cyan-400">{segment.title}</h3>
                <div className="flex gap-2">
                    <button onClick={handleCopy} className="text-gray-400 hover:text-white transition-colors text-xs px-3 py-1.5 bg-gray-700/50 rounded-md flex items-center gap-2 border border-gray-600">
                        <Icon type="copy" className="h-4 w-4" />
                        {copied ? 'Đã chép!' : 'Chép'}
                    </button>
                </div>
            </div>
            <div className="space-y-3 text-gray-300 text-sm leading-relaxed">
                <div className="flex gap-3">
                    <span className="text-xl flex-shrink-0" title="Bối cảnh">🏞️</span>
                    <div className="flex-grow">
                        <strong className="text-gray-100 font-semibold text-green-400 block mb-1">Bối cảnh:</strong>
                        <div className="text-gray-300">{segment.bối_cảnh}</div>
                    </div>
                </div>
                <div className="flex gap-3">
                    <span className="text-xl flex-shrink-0" title="Nhân vật">🎭</span>
                    <div className="flex-grow">
                        <strong className="text-gray-100 font-semibold text-yellow-400 block mb-1">Nhân vật:</strong>
                        <div className="whitespace-pre-wrap text-gray-300">{segment.nhân_vật}</div>
                    </div>
                </div>
                <div className="flex gap-3">
                    <span className="text-xl flex-shrink-0" title="Camera">🎥</span>
                     <div className="flex-grow">
                        <strong className="text-gray-100 font-semibold text-blue-400 block mb-1">Camera:</strong>
                        <div className="text-gray-300">{segment.camera_directions}</div>
                    </div>
                </div>
                <div className="flex flex-col gap-2 pt-2 border-t border-gray-700/50">
                    <div className="flex gap-3">
                        <span className="text-xl flex-shrink-0" title="Lời thoại">🗣️</span>
                        <div className="flex-grow">
                             <div className="flex justify-between items-start mb-1">
                                <strong className="text-gray-100 font-semibold text-purple-400">Lời thoại:</strong>
                                <span className={`text-xs font-bold px-2 py-0.5 rounded border ${wordCountColor} border-current opacity-80`}>
                                    {wordCount} từ
                                </span>
                             </div>
                             <p className="italic text-gray-200 mb-2">{segment.lời_thoại || 'Không có lời thoại.'}</p>
                        </div>
                    </div>
                    {/* Fix Button if count is not ideal */}
                    {segment.lời_thoại && (
                        <div className="flex justify-end">
                            <button 
                                onClick={() => onFixDialogue(index)}
                                className={`text-xs px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors font-bold ${wordCount >= 25 && wordCount <= 35 ? 'bg-gray-700 text-gray-400 hover:bg-gray-600' : 'bg-yellow-600/20 text-yellow-400 hover:bg-yellow-600/40 border border-yellow-600/30'}`}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
                                    <path d="M15.98 1.804a1 1 0 0 0-1.96 0l-.24 1.192a1 1 0 0 1-.784.785l-1.192.238a1 1 0 0 0 0 1.962l1.192.238a1 1 0 0 1 .785.785l.238 1.192a1 1 0 0 0 1.962 0l.238-1.192a1 1 0 0 1 .785-.785l1.192-.238a1 1 0 0 0 0-1.962l-1.192-.238a1 1 0 0 1-.785-.785l-.238-1.192ZM6.949 5.684a1 1 0 0 0-1.898 0l-.683 2.051a1 1 0 0 1-.633.633l-2.051.683a1 1 0 0 0 0 1.898l2.051.684a1 1 0 0 1 .633.632l.683 2.051a1 1 0 0 0 1.898 0l.683-2.051a1 1 0 0 1 .633-.633l2.051-.683a1 1 0 0 0 0-1.898l-2.051-.683a1 1 0 0 1-.633-.633L6.95 5.684Z" />
                                </svg>
                                Fix Lời thoại (25-35 từ)
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const App: React.FC = () => {
    const [appMode, setAppMode] = useState<'createScript' | 'fixPrompt' | 'measureDuration'>('createScript');
    const [rawScript, setRawScript] = useState<string>('');
    const [scriptData, setScriptData] = useState<ProcessedScript | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [isUpdating, setIsUpdating] = useState<boolean>(false);
    const [fixingSegmentIndex, setFixingSegmentIndex] = useState<number | null>(null); // Track which segment is being fixed
    const [error, setError] = useState<string | null>(null);
    const [is3DMode, setIs3DMode] = useState<boolean>(false);
    const [isIllustrativeVideoMode, setIsIllustrativeVideoMode] = useState<boolean>(false);
    const [isImproveDialogueMode, setIsImproveDialogueMode] = useState<boolean>(false);
    const [isGenerateCharacterRefImage, setIsGenerateCharacterRefImage] = useState<boolean>(false);
    const [characterRefImageUrl, setCharacterRefImageUrl] = useState<string | null>(null);
    const [scriptHistory, setScriptHistory] = useState<HistoryItem[]>(() => getHistoryFromLocalStorage());
    const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);

    const [createScriptContent, setCreateScriptContent] = useState<string>('');
    const [createScriptNumSegments, setCreateScriptNumSegments] = useState<number>(3);
    const [createScriptDialogueAccent, setCreateScriptDialogueAccent] = useState<string>('Giọng Bắc');
    const [createScriptDialogueLanguage, setCreateScriptDialogueLanguage] = useState<string>('Vietnamese');
    const [createScriptImageData, setCreateScriptImageData] = useState<string[]>([]);
    const [createScriptImageMimeTypes, setCreateScriptImageMimeTypes] = useState<string[]>([]);
    const [createScriptShortName, setCreateScriptShortName] = useState<string>('');
    const [createScriptCharacterCountMode, setCreateScriptCharacterCountMode] = useState<'single' | 'multiple'>('single');
    // New Optional fields
    const [createScriptCharacterDescription, setCreateScriptCharacterDescription] = useState<string>('');
    const [createScriptBackgroundDescription, setCreateScriptBackgroundDescription] = useState<string>('');
    
    const [fixPromptShortName, setFixPromptShortName] = useState<string>('');

    useEffect(() => { saveHistoryToLocalStorage(scriptHistory); }, [scriptHistory]);

    const handleSelectHistoryItem = useCallback((item: HistoryItem) => {
        setSelectedHistoryId(item.id);
        setAppMode(item.type === 'fix' ? 'fixPrompt' : 'createScript');
        setScriptData(item.script);
        setError(null);
        setIs3DMode(item.is3DMode);
        setIsIllustrativeVideoMode(item.isIllustrativeVideoMode || false);
        setIsImproveDialogueMode(item.isImproveDialogueMode || false);
        setIsGenerateCharacterRefImage(item.isGenerateCharacterRefImage || false);
        setCharacterRefImageUrl(item.characterReferenceImageUrl || null);

        if (item.type === 'fix') {
            setRawScript(item.rawInput);
            setFixPromptShortName(item.shortName || '');
        } else {
            setCreateScriptContent(item.originalPrompt || '');
            setCreateScriptNumSegments(item.originalNumberOfSegments || 3);
            setCreateScriptDialogueAccent(item.dialogueAccent || 'Giọng Bắc');
            setCreateScriptDialogueLanguage(item.dialogueLanguage || 'Vietnamese');
            setCreateScriptImageData(item.imageUrls || []);
            setCreateScriptImageMimeTypes(item.imageMimeTypes || []);
            setCreateScriptShortName(item.shortName || '');
            setCreateScriptCharacterCountMode(item.characterCountMode || 'single');
            setCreateScriptCharacterDescription(item.characterDescription || '');
            setCreateScriptBackgroundDescription(item.backgroundDescription || '');
        }
    }, []);

    const handleDeleteHistoryItem = useCallback((id: string) => {
        setScriptHistory(prev => prev.filter(item => item.id !== id));
        if (selectedHistoryId === id) {
            setSelectedHistoryId(null);
            setScriptData(null);
        }
    }, [selectedHistoryId]);

    const handleClearCreateScript = useCallback(() => {
        setCreateScriptContent('');
        setCreateScriptNumSegments(3);
        setCreateScriptDialogueAccent('Giọng Bắc');
        setCreateScriptDialogueLanguage('Vietnamese');
        setCreateScriptImageData([]);
        setCreateScriptImageMimeTypes([]);
        setCreateScriptShortName('');
        setCreateScriptCharacterDescription('');
        setCreateScriptBackgroundDescription('');
        setIs3DMode(false);
        setIsIllustrativeVideoMode(false);
        setIsImproveDialogueMode(false);
        setIsGenerateCharacterRefImage(false);
        setCharacterRefImageUrl(null);
        setCreateScriptCharacterCountMode('single');
        setScriptData(null);
        setSelectedHistoryId(null);
        setError(null);
    }, []);

    const addScriptToHistory = useCallback((type: 'fix' | 'create', script: ProcessedScript, rawInput: string, manualShortName: string, originalPrompt?: string, imageUrls?: string[], imageMimeTypes?: string[], characterRefImg?: string) => {
        const shortName = manualShortName || script.shortName || generateAutomaticShortName(script, rawInput, originalPrompt, type);
        const newItem: HistoryItem = {
            id: uuidv4(), timestamp: Date.now(), type, script, rawInput, originalPrompt,
            imageUrls, imageMimeTypes, is3DMode, shortName,
            dialogueAccent: type === 'create' ? createScriptDialogueAccent : undefined,
            dialogueLanguage: type === 'create' ? createScriptDialogueLanguage : undefined,
            originalNumberOfSegments: type === 'create' ? createScriptNumSegments : undefined,
            isIllustrativeVideoMode: type === 'create' ? isIllustrativeVideoMode : undefined,
            isImproveDialogueMode: isImproveDialogueMode,
            characterCountMode: type === 'create' ? createScriptCharacterCountMode : undefined,
            characterDescription: type === 'create' ? createScriptCharacterDescription : undefined,
            backgroundDescription: type === 'create' ? createScriptBackgroundDescription : undefined,
            isGenerateCharacterRefImage: isGenerateCharacterRefImage,
            characterReferenceImageUrl: characterRefImg
        };
        setScriptHistory(prev => [newItem, ...prev]);
        setSelectedHistoryId(newItem.id);
    }, [is3DMode, createScriptNumSegments, isIllustrativeVideoMode, isImproveDialogueMode, createScriptDialogueAccent, createScriptDialogueLanguage, createScriptCharacterCountMode, createScriptCharacterDescription, createScriptBackgroundDescription, isGenerateCharacterRefImage]);

    const handleFixScript = useCallback(async () => {
        if (!rawScript.trim()) { setError("Vui lòng nhập kịch bản."); return; }
        setIsLoading(true); setError(null); setScriptData(null); setCharacterRefImageUrl(null);
        try {
            const result = await fixScript(rawScript, is3DMode, isImproveDialogueMode);
            
            let refImg = undefined;
            if (isGenerateCharacterRefImage) {
                try {
                    refImg = await generateCharacterReferenceImage(result.characterProfiles, is3DMode);
                    setCharacterRefImageUrl(refImg);
                } catch (imgErr) {
                    console.error("Failed to generate ref image:", imgErr);
                }
            }

            addScriptToHistory('fix', result, rawScript, fixPromptShortName, rawScript, undefined, undefined, refImg);
            setScriptData(result);
        } catch (e) { setError(e instanceof Error ? e.message : 'An error occurred.'); }
        finally { setIsLoading(false); }
    }, [rawScript, is3DMode, isImproveDialogueMode, fixPromptShortName, addScriptToHistory, isGenerateCharacterRefImage]);

    const handleCreateScript = useCallback(async (content: string, num: number, acc: string, lang: string, mode3d: boolean, ill: boolean, imp: boolean, genCharRef: boolean, charMode: 'single' | 'multiple', sn: string, imgs?: string[], mimes?: string[]) => {
        setIsLoading(true); setError(null); setScriptData(null); setCharacterRefImageUrl(null);
        try {
            const result = await createScript(
                content, num, acc, lang, mode3d, ill, imp, charMode, imgs, mimes, sn,
                createScriptCharacterDescription, createScriptBackgroundDescription
            );

            let refImg = undefined;
            if (genCharRef) {
                try {
                    refImg = await generateCharacterReferenceImage(result.characterProfiles, mode3d);
                    setCharacterRefImageUrl(refImg);
                } catch (imgErr) {
                    console.error("Failed to generate ref image:", imgErr);
                }
            }

            setScriptData(result);
            addScriptToHistory('create', result, content, sn, content, imgs, mimes, refImg);
        } catch (e) { setError(e instanceof Error ? e.message : 'An error occurred.'); }
        finally { setIsLoading(false); }
    }, [addScriptToHistory, createScriptCharacterDescription, createScriptBackgroundDescription]);

    const handleUpdateScript = useCallback(async (p: CharacterProfile[], bg: string, cI: any[], bI: any) => {
        if (!scriptData) return;
        setIsUpdating(true); setError(null);
        try {
            const result = await updateScriptWithChanges(scriptData, p, bg, is3DMode, cI, bI);
            setScriptData(result);
            setScriptHistory(prev => prev.map(it => it.id === selectedHistoryId ? { ...it, script: result } : it));
        } catch (e) { setError(e instanceof Error ? e.message : 'An error occurred.'); }
        finally { setIsUpdating(false); }
    }, [scriptData, is3DMode, selectedHistoryId]);

    const handleFixSegmentDialogue = useCallback(async (index: number) => {
        if (!scriptData || !scriptData.segments[index]) return;
        setFixingSegmentIndex(index);
        try {
            const newDialogue = await fixSegmentDialogue(scriptData.segments[index]);
            const updatedSegments = [...scriptData.segments];
            updatedSegments[index] = { ...updatedSegments[index], lời_thoại: newDialogue };
            const updatedScript = { ...scriptData, segments: updatedSegments };
            setScriptData(updatedScript);
            // Update history if selected
            if (selectedHistoryId) {
                setScriptHistory(prev => prev.map(it => it.id === selectedHistoryId ? { ...it, script: updatedScript } : it));
            }
        } catch (e) {
            setError('Không thể sửa lời thoại. Vui lòng thử lại.');
        } finally {
            setFixingSegmentIndex(null);
        }
    }, [scriptData, selectedHistoryId]);

    const handleExport = useCallback(() => {
        if (!scriptData) return;

        // Generate lines where each segment is exactly one line
        const lines = scriptData.segments.map(s => {
            // Replace newlines within fields with spaces to maintain single-line structure
            const context = s.bối_cảnh.replace(/[\r\n]+/g, ' ').trim();
            const chars = s.nhân_vật.replace(/[\r\n]+/g, ' ').trim();
            const cam = s.camera_directions.replace(/[\r\n]+/g, ' ').trim();
            const dialogue = s.lời_thoại ? s.lời_thoại.replace(/[\r\n]+/g, ' ').trim() : "NO DIALOGUE";

            return `${s.title} | Bối cảnh: ${context} | Nhân vật: ${chars} | Camera: ${cam} | Lời thoại: ${dialogue}`;
        });

        const fileContent = lines.join('\n');
        const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${scriptData.shortName ? scriptData.shortName.replace(/[^a-z0-9]/gi, '_').toLowerCase() : 'script_export'}.txt`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }, [scriptData]);

    const handleExportSoftwareManual = useCallback(() => {
        const manualContent = `
TÀI LIỆU HƯỚNG DẪN VÀ QUY TẮC HOẠT ĐỘNG PHẦN MỀM VEO3 SCRIPT TOOL
Phiên bản: 1.2

I. GIỚI THIỆU CHUNG
VEO3 Script Tool là công cụ chuyên nghiệp hỗ trợ chuẩn hóa, tạo mới và tối ưu kịch bản video ngắn (định dạng 8 giây/phân đoạn). Phần mềm sử dụng trí tuệ nhân tạo để đảm bảo sự nhất quán tuyệt đối về nhân vật, bối cảnh và tuân thủ các quy tắc sản xuất video nghiêm ngặt.

II. CÁC CHỨC NĂNG CHÍNH

1. Tạo Kịch bản Mới (Create Script):
   - Đầu vào: Ý tưởng thô, hình ảnh tham chiếu, số lượng phân đoạn.
   - Đầu ra: Kịch bản chi tiết chia theo từng phân đoạn 8s.
   - Tùy chọn: Số lượng nhân vật (1 hoặc nhiều), ngôn ngữ, giọng điệu (Mặc định: Giọng Bắc).

2. Fix Prompt (Chuẩn hóa Kịch bản):
   - Đầu vào: Kịch bản thô (chưa chuẩn format).
   - Công dụng: Tự động phân chia lại kịch bản, viết lại mô tả chi tiết, chuẩn hóa lời thoại và định dạng.

3. Đo thời lượng & OCR:
   - Công dụng: Đo thời gian đọc ước tính của văn bản (dựa trên tốc độ 185 từ/phút).
   - Hỗ trợ: Nhận diện văn bản từ hình ảnh (OCR) để đo thời lượng nhanh.

4. Chỉnh sửa Toàn cục (Global Edit):
   - Công dụng: Thay đổi mô tả nhân vật hoặc bối cảnh một lần, tự động cập nhật đồng bộ xuống tất cả các phân đoạn.

5. Fix Lời thoại (Dialogue Optimizer):
   - Công dụng: Tự động viết lại lời thoại của một phân đoạn để đạt độ dài chuẩn (25-35 từ).

III. HỆ THỐNG QUY TẮC CỐT LÕI (CORE RULES & REACTIONS)

1. Quy tắc Thời lượng & Cấu trúc (Timing & Structure):
   - Thời lượng chuẩn: Mỗi phân đoạn ~8 giây.
   - Tiêu đề phân đoạn: Định dạng số "01/05", "02/05" (Không dùng chữ "Phân đoạn").
   - Lời thoại bắt buộc: Tổng số từ trong 1 phân đoạn PHẢI nằm trong khoảng 25 - 35 từ.

2. Giao thức Nhất quán Nhân vật (Character Consistency Protocol):
   - Lọc theo ngữ cảnh: Chỉ liệt kê nhân vật thực sự xuất hiện trong phân đoạn đó.
   - Định dạng: Xuống dòng và gạch đầu dòng cho mỗi nhân vật.
   - Cấm kỵ: Tuyệt đối KHÔNG sử dụng các từ rút gọn như "như trên", "nt". Mô tả phải luôn đầy đủ (Visual Fingerprint).

3. Giao thức Nhất quán Bối cảnh (Background Consistency Protocol):
   - Yêu cầu: Mô tả bối cảnh đầy đủ kèm theo hành động tổng quan của các nhân vật (VD: A và B đang làm gì).
   - Chi tiết bắt buộc: Địa điểm cụ thể, Ánh sáng/Không khí, Đạo cụ/Trang trí chính (3-4 vật), Phong cách & Chất liệu.

4. Chiến lược Camera (Camera Focus Strategy):
   - Ưu tiên: Hướng dẫn Camera (Camera directions) luôn ưu tiên quay vào nhân vật đang có lời thoại.
   - Ví dụ: Nếu nhân vật A nói, camera sẽ là "Cận cảnh A đang nói..." hoặc "Góc qua vai hướng về A...".

5. Quy tắc Định dạng Lời thoại (Dialogue Formatting):
   - Dấu câu: Thay thế tất cả dấu gạch nối (-) trong lời thoại bằng dấu phẩy (,).
   - Ghi chú giọng đọc: Luôn ghi chú loại giọng (Giọng Bắc/Giọng Nam) trước câu thoại.
   - Số điện thoại: Phải viết tách số (VD: 0912 345 678), không viết thành chữ.
   - Trích dẫn: Lời thoại luôn nằm trong ngoặc kép.

IV. CÁC QUY ĐỊNH KỸ THUẬT VIDEO (MANDATORY SUFFIX)
Tất cả các yêu cầu tạo video đều bao gồm hậu tố bắt buộc:
"Không hiển thị chữ viết trên video, không thêm viền đen trên dưới cho video, không tạo âm thanh ù ù của môi trường, chỉ sử dụng âm thanh hiệu ứng cần thiết."

V. HƯỚNG DẪN XỬ LÝ
- Nếu kịch bản tạo ra quá ngắn/dài: Sử dụng nút "Fix Lời thoại" trên từng thẻ phân đoạn.
- Nếu nhân vật bị sai lệch: Sử dụng "Chỉnh sửa Toàn cục", cập nhật mô tả và nhấn Cập nhật.
- Xuất file: File xuất ra dạng text (.txt), mỗi phân đoạn là 1 dòng duy nhất để dễ dàng import vào các tool làm video tự động.
        `.trim();

        const blob = new Blob([manualContent], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'VEO3_Software_Manual.txt';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }, []);

    return (
        <div className="min-h-screen bg-gray-900 text-gray-100 font-sans p-4 md:p-8 flex flex-col">
            <div className="max-w-7xl mx-auto space-y-8 flex-grow w-full">
                <header className="text-center mb-8">
                    <h1 className="text-4xl md:text-5xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-teal-500 mb-2">
                        VEO3 Script Tool
                    </h1>
                    <p className="text-gray-400 max-w-2xl mx-auto">Chuẩn hóa kịch bản, tạo kịch bản mới, đồng nhất mô tả nhân vật & bối cảnh.</p>
                </header>

                <div className="flex justify-center mb-8 gap-4 flex-wrap">
                    {['createScript', 'fixPrompt', 'measureDuration'].map(mode => (
                        <button key={mode} onClick={() => { setAppMode(mode as any); setScriptData(null); setError(null); setSelectedHistoryId(null); }}
                            className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all ${appMode === mode ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-500/20' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>
                            {mode === 'createScript' ? 'Tạo Kịch bản Mới' : mode === 'fixPrompt' ? 'Fix Prompt' : 'Đo thời lượng'}
                        </button>
                    ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <div className="lg:col-span-7 space-y-8">
                        {appMode === 'createScript' && <CreateScriptPanel 
                            onGenerateScript={handleCreateScript} 
                            isLoading={isLoading} 
                            error={error} 
                            is3DMode={is3DMode} 
                            setIs3DMode={setIs3DMode} 
                            isIllustrativeVideoMode={isIllustrativeVideoMode} 
                            setIsIllustrativeVideoMode={setIsIllustrativeVideoMode} 
                            isImproveDialogueMode={isImproveDialogueMode} 
                            setIsImproveDialogueMode={setIsImproveDialogueMode}
                            isGenerateCharacterRefImage={isGenerateCharacterRefImage}
                            setIsGenerateCharacterRefImage={setIsGenerateCharacterRefImage}
                            characterCountMode={createScriptCharacterCountMode}
                            setCharacterCountMode={setCreateScriptCharacterCountMode}
                            originalPromptContent={createScriptContent} 
                            originalNumberOfSegments={createScriptNumSegments} 
                            originalDialogueAccent={createScriptDialogueAccent} 
                            originalDialogueLanguage={createScriptDialogueLanguage} 
                            originalImageData={createScriptImageData} 
                            originalImageMimeTypes={createScriptImageMimeTypes} 
                            setOriginalPromptContent={setCreateScriptContent} 
                            setOriginalNumberOfSegments={setCreateScriptNumSegments} 
                            setOriginalDialogueAccent={setCreateScriptDialogueAccent} 
                            setOriginalDialogueLanguage={setCreateScriptDialogueLanguage} 
                            setOriginalImageData={setCreateScriptImageData} 
                            setOriginalImageMimeType={setCreateScriptImageMimeTypes} 
                            originalShortName={createScriptShortName} 
                            setOriginalShortName={setCreateScriptShortName}
                            // Optional descriptions props
                            originalCharacterDescription={createScriptCharacterDescription}
                            setOriginalCharacterDescription={setCreateScriptCharacterDescription}
                            originalBackgroundDescription={createScriptBackgroundDescription}
                            setOriginalBackgroundDescription={setCreateScriptBackgroundDescription}
                            onClear={handleClearCreateScript}
                        />}
                        {appMode === 'fixPrompt' && (
                            <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-6 space-y-5">
                                <label className="block text-lg font-bold text-gray-200">Kịch bản thô</label>
                                <textarea value={rawScript} onChange={e => setRawScript(e.target.value)} rows={10} className="w-full bg-gray-900 border border-gray-700 rounded-lg p-4 focus:ring-2 focus:ring-cyan-500 transition outline-none" placeholder="Nhập kịch bản..." />
                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-2">Tên gợi nhớ (Tùy chọn)</label>
                                    <input type="text" value={fixPromptShortName} onChange={e => setFixPromptShortName(e.target.value)} className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 outline-none focus:border-cyan-500" placeholder="VD: QC Trà Sữa" />
                                </div>
                                <div className="flex flex-col gap-3">
                                    <div className="flex items-center gap-2">
                                        <input type="checkbox" id="3d-fix" checked={is3DMode} onChange={e => setIs3DMode(e.target.checked)} className="h-4 w-4 rounded bg-gray-700 border-gray-600 text-cyan-600" />
                                        <label htmlFor="3d-fix" className="text-sm text-gray-300">Bật chế độ 3D (Hoạt hình cho trẻ em, nhân vật dễ thương)</label>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <input type="checkbox" id="improve-dialogue-fix" checked={isImproveDialogueMode} onChange={e => setIsImproveDialogueMode(e.target.checked)} className="h-4 w-4 rounded bg-gray-700 border-gray-600 text-cyan-600" />
                                        <label htmlFor="improve-dialogue-fix" className="text-sm text-gray-300 text-yellow-400 font-semibold">Fix lời thoại (25-35 từ/phân đoạn)</label>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <input type="checkbox" id="gen-ref-img-fix" checked={isGenerateCharacterRefImage} onChange={e => setIsGenerateCharacterRefImage(e.target.checked)} className="h-4 w-4 rounded bg-gray-700 border-gray-600 text-cyan-600" />
                                        <label htmlFor="gen-ref-img-fix" className="text-sm text-cyan-400 font-semibold">Tạo ảnh tham chiếu nhân vật (Nền trắng)</label>
                                    </div>
                                </div>
                                <div className="flex gap-4">
                                    <button onClick={handleFixScript} disabled={isLoading} className="flex-grow bg-cyan-600 py-3 rounded-lg font-bold hover:bg-cyan-500 transition-colors disabled:opacity-50">
                                        {isLoading ? <Spinner /> : 'Chuẩn hóa kịch bản'}
                                    </button>
                                </div>
                            </div>
                        )}
                        {appMode === 'measureDuration' && <MeasureDurationPanel />}
                        {error && <div className="bg-red-900/30 border border-red-700 text-red-300 p-4 rounded-lg text-sm">{error}</div>}
                        {isLoading && !scriptData && <div className="text-center py-12 space-y-4"><Spinner /><p className="text-cyan-400 animate-pulse text-sm">Đang xử lý kịch bản...</p></div>}
                        {scriptData && (
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                <div className="lg:col-span-1"><EditorPanel scriptData={scriptData} onUpdate={handleUpdateScript} isLoading={isUpdating} /></div>
                                <div className="lg:col-span-2 space-y-6">
                                    <div className="flex justify-between items-center">
                                        <h2 className="text-2xl font-bold text-gray-200">Kết quả Phân đoạn</h2>
                                        <div className="flex gap-3">
                                            {characterRefImageUrl && (
                                                <a 
                                                    href={characterRefImageUrl} 
                                                    download="character_reference.png"
                                                    className="bg-cyan-600 hover:bg-cyan-500 px-4 py-2 rounded-lg text-sm font-bold transition-colors flex items-center gap-2 shadow-lg shadow-cyan-500/20"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                                                    </svg>
                                                    Tải ảnh tham chiếu
                                                </a>
                                            )}
                                            <button 
                                                onClick={handleExport} 
                                                className="bg-purple-600 hover:bg-purple-500 px-4 py-2 rounded-lg text-sm font-bold transition-colors flex items-center gap-2 shadow-lg shadow-purple-500/20"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                                                </svg>
                                                Xuất File
                                            </button>
                                        </div>
                                    </div>
                                    
                                    {characterRefImageUrl && (
                                        <div className="bg-gray-800 rounded-lg p-4 border border-cyan-500/30 overflow-hidden">
                                            <h3 className="text-sm font-bold text-cyan-400 mb-3 flex items-center gap-2">
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                                                    <path fillRule="evenodd" d="M1 5.25A2.25 2.25 0 0 1 3.25 3h13.5A2.25 2.25 0 0 1 19 5.25v9.5A2.25 2.25 0 0 1 16.75 17H3.25A2.25 2.25 0 0 1 1 14.75v-9.5Zm1.5 5.81v3.69c0 .414.336.75.75.75h13.5a.75.75 0 0 0 .75-.75v-2.69l-2.22-2.219a.75.75 0 0 0-1.06 0l-1.91 1.909.47.47a.75.75 0 1 1-1.06 1.06L11.31 11.31a.75.75 0 0 0-1.06 0L8.14 13.42a.75.75 0 0 1-1.06 0L4.22 10.56a.75.75 0 0 0-1.06 0l-.66.66Zm14.5-3.935a1.125 1.125 0 1 1-2.25 0 1.125 1.125 0 0 1 2.25 0Z" clipRule="evenodd" />
                                                </svg>
                                                Ảnh tham chiếu nhân vật
                                            </h3>
                                            <img src={characterRefImageUrl} alt="Character Reference" className="w-full h-auto rounded-lg shadow-lg" referrerPolicy="no-referrer" />
                                        </div>
                                    )}
                                    {scriptData.segments.map((s, i) => (
                                        <SegmentCard 
                                            key={i} 
                                            segment={s} 
                                            index={i} 
                                            onFixDialogue={handleFixSegmentDialogue}
                                            isFixing={fixingSegmentIndex === i}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="lg:col-span-5">
                        <HistoryPanel 
                            history={scriptHistory} 
                            onSelectHistoryItem={handleSelectHistoryItem} 
                            onDeleteHistoryItem={handleDeleteHistoryItem}
                            onClearHistory={() => setScriptHistory([])} 
                            currentSelectedHistoryId={selectedHistoryId} 
                        />
                    </div>
                </div>
            </div>
            
            <footer className="py-8 border-t border-gray-800 mt-12 flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-gray-500">
                <p className="tracking-widest font-mono">congtan2025</p>
                <button 
                    onClick={handleExportSoftwareManual}
                    className="flex items-center gap-2 text-gray-400 hover:text-cyan-400 transition-colors px-4 py-2 rounded-lg hover:bg-gray-800/50"
                >
                    <Icon type="doc" className="h-4 w-4" />
                    Xuất phần mềm (Manual)
                </button>
            </footer>
        </div>
    );
};

export default App;
