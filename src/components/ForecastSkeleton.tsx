export default function ForecastSkeleton() {
  return (
    <div className="flex flex-col gap-5 animate-pulse" aria-label="Loading weather forecast">
      <div className="h-[196px] rounded-2xl bg-[#132238] border border-[#233854]" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-[104px] rounded-2xl bg-[#132238] border border-[#233854]"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 h-[230px] rounded-2xl bg-[#132238] border border-[#233854]" />
        <div className="lg:col-span-5 h-[360px] rounded-2xl bg-[#132238] border border-[#233854]" />
      </div>
    </div>
  );
}
