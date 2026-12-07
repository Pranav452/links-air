/**
 * Generic IATA → city / country lookup, used for DISPLAY only. It is not a whitelist: the set of
 * Links destination airports (gateways) comes from DataSource.listGateways(); an unknown code
 * simply shows as the bare code.
 */
const T: Record<string, [city: string, country: string]> = {
  // India
  BOM: ['Mumbai', 'India'], DEL: ['Delhi', 'India'], MAA: ['Chennai', 'India'], BLR: ['Bengaluru', 'India'], HYD: ['Hyderabad', 'India'],
  CCU: ['Kolkata', 'India'], AMD: ['Ahmedabad', 'India'], COK: ['Kochi', 'India'], PNQ: ['Pune', 'India'], GOI: ['Goa', 'India'],
  JAI: ['Jaipur', 'India'], LKO: ['Lucknow', 'India'], TRV: ['Thiruvananthapuram', 'India'], CJB: ['Coimbatore', 'India'], NAG: ['Nagpur', 'India'],
  IXC: ['Chandigarh', 'India'], VTZ: ['Visakhapatnam', 'India'], GAU: ['Guwahati', 'India'], BBI: ['Bhubaneswar', 'India'],
  // Middle East
  DXB: ['Dubai', 'United Arab Emirates'], DWC: ['Dubai World Central', 'United Arab Emirates'], AUH: ['Abu Dhabi', 'United Arab Emirates'], SHJ: ['Sharjah', 'United Arab Emirates'],
  DOH: ['Doha', 'Qatar'], RUH: ['Riyadh', 'Saudi Arabia'], JED: ['Jeddah', 'Saudi Arabia'], DMM: ['Dammam', 'Saudi Arabia'], KWI: ['Kuwait City', 'Kuwait'],
  MCT: ['Muscat', 'Oman'], BAH: ['Bahrain', 'Bahrain'], IST: ['Istanbul', 'Türkiye'], GYD: ['Baku', 'Azerbaijan'], TLV: ['Tel Aviv', 'Israel'],
  // South and South-East Asia
  CMB: ['Colombo', 'Sri Lanka'], DAC: ['Dhaka', 'Bangladesh'], KTM: ['Kathmandu', 'Nepal'], KHI: ['Karachi', 'Pakistan'], LHE: ['Lahore', 'Pakistan'],
  SIN: ['Singapore', 'Singapore'], BKK: ['Bangkok', 'Thailand'], KUL: ['Kuala Lumpur', 'Malaysia'], CGK: ['Jakarta', 'Indonesia'], SGN: ['Ho Chi Minh City', 'Vietnam'], MNL: ['Manila', 'Philippines'],
  // East Asia
  PVG: ['Shanghai', 'China'], PEK: ['Beijing', 'China'], CAN: ['Guangzhou', 'China'], SZX: ['Shenzhen', 'China'], HKG: ['Hong Kong', 'Hong Kong SAR'],
  TPE: ['Taipei', 'Taiwan'], ICN: ['Seoul Incheon', 'South Korea'], NRT: ['Tokyo Narita', 'Japan'], KIX: ['Osaka', 'Japan'],
  // Americas
  JFK: ['New York JFK', 'United States'], ORD: ['Chicago', 'United States'], ATL: ['Atlanta', 'United States'], MIA: ['Miami', 'United States'],
  LAX: ['Los Angeles', 'United States'], SFO: ['San Francisco', 'United States'], DFW: ['Dallas', 'United States'], YYZ: ['Toronto', 'Canada'], GRU: ['São Paulo', 'Brazil'],
  // Africa
  JNB: ['Johannesburg', 'South Africa'], NBO: ['Nairobi', 'Kenya'], ADD: ['Addis Ababa', 'Ethiopia'], CAI: ['Cairo', 'Egypt'], LOS: ['Lagos', 'Nigeria'],
  // Europe
  FRA: ['Frankfurt', 'Germany'], MUC: ['Munich', 'Germany'], LEJ: ['Leipzig/Halle', 'Germany'], CDG: ['Paris CDG', 'France'], AMS: ['Amsterdam', 'Netherlands'],
  LHR: ['London Heathrow', 'United Kingdom'], LUX: ['Luxembourg', 'Luxembourg'], BRU: ['Brussels', 'Belgium'], ZRH: ['Zurich', 'Switzerland'], MAD: ['Madrid', 'Spain'],
  // Oceania
  SYD: ['Sydney', 'Australia'], MEL: ['Melbourne', 'Australia'],
  // More origins seen on Links air imports
  MLA: ['Malta', 'Malta'], MXP: ['Milan', 'Italy'], VCE: ['Venice', 'Italy'], FCO: ['Rome', 'Italy'], BLQ: ['Bologna', 'Italy'], FLR: ['Florence', 'Italy'],
  GOA: ['Genoa', 'Italy'], TRS: ['Trieste', 'Italy'], VRN: ['Verona', 'Italy'], AOI: ['Ancona', 'Italy'], WAW: ['Warsaw', 'Poland'], WRO: ['Wrocław', 'Poland'],
  DUS: ['Düsseldorf', 'Germany'], HAM: ['Hamburg', 'Germany'], BRE: ['Bremen', 'Germany'], STR: ['Stuttgart', 'Germany'], MMX: ['Malmö', 'Sweden'],
  ARN: ['Stockholm', 'Sweden'], CPH: ['Copenhagen', 'Denmark'], BCN: ['Barcelona', 'Spain'], VLC: ['Valencia', 'Spain'], LIL: ['Lille', 'France'],
  BRQ: ['Brno', 'Czechia'], MAN: ['Manchester', 'United Kingdom'],
  CTU: ['Chengdu', 'China'], NKG: ['Nanjing', 'China'], CGO: ['Zhengzhou', 'China'], KMG: ['Kunming', 'China'], HGH: ['Hangzhou', 'China'],
  TSN: ['Tianjin', 'China'], XMN: ['Xiamen', 'China'], ZHA: ['Zhanjiang', 'China'], HAN: ['Hanoi', 'Vietnam'], PUS: ['Busan', 'South Korea'], NGO: ['Nagoya', 'Japan'],
  PHL: ['Philadelphia', 'United States'], BOS: ['Boston', 'United States'], EZE: ['Buenos Aires', 'Argentina'],
};

export interface AirportName { city: string; country: string }

/** City and country for an IATA code, or undefined when the code is not in the display table. */
export function airportInfo(code: string | null | undefined): AirportName | undefined {
  const t = code ? T[code.toUpperCase()] : undefined;
  return t ? { city: t[0], country: t[1] } : undefined;
}

/** City name for display, or the bare code when unknown. */
export const airportCity = (code: string) => airportInfo(code)?.city ?? code;

/** "Mumbai (BOM)", or just "BOM" when the code is unknown. */
export const airportLabel = (code: string) => { const i = airportInfo(code); return i ? `${i.city} (${code})` : code; };

/** Any well-formed IATA airport code (three letters). Does NOT check that the airport is served. */
export const isIata = (v: string | null | undefined): v is string => !!v && /^[A-Z]{3}$/.test(v);
