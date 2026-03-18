import React, { useState, useCallback, useEffect, useRef } from 'react';
import Spinner from './Spinner';
import Icon from './Icon';
import type { ProcessedScript, CharacterProfile } from '../types';

// Utility function to convert Blob to Base64 (duplicated for EditorPanel's self-containment)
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

interface EditorPanelProps {
    scriptData: ProcessedScript;
    onUpdate: (
        profiles: CharacterProfile[],
        background: string,
        charInputImages: { name: string; imageData: string; mimeType: string }[],
        bgInputImage: { imageData: string; mimeType: string } | null
    ) => void;
    isLoading: boolean;
}

const EditorPanel: React.FC<EditorPanelProps> = ({ scriptData, onUpdate, isLoading }) => {
    const [draftBackground, setDraftBackground] = useState(scriptData.backgroundDescription);
    const [draftProfiles, setDraftProfiles] = useState<CharacterProfile[]>(JSON.parse(JSON.stringify(scriptData.characterProfiles)));

    // New states for image inputs
    const [backgroundInputImage, setBackgroundInputImage] = useState<{ imageData: string; mimeType: string } | null>(null);
    const [characterInputImages, setCharacterInputImages] = useState<Map<string, { imageData: string; mimeType: string }>>(new Map());

    const backgroundFileInputRef = useRef<HTMLInputElement>(null);
    const characterFileInputRefs = useRef<Map<string, HTMLInputElement>>(new Map());

    useEffect(() => {
        setDraftBackground(scriptData.backgroundDescription);
        setDraftProfiles(JSON.parse(JSON.stringify(scriptData.characterProfiles)));
        // Reset image inputs when scriptData changes or loaded from history
        setBackgroundInputImage(null);
        setCharacterInputImages(new Map());
    }, [scriptData]);

    const handleProfileChange = (index: number, description: string) => {
        const newProfiles = [...draftProfiles];
        newProfiles[index].description = description;
        setDraftProfiles(newProfiles);
    };

    const handleImageUpload = useCallback(async (
        event: React.ChangeEvent<HTMLInputElement>,
        type: 'background' | 'character',
        characterName?: string
    ) => {
        const file = event.target.files?.[0];
        if (file) {
            const base64 = await blobToBase64(file);
            const imageData = { imageData: base64, mimeType: file.type };

            if (type === 'background') {
                setBackgroundInputImage(imageData);
            } else if (type === 'character' && characterName) {
                setCharacterInputImages(prev => new Map(prev).set(characterName, imageData));
            }
        }
        // Clear the file input value to allow re-uploading the same file
        if (event.target) {
            event.target.value = '';
        }
    }, []);

    const handleRemoveImage = useCallback((type: 'background' | 'character', characterName?: string) => {
        if (type === 'background') {
            setBackgroundInputImage(null);
        } else if (type === 'character' && characterName) {
            setCharacterInputImages(prev => {
                const newMap = new Map(prev);
                newMap.delete(characterName);
                return newMap;
            });
        }
    }, []);

    const handleUpdateClick = () => {
        const characterImagesArray = Array.from(characterInputImages.entries())
            .filter(([, image]) => image !== null)
            .map(([name, image]) => ({ name, ...image! })); // Filter nulls and map to desired format

        onUpdate(
            draftProfiles,
            draftBackground,
            characterImagesArray,
            backgroundInputImage
        );
    };

    return (
        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-6 space-y-6">
            <h2 className="text-xl font-bold text-cyan-400 flex items-center gap-2">
                <Icon type="edit" className="h-6 w-6" />
                Chỉnh sửa Toàn Cục
            </h2>
            <div className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Mô tả Bối cảnh</label>
                    <textarea
                        value={draftBackground}
                        onChange={(e) => setDraftBackground(e.target.value)}
                        rows={3}
                        className="w-full bg-gray-900 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 transition"
                    />
                    <div className="flex items-center gap-2 mt-2">
                        <input
                            type="file"
                            accept="image/*"
                            hidden
                            ref={backgroundFileInputRef}
                            onChange={(e) => handleImageUpload(e, 'background')}
                        />
                        <button
                            onClick={() => backgroundFileInputRef.current?.click()}
                            className="text-gray-400 hover:text-white transition-colors text-sm px-3 py-1 bg-gray-700/50 rounded-md flex items-center gap-2"
                        >
                            Tải ảnh bối cảnh
                        </button>
                        {backgroundInputImage && (
                            <div className="relative group">
                                <img
                                    src={`data:${backgroundInputImage.mimeType};base64,${backgroundInputImage.imageData}`}
                                    alt="Background preview"
                                    className="w-16 h-16 object-cover rounded-md border border-gray-600"
                                />
                                <button
                                    onClick={() => handleRemoveImage('background')}
                                    className="absolute top-0 right-0 bg-red-600 text-white rounded-full w-4 h-4 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                                    aria-label="Remove background image"
                                >
                                    X
                                </button>
                            </div>
                        )}
                    </div>
                </div>
                {draftProfiles.map((profile, index) => (
                    <div key={profile.name}>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Hồ sơ Nhân vật: <span className="font-bold">{profile.name}</span></label>
                        <textarea
                            value={profile.description}
                            onChange={(e) => handleProfileChange(index, e.target.value)}
                            rows={3}
                            className="w-full bg-gray-900 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 transition"
                        />
                        <div className="flex items-center gap-2 mt-2">
                            <input
                                type="file"
                                accept="image/*"
                                hidden
                                // FIX: Correctly assign ref to store the HTMLInputElement in the Map.
                                // The callback should not return anything.
                                ref={(el) => {
                                    if (el) {
                                        characterFileInputRefs.current.set(profile.name, el);
                                    } else {
                                        characterFileInputRefs.current.delete(profile.name);
                                    }
                                }}
                                onChange={(e) => handleImageUpload(e, 'character', profile.name)}
                            />
                            <button
                                onClick={() => characterFileInputRefs.current.get(profile.name)?.click()}
                                className="text-gray-400 hover:text-white transition-colors text-sm px-3 py-1 bg-gray-700/50 rounded-md flex items-center gap-2"
                            >
                                Tải ảnh {profile.name}
                            </button>
                            {characterInputImages.has(profile.name) && characterInputImages.get(profile.name) && (
                                <div className="relative group">
                                    <img
                                        src={`data:${characterInputImages.get(profile.name)!.mimeType};base64,${characterInputImages.get(profile.name)!.imageData}`}
                                        alt={`${profile.name} preview`}
                                        className="w-16 h-16 object-cover rounded-md border border-gray-600"
                                    />
                                    <button
                                        onClick={() => handleRemoveImage('character', profile.name)}
                                        className="absolute top-0 right-0 bg-red-600 text-white rounded-full w-4 h-4 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                                        aria-label={`Remove ${profile.name} image`}
                                    >
                                        X
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>
            <button
                onClick={handleUpdateClick}
                disabled={isLoading}
                className="w-full flex justify-center items-center gap-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-cyan-800 disabled:cursor-not-allowed text-white font-bold py-2 px-4 rounded-lg transition-colors"
            >
                {isLoading ? <Spinner /> : <><Icon type="magic" className="h-5 w-5" /> Cập nhật Kịch bản</>}
            </button>
        </div>
    );
};

export default EditorPanel;