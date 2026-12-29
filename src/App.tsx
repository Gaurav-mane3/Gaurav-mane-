import { onAuthStateChanged, User } from 'firebase/auth';
import {
  CloudRain,
  Droplets,
  LogOut,
  Search,
  Thermometer,
  Wind,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ForecastSkeleton from './components/ForecastSkeleton';
import LoginScreen from './components/LoginScreen';
import WeatherIcon from './components/WeatherIcon';
import {
  auth,
  loadUserPreferences,
  saveUserPreferences,
  signOutUser,
} from './lib/firebase';
import {
  fetchWeatherForCity,
  formatDayLabel,
  formatHourLabel,
  formatTemperature,
  getWeatherDescription,
  WeatherBundle,
} from './lib/weather';

const QUICK_CITIES = ['Mumbai', 'Delhi', 'London', 'Tokyo'];

function getUrlCity(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const cityParam = params.get('city')?.trim();
    return cityParam || null;
  } catch {
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);

  const [query, setQuery] = useState<string>('Mumbai');
  const [isFahrenheit, setIsFahrenheit] = useState<boolean>(false);
  const [bundle, setBundle] = useState<WeatherBundle | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const activeCityRef = useRef<string>('Mumbai');

  const loadCity = useCallback(
    async (
      cityName: string,
      options?: {
        persistForUser?: User | null;
        unitValue?: boolean;
        updateUrl?: boolean;
      }
    ) => {
      const trimmed = cityName.trim();
      if (!trimmed) {
        setError('Please enter a city name to search.');
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);

      try {
        const next = await fetchWeatherForCity(trimmed, controller.signal);
        if (controller.signal.aborted) return;

        setBundle(next);
        setQuery(next.place.name);
        activeCityRef.current = next.place.name;

        if (options?.updateUrl !== false) {
          const url = new URL(window.location.href);
          url.searchParams.set('city', next.place.name);
          window.history.replaceState(null, '', url.pathname + url.search);
        }

        if (options?.persistForUser) {
          saveUserPreferences(
            options.persistForUser.uid,
            next.place.name,
            options.unitValue ?? isFahrenheit
          ).catch(() => {
            // Structured error already logged inside saveUserPreferences
          });
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error ? err.message : 'Unable to load weather right now.';
        setError(message);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [isFahrenheit]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        abortRef.current?.abort();
        setBundle(null);
        setError(null);
        setLoading(false);
        return;
      }

      const urlCity = getUrlCity();
      let preferredCity = urlCity || 'Mumbai';
      let preferredUnit = false;

      try {
        const prefs = await loadUserPreferences(nextUser.uid);
        if (prefs) {
          if (!urlCity) preferredCity = prefs.preferredCity;
          preferredUnit = prefs.isFahrenheit;
        }
      } catch {
        // Fallback smoothly to default city and unit if preferences cannot be loaded
      }

      setIsFahrenheit(preferredUnit);
      setQuery(preferredCity);
      loadCity(preferredCity, { updateUrl: false });
    });

    return () => {
      unsubscribe();
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    loadCity(query, { persistForUser: user, unitValue: isFahrenheit });
  };

  const handleQuickCity = (city: string) => {
    setQuery(city);
    loadCity(city, { persistForUser: user, unitValue: isFahrenheit });
  };

  const handleUnitChange = (nextFahrenheit: boolean) => {
    setIsFahrenheit(nextFahrenheit);
    if (user) {
      saveUserPreferences(user.uid, activeCityRef.current, nextFahrenheit).catch(() => {
        // Logged by handleFirestoreError
      });
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const hourlyItems = useMemo(() => {
    if (!bundle) return [];
    const { current, hourly } = bundle.forecast;
    const currentHourPrefix = current.time.slice(0, 13);
    const matchedIndex = hourly.time.findIndex((t) => t.startsWith(currentHourPrefix));
    const startIndex = matchedIndex >= 0 ? matchedIndex : 0;

    return Array.from({ length: 8 }, (_, offset) => {
      const idx = Math.min(startIndex + offset, hourly.time.length - 1);
      return {
        time: hourly.time[idx],
        label: formatHourLabel(hourly.time[idx], offset === 0),
        temp: hourly.temperature_2m[idx],
        code: hourly.weather_code[idx],
        rain: hourly.precipitation_probability[idx] ?? 0,
      };
    });
  }, [bundle]);

  const weeklySummary = useMemo(() => {
    if (!bundle) return { items: [], min: 0, max: 1 };
    const { daily } = bundle.forecast;
    const items = daily.time.slice(0, 7).map((date, idx) => ({
      date,
      label: formatDayLabel(date, idx),
      code: daily.weather_code[idx],
      description: getWeatherDescription(daily.weather_code[idx]),
      high: daily.temperature_2m_max[idx],
      low: daily.temperature_2m_min[idx],
      rain: daily.precipitation_probability_max[idx] ?? 0,
    }));
    const min = Math.min(...items.map((item) => item.low));
    const max = Math.max(...items.map((item) => item.high));
    return { items, min, max: max === min ? min + 1 : max };
  }, [bundle]);

  // Auth readiness gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#091426] text-[#9AACC7] flex items-center justify-center text-sm">
        Loading SkyCast...
      </div>
    );
  }

  // Require login before accessing the weather dashboard
  if (!user) {
    return <LoginScreen />;
  }

  const locationLabel = bundle
    ? [bundle.place.name, bundle.place.country].filter(Boolean).join(', ')
    : query;
  const firstName = user.displayName?.split(/\s+/)[0] || user.email?.split('@')[0] || 'Account';

  return (
    <div className="min-h-screen flex flex-col bg-[#091426] text-[#F1F5F9]">
      {/* Clean 3-zone Top Bar */}
      <header className="sticky top-0 z-20 bg-[#091426]/90 backdrop-blur-md border-b border-[#1E314D]">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleQuickCity('Mumbai')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            SkyCast
          </button>

          <nav
            aria-label="Popular cities"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {QUICK_CITIES.map((city) => {
              const active = bundle?.place.name.toLowerCase() === city.toLowerCase();
              return (
                <button
                  key={city}
                  type="button"
                  onClick={() => handleQuickCity(city)}
                  className={`relative py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#60A5FA]' : 'text-[#9AACC7] hover:text-white'
                  }`}
                >
                  {city}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#3479E8]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:text-white bg-[#132238] hover:bg-[#1A2D47] border border-[#233854] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={`Signed in as ${user.email || firstName}`}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1160px] mx-auto px-5 sm:px-8 py-7 sm:py-9 flex flex-col gap-6">
        {/* Search & Unit Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <form onSubmit={handleSubmit} className="flex-1 flex items-center gap-2.5 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#7E94B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="city"
                type="text"
                aria-label="City name"
                placeholder="Enter city name..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#132238] border border-[#233854] focus:border-[#3479E8] rounded-xl text-white placeholder:text-[#7E94B3] transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#3479E8] hover:bg-[#2563EB] disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? 'Loading...' : 'Search'}
            </button>
          </form>

          <div
            role="group"
            aria-label="Temperature unit"
            className="inline-flex items-center self-start sm:self-auto gap-1 p-1 bg-[#132238] border border-[#233854] rounded-xl shrink-0"
          >
            <button
              type="button"
              onClick={() => handleUnitChange(false)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                !isFahrenheit
                  ? 'bg-[#223B5E] text-white'
                  : 'text-[#9AACC7] hover:text-white'
              }`}
            >
              °C
            </button>
            <button
              type="button"
              onClick={() => handleUnitChange(true)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                isFahrenheit
                  ? 'bg-[#223B5E] text-white'
                  : 'text-[#9AACC7] hover:text-white'
              }`}
            >
              °F
            </button>
          </div>
        </div>

        {/* Inline error feedback */}
        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-xl bg-[#2A1923] border border-[#7F1D1D] text-sm text-[#FECACA] flex items-center justify-between gap-4"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs font-medium text-[#FCA5A5] hover:text-white whitespace-nowrap cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Loading skeleton on initial fetch */}
        {!bundle && loading ? (
          <ForecastSkeleton />
        ) : bundle ? (
          <div className={`flex flex-col gap-5 transition-opacity duration-150 ${loading ? 'opacity-70' : 'opacity-100'}`}>
            {/* Hero Weather Card */}
            <section
              aria-label="Current weather"
              className="rounded-2xl border border-[#2C4B74] bg-gradient-to-br from-[#234B7E] via-[#183357] to-[#122238] px-6 py-7 sm:px-9 sm:py-9 flex items-center justify-between gap-6"
            >
              <div className="min-w-0">
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white truncate">
                  {locationLabel}
                </h1>
                <p className="mt-1 text-sm sm:text-base text-[#CBD5E1]">
                  {getWeatherDescription(bundle.forecast.current.weather_code)}
                </p>

                <div className="mt-4 font-display text-6xl sm:text-7xl font-bold tracking-tight text-white tabular-nums leading-none">
                  {formatTemperature(bundle.forecast.current.temperature_2m, isFahrenheit)}
                </div>

                <p className="mt-3 text-sm text-[#CBD5E1] tabular-nums">
                  High {formatTemperature(bundle.forecast.daily.temperature_2m_max[0], isFahrenheit)}
                  <span className="mx-2 text-[#7E94B3]" aria-hidden="true">·</span>
                  Low {formatTemperature(bundle.forecast.daily.temperature_2m_min[0], isFahrenheit)}
                </p>
              </div>

              <div className="shrink-0 flex items-center justify-center w-24 h-24 sm:w-32 sm:h-32 rounded-2xl bg-white/[0.06] border border-white/10">
                <WeatherIcon
                  code={bundle.forecast.current.weather_code}
                  className="w-14 h-14 sm:w-20 sm:h-20"
                  strokeWidth={1.6}
                />
              </div>
            </section>

            {/* 4 Key Metrics */}
            <section
              aria-label="Weather metrics"
              className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
            >
              <article className="p-5 rounded-2xl bg-[#132238] border border-[#233854]">
                <div className="flex items-center gap-2 text-xs font-medium text-[#9AACC7]">
                  <Droplets className="w-4 h-4 text-[#60A5FA]" />
                  <span>Humidity</span>
                </div>
                <strong className="mt-3 block font-display text-2xl font-semibold text-white tabular-nums">
                  {Math.round(bundle.forecast.current.relative_humidity_2m)}%
                </strong>
              </article>

              <article className="p-5 rounded-2xl bg-[#132238] border border-[#233854]">
                <div className="flex items-center gap-2 text-xs font-medium text-[#9AACC7]">
                  <Wind className="w-4 h-4 text-[#93C5FD]" />
                  <span>Wind speed</span>
                </div>
                <strong className="mt-3 block font-display text-2xl font-semibold text-white tabular-nums">
                  {Math.round(bundle.forecast.current.wind_speed_10m)} km/h
                </strong>
              </article>

              <article className="p-5 rounded-2xl bg-[#132238] border border-[#233854]">
                <div className="flex items-center gap-2 text-xs font-medium text-[#9AACC7]">
                  <CloudRain className="w-4 h-4 text-[#7DD3FC]" />
                  <span>Rain chance</span>
                </div>
                <strong className="mt-3 block font-display text-2xl font-semibold text-white tabular-nums">
                  {Math.round(bundle.forecast.daily.precipitation_probability_max[0] ?? 0)}%
                </strong>
              </article>

              <article className="p-5 rounded-2xl bg-[#132238] border border-[#233854]">
                <div className="flex items-center gap-2 text-xs font-medium text-[#9AACC7]">
                  <Thermometer className="w-4 h-4 text-[#FBBF24]" />
                  <span>Feels like</span>
                </div>
                <strong className="mt-3 block font-display text-2xl font-semibold text-white tabular-nums">
                  {formatTemperature(bundle.forecast.current.apparent_temperature, isFahrenheit)}
                </strong>
              </article>
            </section>

            {/* Forecast Panels */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Hourly Forecast */}
              <section className="lg:col-span-7 p-6 rounded-2xl bg-[#132238] border border-[#233854] flex flex-col">
                <div className="flex items-baseline justify-between gap-2 mb-5">
                  <h2 className="font-display text-lg font-semibold text-white">
                    Hourly forecast
                  </h2>
                  <span className="text-xs text-[#9AACC7]">Next 8 hours</span>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5 mt-auto">
                  {hourlyItems.map((hour, index) => (
                    <div
                      key={hour.time}
                      className={`flex flex-col items-center justify-between gap-3 py-4 px-2 rounded-xl border transition-colors ${
                        index === 0
                          ? 'bg-[#1D3557] border-[#3479E8]/60'
                          : 'bg-[#182B45] border-[#233854]'
                      }`}
                    >
                      <span className="text-xs font-medium text-[#CBD5E1] whitespace-nowrap">
                        {hour.label}
                      </span>
                      <WeatherIcon code={hour.code} className="w-6 h-6" />
                      <div className="text-center">
                        <strong className="block font-display text-base font-semibold text-white tabular-nums">
                          {formatTemperature(hour.temp, isFahrenheit)}
                        </strong>
                        <span className="block mt-0.5 text-[11px] text-[#7DD3FC] tabular-nums">
                          {hour.rain > 0 ? `${hour.rain}%` : '—'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 7-Day Forecast */}
              <section className="lg:col-span-5 p-6 rounded-2xl bg-[#132238] border border-[#233854] flex flex-col">
                <div className="flex items-baseline justify-between gap-2 mb-3">
                  <h2 className="font-display text-lg font-semibold text-white">
                    7-day forecast
                  </h2>
                  <span className="text-xs text-[#9AACC7]">Low / High</span>
                </div>

                <div className="divide-y divide-[#1E314D] flex-1">
                  {weeklySummary.items.map((day) => {
                    const span = weeklySummary.max - weeklySummary.min;
                    const leftPercent = ((day.low - weeklySummary.min) / span) * 100;
                    const widthPercent = Math.max(
                      10,
                      ((day.high - day.low) / span) * 100
                    );

                    return (
                      <div
                        key={day.date}
                        className="py-3 flex items-center justify-between gap-3 text-sm"
                      >
                        <span className="w-12 font-medium text-white shrink-0">
                          {day.label}
                        </span>

                        <div className="flex items-center gap-2 w-16 shrink-0">
                          <WeatherIcon code={day.code} className="w-5 h-5 shrink-0" />
                          <span className="text-xs text-[#7DD3FC] tabular-nums">
                            {day.rain > 0 ? `${day.rain}%` : ''}
                          </span>
                        </div>

                        <div className="flex-1 flex items-center gap-2.5 min-w-0">
                          <span className="w-8 text-right text-xs text-[#9AACC7] tabular-nums shrink-0">
                            {formatTemperature(day.low, isFahrenheit)}
                          </span>
                          <div className="relative h-1.5 flex-1 rounded-full bg-[#223654] overflow-hidden">
                            <div
                              className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-[#60A5FA] to-[#FBBF24]"
                              style={{
                                left: `${leftPercent}%`,
                                width: `${Math.min(widthPercent, 100 - leftPercent)}%`,
                              }}
                            />
                          </div>
                          <span className="w-8 text-left text-xs font-semibold text-white tabular-nums shrink-0">
                            {formatTemperature(day.high, isFahrenheit)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        ) : null}
      </main>

      <footer className="border-t border-[#1E314D] py-6">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#9AACC7]">
          <p>
            Built by <span className="font-semibold text-[#E2E8F0]">Gaurav Mane</span>
          </p>
          <p>SkyCast Weather Dashboard · Weather data by Open-Meteo</p>
        </div>
      </footer>
    </div>
  );
}
