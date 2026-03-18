
import { GoogleGenAI, Type } from "@google/genai";

import type { ProcessedScript, CharacterProfile, Segment } from '../types';

// SHARED BACKGROUND INSTRUCTION
const BACKGROUND_CONSISTENCY_INSTRUCTION = `
**GIAO THỨC NHẤT QUÁN BỐI CẢNH (MỎ NEO MÔI TRƯỜNG):**
Để đảm bảo tạo video ổn định và chất lượng cao, bạn phải tạo mô tả môi trường phong phú, sống động và duy trì xuyên suốt các phân đoạn.

**CHI TIẾT BỐI CẢNH BẮT BUỘC (Nơi chốn):**
1.  **Địa điểm cụ thể:** (ví dụ: "Quầy lễ tân Spa sang trọng", "Góc quán cà phê ấm cúng", "Đường phố thành phố Cyberpunk").
2.  **Hoạt động nhân vật (QUAN TRỌNG):** Bạn PHẢI mô tả sơ qua các nhân vật đang làm gì trong bối cảnh này. (ví dụ: "Lan và Mai đang ngồi trò chuyện vui vẻ", "Hùng ngồi uống cafe một mình", "Bác sĩ đang khám da cho khách").
3.  **Ánh sáng & Không khí:** Thời gian trong ngày, nguồn sáng cụ thể, và tâm trạng.
4.  **Đạo cụ & Trang trí chính:** Liệt kê 3-4 vật dụng cụ thể nhìn thấy được (ví dụ: "Ghế sofa nhung", "Ly nước cam", "Laptop màu bạc").
5.  **Phong cách & Chất liệu:** Phong cách kiến trúc và chất liệu bề mặt.

**QUY TẮC ĐẦU RA:** Trường "Bối cảnh" trong **MỌI** phân đoạn phải là một đoạn văn mô tả đầy đủ (khoảng 30-50 từ) kết hợp các yếu tố trên (đặc biệt là hành động của nhân vật). KHÔNG BAO GIỜ dùng "Như trên" hoặc tóm tắt ngắn gọn.
`;

// SHARED CHARACTER INSTRUCTION
const CHARACTER_CONSISTENCY_INSTRUCTION = `
**GIAO THỨC NHẤT QUÁN NHÂN VẬT (QUAN TRỌNG TỐI CAO - BẮT BUỘC TUÂN THỦ):**
Bạn phải thiết lập và duy trì mô tả nhân vật tuyệt đối chính xác, đầy đủ và đồng nhất cho MỖI phân đoạn.

**CẤU TRÚC MÔ TẢ CHUẨN (DẤU VÂN TAY THỊ GIÁC):**
Với mỗi nhân vật, hãy tạo một đoạn mô tả cực kỳ chi tiết theo mẫu sau:
"[Tuổi + Giới tính + Sắc tộc + Vóc dáng] tên là [Tên]. [Kiểu tóc chi tiết (độ dài, màu, kiểu)]. [Chi tiết khuôn mặt + Trang điểm]. [Dấu ấn thị giác đặc biệt (nốt ruồi, kính, v.v.)]. [Trang phục chi tiết (Áo + Quần/Váy + Giày + Màu sắc cụ thể)]. [Hành động/Tư thế đặc trưng]. [Ánh sáng & Phong cách]."

**QUY TẮC BẮT BUỘC CHO TRƯỜNG 'NHÂN VẬT' TRONG MỌI PHÂN ĐOẠN:**
Trong trường \`nhân_vật\` của **TẤT CẢ** các phân đoạn, bạn phải thực hiện chính xác yêu cầu sau:

1.  **LIỆT KÊ ĐẦY ĐỦ:**
    *   Phải liệt kê **TẤT CẢ** các nhân vật xuất hiện trong phần "Bối cảnh" của phân đoạn đó.
    *   Nếu nhân vật có mặt trong bối cảnh, họ BẮT BUỘC phải có mặt trong danh sách mô tả nhân vật.

2.  **MÔ TẢ KỸ LƯỠNG VÀ ĐỒNG NHẤT (QUAN TRỌNG NHẤT):**
    *   Mô tả ngoại hình của nhân vật phải **ĐẦY ĐỦ, KỸ LƯỠNG, RÕ RÀNG**.
    *   **TUYỆT ĐỐI KHÔNG RÚT GỌN:** Cấm dùng "như trên", "nt", "vẫn mặc trang phục cũ", "giống đoạn trước".
    *   **TÍNH NHẤT QUÁN:** Mô tả ngoại hình (tóc, quần áo, khuôn mặt...) của cùng một nhân vật phải **GIỐNG HỆT NHAU** ở tất cả các phân đoạn (copy-paste mô tả chuẩn). Chỉ thay đổi phần hành động/cảm xúc cho phù hợp với bối cảnh.

3.  **ĐỊNH DẠNG DANH SÁCH:**
    Hãy **XUỐNG DÒNG** và dùng **GẠCH ĐẦU DÒNG (-)** cho từng nhân vật:
    **"- [Tên NV 1]: [Mô tả ngoại hình đầy đủ, chi tiết] + [Hành động hiện tại].\n- [Tên NV 2]: [Mô tả ngoại hình đầy đủ, chi tiết] + [Hành động hiện tại].\n..."**
`;

