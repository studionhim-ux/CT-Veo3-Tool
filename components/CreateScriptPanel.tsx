
import React, { useState, useCallback, useRef, useEffect } from 'react';
import Spinner from './Spinner';
import Icon from './Icon';
import type { ProcessedScript } from '../types';

interface CreateScriptPanelProps {
    onGenerateScript: (content: string, numberOfSegments: number, dialogueAccent: string, dialogueLanguage: string, is3DMode: boolean, isIllustrativeVideoMode: boolean, isImproveDialogueMode: boolean, characterCountMode: 'single' | 'multiple', shortName: string, imageData?: string[], imageMimeTypes?: string[]) => void;
    isLoading: boolean;
    error: string | null;
    is3DMode: boolean;
    setIs3DMode: (val: boolean) => void;
    isIllustrativeVideoMode: boolean; 
    setIsIllustrativeVideoMode: (val: boolean) => void;
    isImproveDialogueMode: boolean;
    setIsImproveDialogueMode: (val: boolean) => void;
    isGenerateCharacterRefImage: boolean;
    setIsGenerateCharacterRefImage: (val: boolean) => void;
    characterCountMode: 'single' | 'multiple';
    setCharacterCountMode: (val: 'single' | 'multiple') => void;
    // For displaying history items, not directly for input
    originalPromptContent: string;
    originalNumberOfSegments: number;
    originalDialogueAccent: string;
    originalDialogueLanguage: string;
    originalImageData: string[];
    originalImageMimeTypes: string[];
    originalShortName: string;
    setOriginalPromptContent: (val: string) => void;
    setOriginalNumberOfSegments: (val: number) => void;
    setOriginalDialogueAccent: (val: string) => void;
    setOriginalDialogueLanguage: (val: string) => void;
    setOriginalImageData: React.Dispatch<React.SetStateAction<string[]>>;
    setOriginalImageMimeType: React.Dispatch<React.SetStateAction<string[]>>;
    setOriginalShortName: (val: string) => void;
    
    // New optional description fields
    originalCharacterDescription: string;
    setOriginalCharacterDescription: (val: string) => void;
    originalBackgroundDescription: string;
    setOriginalBackgroundDescription: (val: string) => void;
    onClear: () => void;
}

const WORDS_PER_MINUTE = 130; // Average reading speed for Vietnamese

const formatDuration = (seconds: number): string => {
    if (seconds <= 0) return '0 giây';
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.round(seconds % 60);

    if (minutes > 0) {
        return `${minutes} phút ${remainingSeconds} giây`;
    }
    return `${remainingSeconds} giây`;
};

