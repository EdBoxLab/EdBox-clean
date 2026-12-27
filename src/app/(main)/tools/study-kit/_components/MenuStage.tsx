'use client';

import React from 'react';
import { Check, Library, Loader2, Trash2 } from 'lucide-react';
import { contentTypes } from '../constants';

export const MenuStage = ({
    multiSelectedTypes,
    toggleContentType,
    setCurrentStep,
    isLoadingKits,
    studyKits,
    handleDeleteStudyKit
}: any) => {
    return (
        <div className="max-w-4xl space-y-8">
            <div className="space-y-1">
                <h2 className="text-xl font-semibold">What should be in it?</h2>
                <p className="text-muted-foreground">Choose as many as you like</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {contentTypes.map((type) => {
                    const Icon = type.icon;
                    const isSelected = multiSelectedTypes.includes(type.id);
                    return (
                        <button
                            key={type.id}
                            onClick={() => toggleContentType(type.id)}
                            className={`group p-6 rounded-2xl border-2 transition-all text-left ${isSelected
                                ? 'border-primary bg-primary/5'
                                : 'border-border bg-card hover:border-input'
                                }`}
                        >
                            <div className="flex items-start justify-between">
                                <div className="flex items-start gap-4">
                                    <div className={`p-3 rounded-xl transition-colors ${isSelected ? 'bg-primary/20' : 'bg-muted'}`}>
                                        <Icon className={`w-6 h-6 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-xl mb-1">{type.label}</h3>
                                        <p className="text-muted-foreground text-sm">{type.description}</p>
                                    </div>
                                </div>
                                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? 'bg-primary border-primary' : 'border-border'
                                    }`}>
                                    {isSelected && <Check className="w-4 h-4 text-primary-foreground" />}
                                </div>
                            </div>
                        </button>
                    );
                })}
            </div>

            <div className="flex pt-2">
                <button
                    onClick={() => setCurrentStep('options')}
                    disabled={multiSelectedTypes.length === 0}
                    className="h-12 px-8 bg-primary text-primary-foreground hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground rounded-xl font-semibold transition-colors"
                >
                    Continue
                </button>
            </div>

            {/* My Study Kits List (Secondary) */}
            <div className="mt-12">
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                    <Library className="w-5 h-5 text-primary" />
                    Recent study kits
                </h3>
                {isLoadingKits ? (
                    <div className="flex justify-center py-8">
                        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    </div>
                ) : studyKits.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8 border border-dashed border-border rounded-xl">
                        Kits you make will show up here.
                    </p>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {studyKits.slice(0, 4).map((kit: any) => (
                            <div
                                key={kit.id}
                                className="group relative p-4 bg-card hover:border-primary rounded-xl border border-border transition-all cursor-pointer"
                                onClick={() => window.location.href = `/tools/study-kit?id=${kit.id}`}
                            >
                                <div className="pr-10">
                                    <h4 className="font-semibold text-foreground truncate">{kit.title}</h4>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        {new Date(kit.created_at).toLocaleDateString()}
                                    </p>
                                </div>
                                <button
                                    onClick={(e) => handleDeleteStudyKit(e, kit.id)}
                                    className="absolute top-1/2 -translate-y-1/2 right-3 p-2 text-muted-foreground hover:text-red-700 transition-colors"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};
