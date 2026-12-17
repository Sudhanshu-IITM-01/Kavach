import { NextResponse } from "next/server";

const DISTRICT_COORDS: Record<string, { lat: number; lon: number }> = {
  "New Delhi": { lat: 28.61, lon: 77.21 },
  "North West Delhi": { lat: 28.75, lon: 77.12 },
  "South Delhi": { lat: 28.53, lon: 77.21 },
  "East Delhi": { lat: 28.65, lon: 77.29 },
  "West Delhi": { lat: 28.66, lon: 77.1 },
  Gurugram: { lat: 28.46, lon: 77.03 },
  Noida: { lat: 28.54, lon: 77.39 },
  Ghaziabad: { lat: 28.67, lon: 77.45 },
  Faridabad: { lat: 28.41, lon: 77.32 },
  Puri: { lat: 19.81, lon: 85.83 },
  Cuttack: { lat: 20.46, lon: 85.88 },
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const district = searchParams.get("district") ?? "New Delhi";
  const coords = DISTRICT_COORDS[district] ?? DISTRICT_COORDS["New Delhi"];

  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,precipitation,wind_gusts_10m`;
  const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${coords.lat}&longitude=${coords.lon}&current=us_aqi,pm2_5`;

  try {
    const [wRes, aRes] = await Promise.all([
      fetch(weatherUrl, { cache: "no-store" }),
      fetch(aqiUrl, { cache: "no-store" }),
    ]);
    if (!wRes.ok || !aRes.ok) {
      return NextResponse.json({ error: "Open-Meteo unavailable" }, { status: 502 });
    }
    const wJson = (await wRes.json()) as { current?: { temperature_2m?: number; precipitation?: number; wind_gusts_10m?: number } };
    const aJson = (await aRes.json()) as { current?: { us_aqi?: number; pm2_5?: number } };

    return NextResponse.json({
      district,
      source: "open_meteo",
      aqi: Math.round(aJson.current?.us_aqi ?? 0),
      pm2_5: aJson.current?.pm2_5 ?? null,
      temperature_c: wJson.current?.temperature_2m ?? null,
      precipitation_mm: wJson.current?.precipitation ?? 0,
      wind_gusts_kmh: wJson.current?.wind_gusts_10m ?? 0,
      fetched_at: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "Failed to fetch live Open-Meteo readings" }, { status: 502 });
  }
}
