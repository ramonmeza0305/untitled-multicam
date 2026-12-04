import React, { useState } from 'react';
import { X, Trophy, Video, CheckCircle2, MapPin, Youtube, ExternalLink, Facebook, Radio } from 'lucide-react';
import type { SportType } from '../types/index.ts';
import { SPORTS_CATALOG, extractYouTubeId, isFacebookUrl } from '../types/index.ts';

interface CreateMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMatchCreated: (newMatch: any) => void;
}

export const CreateMatchModal: React.FC<CreateMatchModalProps> = ({
  isOpen,
  onClose,
  onMatchCreated
}) => {
  const [selectedSport, setSelectedSport] = useState<SportType>('futbol');
  const [title, setTitle] = useState('');
  const [tournament, setTournament] = useState('');
  const [location, setLocation] = useState('');
  const [teamAName, setTeamAName] = useState('');
  const [teamBName, setTeamBName] = useState('');
  const [teamAColor, setTeamAColor] = useState('#0284c7');
  const [teamBColor, setTeamBColor] = useState('#dc2626');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [streamTab, setStreamTab] = useState<'youtube' | 'facebook'>('youtube');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detectedYtId = extractYouTubeId(youtubeUrl);
  const isFbValid = isFacebookUrl(facebookUrl);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          sport: selectedSport,
          title: title.trim() || `Partido de ${SPORTS_CATALOG[selectedSport].name}`,
          tournament: tournament.trim() || 'Torneo Local 2026',
          location: location.trim() || 'Polideportivo Municipal',
          teamAName: teamAName.trim() || 'Equipo Local',
          teamBName: teamBName.trim() || 'Equipo Visitante',
          teamAColor,
          teamBColor,
          youtubeUrl: youtubeUrl.trim() || undefined,
          facebookUrl: facebookUrl.trim() || undefined
        })
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data || !data.success || !data.match) {
        const errorMsg = data?.error || `Error (${res.status}): No se pudo registrar el evento`;
        throw new Error(errorMsg);
      }

      onMatchCreated(data.match);
      onClose();
    } catch (err: any) {
      console.error('Error submitting event:', err);
      setError(err.message || 'Error al conectar con el servidor para crear el evento');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-lg w-full shadow-2xl text-slate-900 max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-base text-slate-900">Crear Evento Deportivo</h3>
              <p className="text-xs text-slate-500">Configura el deporte, equipos y cámaras multicámara</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          
          {/* 1. Seleccionar Deporte */}
          <div>
            <label className="block font-heading font-bold text-slate-700 uppercase tracking-wider mb-2">
              1. Selecciona el Deporte y Tema
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(SPORTS_CATALOG) as SportType[]).map((sportKey) => {
                const sport = SPORTS_CATALOG[sportKey];
                const isSelected = selectedSport === sportKey;

                return (
                  <button
                    key={sportKey}
                    type="button"
                    onClick={() => setSelectedSport(sportKey)}
                    className={`p-2.5 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                      isSelected
                        ? 'bg-blue-50 border-blue-600 ring-2 ring-blue-500/30 text-blue-900 font-bold shadow-xs'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                  >
                    <span className="text-2xl">{sport.emoji}</span>
                    <span className="font-heading text-xs truncate w-full">{sport.name}</span>
                    <span className="text-[10px] text-slate-500 font-normal truncate">
                      {sport.scoringLabel} · {sport.periodLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Información del Torneo y Lugar */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <label className="block font-heading font-bold text-slate-700 uppercase tracking-wider">
              2. Datos del Partido
            </label>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1 font-semibold">Título del Partido / Encuentro</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej: Gran Final: Rayos vs Titanes"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:border-blue-600"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1 font-semibold">Torneo / Liga</label>
                <input
                  type="text"
                  value={tournament}
                  onChange={(e) => setTournament(e.target.value)}
                  placeholder="Ej: Liga Municipal 2026"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1 font-semibold">Cancha / Ubicación</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ej: Cancha Central Polideportivo"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>
          </div>

          {/* 3. Equipos / Contendientes */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <label className="block font-heading font-bold text-slate-700 uppercase tracking-wider">
              3. Equipos o Jugadores
            </label>

            <div className="grid grid-cols-2 gap-3">
              {/* Equipo Local */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="text-[11px] font-bold text-blue-700 mb-1.5 uppercase">Equipo A (Local)</div>
                <input
                  type="text"
                  value={teamAName}
                  onChange={(e) => setTeamAName(e.target.value)}
                  placeholder="Nombre Equipo A"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs mb-2 focus:outline-none focus:border-blue-600"
                  required
                />
                <div className="flex items-center gap-2 text-[10px] text-slate-500">
                  <span>Color:</span>
                  <input
                    type="color"
                    value={teamAColor}
                    onChange={(e) => setTeamAColor(e.target.value)}
                    className="w-6 h-6 rounded cursor-pointer border-0 p-0"
                  />
                </div>
              </div>

              {/* Equipo Visitante */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="text-[11px] font-bold text-red-700 mb-1.5 uppercase">Equipo B (Visitante)</div>
                <input
                  type="text"
                  value={teamBName}
                  onChange={(e) => setTeamBName(e.target.value)}
                  placeholder="Nombre Equipo B"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs mb-2 focus:outline-none focus:border-red-600"
                  required
                />
                <div className="flex items-center gap-2 text-[10px] text-slate-500">
                  <span>Color:</span>
                  <input
                    type="color"
                    value={teamBColor}
                    onChange={(e) => setTeamBColor(e.target.value)}
                    className="w-6 h-6 rounded cursor-pointer border-0 p-0"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 4. Transmisiones en Vivo Externas (Dedicada para YouTube y Facebook Live) */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <label className="block font-heading font-bold text-slate-700 uppercase tracking-wider text-xs">
                4. Transmisión en Vivo Externa (Opcional)
              </label>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                {detectedYtId && (
                  <span className="text-red-700 bg-red-50 px-2 py-0.5 rounded-md border border-red-200 flex items-center gap-1">
                    <Youtube className="w-3 h-3 text-red-600" />
                    <span>YouTube OK</span>
                  </span>
                )}
                {isFbValid && (
                  <span className="text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200 flex items-center gap-1">
                    <Facebook className="w-3 h-3 text-blue-600" />
                    <span>FB Live OK</span>
                  </span>
                )}
              </div>
            </div>

            {/* Segmented Switcher for Platforms */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setStreamTab('youtube')}
                className={`py-2 px-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-all ${
                  streamTab === 'youtube'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                }`}
              >
                <Youtube className={`w-4 h-4 ${streamTab === 'youtube' ? 'text-red-600' : 'text-slate-500'}`} />
                <span>YouTube Live</span>
                {detectedYtId && <span className="w-2 h-2 rounded-full bg-red-600" />}
              </button>

              <button
                type="button"
                onClick={() => setStreamTab('facebook')}
                className={`py-2 px-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-all ${
                  streamTab === 'facebook'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                }`}
              >
                <Facebook className={`w-4 h-4 ${streamTab === 'facebook' ? 'text-blue-600' : 'text-slate-500'}`} />
                <span>Facebook Live</span>
                {isFbValid && <span className="w-2 h-2 rounded-full bg-blue-600" />}
              </button>
            </div>

            {/* Tab 1: YouTube Live */}
            {streamTab === 'youtube' && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5 animate-fade-in">
                <p className="text-[11px] text-slate-600">
                  Pega la URL del directo o video de YouTube para integrarlo como ángulo de cámara oficial.
                </p>
                <div className="relative">
                  <input
                    type="url"
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... o https://youtu.be/..."
                    className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-red-500 font-mono"
                  />
                  <Youtube className="w-4 h-4 text-red-600 absolute left-2.5 top-2.5" />
                </div>

                {detectedYtId ? (
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-3">
                    <img
                      src={`https://img.youtube.com/vi/${detectedYtId}/mqdefault.jpg`}
                      alt="YouTube Preview"
                      className="w-16 h-10 object-cover rounded shadow-xs shrink-0"
                    />
                    <div className="text-[11px] text-emerald-900">
                      <p className="font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 inline" />
                        Stream de YouTube detectado (ID: {detectedYtId})
                      </p>
                      <p className="text-emerald-700 text-[10px]">
                        Se vinculará automáticamente como cámara en vivo seleccionable.
                      </p>
                    </div>
                  </div>
                ) : youtubeUrl.trim().length > 0 ? (
                  <p className="text-[10px] text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200">
                    Verifica que el enlace sea un video o directo válido de YouTube (ej. https://youtu.be/ID).
                  </p>
                ) : null}
              </div>
            )}

            {/* Tab 2: Facebook Live */}
            {streamTab === 'facebook' && (
              <div className="p-3 bg-blue-50/40 rounded-xl border border-blue-200/80 space-y-2.5 animate-fade-in">
                <p className="text-[11px] text-slate-600">
                  Pega la URL de una transmisión en vivo de Facebook (desde una Página, Grupo o Perfil) para reproducirla en vivo.
                </p>
                <div className="relative">
                  <input
                    type="url"
                    value={facebookUrl}
                    onChange={(e) => setFacebookUrl(e.target.value)}
                    placeholder="https://www.facebook.com/.../videos/... o https://fb.watch/..."
                    className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-blue-600 font-mono"
                  />
                  <Facebook className="w-4 h-4 text-blue-600 absolute left-2.5 top-2.5" />
                </div>

                {isFbValid ? (
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Facebook className="w-5 h-5" />
                    </div>
                    <div className="text-[11px] text-emerald-900">
                      <p className="font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 inline" />
                        Transmisión de Facebook Live lista para conectar
                      </p>
                      <p className="text-emerald-700 text-[10px]">
                        Se reproducirá en vivo en el visor multicámara mediante el reproductor incrustado oficial de Meta.
                      </p>
                    </div>
                  </div>
                ) : facebookUrl.trim().length > 0 ? (
                  <p className="text-[10px] text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200">
                    Ingresa un enlace de video o en vivo de Facebook (ej. https://www.facebook.com/watch/live/?v=... o https://fb.watch/...).
                  </p>
                ) : null}
              </div>
            )}
          </div>

          {/* Multicamera note */}
          <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl flex items-center gap-2.5 text-blue-900 text-xs">
            <Video className="w-5 h-5 text-blue-600 shrink-0" />
            <span>
              {detectedYtId && isFbValid
                ? `Se integrarán tanto la transmisión de YouTube como la de Facebook Live como cámaras oficiales, junto a los ángulos móviles de ${SPORTS_CATALOG[selectedSport].name}.`
                : detectedYtId
                ? `La Cámara 1 reproducirá YouTube Live y se crearán los ángulos adicionales simultáneos para ${SPORTS_CATALOG[selectedSport].name}.`
                : isFbValid
                ? `La Cámara 1 reproducirá Facebook Live y se crearán los ángulos adicionales simultáneos para ${SPORTS_CATALOG[selectedSport].name}.`
                : `Se generarán automáticamente 4 cámaras en vivo adaptadas a ${SPORTS_CATALOG[selectedSport].name} (General, Portería/Aro, Banda y Aérea).`
              }
            </span>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 transition-colors shadow-sm"
          >
            {isSubmitting ? (
              <span>Creando Evento...</span>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Iniciar Transmisión Multicámara</span>
              </>
            )}
          </button>

        </form>

      </div>
    </div>
  );
};
