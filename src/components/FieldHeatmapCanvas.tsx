import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Grid, Layers, Eye } from 'lucide-react';
import { ZoneHeatmapResponse, fieldshiftApi } from '../api/fieldshiftApi';

type LayerMode = 'ndvi' | 'bsi' | 'ndwi' | 'dem' | 's2rgb' | 'photo';

interface FieldHeatmapCanvasProps {
  zoneId: string;
  heatmap: ZoneHeatmapResponse | null;
}

function colorScale(val: number, min: number, max: number, mode: LayerMode): [number, number, number] {
  const t = Math.max(0, Math.min(1, (val - min) / (max - min || 1)));
  if (mode === 'ndwi') {
    return [Math.round(184 - 126 * t), Math.round(125 + 9 * t), Math.round(68 + 100 * t)];
  }
  if (mode === 'bsi') {
    return [Math.round(45 + 156 * t), Math.round(105 + 33 * t), Math.round(52 - 4 * t)];
  }
  if (mode === 'dem') {
    return [Math.round(46 + 152 * t), Math.round(92 + 92 * t), Math.round(145 - 65 * t)];
  }
  if (t < 0.5) {
    const k = t * 2;
    return [Math.round(185 + 19 * k), Math.round(75 + 103 * k), Math.round(58 + 8 * k)];
  }
  const k = (t - 0.5) * 2;
  return [Math.round(204 - 151 * k), Math.round(178 - 50 * k), Math.round(66 + 3 * k)];
}

function classifyPixel(mode: LayerMode, val: number): string {
  if (mode === 'ndvi') {
    if (val < 0.25) return 'Bare Soil / Built';
    if (val < 0.45) return 'Sparse Crop';
    return 'Active Canopy';
  }
  if (mode === 'bsi') return val > 0.02 ? 'Bare / Tilled Soil' : 'Covered Soil';
  if (mode === 'ndwi') return val > 0.05 ? 'High Moisture' : 'Moderate / Dry';
  return 'Elevation (m)';
}