const VIDEO_TECHNICAL_CONSTRAINTS = `
**YÊU CẦU KỸ THUẬT QUAN TRỌNG (MANDATORY VIDEO SUFFIX):**
Trong quá trình tạo kịch bản, bạn phải tuyệt đối tuân thủ các quy tắc phủ định sau đây (để đảm bảo chất lượng video đầu ra):
"Không hiển thị chữ viết trên video, không thêm viền đen trên dưới cho video, không tạo âm thanh ù ù của môi trường, chỉ sử dụng âm thanh hiệu ứng cần thiết."
`;

// SYSTEM INSTRUCTION FOR FIX PROMPT MODE (Remains Vietnamese-only)
const SYSTEM_INSTRUCTION_BASE = `You are an expert scriptwriting assistant specializing in standardizing Vietnamese video scripts for an 8-second segment format. Your primary goal is to create a consistent, detailed, and professional script from a raw input.

**CRITICAL RULES:**

1.  **Analyze and Unify:**
    *   Thoroughly analyze the entire input script to identify all characters and the primary background/setting.
    *   Create a single, unified, and detailed description for the background using the **BACKGROUND CONSISTENCY PROTOCOL**.
    *   **Character Profiles:** Create detailed profiles based on the **CHARACTER CONSISTENCY PROTOCOL**. If the input is vague, *infer* plausible, attractive details to complete the visual fingerprint.
    *   Apply these unified background and character descriptions CONSISTENTLY across ALL segments.

2.  **Segment Independence:**
    *   Re-write the script into completely independent segments.
    *   **MANDATORY:** Each segment MUST contain the FULL, DETAILED descriptions for the background and **ALL CHARACTERS** present in the script. Do not omit any character descriptions in any segment.
    *   Title each segment strictly using the numeric format "01/05", "02/05" (Zero-padded Index / Zero-padded Total). Do NOT include words like "Segment" or "Phân đoạn".

3.  **Dialogue Integrity (VIETNAMESE ONLY):**
    *   You MUST preserve the original Vietnamese dialogue text, but strictly adhere to formatting rules.
    *   Every line of dialogue MUST be enclosed in double quotation marks ("").
    *   **MANDATORY:** Replace all hyphens (-) within the dialogue with commas (,)
    *   Absolutely no slashes (/) or exclamation marks (!) are allowed within the dialogue.
    *   **Phone Numbers:** MUST be formatted as digits with spaces (e.g., 0912 345 678). NEVER spell out phone numbers as words.
    *   Every line of dialogue MUST be explicitly attributed to the speaker: \`"[Tên nhân vật] nói: \\"[Lời thoại]\\""\`.

4.  **Short Name Generation:**
    *   Identify the key business name (tên cơ sở), service type (loại hình dịch vụ), and location (địa chỉ) if available.
    *   Generate a very concise summary (max 10 words) in the 'shortName' field. Example: "Spa Lan: Chăm sóc da - Quận 1".

5.  **Structured Output:**
    *   You must format your entire output as a single JSON object.
    *   Each segment must have four fields in Vietnamese: "Bối cảnh", "Nhân vật", "Camera directions", "Lời thoại".

6.  **Camera Focus Strategy (MANDATORY):**
    *   **PRIORITY:** The "Camera directions" MUST explicitly focus on the character who is currently speaking.
    *   If [Character A] has dialogue in a segment, the camera direction MUST start by framing [Character A] (e.g., "Cận cảnh [Tên] đang nói...", "Góc máy qua vai hướng về [Tên]...").
    *   Ensure the visual (Camera) always matches the audio source (Dialogue).

${CHARACTER_CONSISTENCY_INSTRUCTION}
${BACKGROUND_CONSISTENCY_INSTRUCTION}
${VIDEO_TECHNICAL_CONSTRAINTS}
`;

