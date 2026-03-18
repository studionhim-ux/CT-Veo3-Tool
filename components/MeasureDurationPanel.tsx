
import React, { useState, useEffect, useCallback, useRef } from 'react';
import Icon from './Icon';
import Tesseract from 'tesseract.js';
import Spinner from './Spinner';

interface MeasureDurationPanelProps {
    // No specific props needed for now, but can be added later if state needs to be managed externally
}

const WORDS_PER_MINUTE = 185; // Fixed reading speed: 185 words/minute

const formatDuration = (seconds: number): string => {
    if (seconds <= 0) return '0 giây';
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.round(seconds % 60);

    if (minutes > 0) {
        return `${minutes} phút ${remainingSeconds} giây`;
    }
    return `${remainingSeconds} giây`;
};

// Utility function to normalize text (remove extra spaces and standardise)
const normalizeText = (text: string): string => {
    return text.trim().replace(/\s+/g, ' ');
};

// Utility to preprocess image for better OCR results
const preprocessImage = (imageBlob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(imageBlob);
        
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            
            if (!ctx) {
                URL.revokeObjectURL(url);
                resolve(url);
                return;
            }

            // Scale up image if it's small to improve recognition of small text
            // Tesseract generally likes characters to be at least 20px high
            let scale = 1.5;
            if (img.width < 1000) scale = 2.5;
            else if (img.width > 2500) scale = 1; // Don't scale if already huge

            canvas.width = img.width * scale;
            canvas.height = img.height * scale;

            // Use better interpolation if available, though canvas default is usually bilinear
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;

            // Convert to grayscale and increase contrast
            for (let i = 0; i < data.length; i += 4) {
                const r = data[i];
                const g = data[i + 1];
                const b = data[i + 2];
                
                // Luminance formula for grayscale
                const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
                
                // Simple contrast increase
                // Formula: factor * (color - 128) + 128
                const contrast = 1.35; // Increased contrast for better separation
                const adjusted = contrast * (gray - 128) + 128;
                
                // Clamping
                const final = Math.max(0, Math.min(255, adjusted));

                data[i] = final;     // R
                data[i + 1] = final; // G
                data[i + 2] = final; // B
            }

            ctx.putImageData(imageData, 0, 0);
            
            const processedDataUrl = canvas.toDataURL('image/jpeg', 0.9);
            URL.revokeObjectURL(url);
            resolve(processedDataUrl);
        };

        img.onerror = (err) => {
            URL.revokeObjectURL(url);
            reject(err);
        };

        img.src = url;
    });
};

