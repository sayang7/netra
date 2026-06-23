import type { Incident, Situation } from './types';
import type { Lang } from './i18n';
import { causeName } from './i18n';

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function locationLabel(inc: Incident): string {
  if (inc.corridor && !['Non-corridor', 'nan', ''].includes(inc.corridor)) return inc.corridor;
  const addr = inc.address.replace(/Lat:[\d\s.,]+Lng:[\d\s.,]+/, '').trim();
  if (addr.length > 4) return addr.slice(0, 45);
  return `Zone ${inc.zone ?? 'Unknown'}`;
}

export function incidentHeadline(inc: Incident, lang: Lang): string {
  const cause = causeName(inc.cause, lang);
  const loc = locationLabel(inc);
  return `${cause} — ${loc}`;
}

export function incidentDetail(inc: Incident, lang: Lang): string {
  const parts: string[] = [];
  if (inc.closure) parts.push(lang === 'hi' ? 'सड़क बंद' : lang === 'kn' ? 'ರಸ್ತೆ ಮುಚ್ಚಿದೆ' : 'Road closed');
  const eta = formatDuration(inc.clearance);
  const etaLabel = lang === 'hi' ? `${eta} में साफ` : lang === 'kn' ? `${eta}ರಲ್ಲಿ ತೆರವು` : `Clear in ${eta}`;
  parts.push(etaLabel);
  return parts.join(' · ');
}

export function buildDispatchMessage(inc: Incident, units: number, lang: Lang): string {
  const loc = locationLabel(inc);
  const cause = causeName(inc.cause, lang);
  const eta = formatDuration(inc.clearance);

  if (lang === 'hi') {
    return `${units} पुलिस दल को ${loc} पर ${cause} के लिए तुरंत रवाना हों। ${inc.closure ? 'सड़क बंद है, यातायात मोड़ें। ' : ''}अनुमानित समय: ${eta}।`;
  }
  if (lang === 'kn') {
    return `${units} ಅಧಿಕಾರಿಗಳು ${loc}ಗೆ ${cause} ಘಟನೆಗಾಗಿ ತಕ್ಷಣ ತೆರಳಿ. ${inc.closure ? 'ರಸ್ತೆ ಮುಚ್ಚಿದೆ, ಸಂಚಾರ ತಿರುಗಿಸಿ. ' : ''}ಅಂದಾಜು: ${eta}.`;
  }
  return `${units} officers proceed immediately to ${loc} for ${cause.toLowerCase()}. ${inc.closure ? 'Road is closed — divert traffic. ' : ''}ETA to clear: ${eta}.`;
}

// V5: Situation narratives

export function situationHeadline(sit: Situation, lang: Lang): string {
  const cause = causeName(sit.dominant_cause, lang);
  if (lang === 'hi') return `${sit.name}: ${sit.incident_count} घटनाएं, ${sit.risk_level.toUpperCase()}`;
  if (lang === 'kn') return `${sit.name}: ${sit.incident_count} ಘಟನೆಗಳು, ${sit.risk_level.toUpperCase()}`;
  return `${sit.name}: ${sit.incident_count} incidents, ${sit.risk_level.toUpperCase()}`;
}

export function situationDetail(sit: Situation, lang: Lang): string {
  const gap = sit.recommended_manpower - sit.deployed_manpower;
  if (lang === 'hi') {
    return `${sit.total_closures} सड़क बंद, ${sit.deployed_manpower}/${sit.recommended_manpower} अधिकारी${gap > 0 ? `, ${gap} की कमी` : ''}`;
  }
  if (lang === 'kn') {
    return `${sit.total_closures} ರಸ್ತೆ ಮುಚ್ಚಿದೆ, ${sit.deployed_manpower}/${sit.recommended_manpower} ಅಧಿಕಾರಿಗಳು${gap > 0 ? `, ${gap} ಕೊರತೆ` : ''}`;
  }
  return `${sit.total_closures} closures · ${sit.deployed_manpower}/${sit.recommended_manpower} officers${gap > 0 ? ` · ${gap} short` : ''}`;
}

export function buildSituationDispatch(sit: Situation, units: number, lang: Lang): string {
  const cause = causeName(sit.dominant_cause, lang);
  if (lang === 'hi') {
    return `${units} पुलिस दल को ${sit.name} क्षेत्र में तुरंत रवाना हों। ${sit.incident_count} सक्रिय घटनाएं, ${sit.total_closures} सड़क बंद। प्रमुख कारण: ${cause}।`;
  }
  if (lang === 'kn') {
    return `${units} ಅಧಿಕಾರಿಗಳು ${sit.name} ಪ್ರದೇಶಕ್ಕೆ ತಕ್ಷಣ ತೆರಳಿ. ${sit.incident_count} ಸಕ್ರಿಯ ಘಟನೆಗಳು, ${sit.total_closures} ರಸ್ತೆ ಮುಚ್ಚಿದೆ. ಮುಖ್ಯ: ${cause}.`;
  }
  return `${units} officers proceed immediately to ${sit.name} area. ${sit.incident_count} active incidents, ${sit.total_closures} road closures. Dominant: ${cause.toLowerCase()}.`;
}

// Bengaluru police stations
const STATIONS = [
  { name: 'Cubbon Park PS', lat: 12.9767, lng: 77.5993, zone: 'Central' },
  { name: 'HAL PS', lat: 12.9605, lng: 77.6641, zone: 'East' },
  { name: 'Yeshwanthpur PS', lat: 13.0219, lng: 77.5500, zone: 'West' },
  { name: 'Whitefield PS', lat: 12.9698, lng: 77.7499, zone: 'East' },
  { name: 'JP Nagar PS', lat: 12.9071, lng: 77.5853, zone: 'South' },
  { name: 'Hebbal PS', lat: 13.0350, lng: 77.5910, zone: 'North' },
  { name: 'Yelahanka PS', lat: 13.1006, lng: 77.5970, zone: 'North' },
  { name: 'Electronic City PS', lat: 12.8398, lng: 77.6762, zone: 'South' },
  { name: 'Indiranagar PS', lat: 12.9784, lng: 77.6408, zone: 'East' },
  { name: 'Jayanagar PS', lat: 12.9252, lng: 77.5938, zone: 'South' },
];

function haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

export function nearestUnits(inc: Incident, count = 3) {
  return STATIONS
    .map(s => ({ ...s, dist: haversine(inc.lat, inc.lng, s.lat, s.lng) }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, count)
    .map(s => ({
      name: s.name, zone: s.zone,
      dist: Math.round(s.dist * 10) / 10,
      eta: Math.round(s.dist * 3 + 2),
    }));
}