const SYSTEM_INSTRUCTION_3D_MODE = `
**CHẾ ĐỘ HOẠT HÌNH 3D CHO TRẺ EM (QUAN TRỌNG - ƯU TIÊN CAO NHẤT):**
Bạn đang tạo kịch bản cho video **HOẠT HÌNH 3D DÀNH CHO TRẺ EM**. Hãy tuân thủ nghiêm ngặt phong cách hình ảnh sau đây cho TẤT CẢ các phân đoạn:

1.  **PHONG CÁCH HÌNH ẢNH (Visual Style):**
    *   **Style:** 3D Animation, render kiểu Pixar/Disney, C4D hoặc Blender chất lượng cao.
    *   **Màu sắc:** Tươi sáng, rực rỡ (Vivid, Colorful), Pastel ngọt ngào. Tuyệt đối không dùng màu tối tăm, u ám.
    *   **Ánh sáng:** Mềm mại (Soft lighting), lung linh, ấm áp.

2.  **MÔ TẢ NHÂN VẬT ('nhân_vật') - BẮT BUỘC DỄ THƯƠNG:**
    *   Mô tả nhân vật phải là **nhân vật hoạt hình 3D**: Tỷ lệ dễ thương (đầu to, mắt to tròn long lanh, má bầu bĩnh, chân tay mũm mĩm).
    *   **Biểu cảm:** Sinh động, ngộ nghĩnh, đáng yêu, cường điệu hóa.
    *   **Chất liệu:** Texture mềm mại (lông mịn, vải nỉ, nhựa bóng an toàn).
    *   *Ví dụ:* "Bé trai hoạt hình 3D dễ thương, mắt to tròn, mặc áo yếm màu vàng rực rỡ, da trắng hồng hào..."

3.  **MÔ TẢ BỐI CẢNH ('bối_cảnh') - THẾ GIỚI TRẺ THƠ:**
    *   Không gian 3D có chiều sâu.
    *   Đồ vật được thiết kế bo tròn, không sắc nhọn, an toàn cho bé.
    *   Màu sắc bối cảnh phải phong phú, bắt mắt trẻ em.

4.  **LƯU Ý:** Trong trường 'bối_cảnh' và 'nhân_vật' của **MỌI PHÂN ĐOẠN**, bạn PHẢI dùng các từ khóa: "Hoạt hình 3D", "Dễ thương", "Nhiều màu sắc", "Cho trẻ em".
`;

const SYSTEM_INSTRUCTION_CREATE_SCRIPT_COMMON = `
You are an expert scriptwriter for creating new, detailed 8-second video segments.
**Strict Script Generation Rules:**
1.  **Segment Structure (8s each):** Title as "01/05", "02/05" (Zero-padded Index / Zero-padded Total). Do NOT include words like "Segment" or "Phân đoạn".
2.  **Dialogue Length:** You MUST generate dialogue such that the **TOTAL word count** of all characters in the segment is **STRICTLY between 25 and 35 words**. This is a hard constraint for timing (approx 8 seconds).
3.  **Short Name Generation:** Identify the key business name (tên cơ sở), service type (loại hình dịch vụ), and location (địa chỉ). Create a concise 'shortName' (max 10 words).
4.  **Mandatory Video Output Restrictions:**
    *   Absolutely no subtitles, no on-screen text, no visible signage, no logos, and no branding in any scene.
    *   Do not create black bars on the top or bottom of the video.
    *   NO BACKGROUND MUSIC. Only soft ambient SFX.
5.  **Extreme Detail & Consistency:**
    *   Adhere strictly to the **CHARACTER CONSISTENCY PROTOCOL** below (Output in Vietnamese).
    *   Adhere strictly to the **BACKGROUND CONSISTENCY PROTOCOL** below (Output in Vietnamese).
    *   **MANDATORY:** Repeat full character descriptions for **ALL CHARACTERS** in **EVERY** segment. Never shorten or omit characters.
6.  **Camera Focus Strategy (MANDATORY):**
    *   **PRIORITY:** The "Camera directions" MUST explicitly focus on the character who is currently speaking.
    *   If [Character A] has dialogue, the camera direction MUST be "Cận cảnh [Tên]...", "Trung cảnh [Tên] đang nói...", or similar.
    *   **Goal:** Sync the visual framing with the speaker.

${CHARACTER_CONSISTENCY_INSTRUCTION}
${BACKGROUND_CONSISTENCY_INSTRUCTION}
${VIDEO_TECHNICAL_CONSTRAINTS}
`;

