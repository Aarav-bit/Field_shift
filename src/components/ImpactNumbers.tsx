import React from 'react';
import { HealthResponse } from '../api/fieldshiftApi';

interface ImpactNumbersProps {
  health: HealthResponse | null;
}

export const ImpactNumbers: React.FC<ImpactNumbersProps> = ({ health }) => {
  const metrics = [
    {
      value: health ? String(health.database.parcels_registered) : '245',
      label: health
        ? `Zone 1 Farm Areas (${health.database.cities_covered} Cities)`
        : 'Zone 1 Farm Areas (11 Cities)',
    },
    {
      value: '92.9%',
      label: 'RF Stress Model Future Accuracy',
    },
    {
      value: '10m',
      label: 'Sentinel-2 EPSG:3857 Resolution',
    },
    {
      value: health
        ? `${health.database.daily_telemetry_rows.toLocaleString()}+`
        : '10,535+',
      label: 'Verified Daily Telemetry Rows',
    },
  ];

  return (
    <section id="impact" className="bg-white py-12 sm:py-16 px-5 sm:px-8 border-t border-neutral-100">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-neutral-950">
              Challenge Impact{' '}
              <span className="text-neutral-400">in Numbers</span>
            </h2>
          </div>

          <div className="lg:col-span-6 lg:max-w-md lg:ml-auto">
            <p className="text-xs sm:text-sm leading-relaxed text-neutral-500">
              Combining NASA POWER, Open-Meteo, Sentinel-2, DEM, and ISRIC SoilGrids
              with empirical Zone 1 scorecards empowers growers to save water,
              protect soils, and stabilize yields.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-10 pt-10 sm:pt-12">
          {metrics.map((item) => (
            <div key={item.label} className="space-y-1.5">
              <div className="text-4xl sm:text-5xl font-bold tracking-[-0.03em] text-neutral-950">
                {item.value}
              </div>
              <div className="text-xs sm:text-[13px] font-medium text-neutral-500">
                {item.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