const CreateScriptPanel: React.FC<CreateScriptPanelProps> = ({
    onGenerateScript,
    isLoading,
    error,
    is3DMode,
    setIs3DMode,
    isIllustrativeVideoMode,
    setIsIllustrativeVideoMode,
    isImproveDialogueMode,
    setIsImproveDialogueMode,
    isGenerateCharacterRefImage,
    setIsGenerateCharacterRefImage,
    characterCountMode,
    setCharacterCountMode,
    originalPromptContent,
    originalNumberOfSegments,
    originalDialogueAccent,
    originalDialogueLanguage,
    originalImageData,
    originalImageMimeTypes,
    originalShortName,
    setOriginalPromptContent,
    setOriginalNumberOfSegments,
    setOriginalDialogueAccent,
    setOriginalDialogueLanguage,
    setOriginalImageData,
    setOriginalImageMimeType,
    setOriginalShortName,
    originalCharacterDescription,
    setOriginalCharacterDescription,
    originalBackgroundDescription,
    setOriginalBackgroundDescription,
    onClear
}) => {

    const imageInputRef = useRef<HTMLInputElement>(null);
    const [readingDuration, setReadingDuration] = useState<number>(0);

    // Calculate reading duration whenever content changes
    useEffect(() => {
        if (originalPromptContent) {
            const words = originalPromptContent.trim().split(/\s+/).filter(word => word.length > 0).length;
            const durationSeconds = (words / WORDS_PER_MINUTE) * 60;
            setReadingDuration(durationSeconds);
        } else {
            setReadingDuration(0);
        }
    }, [originalPromptContent]);

    // Helper to convert Blob to Base64 (private to CreateScriptPanel)
    const blobToBase64 = (blob: Blob): Promise<string> => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64String = reader.result as string;
                resolve(base64String.split(',')[1]); // Remove data:mime/type;base64, prefix
            };
            reader.readAsDataURL(blob);
        });
    };

    const handleImageChange = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = event.target.files;
        if (files && files.length > 0) {
            const newImageData: string[] = [];
            const newImageMimeTypes: string[] = [];
            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                const base64 = await blobToBase64(file);
                newImageData.push(base64);
                newImageMimeTypes.push(file.type);
            }
            setOriginalImageData(newImageData); // Replace all images chosen in this dialog
            setOriginalImageMimeType(newImageMimeTypes); // Replace all MIME types
        } else {
            setOriginalImageData([]); // Clear if no files selected
            setOriginalImageMimeType([]);
        }
    }, [setOriginalImageData, setOriginalImageMimeType]);

    const handlePaste = useCallback(async (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
        const items = event.clipboardData.items;
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image') !== -1) {
                event.preventDefault(); // Prevent default text paste
                const blob = items[i].getAsFile();
                if (blob) {
                    const base64 = await blobToBase64(blob);
                    setOriginalImageData([...originalImageData, base64]); // Append pasted image
                    setOriginalImageMimeType([...originalImageMimeTypes, blob.type]); // Append MIME type
                    return;
                }
            }
        }
    }, [setOriginalImageData, setOriginalImageMimeType, originalImageData, originalImageMimeTypes]);

    const handleRemoveImage = useCallback((indexToRemove: number) => {
        setOriginalImageData(prev => prev.filter((_, i) => i !== indexToRemove));
        setOriginalImageMimeType(prev => prev.filter((_, i) => i !== indexToRemove));
    }, [setOriginalImageData, setOriginalImageMimeType]);

    const handleGenerateClick = useCallback(() => {
        if (!originalPromptContent.trim() && originalImageData.length === 0) {
            return;
        }
        onGenerateScript(
            originalPromptContent,
            originalNumberOfSegments,
            originalDialogueAccent,
            originalDialogueLanguage,
            is3DMode,
            isIllustrativeVideoMode,
            isImproveDialogueMode,
            isGenerateCharacterRefImage,
            characterCountMode,
            originalShortName,
            originalImageData,
            originalImageMimeTypes
        );
    }, [
        originalPromptContent,
        originalNumberOfSegments,
        originalDialogueAccent,
        originalDialogueLanguage,
        is3DMode,
        isIllustrativeVideoMode,
        isImproveDialogueMode,
        isGenerateCharacterRefImage,
        characterCountMode,
        originalShortName,
        originalImageData,
        originalImageMimeTypes,
        onGenerateScript
    ]);

    const isDialogueOptionsDisabled = isIllustrativeVideoMode;
    const isAccentDropdownDisabled = isDialogueOptionsDisabled || originalDialogueLanguage === 'English';

    return (
        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-6 space-y-6 relative">
            <div className="flex justify-between items-center mb-2">
                <h2 className="text-xl font-bold text-cyan-400 flex items-center gap-2">
                    <Icon type="magic" className="h-6 w-6" />
                    Tạo Kịch bản Mới
                </h2>
                <button 
                    onClick={onClear}
                    className="text-gray-400 hover:text-white hover:bg-gray-700 px-3 py-1.5 rounded-md text-sm transition-colors flex items-center gap-2 border border-transparent hover:border-gray-600"
                    title="Xóa toàn bộ dữ liệu nhập"
                >
                     <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
                    </svg>
                    Làm mới
                </button>
            </div>

            <div className="space-y-4">
                <div>
                    <label htmlFor="script-content" className="block text-sm font-medium text-gray-300 mb-2">
                        Nội dung chính (mô tả sản phẩm, câu chuyện quảng cáo...)
                    </label>
                    <textarea
                        id="script-content"
                        value={originalPromptContent}
                        onChange={(e) => setOriginalPromptContent(e.target.value)}
                        onPaste={handlePaste}
                        rows={6}
                        placeholder="Nhập nội dung hoặc dán hình ảnh vào đây..."
                        className="w-full bg-gray-900 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 transition placeholder-gray-500"
                    />
                    {readingDuration > 0 && (
                        <p className="text-gray-400 text-sm mt-2">
                            Ước tính thời lượng đọc: <span className="font-semibold text-cyan-300">{formatDuration(readingDuration)}</span>
                        </p>
                    )}
                    {originalImageData.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                            {originalImageData.map((data, index) => (
                                <div key={index} className="relative w-24 h-24 border border-gray-600 rounded-md overflow-hidden group">
                                    <img src={`data:${originalImageMimeTypes[index] || 'image/jpeg'};base64,${data}`} alt={`Uploaded content ${index + 1}`} className="w-full h-full object-cover" />
                                    <button
                                        onClick={() => handleRemoveImage(index)}
                                        className="absolute top-0 right-0 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                                        aria-label={`Remove image ${index + 1}`}
                                    >
                                        X
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Short Name Input */}
                <div>
                    <label htmlFor="create-script-short-name" className="block text-sm font-medium text-gray-300 mb-2">
                        Tên kịch bản (Ngắn gọn, tùy chọn)
                    </label>
                    <input
                        type="text"
                        id="create-script-short-name"
                        value={originalShortName}
                        onChange={(e) => setOriginalShortName(e.target.value)}
                        placeholder="Ví dụ: Kịch bản quảng cáo trà sữa"
                        className="w-full bg-gray-900 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 transition placeholder-gray-500"
                    />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-gray-700/50">
                     {/* Optional Descriptions */}
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                            Mô tả Nhân vật (Tùy chọn)
                        </label>
                        <textarea
                            value={originalCharacterDescription}
                            onChange={(e) => setOriginalCharacterDescription(e.target.value)}
                            rows={3}
                            placeholder="Mô tả cụ thể ngoại hình, trang phục..."
                            className="w-full bg-gray-900 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 transition placeholder-gray-500 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                            Mô tả Bối cảnh (Tùy chọn)
                        </label>
                        <textarea
                            value={originalBackgroundDescription}
                            onChange={(e) => setOriginalBackgroundDescription(e.target.value)}
                            rows={3}
                            placeholder="Mô tả không gian, ánh sáng, địa điểm..."
                            className="w-full bg-gray-900 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 transition placeholder-gray-500 text-sm"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="num-segments" className="block text-sm font-medium text-gray-300 mb-2">
                            Số phân đoạn kịch bản (mỗi phân đoạn ~8 giây)
                        </label>
                        <input
                            type="number"
                            id="num-segments"
                            value={originalNumberOfSegments}
                            onChange={(e) => setOriginalNumberOfSegments(Math.max(1, parseInt(e.target.value) || 1))}
                            min="1"
                            className="w-full bg-gray-900 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 transition"
                        />
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                            Số lượng nhân vật
                        </label>
                        <div className="flex bg-gray-900 border border-gray-600 rounded-md p-1">
                            <button
                                type="button"
                                onClick={() => setCharacterCountMode('single')}
                                className={`flex-1 py-1.5 px-3 rounded text-sm font-medium transition-colors ${characterCountMode === 'single' ? 'bg-gray-700 text-cyan-400 shadow' : 'text-gray-400 hover:text-gray-200'}`}
                            >
                                1 Nhân vật
                            </button>
                            <button
                                type="button"
                                onClick={() => setCharacterCountMode('multiple')}
                                className={`flex-1 py-1.5 px-3 rounded text-sm font-medium transition-colors ${characterCountMode === 'multiple' ? 'bg-gray-700 text-cyan-400 shadow' : 'text-gray-400 hover:text-gray-200'}`}
                            >
                                Nhiều nhân vật
                            </button>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="dialogue-language" className="block text-sm font-medium text-gray-300 mb-2">
                            Ngôn ngữ lời thoại
                        </label>
                        <select
                            id="dialogue-language"
                            value={originalDialogueLanguage}
                            onChange={(e) => setOriginalDialogueLanguage(e.target.value)}
                            className="w-full bg-gray-900 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 transition"
                            disabled={isDialogueOptionsDisabled} 
                        >
                            <option value="Vietnamese">Tiếng Việt</option>
                            <option value="English">English</option>
                        </select>
                    </div>

                    <div>
                        <label htmlFor="dialogue-accent" className="block text-sm font-medium text-gray-300 mb-2">
                            Giọng điệu lời thoại
                        </label>
                        <select
                            id="dialogue-accent"
                            value={originalDialogueAccent}
                            onChange={(e) => setOriginalDialogueAccent(e.target.value)}
                            className="w-full bg-gray-900 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 transition"
                            disabled={isAccentDropdownDisabled} 
                        >
                            <option value="Giọng Bắc">Giọng Bắc</option>
                            <option value="Giọng Nam">Giọng Nam</option>
                            <option value="Giọng Chuẩn">Giọng Chuẩn (VTV)</option>
                        </select>
                    </div>
                </div>

                <div>
                    <label htmlFor="image-upload" className="block text-sm font-medium text-gray-300 mb-2">
                        Tải lên hình ảnh tham chiếu (Tùy chọn, có thể chọn nhiều ảnh)
                    </label>
                    <input
                        type="file"
                        id="image-upload"
                        accept="image/*"
                        multiple // Allow multiple files
                        onChange={handleImageChange}
                        ref={imageInputRef}
                        className="block w-full text-sm text-gray-300 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-cyan-500 file:text-white hover:file:bg-cyan-600"
                    />
                </div>

                <div className="flex flex-col gap-3 pt-2">
                    <div className="flex items-center gap-2 text-gray-300">
                        <input
                            type="checkbox"
                            id="3d-mode-toggle-create"
                            checked={is3DMode}
                            onChange={(e) => setIs3DMode(e.target.checked)}
                            className="h-4 w-4 text-cyan-600 bg-gray-700 border-gray-600 rounded focus:ring-cyan-500"
                        />
                        <label htmlFor="3d-mode-toggle-create" className="text-sm cursor-pointer select-none">
                            Bật chế độ 3D (Hoạt hình cho trẻ em, nhân vật dễ thương)
                        </label>
                    </div>

                    <div className="flex items-center gap-2 text-gray-300">
                        <input
                            type="checkbox"
                            id="illustrative-video-toggle"
                            checked={isIllustrativeVideoMode}
                            onChange={(e) => {
                                setIsIllustrativeVideoMode(e.target.checked);
                                if (e.target.checked) {
                                    setOriginalDialogueAccent('neutral Vietnamese'); 
                                    setIsImproveDialogueMode(false);
                                    setOriginalDialogueLanguage('Vietnamese');
                                }
                            }}
                            className="h-4 w-4 text-cyan-600 bg-gray-700 border-gray-600 rounded focus:ring-cyan-500"
                        />
                        <label htmlFor="illustrative-video-toggle" className="text-sm cursor-pointer select-none">
                            Bật chế độ Video minh họa (Không lời thoại, chỉ hành động/hình ảnh)
                        </label>
                    </div>

                    <div className="flex items-center gap-2 text-gray-300">
                        <input
                            type="checkbox"
                            id="improve-dialogue-toggle"
                            checked={isImproveDialogueMode}
                            onChange={(e) => setIsImproveDialogueMode(e.target.checked)}
                            className="h-4 w-4 text-cyan-600 bg-gray-700 border-gray-600 rounded focus:ring-cyan-500"
                            disabled={isDialogueOptionsDisabled}
                        />
                        <label htmlFor="improve-dialogue-toggle" className="text-sm cursor-pointer select-none font-semibold text-yellow-400">
                            Bật chế độ Fix Lời thoại (Tự động dàn xếp lời thoại 25-35 từ/phân đoạn)
                        </label>
                    </div>

                    <div className="flex items-center gap-2 text-gray-300">
                        <input
                            type="checkbox"
                            id="generate-character-ref-image-toggle"
                            checked={isGenerateCharacterRefImage}
                            onChange={(e) => setIsGenerateCharacterRefImage(e.target.checked)}
                            className="h-4 w-4 text-cyan-600 bg-gray-700 border-gray-600 rounded focus:ring-cyan-500"
                        />
                        <label htmlFor="generate-character-ref-image-toggle" className="text-sm cursor-pointer select-none font-semibold text-pink-400">
                            Tạo ảnh tham chiếu nhân vật (Nền trắng, đầy đủ nhân vật)
                        </label>
                    </div>
                </div>
            </div>

            <button
                onClick={handleGenerateClick}
                disabled={isLoading}
                className="w-full flex justify-center items-center gap-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-cyan-800 disabled:cursor-not-allowed text-white font-bold py-2 px-4 rounded-lg transition-colors text-lg"
            >
                {isLoading ? <Spinner /> : <><Icon type="magic" className="h-5 w-5" /> Tạo Kịch bản</>}
            </button>

            {error && (
                <div className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg" role="alert">
                    <strong className="font-bold">Lỗi: </strong>
                    <span className="block sm:inline">{error}</span>
                </div>
            )}
        </div>
    );
};

export default CreateScriptPanel;