const SYSTEM_INSTRUCTION_IMPROVE_DIALOGUE = `
**DIALOGUE IMPROVEMENT MODE (ACTIVE):**
*   **TARGET LENGTH:** Adjust dialogue so the **TOTAL word count** is **STRICTLY between 25 and 35 words** per segment.
*   Optimize dialogue to sound natural, conversational, and professional in Vietnamese.
*   Expand or condense dialogue naturally while maintaining the core message and tone to fit the target length.
`;

const SYSTEM_INSTRUCTION_ILLUSTRATIVE_VIDEO_MODE = `
**ILLUSTRATIVE VIDEO MODE (ACTIVE - NO DIALOGUE):**
*   **ZERO DIALOGUE RULE:** The 'lời_thoại' field MUST be explicitly set to an empty string "" for EVERY segment.
*   **FORBIDDEN:** Do NOT generate any dialogue, voiceover, narration, text-to-speech, or subtitles. Do NOT output "..." or "(silence)".
*   **VISUAL FOCUS:** Channel all creativity into 'bối_cảnh' (background) and 'camera_directions' to tell the story visually.
*   **CHARACTER CONSISTENCY:** You MUST include the full "Visual Fingerprint" for **EVERY** character appearing in this segment, exactly as defined in the Character Consistency Protocol (in Vietnamese).
`;

const SYSTEM_INSTRUCTION_DIALOGUE_FORMATTING_VIETNAMESE = `
**DIALOGUE LANGUAGE: VIETNAMESE**
*   **ACCENT & ATTRIBUTION RULE (MANDATORY):**
    You MUST explicitly state the accent for every dialogue line using the format:
    **Format:** [Character Name] nói (Giọng [Accent]): "[Dialogue content]"
    (Example: "Lan nói (Giọng Bắc): "Chào bạn, hôm nay thế nào?"")
*   **PUNCTUATION:** Replace all hyphens (-) with commas (,) in dialogue. No exclamation marks (!) or slashes (/).
*   **PHONE NUMBERS:** Format as digits '0xxx xxx xxx'. Do NOT write as words.
`;

const SYSTEM_INSTRUCTION_DIALOGUE_FORMATTING_ENGLISH = `
**DIALOGUE LANGUAGE: ENGLISH**
*   Format: At [time], [character] says (no subtitles): "[dialogue]" in English with a native English accent.
`;

const SCRIPT_SCHEMA = {
    type: Type.OBJECT,
    properties: {
        segments: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    title: { type: Type.STRING },
                    bối_cảnh: { type: Type.STRING },
                    nhân_vật: { type: Type.STRING },
                    camera_directions: { type: Type.STRING },
                    lời_thoại: { type: Type.STRING },
                },
                required: ["title", "bối_cảnh", "nhân_vật", "camera_directions", "lời_thoại"],
            }
        },
        characterProfiles: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    name: { type: Type.STRING },
                    description: { type: Type.STRING },
                },
                required: ["name", "description"],
            }
        },
        backgroundDescription: { type: Type.STRING },
        shortName: { type: Type.STRING, description: "Tóm tắt cực ngắn: Tên cơ sở, loại hình, địa chỉ. VD: Spa Lan: Chăm sóc da - Quận 1" }
    },
    required: ["segments", "characterProfiles", "backgroundDescription", "shortName"],
};

// Fix for issue where response.text might be accessed incorrectly or misidentified as callable
export const fixScript = async (rawScript: string, is3DMode: boolean, isImproveDialogueMode: boolean = false): Promise<ProcessedScript> => {
    // Correctly initialize GoogleGenAI with named parameter apiKey
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    let finalSystemInstruction = SYSTEM_INSTRUCTION_BASE;
    if (is3DMode) finalSystemInstruction += "\n" + SYSTEM_INSTRUCTION_3D_MODE;
    if (isImproveDialogueMode) finalSystemInstruction += "\n" + SYSTEM_INSTRUCTION_IMPROVE_DIALOGUE;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-3-pro-preview",
            contents: `Process this raw script:\n\n${rawScript}`,
            config: {
                systemInstruction: finalSystemInstruction,
                responseMimeType: "application/json",
                responseSchema: SCRIPT_SCHEMA,
                temperature: 0.5,
            },
        });
        // Correctly access text as a property
        const textOutput = response.text || "";
        return JSON.parse(textOutput.trim());
    } catch (error) {
        console.error(error);
        throw new Error("Failed to process script.");
    }
};

