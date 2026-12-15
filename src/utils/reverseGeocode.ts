const geocodeCache: Record<string, { address: string; time: number }> = {};

export async function reverseGeocode(latitude: number, longitude: number): Promise<string> {
  const fallback = `Lat: ${latitude.toFixed(4)}, Long: ${longitude.toFixed(4)}`;
  const cacheKey = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
  const now = Date.now();

  if (geocodeCache[cacheKey] && now - geocodeCache[cacheKey].time < 180000) {
    return geocodeCache[cacheKey].address;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
      { signal: controller.signal }
    );
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data && data.display_name) {
        const addr = data.display_name.split(',').slice(0, 3).join(',');
        geocodeCache[cacheKey] = { address: addr, time: now };
        return addr;
      }
    }
  } catch {
    // Silent fallback to lat/long string if network or rate limit fails
  }

  return fallback;
}
