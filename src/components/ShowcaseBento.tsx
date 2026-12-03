import React from 'react';

export const ShowcaseBento: React.FC = () => {
  return (
    <section id="showcase" className="bg-white py-20 sm:py-24 px-5 sm:px-8">
      <div className="max-w-6xl mx-auto">
        {/* Centered Two-Tone Editorial Heading */}
        <div className="max-w-3xl mx-auto text-center mb-12 sm:mb-14">
          <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.025em] leading-[1.18] text-neutral-950">
            Turning Orbital Earth Science into{' '}
            <span className="text-neutral-400">
              Resilient Crop Rotations and Living Soils
            </span>
          </h2>
        </div>

        {/* Asymmetric 2-Column Bento Photo Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Tall Card */}
          <article className="lg:col-span-5 relative rounded-3xl overflow-hidden min-h-[400px] lg:min-h-[540px] group shadow-sm">
            <img
              src="/images/bento-tall-farmland.jpg"
              alt="Aerial patchwork of sustainable crop rotation fields and farm pond"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />

            <div className="absolute bottom-4 left-4 right-4 rounded-2xl backdrop-blur-md bg-[#121D15]/70 border border-white/15 p-4 sm:p-5 text-white">
              <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8CE667] mb-1.5">
                Landsat 8/9 · Parcel History
              </div>
              <p className="text-xs sm:text-[13px] leading-relaxed text-white/90">
                Analyze multi-year 30m field boundaries and cropping sequences to
                break pest cycles, replenish organic nitrogen, and prevent soil
                fatigue across seasons.
              </p>
            </div>
          </article>

          {/* Right Column Stack */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            {/* Top-Right Wide Card */}
            <article className="relative rounded-3xl overflow-hidden min-h-[250px] sm:min-h-[260px] group shadow-sm">
              <img
                src="/images/bento-wide-harvest.jpg"
                alt="Strip-cropped farmland showing green pastures and golden harvest strips"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />

              <div className="absolute bottom-4 left-4 right-4 rounded-2xl backdrop-blur-md bg-[#121D15]/70 border border-white/15 p-4 sm:p-5 text-white">
                <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8CE667] mb-1.5">
                  SMAP · Root-Zone Soil Moisture
                </div>
                <p className="text-xs sm:text-[13px] leading-relaxed text-white/90">
                  Track surface and root-zone soil wetness deficits every 2–3 days
                  so growers can shift toward drought-tolerant pulses and deep-root
                  cover crops before water shortages strike.
                </p>
              </div>
            </article>

            {/* Bottom-Right Split Pair */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 flex-1">
              {/* Bottom Left Inner Card */}
              <article className="relative rounded-3xl overflow-hidden min-h-[240px] sm:min-h-[260px] group shadow-sm">
                <img
                  src="/images/bento-sunrise-rows.jpg"
                  alt="Vibrant green crop rows illuminated by golden morning sunlight"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />

                <div className="absolute bottom-3.5 left-3.5 right-3.5 rounded-2xl backdrop-blur-md bg-[#121D15]/72 border border-white/15 p-4 text-white">
                  <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8CE667] mb-1">
                    MODIS + ECOSTRESS
                  </div>
                  <p className="text-xs leading-relaxed text-white/90">
                    Detect early canopy heat stress and track NDVI vegetation vigor
                    across every growth stage.
                  </p>
                </div>
              </article>

              {/* Bottom Right Inner Card */}
              <article className="relative rounded-3xl overflow-hidden min-h-[240px] sm:min-h-[260px] group shadow-sm">
                <img
                  src="/images/bento-precision-tractor.jpg"
                  alt="Precision farming tractor operating in golden sunlit crop rows"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />

                <div className="absolute bottom-3.5 left-3.5 right-3.5 rounded-2xl backdrop-blur-md bg-[#121D15]/72 border border-white/15 p-4 text-white">
                  <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8CE667] mb-1">
                    NASA POWER + GPM
                  </div>
                  <p className="text-xs leading-relaxed text-white/90">
                    Pair localized temperature, solar radiation, and rainfall shifts
                    with farmer priorities.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