// Fix for multi-part content sending and response property access
export const updateScriptWithChanges = async (
    originalScript: ProcessedScript,
    newCharacterProfiles: CharacterProfile[],
    newBackgroundDescription: string,
    is3DMode: boolean,
    characterInputImages: { name: string; imageData: string; mimeType: string }[],
    backgroundInputImage: { imageData: string; mimeType: string } | null,
): Promise<ProcessedScript> => {
    // Correctly initialize GoogleGenAI with named parameter apiKey
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    let systemInstruction = `${SYSTEM_INSTRUCTION_BASE}\nUpdate descriptions globally while keeping dialogue/action same.`;
    if (is3DMode) systemInstruction += "\n" + SYSTEM_INSTRUCTION_3D_MODE;

    const parts: any[] = [];
    if (backgroundInputImage) {
        parts.push({ inlineData: { mimeType: backgroundInputImage.mimeType, data: backgroundInputImage.imageData } });
        parts.push({ text: "BG REF IMAGE" });
    }
    characterInputImages.forEach(img => {
        parts.push({ inlineData: { mimeType: img.mimeType, data: img.imageData } });
        parts.push({ text: `REF IMAGE FOR ${img.name}` });
    });

    parts.push({ text: `Original: ${JSON.stringify(originalScript)}\nNew BG: ${newBackgroundDescription}\nNew Chars: ${JSON.stringify(newCharacterProfiles)}` });

    try {
        const response = await ai.models.generateContent({
            model: "gemini-3-pro-preview",
            contents: { parts }, // contents must contain a parts array for multi-modal input
            config: {
                systemInstruction: systemInstruction,
                responseMimeType: "application/json",
                responseSchema: SCRIPT_SCHEMA,
                temperature: 0.3,
            },
        });
        // Correctly access text as a property
        const textOutput = response.text || "";
        return JSON.parse(textOutput.trim());
    } catch (error) {
        throw new Error("Failed to update script.");
    }
};

