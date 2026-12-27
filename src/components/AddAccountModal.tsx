import React, { useState, useEffect } from "react";
import { X, Check } from "lucide-react";

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (name: string, iconColor: string) => Promise<void> | void;
  initialName?: string;
  initialColor?: string;
  title?: string;
  submitLabel?: string;
}

const PRESET_COLORS = [
  { name: "Verde Esmeralda", hex: "#10b981" },
  { name: "Azul Oceano", hex: "#2563eb" },
  { name: "Roxo", hex: "#7c3aed" },
  { name: "Rosa", hex: "#db2777" },
  { name: "Laranja", hex: "#ea580c" },
  { name: "Âmbar", hex: "#d97706" },
  { name: "Ciano", hex: "#0891b2" },
  { name: "Grafite", hex: "#334155" },
];

export const AddAccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialName = "",
  initialColor = PRESET_COLORS[0].hex,
  title = "Adicionar Nova Conta",
  submitLabel = "Adicionar Conta",
}) => {
  const [name, setName] = useState(initialName);
  const [selectedColor, setSelectedColor] = useState(initialColor);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setSelectedColor(initialColor || PRESET_COLORS[0].hex);
    }
  }, [isOpen, initialName, initialColor]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onSave(trimmed, selectedColor);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white text-zinc-900 rounded-2xl shadow-xl border border-zinc-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200">
          <h2 className="text-base font-bold text-zinc-900">{title}</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-zinc-800">Nome da Conta</label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Pessoal, Trabalho, Vendas..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white text-zinc-900 placeholder-zinc-400 border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-zinc-800">Cor da Borda e Identificação</label>
            <div className="flex flex-wrap gap-2.5">
              {PRESET_COLORS.map((color) => {
                const isSelected = selectedColor === color.hex;
                return (
                  <button
                    key={color.hex}
                    type="button"
                    title={color.name}
                    onClick={() => setSelectedColor(color.hex)}
                    style={{ backgroundColor: color.hex }}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                      isSelected ? "scale-110 ring-2 ring-offset-2 ring-zinc-900" : "hover:scale-105 opacity-90"
                    }`}
                  >
                    {isSelected && <Check className="w-4 h-4 text-white stroke-[3]" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer">
              Cancelar
            </button>
            <button type="submit" disabled={!name.trim() || isSubmitting} className="px-5 py-2 rounded-xl text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer">
              {isSubmitting ? "Salvando..." : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddAccountModal;