const MeasureDurationPanel: React.FC<MeasureDurationPanelProps> = () => {
    const [inputText, setInputText] = useState<string>('');
    const [wordCount, setWordCount] = useState<number>(0);
    const [readingDuration, setReadingDuration] = useState<number>(0);

    // OCR related states
    const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
    const [isProcessingImage, setIsProcessingImage] = useState<boolean>(false);
    const [ocrProgress, setOcrProgress] = useState<number>(0);
    const [ocrError, setOcrError] = useState<string | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const tesseractWorkerRef = useRef<Tesseract.Worker | null>(null);

    // Initialize Tesseract worker
    useEffect(() => {
        const initializeWorker = async () => {
            tesseractWorkerRef.current = await Tesseract.createWorker('vie', 1, {
                logger: m => {
                    if (m.status === 'recognizing') {
                        setOcrProgress(Math.floor(m.progress * 100));
                    }
                }
            });
            
            // Explicitly set parameters for better block detection
            // PSM.AUTO (3) is usually default and good for fully automatic page segmentation, 
            // but we can ensure it's set.
            if (tesseractWorkerRef.current) {
                 await tesseractWorkerRef.current.setParameters({
                    tessedit_pageseg_mode: Tesseract.PSM.AUTO,
                 });
            }
        };

        initializeWorker();

        return () => {
            if (tesseractWorkerRef.current) {
                tesseractWorkerRef.current.terminate();
                tesseractWorkerRef.current = null;
            }
        };
    }, []);

    // Calculate reading duration whenever content changes
    useEffect(() => {
        const normalized = normalizeText(inputText);
        const words = normalized.split(' ').filter(word => word.length > 0).length;
        setWordCount(words);

        if (words > 0) {
            const duration = (words / WORDS_PER_MINUTE) * 60;
            setReadingDuration(duration);
        } else {
            setReadingDuration(0);
        }
    }, [inputText]);

    const recognizeImage = useCallback(async (imageBlob: Blob) => {
        if (!tesseractWorkerRef.current) {
            setOcrError("Tesseract worker chưa sẵn sàng. Vui lòng thử lại sau.");
            return;
        }

        setIsProcessingImage(true);
        setOcrError(null);
        setOcrProgress(0);
        // Show the original image as preview
        const originalUrl = URL.createObjectURL(imageBlob);
        setImagePreviewUrl(originalUrl);

        try {
            // Preprocess image (scale up, grayscale, contrast)
            const processedImageUrl = await preprocessImage(imageBlob);

            const { data } = await tesseractWorkerRef.current.recognize(processedImageUrl);
            
            // --- SMART FILTERING LOGIC ---
            // Instead of blindly taking data.text, we filter the detected lines
            const meaningfulLines = data.lines.filter(line => {
                const text = line.text.trim();
                
                // 1. Empty checks
                if (text.length === 0) return false;

                // 2. Alphanumeric Check:
                // Must contain at least one valid letter or number (including Vietnamese chars)
                // This removes lines that are just punctuation like "..." or "___" or artifacts
                const hasAlphanumeric = /[a-zA-Z0-9\u00C0-\u1EF9]/.test(text);
                if (!hasAlphanumeric) return false;

                // 3. Confidence & Length Heuristics:
                // If confidence is very low (< 30), it's likely garbage background noise.
                if (line.confidence < 30) return false;

                // If text is very short (< 5 chars) AND confidence is mediocre (< 60),
                // it's likely a misread icon, bullet point, or speck.
                if (text.length < 5 && line.confidence < 60) return false;

                return true;
            });

            // Join the filtered lines
            const cleanedText = meaningfulLines.map(line => line.text.trim()).join('\n');
            
            if (!cleanedText) {
                setOcrError("Không tìm thấy văn bản có ý nghĩa trong ảnh.");
            } else {
                setInputText(prev => (prev ? prev + '\n\n' : '') + cleanedText);
            }

        } catch (err) {
            console.error("OCR Error:", err);
            setOcrError("Lỗi khi xử lý ảnh. Vui lòng đảm bảo ảnh có văn bản rõ ràng.");
        } finally {
            setIsProcessingImage(false);
            setOcrProgress(0);
        }
    }, []);

    const handleClear = useCallback(() => {
        setInputText('');
        setWordCount(0);
        setReadingDuration(0);
        // Clear OCR related states as well
        if (imagePreviewUrl) {
            URL.revokeObjectURL(imagePreviewUrl);
        }
        setImagePreviewUrl(null);
        setOcrError(null);
        setIsProcessingImage(false);
        setOcrProgress(0);
    }, [imagePreviewUrl]);

    const handleImageUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            // Clear previous image URL if any
            if (imagePreviewUrl) {
                URL.revokeObjectURL(imagePreviewUrl);
            }
            recognizeImage(file);
        }
        // Clear the file input value to allow re-uploading the same file
        if (event.target) {
            event.target.value = '';
        }
    }, [recognizeImage, imagePreviewUrl]);

    const handlePaste = useCallback(async (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
        const items = event.clipboardData.items;
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image') !== -1) {
                event.preventDefault(); // Prevent default text paste
                const blob = items[i].getAsFile();
                if (blob) {
                    // Clear previous image URL if any
                    if (imagePreviewUrl) {
                        URL.revokeObjectURL(imagePreviewUrl);
                    }
                    recognizeImage(blob);
                    return;
                }
            }
        }
    }, [recognizeImage, imagePreviewUrl]);

    const handleRemoveImage = useCallback(() => {
        if (imagePreviewUrl) {
            URL.revokeObjectURL(imagePreviewUrl);
        }
        setImagePreviewUrl(null);
        setOcrError(null);
        setIsProcessingImage(false);
        setOcrProgress(0);
    }, [imagePreviewUrl]);

    const inputPlaceholder = 'Nhập hoặc dán văn bản (hoặc dán ảnh có văn bản) cần đo thời lượng đọc vào đây...';

    return (
        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-6 space-y-6">
            <h2 className="text-xl font-bold text-cyan-400 flex items-center gap-2">
                <Icon type="timer" className="h-6 w-6" />
                Đo thời lượng thoại
            </h2>

            <div className="space-y-4">
                <div>
                    <label htmlFor="duration-input" className="block text-sm font-medium text-gray-300 mb-2">
                        Dán đoạn văn bản hoặc ảnh có văn bản vào đây
                    </label>
                    <textarea
                        id="duration-input"
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        onPaste={handlePaste}
                        rows={10}
                        placeholder={inputPlaceholder}
                        className="w-full bg-gray-900 border border-gray-600 rounded-md p-3 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition placeholder-gray-500"
                    />

                    <div className="flex items-center gap-2 mt-2">
                        <input
                            type="file"
                            accept="image/*"
                            hidden
                            ref={fileInputRef}
                            onChange={handleImageUpload}
                        />
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            className="text-gray-400 hover:text-white transition-colors text-sm px-3 py-1 bg-gray-700/50 rounded-md flex items-center gap-2"
                        >
                            Tải ảnh (có văn bản)
                        </button>
                        {imagePreviewUrl && (
                            <div className="relative group">
                                <img
                                    src={imagePreviewUrl}
                                    alt="Image preview"
                                    className="w-16 h-16 object-cover rounded-md border border-gray-600"
                                />
                                <button
                                    onClick={handleRemoveImage}
                                    className="absolute top-0 right-0 bg-red-600 text-white rounded-full w-4 h-4 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                                    aria-label="Remove image"
                                >
                                    X
                                </button>
                            </div>
                        )}
                    </div>

                    {isProcessingImage && (
                        <div className="mt-4 flex items-center gap-2 text-cyan-400">
                            <Spinner />
                            <span>Đang xử lý ảnh: {ocrProgress}%</span>
                            <div className="w-full bg-gray-700 rounded-full h-2.5 dark:bg-gray-700 ml-2">
                                <div className="bg-cyan-600 h-2.5 rounded-full" style={{ width: `${ocrProgress}%` }}></div>
                            </div>
                        </div>
                    )}

                    {ocrError && (
                        <div className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg mt-4" role="alert">
                            <strong className="font-bold">Lỗi OCR: </strong>
                            <span className="block sm:inline">{ocrError}</span>
                        </div>
                    )}
                </div>

                {wordCount > 0 && (
                    <div className="bg-gray-700/50 p-4 rounded-md border border-gray-600">
                        <p className="text-lg text-gray-200 font-semibold mb-2">Kết quả đo thời lượng:</p>
                        <div className="space-y-1">
                            <p className="text-gray-300">
                                Số từ: <span className="font-bold text-cyan-300">{wordCount}</span>
                            </p>
                            <p className="text-gray-300">
                                Tốc độ đọc: <span className="font-bold text-cyan-300">{WORDS_PER_MINUTE} từ/phút</span>
                            </p>
                            <div className="pt-2 border-t border-gray-600 mt-2">
                                <p className="text-gray-300">
                                    Ước tính thời lượng: <span className="font-bold text-2xl text-cyan-300">{formatDuration(readingDuration)}</span>
                                </p>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <button
                onClick={handleClear}
                className="w-full flex justify-center items-center gap-2 bg-gray-600 hover:bg-gray-500 text-white font-bold py-2 px-4 rounded-lg transition-colors text-lg mt-6"
            >
                Xóa văn bản & ảnh
            </button>
        </div>
    );
};

export default MeasureDurationPanel;
