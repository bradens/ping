import type { Region } from './types';

// AWS commercial regions only (no GovCloud, no China).
// Endpoint template: https://s3.<id>.amazonaws.com/
// Lat/lon are approximate geographic locations AWS publishes for each region.
export const REGIONS: Region[] = [
  { id: 'us-east-1',      name: 'US East (N. Virginia)',     lat: 38.13,   lon: -78.45 },
  { id: 'us-east-2',      name: 'US East (Ohio)',            lat: 40.00,   lon: -83.00 },
  { id: 'us-west-1',      name: 'US West (N. California)',   lat: 37.77,   lon: -122.42 },
  { id: 'us-west-2',      name: 'US West (Oregon)',          lat: 45.87,   lon: -119.69 },
  { id: 'ca-central-1',   name: 'Canada (Central)',          lat: 45.50,   lon: -73.57 },
  { id: 'ca-west-1',      name: 'Canada West (Calgary)',     lat: 51.04,   lon: -114.07 },
  { id: 'sa-east-1',      name: 'South America (São Paulo)', lat: -23.55,  lon: -46.63 },
  { id: 'eu-west-1',      name: 'Europe (Ireland)',          lat: 53.35,   lon: -6.26 },
  { id: 'eu-west-2',      name: 'Europe (London)',           lat: 51.51,   lon: -0.13 },
  { id: 'eu-west-3',      name: 'Europe (Paris)',            lat: 48.86,   lon: 2.35 },
  { id: 'eu-central-1',   name: 'Europe (Frankfurt)',        lat: 50.11,   lon: 8.68 },
  { id: 'eu-central-2',   name: 'Europe (Zurich)',           lat: 47.37,   lon: 8.54 },
  { id: 'eu-north-1',     name: 'Europe (Stockholm)',        lat: 59.33,   lon: 18.07 },
  { id: 'eu-south-1',     name: 'Europe (Milan)',            lat: 45.46,   lon: 9.19 },
  { id: 'eu-south-2',     name: 'Europe (Spain)',            lat: 40.42,   lon: -3.70 },
  { id: 'me-south-1',     name: 'Middle East (Bahrain)',     lat: 26.07,   lon: 50.56 },
  { id: 'me-central-1',   name: 'Middle East (UAE)',         lat: 24.47,   lon: 54.37 },
  { id: 'il-central-1',   name: 'Israel (Tel Aviv)',         lat: 32.09,   lon: 34.78 },
  { id: 'af-south-1',     name: 'Africa (Cape Town)',        lat: -33.92,  lon: 18.42 },
  { id: 'ap-east-1',      name: 'Asia Pacific (Hong Kong)',  lat: 22.32,   lon: 114.17 },
  { id: 'ap-south-1',     name: 'Asia Pacific (Mumbai)',     lat: 19.08,   lon: 72.88 },
  { id: 'ap-south-2',     name: 'Asia Pacific (Hyderabad)',  lat: 17.39,   lon: 78.49 },
  { id: 'ap-southeast-1', name: 'Asia Pacific (Singapore)',  lat: 1.35,    lon: 103.82 },
  { id: 'ap-southeast-2', name: 'Asia Pacific (Sydney)',     lat: -33.87,  lon: 151.21 },
  { id: 'ap-southeast-3', name: 'Asia Pacific (Jakarta)',    lat: -6.20,   lon: 106.85 },
  { id: 'ap-southeast-4', name: 'Asia Pacific (Melbourne)',  lat: -37.81,  lon: 144.96 },
  { id: 'ap-southeast-5', name: 'Asia Pacific (Malaysia)',   lat: 3.14,    lon: 101.69 },
  { id: 'ap-southeast-7', name: 'Asia Pacific (Thailand)',   lat: 13.76,   lon: 100.50 },
  { id: 'ap-northeast-1', name: 'Asia Pacific (Tokyo)',      lat: 35.68,   lon: 139.69 },
  { id: 'ap-northeast-2', name: 'Asia Pacific (Seoul)',      lat: 37.57,   lon: 126.98 },
  { id: 'ap-northeast-3', name: 'Asia Pacific (Osaka)',      lat: 34.69,   lon: 135.50 },
  { id: 'mx-central-1',   name: 'Mexico (Central)',          lat: 19.43,   lon: -99.13 },
];

export function endpointFor(regionId: string, cachebust: string): string {
  return `https://dynamodb.${regionId}.amazonaws.com/ping?x=${cachebust}`;
}