export const FieldHeatmapCanvas: React.FC<FieldHeatmapCanvasProps> = ({ zoneId, heatmap }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<LayerMode>(heatmap ? 'ndvi' : 'photo');
  const [opacity, setOpacity] = useState<number>(58);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [hoverText, setHoverText] = useState<string>('Move finger/mouse over map to check each corner');
  const [imgError, setImgError] = useState<boolean>(false);

  useEffect(() => {
    setImgError(false);
    if (heatmap && mode === 'photo') {
      setMode('ndvi');
    } else if (!heatmap && mode !== 'photo') {
      setMode('photo');
    }
  }, [zoneId, heatmap]);

  const layerConfig = useMemo(() => {
    if (!heatmap) return null;
    const configs: Record<
      Exclude<LayerMode, 's2rgb' | 'photo'>,
      {
        label: string;
        matrix: (number | null)[][] | undefined;
        min: number;
        max: number;
        gradient: string;
        labels: [string, string, string];
      }
    > = {
      ndvi: {
        label: 'Crop Health',
        matrix: heatmap.grids?.ndvi,
        min: 0.0,
        max: 0.85,
        gradient: 'linear-gradient(90deg, rgb(185, 75, 58), rgb(204, 178, 66), rgb(53, 128, 69))',
        labels: ['Bare Soil', 'Medium Growth', 'Lush Green'],
      },
      bsi: {
        label: 'Bare Soil',
        matrix: heatmap.grids?.bsi,
        min: -0.3,
        max: 0.35,
        gradient: 'linear-gradient(90deg, rgb(45, 105, 52), rgb(142, 135, 54), rgb(201, 138, 48))',
        labels: ['Well Covered', 'Mixed', 'Open Soil'],
      },
      ndwi: {
        label: 'Field Wetness',
        matrix: heatmap.grids?.ndwi,
        min: -0.4,
        max: 0.4,
        gradient: 'linear-gradient(90deg, rgb(184, 125, 68), rgb(108, 152, 140), rgb(58, 134, 168))',
        labels: ['Dry', 'Moderate', 'Moist'],
      },
      dem: {
        label: 'Ground Slope',
        matrix: heatmap.elevation?.elevation_grid,
        min: heatmap.elevation?.min_elevation_m ?? 200,
        max: heatmap.elevation?.max_elevation_m ?? 230,
        gradient: 'linear-gradient(90deg, rgb(30,90,160), rgb(130,155,125), rgb(230,220,90))',
        labels: [
          `${heatmap.elevation?.min_elevation_m ?? '--'}m Low`,
          'Slope',
          `${heatmap.elevation?.max_elevation_m ?? '--'}m High`,
        ],
      },
    };
    return configs;
  }, [heatmap]);

  const activeRaster =
    layerConfig && mode !== 'photo' && mode !== 's2rgb' ? layerConfig[mode] : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!activeRaster?.matrix || !activeRaster.matrix.length || !activeRaster.matrix[0]?.length) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const matrix = activeRaster.matrix;
    const rows = matrix.length;
    const cols = matrix[0].length;
    const off = document.createElement('canvas');
    off.width = cols;
    off.height = rows;
    const octx = off.getContext('2d');
    if (!octx) return;

    const img = octx.createImageData(cols, rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const val = matrix[r][c];
        const i = (r * cols + c) * 4;
        if (val === null || val === undefined || Number.isNaN(val)) {
          img.data[i + 3] = 0;
          continue;
        }
        const [R, G, B] = colorScale(val, activeRaster.min, activeRaster.max, mode);
        img.data[i] = R;
        img.data[i + 1] = G;
        img.data[i + 2] = B;
        img.data[i + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);

    canvas.width = 420;
    canvas.height = 420;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
  }, [activeRaster, mode]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!activeRaster?.matrix?.length) {
      setHoverText(mode === 's2rgb' ? 'Same-overpass Sentinel-2 True Color RGB' : 'Esri World Imagery Parcel View');
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const rows = activeRaster.matrix.length;
    const cols = activeRaster.matrix[0].length;
    const cIdx = Math.max(0, Math.min(cols - 1, Math.floor(((e.clientX - rect.left) / rect.width) * cols)));
    const rIdx = Math.max(0, Math.min(rows - 1, Math.floor(((e.clientY - rect.top) / rect.height) * rows)));
    const val = activeRaster.matrix[rIdx][cIdx];
    if (val === null || val === undefined) {
      setHoverText(`${mode.toUpperCase()}: Cloud / shadow masked (${rIdx}, ${cIdx})`);
      return;
    }
    setHoverText(`${mode.toUpperCase()}: ${Number(val).toFixed(3)} · ${classifyPixel(mode, val)}`);
  };

  const photoSrc =
    mode === 's2rgb'
      ? fieldshiftApi.getSentinelRgbUrl(zoneId)
      : fieldshiftApi.getAerialPhotoUrl(zoneId);

  const cols = heatmap?.grid_shape?.[1] ?? 78;
  const rows = heatmap?.grid_shape?.[0] ?? 76;

  return (
    <div className="rounded-2xl bg-black/30 border border-white/10 p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#D3E0C7]">
          <Layers className="w-3.5 h-3.5 text-[#B6CE9F]" />
          <span>Your Field Map (From Space)</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {(
            [
              { id: 'ndvi', label: 'Crop Health', needsHm: true },
              { id: 'bsi', label: 'Bare Soil', needsHm: true },
              { id: 'ndwi', label: 'Wetness', needsHm: true },
              { id: 'dem', label: 'Slope', needsHm: true },
              { id: 's2rgb', label: 'Satellite', needsHm: true },
              { id: 'photo', label: 'Aerial', needsHm: false },
            ] as const
          )
            .filter((t) => !t.needsHm || Boolean(heatmap))
            .map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer ${
                  mode === tab.id
                    ? 'bg-[#356B2B] text-white'
                    : 'bg-white/10 text-white/70 hover:bg-white/20'
                }`}
              >
                {tab.label}
              </button>
            ))}
        </div>
      </div>

      {/* Stage */}
      <div
        className="relative w-full rounded-xl overflow-hidden bg-[#0B170F] border border-white/10"
        style={{ aspectRatio: `${cols}/${rows}`, maxHeight: '230px' }}
      >
        {!imgError ? (
          <img
            src={photoSrc}
            alt={`Satellite view of ${zoneId}`}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[11px] text-white/50 px-4 text-center">
            Aerial/RGB tile unavailable offline — spectral matrix overlay still active.
          </div>
        )}

        <canvas
          ref={canvasRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverText('Hover field to inspect 10m EPSG:3857 pixels')}
          style={{
            opacity: mode === 'photo' || mode === 's2rgb' ? 0 : opacity / 100,
          }}
          className="absolute inset-0 w-full h-full cursor-crosshair transition-opacity duration-150"
        />

        {showGrid && (
          <div className="pointer-events-none absolute inset-0 grid grid-cols-2 grid-rows-2">
            {['NW', 'NE', 'SW', 'SE'].map((q) => (
              <div
                key={q}
                className="border border-white/20 flex items-start justify-start p-1.5 text-[9px] font-bold text-white/75 drop-shadow"
              >
                {q}
              </div>
            ))}
          </div>
        )}

        <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
          <span className="px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-sm text-[10px] text-white/90 truncate">
            {hoverText}
          </span>
          {heatmap && (
            <span className="px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-sm text-[10px] text-[#B6CE9F] shrink-0">
              {cols}×{rows} · EPSG:3857
            </span>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between gap-3 text-[10px] text-white/70">
        {activeRaster ? (
          <div className="flex items-center gap-2 flex-1">
            <Eye className="w-3.5 h-3.5 text-white/60 shrink-0" />
            <input
              type="range"
              min={0}
              max={100}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="w-full accent-[#356B2B] cursor-pointer"
            />
            <span className="w-8 text-right tabular-nums">{opacity}%</span>
          </div>
        ) : (
          <span className="text-white/55">
            {heatmap
              ? `Scene: ${heatmap.scene_datetime?.slice(0, 10) || heatmap.scene_id}`
              : 'Click "Run Live Pipeline" to stream Sentinel-2 10m layers'}
          </span>
        )}

        <button
          type="button"
          onClick={() => setShowGrid((prev) => !prev)}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white/85 cursor-pointer shrink-0"
        >
          <Grid className="w-3 h-3" />
          Quadrants
        </button>
      </div>

      {activeRaster && (
        <div className="space-y-1">
          <div
            className="h-1.5 w-full rounded-full"
            style={{ background: activeRaster.gradient }}
          />
          <div className="flex justify-between text-[9.5px] text-white/60">
            <span>{activeRaster.labels[0]}</span>
            <span>{activeRaster.labels[1]}</span>
            <span>{activeRaster.labels[2]}</span>
          </div>
        </div>
      )}
    </div>
  );
};
