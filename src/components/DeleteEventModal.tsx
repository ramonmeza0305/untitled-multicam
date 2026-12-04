import React, { useState } from 'react';
import { Trash2, AlertTriangle, X } from 'lucide-react';

interface DeleteEventModalProps {
  isOpen: boolean;
  eventCode: string;
  eventTitle: string;
  onClose: () => void;
  onConfirmDelete: (code: string) => Promise<void>;
}

export const DeleteEventModal: React.FC<DeleteEventModalProps> = ({
  isOpen,
  eventCode,
  eventTitle,
  onClose,
  onConfirmDelete
}) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDelete = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await onConfirmDelete(eventCode);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al eliminar el evento deportivo.');
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in text-slate-900">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl relative">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          disabled={isDeleting}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Icon + Title */}
        <div className="flex items-start gap-3.5 mb-4">
          <div className="p-3 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 shrink-0">
            <Trash2 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-heading font-extrabold text-base text-slate-900">
              ¿Eliminar Evento Deportivo?
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Confirmación de acción destructiva
            </p>
          </div>
        </div>

        {/* Event Preview Card */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 mb-4 text-xs">
          <div className="text-[10px] text-slate-500 font-mono uppercase font-bold">Evento Seleccionado</div>
          <div className="font-heading font-bold text-slate-900 text-sm mt-0.5 truncate">
            {eventTitle}
          </div>
          <div className="font-mono text-xs text-blue-700 font-extrabold mt-1">
            Código: {eventCode}
          </div>
        </div>

        {/* Warning Callout Box */}
        <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5 mb-5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="leading-relaxed text-[11px]">
            <strong>Advertencia:</strong> Esta acción eliminará permanentemente la sala de transmisión en vivo, las 4 cámaras vinculadas, el marcador y todos los videos cortos registrados. <strong>Esta acción no se puede deshacer.</strong>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold mb-4">
            {error}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isDeleting}
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 disabled:opacity-50 active:scale-95"
          >
            {isDeleting ? (
              <span>Eliminando...</span>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                <span>Eliminar Definitivamente</span>
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};