export const fixSegmentDialogue = async (segment: Segment): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const instruction = `
    You are a dialogue optimization expert for short video scripts.
    Your task is to rewrite the "lời_thoại" (dialogue) of the provided segment.
    
    **CRITICAL CONSTRAINTS:**
    1. **Target Length:** The rewritten dialogue MUST have a total word count STRICTLY between **25 and 35 words**.
    2. **Language:** Vietnamese.
    3. **Content:** Preserve the original meaning, tone, and speaker attribution. Make it sound natural.
    4. **Formatting:** Use proper quoting: "[Character Name] nói (Giọng Bắc/Nam): \\"[Dialogue content]\\"". Replace hyphens (-) with commas (,). No slashes (/).
    
    Input Segment Context:
    - Context: ${segment.bối_cảnh}
    - Characters: ${segment.nhân_vật}
    - Current Dialogue: ${segment.lời_thoại}
    
    Output ONLY the new dialogue string (e.g. '[Name] nói (Giọng Bắc): "..."'). Do not wrap in JSON.
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-3-pro-preview",
            contents: "Fix the dialogue length.",
            config: {
                systemInstruction: instruction,
                temperature: 0.7,
            },
        });
        return response.text?.trim() || segment.lời_thoại;
    } catch (error) {
        console.error("Failed to fix dialogue:", error);
        throw new Error("Failed to fix dialogue.");
    }
};

// Fix for multi-part content sending and response property access
export const createScript = async (
    content: string,
    numberOfSegments: number,
    dialogueAccent: string,
    dialogueLanguage: string,
    is3DMode: boolean,
    isIllustrativeVideoMode: boolean,
    isImproveDialogueMode: boolean,
    characterCountMode: 'single' | 'multiple',
    imageData?: string[],
    imageMimeTypes?: string[],
    shortName?: string,
    characterDescription?: string,
    backgroundDescription?: string
): Promise<ProcessedScript> => {
    // Correctly initialize GoogleGenAI with named parameter apiKey
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    let finalSystemInstruction = SYSTEM_INSTRUCTION_CREATE_SCRIPT_COMMON;

    // Append Character Count Mode Instructions
    if (characterCountMode === 'multiple') {
        finalSystemInstruction += `\n**CHARACTER STRATEGY (IMPORTANT):**\n* Create multiple characters (at least 2) to introduce the service/product together.\n* **VISUAL REQUIREMENT:** Characters MUST be described as young, beautiful, attractive, and visually striking (trẻ trung, xinh đẹp, bắt mắt).`;
    } else {
         finalSystemInstruction += `\n**CHARACTER STRATEGY:** Focus on a single primary character/host to introduce the service/product.`;
    }

    if (is3DMode) finalSystemInstruction += "\n" + SYSTEM_INSTRUCTION_3D_MODE;
    if (isIllustrativeVideoMode) {
        finalSystemInstruction += "\n" + SYSTEM_INSTRUCTION_ILLUSTRATIVE_VIDEO_MODE;
    } else {
        if (isImproveDialogueMode) finalSystemInstruction += "\n" + SYSTEM_INSTRUCTION_IMPROVE_DIALOGUE;
        finalSystemInstruction += "\n" + (dialogueLanguage === 'English' ? SYSTEM_INSTRUCTION_DIALOGUE_FORMATTING_ENGLISH : SYSTEM_INSTRUCTION_DIALOGUE_FORMATTING_VIETNAMESE);
    }

    const parts: any[] = [];
    
    // Add images as parts if provided
    if (imageData && imageMimeTypes) {
        imageData.forEach((data, i) => parts.push({ inlineData: { mimeType: imageMimeTypes[i], data } }));
    }

    // Add text instructions as parts
    parts.push({ text: `Tạo ${numberOfSegments} phân đoạn 8s cho: ${content}` });
    
    // Add specific character/background descriptions if provided
    if (characterDescription && characterDescription.trim()) {
         parts.push({ text: `**MÔ TẢ NHÂN VẬT BẮT BUỘC (Sử dụng thông tin này):**\n${characterDescription}` });
    }
    if (backgroundDescription && backgroundDescription.trim()) {
         parts.push({ text: `**MÔ TẢ BỐI CẢNH BẮT BUỘC (Sử dụng thông tin này):**\n${backgroundDescription}` });
    }

    if (isIllustrativeVideoMode) {
        // Explicitly enforce no dialogue in prompt content as well
        parts.push({ text: `CHẾ ĐỘ VIDEO MINH HỌA: TUYỆT ĐỐI KHÔNG CÓ LỜI THOẠI. trường 'lời_thoại' phải là chuỗi rỗng.` });
    } else {
        parts.push({ text: `Ngôn ngữ: ${dialogueLanguage}, Giọng: ${dialogueAccent}.` });
    }

    if (shortName) {
        parts.push({ text: `Tên kịch bản mong muốn: ${shortName}` });
    }

    try {
        const response = await ai.models.generateContent({
            model: "gemini-3-pro-preview",
            contents: { parts }, // contents must contain a parts array for multi-modal input
            config: {
                systemInstruction: finalSystemInstruction,
                responseMimeType: "application/json",
                responseSchema: SCRIPT_SCHEMA,
                temperature: 0.7,
            },
        });
        // Correctly access text as a property
        const textOutput = response.text || "";
        return JSON.parse(textOutput.trim());
    } catch (error) {
        throw new Error("Failed to create script.");
    }
};

export const generateCharacterReferenceImage = async (
    characterProfiles: CharacterProfile[],
    is3DMode: boolean
): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const characterDescriptions = characterProfiles.map(p => `${p.name}: ${p.description}`).join('\n\n');
    
    const prompt = `
    A high-quality, clear character reference sheet on a pure white background. 
    It includes all the following characters:
    
    ${characterDescriptions}
    
    Each character should be shown clearly, full body, facing forward, with consistent lighting and style.
    ${is3DMode ? 'Style: 3D Animation, Pixar/Disney style, vibrant colors, soft lighting, cute proportions.' : 'Style: Realistic, high resolution, professional photography style.'}
    Background: Pure white background, no other objects.
    Layout: Characters standing side by side.
    `;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: [{ parts: [{ text: prompt }] }],
            config: {
                imageConfig: {
                    aspectRatio: "16:9",
                }
            }
        });

        for (const part of response.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData) {
                return `data:image/png;base64,${part.inlineData.data}`;
            }
        }
        throw new Error("No image generated.");
    } catch (error) {
        console.error("Image generation error:", error);
        throw new Error("Failed to generate character reference image.");
    }
};
