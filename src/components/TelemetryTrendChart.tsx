import React, { useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { TelemetryRecord } from '../api/fieldshiftApi';

interface TelemetryTrendChartProps {
  records: TelemetryRecord[];
}

type TrendMetric = 'temp' | 'water' | 'moisture';

export const TelemetryTrendChart: React.FC<TelemetryTrendChartProps> = ({ records }) => {
  const [metric, setMetric] = useState<TrendMetric>('temp');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = useMemo(() => records.slice(-14), [records]);

  if (series.length < 2) {
    return null;
  }

  const W = 360;
  const H = 84;
  const padX = 8;
  const padY = 10;

  const points = series.map((r, i) => {
    const x = padX + (i / (series.length - 1)) * (W - padX * 2);
    return { r, x, i };
  });

  let primaryPath = '';
  let secondaryPath = '';
  let minLbl = '';
  let maxLbl = '';

  if (metric === 'temp') {
    const highs = series.map((r) => r.temp_max_C);
    const lows = series.map((r) => r.temp_min_C);
    const minVal = Math.min(...lows) - 1;
    const maxVal = Math.max(...highs) + 1;
    const scaleY = (v: number) =>
      H - padY - ((v - minVal) / (maxVal - minVal || 1)) * (H - padY * 2);

    primaryPath = points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${scaleY(p.r.temp_max_C).toFixed(1)}`)
      .join(' ');
    secondaryPath = points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${scaleY(p.r.temp_min_C).toFixed(1)}`)
      .join(' ');
    minLbl = `${Math.min(...lows).toFixed(1)}°C`;
    maxLbl = `${Math.max(...highs).toFixed(1)}°C`;
  } else if (metric === 'water') {
    const etVals = series.map((r) => r.et0_fao_mm ?? 0);
    const rainVals = series.map((r) => r.rainfall_mm ?? 0);
    const maxVal = Math.max(5, ...etVals, ...rainVals);
    const scaleY = (v: number) => H - padY - (v / (maxVal || 1)) * (H - padY * 2);

    primaryPath = points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${scaleY(p.r.et0_fao_mm ?? 0).toFixed(1)}`)
      .join(' ');
    secondaryPath = points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${scaleY(p.r.rainfall_mm ?? 0).toFixed(1)}`)
      .join(' ');
    minLbl = '0 mm';
    maxLbl = `${maxVal.toFixed(1)} mm`;
  } else {
    const wetVals = series.map((r) => (r.rootzone_wetness ?? r.cwsi ?? 0) * 100);
    const minVal = Math.max(0, Math.min(...wetVals) - 5);
    const maxVal = Math.min(100, Math.max(10, ...wetVals) + 5);
    const scaleY = (v: number) =>
      H - padY - ((v - minVal) / (maxVal - minVal || 1)) * (H - padY * 2);

    primaryPath = points
      .map((p, idx) => {
        const val = (p.r.rootzone_wetness ?? p.r.cwsi ?? 0) * 100;
        return `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${scaleY(val).toFixed(1)}`;
      })
      .join(' ');
    minLbl = `${minVal.toFixed(0)}%`;
    maxLbl = `${maxVal.toFixed(0)}%`;
  }

  const activePoint = hoverIdx !== null ? points[hoverIdx] : points[points.length - 1];

  return (
    <div className="rounded-2xl bg-black/30 border border-white/10 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-200">
          <TrendingUp className="w-3.5 h-3.5 text-[#8CE667]" />
          <span>{series.length}-Day Weather & Moisture</span>
        </div>
        <div className="flex gap-1">
          {(
            [
              { id: 'temp', label: 'Heat (°C)' },
              { id: 'water', label: 'Rain & Water' },
              { id: 'moisture', label: 'Soil Moisture' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMetric(t.id)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer transition-colors ${
                metric === t.id
                  ? 'bg-[#53A532] text-white'
                  : 'bg-white/10 text-white/65 hover:bg-white/20'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Trend */}
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-20 overflow-visible"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <line x1={padX} y1={padY} x2={W - padX} y2={padY} stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
          <line x1={padX} y1={H - padY} x2={W - padX} y2={H - padY} stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />

          {secondaryPath && (
            <path
              d={secondaryPath}
              fill="none"
              stroke={metric === 'temp' ? '#7dd3fc' : '#38bdf8'}
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeOpacity="0.75"
            />
          )}
          <path
            d={primaryPath}
            fill="none"
            stroke={metric === 'temp' ? '#fbbf24' : '#8CE667'}
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {points.map((p) => (
            <rect
              key={p.r.date}
              x={p.x - (W - padX * 2) / (series.length * 2)}
              y={0}
              width={(W - padX * 2) / series.length}
              height={H}
              fill="transparent"
              className="cursor-crosshair"
              onMouseEnter={() => setHoverIdx(p.i)}
            />
          ))}
        </svg>

        <div className="flex items-center justify-between text-[9.5px] text-white/50">
          <span>
            {series[0]?.date.slice(5)} · {minLbl}
          </span>
          <span>
            {series[series.length - 1]?.date.slice(5)} · {maxLbl}
          </span>
        </div>
      </div>

      {activePoint && (
        <div className="flex items-center justify-between gap-2 text-[10px] text-white/80 bg-white/5 rounded-lg px-2.5 py-1.5">
          <span className="font-semibold text-emerald-300">
            {activePoint.r.date} ({activePoint.r.source === 'nasa_nrt' ? 'NASA NRT' : 'Forecast'})
          </span>
          <span className="tabular-nums">
            {metric === 'temp' &&
              `Max ${activePoint.r.temp_max_C.toFixed(1)}°C / Min ${activePoint.r.temp_min_C.toFixed(1)}°C`}
            {metric === 'water' &&
              `ET₀ ${(activePoint.r.et0_fao_mm ?? 0).toFixed(1)}mm · Rain ${activePoint.r.rainfall_mm.toFixed(1)}mm`}
            {metric === 'moisture' &&
              `Root: ${
                activePoint.r.rootzone_wetness != null
                  ? `${(activePoint.r.rootzone_wetness * 100).toFixed(1)}%`
                  : 'N/A'
              } · VPD ${activePoint.r.vpd_kpa.toFixed(2)} kPa`}
          </span>
        </div>
      )}
    </div>
  );
};
