import { AIRPORT_BY_ICAO } from '../../../data/airports';
import { AIRFRAME_BY_ICAO24 } from '../../../data/fleetDatabase';
import type {
  AircraftCategory,
  AircraftState,
  FlightPhase,
  FlightTrackPoint,
  ProviderConfigState,
} from '../../../types/aviation';
import {
  computeMach,
  isaTempCelsius,
  tasToIas,
} from '../../../utils/aviation';
import {
  computeBearingDeg,
  haversineDistanceNm,
  interpolateGreatCircle,
} from '../../../utils/geo';
import type { FlightDataProvider } from '../types';

interface SimFlightSeed {
  icao24: string;
  callsign: string;
  registration: string;
  airlineIcao: string;
  airlineName: string;
  category: AircraftCategory;
  aircraftTypeCode: string;
  aircraftModel: string;
  airframeAgeYears: number;
  originIcao: string;
  destinationIcao: string;
  cruiseAltFt: number;
  cruiseTasKts: number;
  initialProgress: number; // 0.04 .. 0.94
  squawk: string;
  waypoints: string[];
}

const SIM_SEEDS: SimFlightSeed[] = [
  // Featured Fleet DB airframes (exact icao24 matches for rich cross-linking)
  { icao24: 'a317e2', callsign: 'UAL901', registration: 'N29981', airlineIcao: 'UAL', airlineName: 'United Airlines', category: 'commercial', aircraftTypeCode: 'B789', aircraftModel: 'Boeing 787-9 Dreamliner', airframeAgeYears: 5.4, originIcao: 'KSFO', destinationIcao: 'EGLL', cruiseAltFt: 39000, cruiseTasKts: 492, initialProgress: 0.42, squawk: '2412', waypoints: ['REBAS', 'YMM', '58N050W', 'MALOT', 'BEDEK'] },
  { icao24: '4076e1', callsign: 'BAW175', registration: 'G-XWBA', airlineIcao: 'BAW', airlineName: 'British Airways', category: 'commercial', aircraftTypeCode: 'A35K', aircraftModel: 'Airbus A350-1041', airframeAgeYears: 7.4, originIcao: 'EGLL', destinationIcao: 'KJFK', cruiseAltFt: 40000, cruiseTasKts: 488, initialProgress: 0.56, squawk: '1421', waypoints: ['CPT', 'LIMRI', '53N030W', 'DOTTY', 'CAMRN'] },
  { icao24: 'a679b4', callsign: 'DAL082', registration: 'N516DN', airlineIcao: 'DAL', airlineName: 'Delta Air Lines', category: 'commercial', aircraftTypeCode: 'A359', aircraftModel: 'Airbus A350-941', airframeAgeYears: 5.1, originIcao: 'KATL', destinationIcao: 'LFPG', cruiseAltFt: 39000, cruiseTasKts: 486, initialProgress: 0.34, squawk: '3104', waypoints: ['JOT', 'TUSKY', '48N040W', 'DINIM', 'LGL'] },
  { icao24: 'a9dc18', callsign: 'AAL050', registration: 'N735AT', airlineIcao: 'AAL', airlineName: 'American Airlines', category: 'commercial', aircraftTypeCode: 'B77W', aircraftModel: 'Boeing 777-323ER', airframeAgeYears: 11.2, originIcao: 'KDFW', destinationIcao: 'EGLL', cruiseAltFt: 37000, cruiseTasKts: 490, initialProgress: 0.61, squawk: '2755', waypoints: ['TXK', 'YUL', '54N040W', 'RESNO', 'OCK'] },
  { icao24: '3c4b21', callsign: 'DLH454', registration: 'D-ABYA', airlineIcao: 'DLH', airlineName: 'Lufthansa', category: 'commercial', aircraftTypeCode: 'B748', aircraftModel: 'Boeing 747-830 Intercontinental', airframeAgeYears: 14.6, originIcao: 'EDDF', destinationIcao: 'KSFO', cruiseAltFt: 36000, cruiseTasKts: 496, initialProgress: 0.48, squawk: '5210', waypoints: ['MARUN', '64N020W', 'SF', 'YEG', 'PYE'] },
  { icao24: '39cf00', callsign: 'AFR006', registration: 'F-HTYA', airlineIcao: 'AFR', airlineName: 'Air France', category: 'commercial', aircraftTypeCode: 'A359', aircraftModel: 'Airbus A350-941', airframeAgeYears: 7.2, originIcao: 'LFPG', destinationIcao: 'KJFK', cruiseAltFt: 38000, cruiseTasKts: 485, initialProgress: 0.72, squawk: '6341', waypoints: ['EVX', 'NETKI', '50N040W', 'ALLRY', 'ROBER'] },
  { icao24: '8964d2', callsign: 'UAE001', registration: 'A6-EVS', airlineIcao: 'UAE', airlineName: 'Emirates', category: 'commercial', aircraftTypeCode: 'A388', aircraftModel: 'Airbus A380-842', airframeAgeYears: 5.0, originIcao: 'OMDB', destinationIcao: 'EGLL', cruiseAltFt: 40000, cruiseTasKts: 494, initialProgress: 0.51, squawk: '4120', waypoints: ['DARAX', 'SISIN', 'ULPEN', 'KONAN', 'BIG'] },
  { icao24: '76ce01', callsign: 'SIA032', registration: '9V-SGA', airlineIcao: 'SIA', airlineName: 'Singapore Airlines', category: 'commercial', aircraftTypeCode: 'A359', aircraftModel: 'Airbus A350-941ULR', airframeAgeYears: 8.3, originIcao: 'WSSS', destinationIcao: 'KSFO', cruiseAltFt: 41000, cruiseTasKts: 491, initialProgress: 0.29, squawk: '2145', waypoints: ['TOMAN', 'ELATO', 'GTC', '45N170E', 'STINS'] },
  { icao24: '86e92a', callsign: 'ANA106', registration: 'JA899A', airlineIcao: 'ANA', airlineName: 'All Nippon Airways', category: 'commercial', aircraftTypeCode: 'B789', aircraftModel: 'Boeing 787-9 Dreamliner', airframeAgeYears: 6.8, originIcao: 'RJTT', destinationIcao: 'KLAX', cruiseAltFt: 39000, cruiseTasKts: 489, initialProgress: 0.35, squawk: '3321', waypoints: ['SEKIY', 'CVC', '41N160E', '38N140W', 'SADDE'] },
  { icao24: '7c7ea1', callsign: 'QFA001', registration: 'VH-ZNA', airlineIcao: 'QFA', airlineName: 'Qantas', category: 'commercial', aircraftTypeCode: 'B789', aircraftModel: 'Boeing 787-9 Dreamliner', airframeAgeYears: 9.2, originIcao: 'YSSY', destinationIcao: 'WSSS', cruiseAltFt: 40000, cruiseTasKts: 487, initialProgress: 0.44, squawk: '4511', waypoints: ['RIC', 'AS', 'DN', 'BLI', 'BTM'] },
  { icao24: 'ac4f11', callsign: 'FDX092', registration: 'N892FD', airlineIcao: 'FDX', airlineName: 'FedEx Express', category: 'cargo', aircraftTypeCode: 'B77L', aircraftModel: 'Boeing 777-FS2 Freighter', airframeAgeYears: 10.6, originIcao: 'KMEM', destinationIcao: 'PANC', cruiseAltFt: 34000, cruiseTasKts: 478, initialProgress: 0.54, squawk: '1722', waypoints: ['FSM', 'FSD', 'YXE', 'YXY', 'TED'] },
  { icao24: 'a802c4', callsign: 'UPS204', registration: 'N614UP', airlineIcao: 'UPS', airlineName: 'UPS Airlines', category: 'cargo', aircraftTypeCode: 'B748', aircraftModel: 'Boeing 747-8F Freighter', airframeAgeYears: 7.8, originIcao: 'PANC', destinationIcao: 'RKSI', cruiseAltFt: 34000, cruiseTasKts: 488, initialProgress: 0.46, squawk: '2640', waypoints: ['BET', 'NOPAC', 'CHE', 'KMC', 'OSN'] },
  { icao24: '4d010a', callsign: 'CLX742', registration: 'LX-VCJ', airlineIcao: 'CLX', airlineName: 'Cargolux', category: 'cargo', aircraftTypeCode: 'B748', aircraftModel: 'Boeing 747-8R7F', airframeAgeYears: 12.1, originIcao: 'EDDF', destinationIcao: 'KORD', cruiseAltFt: 34000, cruiseTasKts: 492, initialProgress: 0.65, squawk: '5423', waypoints: ['SOBRA', '60N020W', 'YFB', 'YQT', 'WYNDE'] },
  { icao24: 'ae2fa6', callsign: 'RCH418', registration: '08-8194', airlineIcao: 'RCH', airlineName: 'USAF Air Mobility Command', category: 'military', aircraftTypeCode: 'C17', aircraftModel: 'Boeing C-17A Globemaster III', airframeAgeYears: 17.5, originIcao: 'KADW', destinationIcao: 'ETAR', cruiseAltFt: 33000, cruiseTasKts: 446, initialProgress: 0.49, squawk: '4412', waypoints: ['SWANN', 'TUSKY', '51N030W', 'STU', 'RPL'] },
  { icao24: '43c6f7', callsign: 'RRR2140', registration: 'ZZ334', airlineIcao: 'RRR', airlineName: 'Royal Air Force', category: 'military', aircraftTypeCode: 'A332', aircraftModel: 'Airbus KC2 Voyager', airframeAgeYears: 13.8, originIcao: 'EGLL', destinationIcao: 'BIKF', cruiseAltFt: 36000, cruiseTasKts: 465, initialProgress: 0.58, squawk: '4321', waypoints: ['WOBUN', 'TLA', 'STN', '61N012W', 'KEF'] },
  { icao24: 'a88e02', callsign: 'N650GA', registration: 'N650GA', airlineIcao: 'EJM', airlineName: 'Executive Jet Management', category: 'ga', aircraftTypeCode: 'GLF6', aircraftModel: 'Gulfstream G650ER', airframeAgeYears: 4.9, originIcao: 'KTEB', destinationIcao: 'KVNY', cruiseAltFt: 45000, cruiseTasKts: 512, initialProgress: 0.41, squawk: '1244', waypoints: ['ELIOT', 'FWA', 'DBL', 'LAS', 'FIM'] },
  { icao24: 'a95410', callsign: 'EJA700', registration: 'N700LX', airlineIcao: 'EJA', airlineName: 'NetJets Aviation', category: 'ga', aircraftTypeCode: 'C700', aircraftModel: 'Cessna Citation Longitude', airframeAgeYears: 3.4, originIcao: 'KDEN', destinationIcao: 'KSFO', cruiseAltFt: 43000, cruiseTasKts: 472, initialProgress: 0.62, squawk: '3520', waypoints: ['RAMMS', 'SLC', 'FMG', 'MOD', 'DYAMD'] },
  { icao24: '4b1803', callsign: 'SWR038', registration: 'HB-JNC', airlineIcao: 'SWR', airlineName: 'SWISS International', category: 'commercial', aircraftTypeCode: 'B77W', aircraftModel: 'Boeing 777-3DE(ER)', airframeAgeYears: 10.5, originIcao: 'LSZH', destinationIcao: 'KSFO', cruiseAltFt: 36000, cruiseTasKts: 490, initialProgress: 0.37, squawk: '5144', waypoints: ['BASGO', '65N020W', 'YVQ', 'YVR', 'GOLDN'] },
  { icao24: '06a2c1', callsign: 'QTR701', registration: 'A7-ANB', airlineIcao: 'QTR', airlineName: 'Qatar Airways', category: 'commercial', aircraftTypeCode: 'A35K', aircraftModel: 'Airbus A350-1041', airframeAgeYears: 8.1, originIcao: 'OTHH', destinationIcao: 'KJFK', cruiseAltFt: 38000, cruiseTasKts: 492, initialProgress: 0.45, squawk: '3612', waypoints: ['ORNAK', 'IST', '58N010E', '63N030W', 'KENNE'] },
  { icao24: '4851b1', callsign: 'KLM605', registration: 'PH-BHA', airlineIcao: 'KLM', airlineName: 'KLM Royal Dutch Airlines', category: 'commercial', aircraftTypeCode: 'B789', aircraftModel: 'Boeing 787-9 Dreamliner', airframeAgeYears: 11.1, originIcao: 'EHAM', destinationIcao: 'KSFO', cruiseAltFt: 38000, cruiseTasKts: 488, initialProgress: 0.66, squawk: '2114', waypoints: ['BERGI', '63N020W', 'YTH', 'GTF', 'BDEGA'] },

  // North America domestic & transcon corridors
  { icao24: 'a12f01', callsign: 'UAL1178', registration: 'N37522', airlineIcao: 'UAL', airlineName: 'United Airlines', category: 'commercial', aircraftTypeCode: 'B39M', aircraftModel: 'Boeing 737 MAX 9', airframeAgeYears: 2.9, originIcao: 'KSFO', destinationIcao: 'KORD', cruiseAltFt: 37000, cruiseTasKts: 454, initialProgress: 0.32, squawk: '2310', waypoints: ['TRUKN', 'SLC', 'DEN', 'DSM', 'WYNDE'] },
  { icao24: 'a12f02', callsign: 'DAL412', registration: 'N548US', airlineIcao: 'DAL', airlineName: 'Delta Air Lines', category: 'commercial', aircraftTypeCode: 'A321', aircraftModel: 'Airbus A321-271NX', airframeAgeYears: 3.1, originIcao: 'KJFK', destinationIcao: 'KLAX', cruiseAltFt: 36000, cruiseTasKts: 458, initialProgress: 0.52, squawk: '1456', waypoints: ['PARKE', 'STL', 'ABQ', 'PGS', 'ANJLL'] },
  { icao24: 'a12f03', callsign: 'AAL002', registration: 'N107NN', airlineIcao: 'AAL', airlineName: 'American Airlines', category: 'commercial', aircraftTypeCode: 'A321', aircraftModel: 'Airbus A321-231(T)', airframeAgeYears: 11.4, originIcao: 'KLAX', destinationIcao: 'KJFK', cruiseAltFt: 37000, cruiseTasKts: 462, initialProgress: 0.78, squawk: '3422', waypoints: ['DAG', 'GCK', 'IND', 'LVZ', 'LENDY'] },
  { icao24: 'a12f04', callsign: 'UAL245', registration: 'N77019', airlineIcao: 'UAL', airlineName: 'United Airlines', category: 'commercial', aircraftTypeCode: 'B772', aircraftModel: 'Boeing 777-222(ER)', airframeAgeYears: 19.2, originIcao: 'KORD', destinationIcao: 'KDEN', cruiseAltFt: 38000, cruiseTasKts: 472, initialProgress: 0.85, squawk: '4105', waypoints: ['BAE', 'DSM', 'OVR', 'LBF', 'AALLE'] },
  { icao24: 'a12f05', callsign: 'DAL1890', registration: 'N324DN', airlineIcao: 'DAL', airlineName: 'Delta Air Lines', category: 'commercial', aircraftTypeCode: 'A321', aircraftModel: 'Airbus A321-211', airframeAgeYears: 7.3, originIcao: 'KATL', destinationIcao: 'KSEA', cruiseAltFt: 36000, cruiseTasKts: 456, initialProgress: 0.44, squawk: '2611', waypoints: ['BNA', 'MCI', 'CPR', 'MSO', 'CHINS'] },
  { icao24: 'a12f06', callsign: 'AAL1445', registration: 'N945NN', airlineIcao: 'AAL', airlineName: 'American Airlines', category: 'commercial', aircraftTypeCode: 'B738', aircraftModel: 'Boeing 737-823', airframeAgeYears: 12.6, originIcao: 'KMIA', destinationIcao: 'KDFW', cruiseAltFt: 36000, cruiseTasKts: 451, initialProgress: 0.61, squawk: '5233', waypoints: ['WINCO', 'PIE', 'HRV', 'AEX', 'VKTRY'] },
  { icao24: 'a12f07', callsign: 'UAL621', registration: 'N27503', airlineIcao: 'UAL', airlineName: 'United Airlines', category: 'commercial', aircraftTypeCode: 'B39M', aircraftModel: 'Boeing 737 MAX 9', airframeAgeYears: 4.1, originIcao: 'KSEA', destinationIcao: 'KSFO', cruiseAltFt: 35000, cruiseTasKts: 448, initialProgress: 0.22, squawk: '1740', waypoints: ['SUMMA', 'BTG', 'RBL', 'ENI', 'BDEGA'] },
  { icao24: 'a12f08', callsign: 'ACA757', registration: 'C-GEGI', airlineIcao: 'ACA', airlineName: 'Air Canada', category: 'commercial', aircraftTypeCode: 'B38M', aircraftModel: 'Boeing 737 MAX 8', airframeAgeYears: 5.5, originIcao: 'CYYZ', destinationIcao: 'KSFO', cruiseAltFt: 36000, cruiseTasKts: 455, initialProgress: 0.38, squawk: '2271', waypoints: ['KEPTA', 'MSP', 'RAP', 'FMG', 'DYAMD'] },
  { icao24: 'a12f09', callsign: 'DAL994', registration: 'N128DU', airlineIcao: 'DAL', airlineName: 'Delta Air Lines', category: 'commercial', aircraftTypeCode: 'BCS1', aircraftModel: 'Airbus A220-100', airframeAgeYears: 6.2, originIcao: 'KDFW', destinationIcao: 'KJFK', cruiseAltFt: 37000, cruiseTasKts: 449, initialProgress: 0.14, squawk: '3112', waypoints: ['TEX', 'MEM', 'CRW', 'PTW', 'CAMRN'] },
  { icao24: 'a12f10', callsign: 'AAL2811', registration: 'N418AN', airlineIcao: 'AAL', airlineName: 'American Airlines', category: 'commercial', aircraftTypeCode: 'A21N', aircraftModel: 'Airbus A321neo', airframeAgeYears: 4.7, originIcao: 'KORD', destinationIcao: 'KMIA', cruiseAltFt: 37000, cruiseTasKts: 460, initialProgress: 0.71, squawk: '1542', waypoints: ['EON', 'BNA', 'ATL', 'TAY', 'FROGZ'] },
  { icao24: 'a12f11', callsign: 'UAL1904', registration: 'N14242', airlineIcao: 'UAL', airlineName: 'United Airlines', category: 'commercial', aircraftTypeCode: 'B738', aircraftModel: 'Boeing 737-824', airframeAgeYears: 18.4, originIcao: 'KDEN', destinationIcao: 'KATL', cruiseAltFt: 37000, cruiseTasKts: 458, initialProgress: 0.49, squawk: '4021', waypoints: ['PLAINS', 'ICT', 'MEM', 'RMG', 'OZZZI'] },
  { icao24: 'a12f12', callsign: 'DAL307', registration: 'N822DN', airlineIcao: 'DAL', airlineName: 'Delta Air Lines', category: 'commercial', aircraftTypeCode: 'B739', aircraftModel: 'Boeing 737-932ER', airframeAgeYears: 11.7, originIcao: 'KLAX', destinationIcao: 'KSEA', cruiseAltFt: 36000, cruiseTasKts: 452, initialProgress: 0.88, squawk: '6122', waypoints: ['GMN', 'SAC', 'LMT', 'BTG', 'HAWKZ'] },

  // Cargo Fleet across North America, Europe & Asia
  { icao24: 'ac4f21', callsign: 'FDX1410', registration: 'N164FE', airlineIcao: 'FDX', airlineName: 'FedEx Express', category: 'cargo', aircraftTypeCode: 'B763', aircraftModel: 'Boeing 767-3S2F', airframeAgeYears: 8.4, originIcao: 'KMEM', destinationIcao: 'KJFK', cruiseAltFt: 35000, cruiseTasKts: 462, initialProgress: 0.67, squawk: '2215', waypoints: ['BNA', 'HMV', 'DCA', 'SIE', 'CAMRN'] },
  { icao24: 'ac4f22', callsign: 'FDX5032', registration: 'N885FD', airlineIcao: 'FDX', airlineName: 'FedEx Express', category: 'cargo', aircraftTypeCode: 'B77L', aircraftModel: 'Boeing 777-FS2 Freighter', airframeAgeYears: 11.8, originIcao: 'LFPG', destinationIcao: 'KMEM', cruiseAltFt: 34000, cruiseTasKts: 482, initialProgress: 0.39, squawk: '3741', waypoints: ['LGL', '52N030W', 'YQX', 'YYZ', 'MEM'] },
  { icao24: 'ac4f23', callsign: 'UPS902', registration: 'N324UP', airlineIcao: 'UPS', airlineName: 'UPS Airlines', category: 'cargo', aircraftTypeCode: 'B763', aircraftModel: 'Boeing 767-34AF', airframeAgeYears: 19.3, originIcao: 'KDFW', destinationIcao: 'KLAX', cruiseAltFt: 36000, cruiseTasKts: 460, initialProgress: 0.55, squawk: '4710', waypoints: ['ABI', 'ELP', 'TUS', 'BLH', 'ANJLL'] },
  { icao24: 'ac4f24', callsign: 'GTI8405', registration: 'N496MC', airlineIcao: 'GTI', airlineName: 'Atlas Air', category: 'cargo', aircraftTypeCode: 'B744', aircraftModel: 'Boeing 747-47UF', airframeAgeYears: 18.6, originIcao: 'VHHH', destinationIcao: 'PANC', cruiseAltFt: 33000, cruiseTasKts: 492, initialProgress: 0.52, squawk: '2408', waypoints: ['ENVAR', 'KAGIS', 'SDE', '52N170E', 'TED'] },
  { icao24: 'ac4f25', callsign: 'CLX611', registration: 'LX-VCM', airlineIcao: 'CLX', airlineName: 'Cargolux', category: 'cargo', aircraftTypeCode: 'B748', aircraftModel: 'Boeing 747-8R7F', airframeAgeYears: 10.9, originIcao: 'OMDB', destinationIcao: 'EDDF', cruiseAltFt: 36000, cruiseTasKts: 490, initialProgress: 0.27, squawk: '5014', waypoints: ['DESDI', 'KUWAIT', 'IST', 'BUD', 'PSA'] },
  { icao24: 'ac4f26', callsign: 'UPS2911', registration: 'N619UP', airlineIcao: 'UPS', airlineName: 'UPS Airlines', category: 'cargo', aircraftTypeCode: 'B748', aircraftModel: 'Boeing 747-8F Freighter', airframeAgeYears: 6.4, originIcao: 'KMIA', destinationIcao: 'SBGR', cruiseAltFt: 35000, cruiseTasKts: 486, initialProgress: 0.43, squawk: '3205', waypoints: ['URSUS', 'PJG', 'SBMN', 'BSB', 'GRU'] },

  // Europe & Transatlantic
  { icao24: '4077a1', callsign: 'BAW287', registration: 'G-XLEF', airlineIcao: 'BAW', airlineName: 'British Airways', category: 'commercial', aircraftTypeCode: 'A388', aircraftModel: 'Airbus A380-841', airframeAgeYears: 12.4, originIcao: 'EGLL', destinationIcao: 'KSFO', cruiseAltFt: 38000, cruiseTasKts: 495, initialProgress: 0.25, squawk: '7700', waypoints: ['WOBUN', '64N020W', 'YFB', 'YEG', 'PYE'] }, // Active realistic medical diversion / squawk 7700 demo!
  { icao24: '3c4c02', callsign: 'DLH404', registration: 'D-AIXK', airlineIcao: 'DLH', airlineName: 'Lufthansa', category: 'commercial', aircraftTypeCode: 'A359', aircraftModel: 'Airbus A350-941', airframeAgeYears: 7.9, originIcao: 'EDDF', destinationIcao: 'KJFK', cruiseAltFt: 38000, cruiseTasKts: 486, initialProgress: 0.81, squawk: '5311', waypoints: ['BIBTI', '54N030W', 'STEAM', 'BOS', 'ROBER'] },
  { icao24: '39cf11', callsign: 'AFR274', registration: 'F-GSQD', airlineIcao: 'AFR', airlineName: 'Air France', category: 'commercial', aircraftTypeCode: 'B77W', aircraftModel: 'Boeing 777-328ER', airframeAgeYears: 15.1, originIcao: 'LFPG', destinationIcao: 'RJTT', cruiseAltFt: 35000, cruiseTasKts: 492, initialProgress: 0.36, squawk: '2150', waypoints: ['NURMO', 'IST', 'BAK', 'URC', 'HND'] },
  { icao24: '485201', callsign: 'KLM1009', registration: 'PH-BXI', airlineIcao: 'KLM', airlineName: 'KLM Royal Dutch Airlines', category: 'commercial', aircraftTypeCode: 'B738', aircraftModel: 'Boeing 737-8K2', airframeAgeYears: 16.5, originIcao: 'EHAM', destinationIcao: 'EGLL', cruiseAltFt: 24000, cruiseTasKts: 410, initialProgress: 0.54, squawk: '6240', waypoints: ['GORLO', 'REDFA', 'LOGAN', 'LAM'] },
  { icao24: '345102', callsign: 'IBE6251', registration: 'EC-NIG', airlineIcao: 'IBE', airlineName: 'Iberia', category: 'commercial', aircraftTypeCode: 'A359', aircraftModel: 'Airbus A350-941', airframeAgeYears: 5.8, originIcao: 'LEMD', destinationIcao: 'KJFK', cruiseAltFt: 38000, cruiseTasKts: 486, initialProgress: 0.44, squawk: '4612', waypoints: ['ZMR', '44N020W', '43N040W', '42N060W', 'CAMRN'] },
  { icao24: '345103', callsign: 'IBE6827', registration: 'EC-MXV', airlineIcao: 'IBE', airlineName: 'Iberia', category: 'commercial', aircraftTypeCode: 'A359', aircraftModel: 'Airbus A350-941', airframeAgeYears: 7.5, originIcao: 'LEMD', destinationIcao: 'SBGR', cruiseAltFt: 37000, cruiseTasKts: 488, initialProgress: 0.57, squawk: '3107', waypoints: ['SVL', 'GCLP', 'SAL', 'REC', 'GRU'] },
  { icao24: '4b1904', callsign: 'SWR160', registration: 'HB-JNA', airlineIcao: 'SWR', airlineName: 'SWISS International', category: 'commercial', aircraftTypeCode: 'B77W', aircraftModel: 'Boeing 777-3DE(ER)', airframeAgeYears: 10.9, originIcao: 'LSZH', destinationIcao: 'RJTT', cruiseAltFt: 35000, cruiseTasKts: 492, initialProgress: 0.21, squawk: '1411', waypoints: ['DEGES', 'VIE', 'IST', 'ALA', 'HND'] },
  { icao24: '4ba901', callsign: 'THY001', registration: 'TC-LLP', airlineIcao: 'THY', airlineName: 'Turkish Airlines', category: 'commercial', aircraftTypeCode: 'B789', aircraftModel: 'Boeing 787-9 Dreamliner', airframeAgeYears: 5.2, originIcao: 'LTFM', destinationIcao: 'KJFK', cruiseAltFt: 38000, cruiseTasKts: 490, initialProgress: 0.31, squawk: '2720', waypoints: ['FENER', 'CPH', '62N020W', 'YQX', 'PARCH'] },
  { icao24: '4ba902', callsign: 'THY054', registration: 'TC-LJG', airlineIcao: 'THY', airlineName: 'Turkish Airlines', category: 'commercial', aircraftTypeCode: 'B77W', aircraftModel: 'Boeing 777-3F2ER', airframeAgeYears: 9.6, originIcao: 'LTFM', destinationIcao: 'WSSS', cruiseAltFt: 37000, cruiseTasKts: 490, initialProgress: 0.63, squawk: '4451', waypoints: ['BAG', 'THR', 'KHI', 'MAA', 'SIN'] },
  { icao24: '4cc201', callsign: 'ICE615', registration: 'TF-ICO', airlineIcao: 'ICE', airlineName: 'Icelandair', category: 'commercial', aircraftTypeCode: 'B38M', aircraftModel: 'Boeing 737 MAX 8', airframeAgeYears: 4.3, originIcao: 'BIKF', destinationIcao: 'KJFK', cruiseAltFt: 36000, cruiseTasKts: 454, initialProgress: 0.59, squawk: '5216', waypoints: ['62N030W', '56N045W', 'YQY', 'BOS', 'ROBER'] },
  { icao24: '3c4c09', callsign: 'DLH902', registration: 'D-AINZ', airlineIcao: 'DLH', airlineName: 'Lufthansa', category: 'commercial', aircraftTypeCode: 'A20N', aircraftModel: 'Airbus A320-271N', airframeAgeYears: 4.9, originIcao: 'EDDF', destinationIcao: 'EGLL', cruiseAltFt: 32000, cruiseTasKts: 438, initialProgress: 0.74, squawk: '1000', waypoints: ['SOBRA', 'BUB', 'KOK', 'LOGAN', 'BIG'] },
  { icao24: '39cf19', callsign: 'AFR1118', registration: 'F-HZUK', airlineIcao: 'AFR', airlineName: 'Air France', category: 'commercial', aircraftTypeCode: 'BCS3', aircraftModel: 'Airbus A220-300', airframeAgeYears: 3.6, originIcao: 'LFPG', destinationIcao: 'LEMD', cruiseAltFt: 35000, cruiseTasKts: 446, initialProgress: 0.48, squawk: '1000', waypoints: ['EPL', 'LMG', 'SSN', 'BAN', 'RBO'] },

  // Middle East & Asia-Pacific
  { icao24: '896501', callsign: 'UAE215', registration: 'A6-EEW', airlineIcao: 'UAE', airlineName: 'Emirates', category: 'commercial', aircraftTypeCode: 'A388', aircraftModel: 'Airbus A380-861', airframeAgeYears: 12.1, originIcao: 'OMDB', destinationIcao: 'KLAX', cruiseAltFt: 38000, cruiseTasKts: 495, initialProgress: 0.24, squawk: '3314', waypoints: ['MIADA', 'IST', '72N020E', 'YEG', 'SADDE'] },
  { icao24: '896502', callsign: 'UAE354', registration: 'A6-EPQ', airlineIcao: 'UAE', airlineName: 'Emirates', category: 'commercial', aircraftTypeCode: 'B77W', aircraftModel: 'Boeing 777-31HER', airframeAgeYears: 10.4, originIcao: 'OMDB', destinationIcao: 'WSSS', cruiseAltFt: 37000, cruiseTasKts: 488, initialProgress: 0.58, squawk: '2140', waypoints: ['DATEN', 'BOM', 'VOBL', 'VPG', 'SIN'] },
  { icao24: '06a310', callsign: 'QTR818', registration: 'A7-BEO', airlineIcao: 'QTR', airlineName: 'Qatar Airways', category: 'commercial', aircraftTypeCode: 'B77W', aircraftModel: 'Boeing 777-3DZER', airframeAgeYears: 8.7, originIcao: 'OTHH', destinationIcao: 'VHHH', cruiseAltFt: 37000, cruiseTasKts: 490, initialProgress: 0.42, squawk: '4231', waypoints: ['ALVEN', 'KHI', 'CCU', 'KUN', 'SIERA'] },
  { icao24: '76ce22', callsign: 'SIA322', registration: '9V-SMW', airlineIcao: 'SIA', airlineName: 'Singapore Airlines', category: 'commercial', aircraftTypeCode: 'A359', aircraftModel: 'Airbus A350-941', airframeAgeYears: 7.1, originIcao: 'WSSS', destinationIcao: 'EGLL', cruiseAltFt: 38000, cruiseTasKts: 490, initialProgress: 0.33, squawk: '5412', waypoints: ['VPK', 'DEL', 'BAK', 'PRG', 'LOGAN'] },
  { icao24: '76ce23', callsign: 'SIA634', registration: '9V-SCO', airlineIcao: 'SIA', airlineName: 'Singapore Airlines', category: 'commercial', aircraftTypeCode: 'B78X', aircraftModel: 'Boeing 787-10 Dreamliner', airframeAgeYears: 6.0, originIcao: 'WSSS', destinationIcao: 'RJTT', cruiseAltFt: 39000, cruiseTasKts: 486, initialProgress: 0.64, squawk: '1752', waypoints: ['TOMAN', 'SGN', 'TPE', 'KAG', 'SPENS'] },
  { icao24: '86e940', callsign: 'ANA211', registration: 'JA794A', airlineIcao: 'ANA', airlineName: 'All Nippon Airways', category: 'commercial', aircraftTypeCode: 'B77W', aircraftModel: 'Boeing 777-381ER', airframeAgeYears: 11.3, originIcao: 'RJTT', destinationIcao: 'EGLL', cruiseAltFt: 36000, cruiseTasKts: 492, initialProgress: 0.19, squawk: '2631', waypoints: ['SYE', 'ANC', '78N110W', 'KEF', 'BNN'] },
  { icao24: '780c11', callsign: 'CPA880', registration: 'B-KQK', airlineIcao: 'CPA', airlineName: 'Cathay Pacific', category: 'commercial', aircraftTypeCode: 'B77W', aircraftModel: 'Boeing 777-367ER', airframeAgeYears: 12.8, originIcao: 'VHHH', destinationIcao: 'KLAX', cruiseAltFt: 37000, cruiseTasKts: 491, initialProgress: 0.47, squawk: '3514', waypoints: ['ELATO', 'GTC', '44N170E', '39N140W', 'SADDE'] },
  { icao24: '780c12', callsign: 'CPA251', registration: 'B-LXD', airlineIcao: 'CPA', airlineName: 'Cathay Pacific', category: 'commercial', aircraftTypeCode: 'A35K', aircraftModel: 'Airbus A350-1041', airframeAgeYears: 8.1, originIcao: 'VHHH', destinationIcao: 'EGLL', cruiseAltFt: 38000, cruiseTasKts: 490, initialProgress: 0.53, squawk: '4176', waypoints: ['BEKOL', 'URC', 'BAK', 'WAW', 'LOGAN'] },
  { icao24: '71bf01', callsign: 'KAL017', registration: 'HL7638', airlineIcao: 'KAL', airlineName: 'Korean Air', category: 'commercial', aircraftTypeCode: 'B748', aircraftModel: 'Boeing 747-8B5', airframeAgeYears: 9.8, originIcao: 'RKSI', destinationIcao: 'KLAX', cruiseAltFt: 37000, cruiseTasKts: 496, initialProgress: 0.28, squawk: '2344', waypoints: ['KPO', 'CVC', '43N170E', '38N140W', 'ANJLL'] },
  { icao24: '71bf02', callsign: 'KAL901', registration: 'HL8081', airlineIcao: 'KAL', airlineName: 'Korean Air', category: 'commercial', aircraftTypeCode: 'B77W', aircraftModel: 'Boeing 777-3B5ER', airframeAgeYears: 9.4, originIcao: 'RKSI', destinationIcao: 'LFPG', cruiseAltFt: 36000, cruiseTasKts: 488, initialProgress: 0.61, squawk: '5021', waypoints: ['BOPTA', 'PEK', 'ALA', 'WAW', 'OKIPA'] },
  { icao24: '7c7eb5', callsign: 'QFA011', registration: 'VH-OQG', airlineIcao: 'QFA', airlineName: 'Qantas', category: 'commercial', aircraftTypeCode: 'A388', aircraftModel: 'Airbus A380-842', airframeAgeYears: 16.2, originIcao: 'YSSY', destinationIcao: 'KLAX', cruiseAltFt: 37000, cruiseTasKts: 494, initialProgress: 0.37, squawk: '3412', waypoints: ['MARLN', 'NN', 'NAN', 'HNL', 'SADDE'] },
  { icao24: 'e48c01', callsign: 'TAM8084', registration: 'PT-MUG', airlineIcao: 'TAM', airlineName: 'LATAM Brasil', category: 'commercial', aircraftTypeCode: 'B77W', aircraftModel: 'Boeing 777-32WER', airframeAgeYears: 14.3, originIcao: 'SBGR', destinationIcao: 'EGLL', cruiseAltFt: 36000, cruiseTasKts: 490, initialProgress: 0.46, squawk: '2514', waypoints: ['CNF', 'REC', 'SID', 'LIS', 'OCK'] },

  // Military & Government Operations
  { icao24: 'ae2fb1', callsign: 'SAM914', registration: '98-0001', airlineIcao: 'SAM', airlineName: 'USAF 89th Airlift Wing', category: 'military', aircraftTypeCode: 'B752', aircraftModel: 'Boeing C-32A (757-2G4)', airframeAgeYears: 27.9, originIcao: 'KADW', destinationIcao: 'LSZH', cruiseAltFt: 39000, cruiseTasKts: 468, initialProgress: 0.36, squawk: '4401', waypoints: ['SWANN', 'ACK', '49N040W', 'LGL', 'WIL'] },
  { icao24: 'ae2fb2', callsign: 'RCH822', registration: '05-5146', airlineIcao: 'RCH', airlineName: 'USAF Air Mobility Command', category: 'military', aircraftTypeCode: 'C17', aircraftModel: 'Boeing C-17A Globemaster III', airframeAgeYears: 20.6, originIcao: 'ETAR', destinationIcao: 'OTHH', cruiseAltFt: 34000, cruiseTasKts: 444, initialProgress: 0.52, squawk: '4418', waypoints: ['SUL', 'SPL', 'ATH', 'CAI', 'DOH'] },
  { icao24: 'ae2fb3', callsign: 'GOLD71', registration: '62-3540', airlineIcao: 'USAF', airlineName: 'US Air Force Tanker', category: 'military', aircraftTypeCode: 'K35R', aircraftModel: 'Boeing KC-135R Stratotanker', airframeAgeYears: 62.4, originIcao: 'KSEA', destinationIcao: 'PANC', cruiseAltFt: 32000, cruiseTasKts: 440, initialProgress: 0.44, squawk: '4433', waypoints: ['PAE', 'YZP', 'SIT', 'YAK', 'TED'] },
  { icao24: '3f5101', callsign: 'GAF612', registration: '10+03', airlineIcao: 'GAF', airlineName: 'German Air Force (Luftwaffe)', category: 'military', aircraftTypeCode: 'A359', aircraftModel: 'Airbus A350-941 ACJ', airframeAgeYears: 4.1, originIcao: 'EDDF', destinationIcao: 'KADW', cruiseAltFt: 40000, cruiseTasKts: 486, initialProgress: 0.55, squawk: '4450', waypoints: ['BIBTI', '54N020W', '52N040W', 'YHZ', 'SWANN'] },

  // General Aviation & Business Aviation
  { icao24: 'a88e11', callsign: 'VJT742', registration: '9H-VIJ', airlineIcao: 'VJT', airlineName: 'VistaJet', category: 'ga', aircraftTypeCode: 'GL7T', aircraftModel: 'Bombardier Global 7500', airframeAgeYears: 4.2, originIcao: 'LSZH', destinationIcao: 'KTEB', cruiseAltFt: 45000, cruiseTasKts: 506, initialProgress: 0.47, squawk: '1324', waypoints: ['BASGO', '54N020W', '52N040W', 'BGR', 'TETER'] },
  { icao24: 'a88e12', callsign: 'LXJ522', registration: 'N522FX', airlineIcao: 'LXJ', airlineName: 'Flexjet', category: 'ga', aircraftTypeCode: 'CL35', aircraftModel: 'Bombardier Challenger 350', airframeAgeYears: 6.1, originIcao: 'KMIA', destinationIcao: 'KTEB', cruiseAltFt: 43000, cruiseTasKts: 458, initialProgress: 0.34, squawk: '2104', waypoints: ['HEDLY', 'CHS', 'ORF', 'SIE', 'TEB'] },
  { icao24: 'a88e13', callsign: 'N800PC', registration: 'N800PC', airlineIcao: 'PVT', airlineName: 'Private Owner', category: 'ga', aircraftTypeCode: 'PC12', aircraftModel: 'Pilatus PC-12 NGX', airframeAgeYears: 3.2, originIcao: 'KVNY', destinationIcao: 'KSFO', cruiseAltFt: 26000, cruiseTasKts: 278, initialProgress: 0.56, squawk: '1200', waypoints: ['FIM', 'AVE', 'BSR', 'MENLO', 'SFO'] },
  { icao24: 'a88e14', callsign: 'EJA418', registration: 'N418QS', airlineIcao: 'EJA', airlineName: 'NetJets Aviation', category: 'ga', aircraftTypeCode: 'E55P', aircraftModel: 'Embraer Phenom 300E', airframeAgeYears: 4.8, originIcao: 'KORD', destinationIcao: 'KTEB', cruiseAltFt: 41000, cruiseTasKts: 446, initialProgress: 0.72, squawk: '3410', waypoints: ['ELX', 'BUF', 'LVZ', 'STW', 'TEB'] },
  { icao24: 'a88e15', callsign: 'VJT904', registration: '9H-VJZ', airlineIcao: 'VJT', airlineName: 'VistaJet', category: 'ga', aircraftTypeCode: 'GL7T', aircraftModel: 'Bombardier Global 7500', airframeAgeYears: 3.5, originIcao: 'OMDB', destinationIcao: 'LSZH', cruiseAltFt: 45000, cruiseTasKts: 504, initialProgress: 0.62, squawk: '2471', waypoints: ['DARAX', 'IST', 'ZAG', 'MCT', 'ZRH'] },
  { icao24: 'a88e16', callsign: 'N912SR', registration: 'N912SR', airlineIcao: 'PVT', airlineName: 'Private Owner', category: 'ga', aircraftTypeCode: 'SR22', aircraftModel: 'Cirrus SR22T G6', airframeAgeYears: 4.5, originIcao: 'KATL', destinationIcao: 'KMEM', cruiseAltFt: 11000, cruiseTasKts: 184, initialProgress: 0.48, squawk: '1200', waypoints: ['RMG', 'HSV', 'MSL', 'MEM'] },
];

// Runtime mutable simulation state (smooth physics across polls)
interface SimRuntimeFlight {
  seed: SimFlightSeed;
  progress: number;
  totalDistanceNm: number;
  squawkOverride?: string;
  lastUpdateMs: number;
  departureTimeMs: number;
  durationMs: number;
  prevHeadingDeg: number;
  trail: FlightTrackPoint[];
}

const simFlights = new Map<string, SimRuntimeFlight>();
let initializedAtMs = 0;

function computeAltitudeForProgress(
  progress: number,
  cruiseAltFt: number,
  originElevFt: number,
  destElevFt: number
): { altFt: number; vRateFpm: number; phase: FlightPhase } {
  const climbEnd = 0.12;
  const descentStart = 0.85;
  const approachStart = 0.95;

  if (progress < 0.01) {
    return { altFt: originElevFt, vRateFpm: 0, phase: 'GROUND' };
  }
  if (progress < climbEnd) {
    const u = progress / climbEnd;
    // Smooth ease-out climb curve
    const eased = 1 - Math.pow(1 - u, 1.8);
    const altFt = Math.round(originElevFt + eased * (cruiseAltFt - originElevFt));
    const vRateFpm = Math.round(2400 * (1 - 0.55 * u));
    return { altFt, vRateFpm, phase: 'CLIMB' };
  }
  if (progress < descentStart) {
    // Subtle step climb / cruise micro-undulation
    const step = progress > 0.55 ? 2000 : 0;
    const altFt = Math.round(cruiseAltFt + step);
    const vRateFpm = Math.round(Math.sin(progress * 45) * 45);
    return { altFt, vRateFpm, phase: 'CRUISE' };
  }
  if (progress < approachStart) {
    const u = (progress - descentStart) / (approachStart - descentStart);
    const altFt = Math.round(
      cruiseAltFt + 2000 - u * (cruiseAltFt + 2000 - (destElevFt + 3500))
    );
    const vRateFpm = Math.round(-1850 - 350 * Math.sin(u * Math.PI));
    return { altFt, vRateFpm, phase: 'DESCENT' };
  }
  const u = Math.min(1, (progress - approachStart) / (1 - approachStart));
  const altFt = Math.max(
    destElevFt,
    Math.round(destElevFt + 3500 * (1 - u))
  );
  return { altFt, vRateFpm: -750, phase: 'APPROACH' };
}

function sampleWind(lat: number, altitudeFt: number): { dirDeg: number; speedKts: number } {
  const jetFactor = Math.exp(-Math.pow((Math.abs(lat) - 44) / 16, 2));
  const altFactor = Math.min(1, Math.max(0.15, altitudeFt / 36000));
  const speedKts = Math.round(18 + jetFactor * 96 * altFactor);
  const dirDeg = Math.round((265 + Math.sin(lat * 0.15) * 28 + 360) % 360);
  return { dirDeg, speedKts };
}

function computeFlightSnapshot(
  seed: SimFlightSeed,
  progress: number,
  timestampMs: number,
  totalDistanceNm: number
): FlightTrackPoint {
  const orig = AIRPORT_BY_ICAO[seed.originIcao];
  const dest = AIRPORT_BY_ICAO[seed.destinationIcao];
  const pos = interpolateGreatCircle(orig.lat, orig.lon, dest.lat, dest.lon, progress);
  const nextPos = interpolateGreatCircle(
    orig.lat,
    orig.lon,
    dest.lat,
    dest.lon,
    Math.min(0.999, progress + 0.004)
  );
  const headingDeg = computeBearingDeg(pos.lat, pos.lon, nextPos.lat, nextPos.lon);
  const { altFt, vRateFpm } = computeAltitudeForProgress(
    progress,
    seed.cruiseAltFt,
    orig.elevationFt,
    dest.elevationFt
  );

  // Airspeed profile based on phase
  const speedScale =
    progress < 0.08
      ? 0.55 + (progress / 0.08) * 0.45
      : progress > 0.9
      ? 0.45 + ((1 - progress) / 0.1) * 0.55
      : 1;
  const tasKts = Math.round(seed.cruiseTasKts * speedScale);
  const wind = sampleWind(pos.lat, altFt);
  // Headwind/tailwind component along track
  const windToRad = ((wind.dirDeg + 180) % 360) * (Math.PI / 180);
  const trackRad = headingDeg * (Math.PI / 180);
  const tailwindKts = wind.speedKts * Math.cos(windToRad - trackRad);
  const groundSpeedKts = Math.max(120, Math.round(tasKts + tailwindKts));
  const oat = isaTempCelsius(altFt);
  const mach = computeMach(tasKts, oat);

  // Keep totalDistanceNm referenced to avoid unused param warnings
  void totalDistanceNm;

  return {
    timestamp: timestampMs,
    lat: pos.lat,
    lon: pos.lon,
    altitudeFt: altFt,
    groundSpeedKts,
    trueAirspeedKts: tasKts,
    verticalRateFpm: vRateFpm,
    headingDeg,
    mach,
  };
}

function ensureInitialized(): void {
  if (simFlights.size > 0) return;
  const now = Date.now();
  initializedAtMs = now;

  for (const seed of SIM_SEEDS) {
    const orig = AIRPORT_BY_ICAO[seed.originIcao];
    const dest = AIRPORT_BY_ICAO[seed.destinationIcao];
    if (!orig || !dest) continue;

    const totalDistanceNm = haversineDistanceNm(orig.lat, orig.lon, dest.lat, dest.lon);
    const avgGs = Math.max(180, seed.cruiseTasKts * 0.94);
    const durationMs = (totalDistanceNm / avgGs) * 3600 * 1000;
    const departureTimeMs = now - seed.initialProgress * durationMs;

    // Pre-generate 48 historical trail points from departure up to current progress
    const trailSteps = 48;
    const trail: FlightTrackPoint[] = [];
    for (let i = 0; i <= trailSteps; i++) {
      const frac = (i / trailSteps) * seed.initialProgress;
      const pointTime = departureTimeMs + frac * durationMs;
      trail.push(computeFlightSnapshot(seed, frac, pointTime, totalDistanceNm));
    }

    const lastPt = trail[trail.length - 1];
    simFlights.set(seed.icao24, {
      seed,
      progress: seed.initialProgress,
      totalDistanceNm,
      lastUpdateMs: now,
      departureTimeMs,
      durationMs,
      prevHeadingDeg: lastPt.headingDeg,
      trail,
    });
  }
}

/** Allows the UI Alerting Engine / Settings to inject or clear a simulated emergency squawk. */
export function setSimulatedSquawk(icao24: string, squawk: string | undefined): void {
  ensureInitialized();
  const entry = simFlights.get(icao24.toLowerCase());
  if (entry) {
    entry.squawkOverride = squawk;
  }
}

export function getSimFlightIds(): string[] {
  ensureInitialized();
  return Array.from(simFlights.keys());
}

export const simulatorFlightProvider: FlightDataProvider = {
  id: 'simulator',
  name: 'Built-in Live Simulator',
  description:
    'Physics-driven global ADS-B traffic engine with great-circle trajectories, wind vectors, and full historical trails.',
  isConfigured: () => true,

  async fetchStates(_config: ProviderConfigState): Promise<AircraftState[]> {
    ensureInitialized();
    const now = Date.now();
    // Use slight 4x time acceleration so live aircraft visibly glide across the map while staying realistic
    const SIM_SPEED_MULTIPLIER = 4;

    const results: AircraftState[] = [];

    for (const flight of simFlights.values()) {
      const { seed } = flight;
      const orig = AIRPORT_BY_ICAO[seed.originIcao];
      const dest = AIRPORT_BY_ICAO[seed.destinationIcao];
      if (!orig || !dest) continue;

      const dtMs = Math.max(0, now - flight.lastUpdateMs);
      if (dtMs > 0) {
        const deltaProgress = (dtMs * SIM_SPEED_MULTIPLIER) / flight.durationMs;
        flight.progress += deltaProgress;
        if (flight.progress >= 0.985) {
          // Reset aircraft onto fresh leg to keep global traffic dense
          flight.progress = 0.03;
          flight.departureTimeMs = now - 0.03 * flight.durationMs;
          flight.trail = [
            computeFlightSnapshot(seed, 0.0, flight.departureTimeMs, flight.totalDistanceNm),
            computeFlightSnapshot(seed, 0.03, now, flight.totalDistanceNm),
          ];
        }
        flight.lastUpdateMs = now;
      }

      const snap = computeFlightSnapshot(
        seed,
        flight.progress,
        now,
        flight.totalDistanceNm
      );

      // Append trail point every ~8s so Recharts telemetry charts update continuously
      const lastTrailPt = flight.trail[flight.trail.length - 1];
      if (!lastTrailPt || now - lastTrailPt.timestamp >= 4000) {
        flight.trail.push(snap);
        if (flight.trail.length > 90) {
          flight.trail.shift();
        }
      } else {
        flight.trail[flight.trail.length - 1] = snap;
      }

      const { phase } = computeAltitudeForProgress(
        flight.progress,
        seed.cruiseAltFt,
        orig.elevationFt,
        dest.elevationFt
      );

      const wind = sampleWind(snap.lat, snap.altitudeFt);
      // Wind crab angle for Heading vs Track realism
      const windToRad = ((wind.dirDeg + 180) % 360) * (Math.PI / 180);
      const trackRad = snap.headingDeg * (Math.PI / 180);
      const crosswindKts = wind.speedKts * Math.sin(windToRad - trackRad);
      const driftAngleDeg = Math.max(
        -12,
        Math.min(12, Math.asin(Math.max(-0.5, Math.min(0.5, crosswindKts / Math.max(150, snap.trueAirspeedKts)))) * (180 / Math.PI))
      );
      const trueHeadingDeg = (snap.headingDeg - driftAngleDeg + 360) % 360;

      // Derive cockpit pitch & roll
      const basePitch =
        snap.verticalRateFpm > 200
          ? Math.min(12.5, 2.5 + snap.verticalRateFpm / 280)
          : snap.verticalRateFpm < -200
          ? Math.max(-5.5, 1.0 + snap.verticalRateFpm / 450)
          : 2.2 + Math.sin((now - initializedAtMs) / 3500 + flight.totalDistanceNm) * 0.45;

      let headingDelta = snap.headingDeg - flight.prevHeadingDeg;
      if (headingDelta > 180) headingDelta -= 360;
      if (headingDelta < -180) headingDelta += 360;
      const rollDeg = Math.max(
        -22,
        Math.min(
          22,
          headingDelta * 8 +
            Math.sin((now - initializedAtMs) / 5200 + seed.cruiseAltFt) * 1.1
        )
      );
      flight.prevHeadingDeg = snap.headingDeg;

      const squawk = flight.squawkOverride ?? seed.squawk;
      const isEmerg = squawk === '7500' || squawk === '7600' || squawk === '7700';

      const distanceFlownNm = Math.round(flight.totalDistanceNm * flight.progress);
      const distanceRemainingNm = Math.max(
        0,
        Math.round(flight.totalDistanceNm - distanceFlownNm)
      );

      const etaMs =
        now + (distanceRemainingNm / Math.max(160, snap.groundSpeedKts)) * 3600 * 1000;
      const scheduledArrUtc = flight.departureTimeMs + flight.durationMs;

      const wpIndex = Math.min(
        seed.waypoints.length - 1,
        Math.floor(flight.progress * seed.waypoints.length)
      );
      const nextWpFraction = (wpIndex + 1) / seed.waypoints.length;
      const nextWaypointDistNm = Math.max(
        8,
        Math.round(Math.max(0, nextWpFraction - flight.progress) * flight.totalDistanceNm)
      );

      const oat = isaTempCelsius(snap.altitudeFt);
      const ias = tasToIas(snap.trueAirspeedKts, snap.altitudeFt);
      const fleetMeta = AIRFRAME_BY_ICAO24[seed.icao24.toLowerCase()];

      const selectedAltitudeFt =
        phase === 'CLIMB'
          ? seed.cruiseAltFt
          : phase === 'DESCENT'
          ? 10000
          : phase === 'APPROACH'
          ? 3000
          : Math.round(snap.altitudeFt / 1000) * 1000;

      results.push({
        icao24: seed.icao24,
        callsign: seed.callsign,
        registration: fleetMeta?.registration ?? seed.registration,
        airlineIcao: seed.airlineIcao,
        airlineName: seed.airlineName,
        category: seed.category,
        aircraftTypeCode: seed.aircraftTypeCode,
        aircraftModel: fleetMeta?.aircraftModel ?? seed.aircraftModel,
        airframeAgeYears: fleetMeta?.ageYears ?? seed.airframeAgeYears,
        originIcao: orig.icao,
        originIata: orig.iata,
        destinationIcao: dest.icao,
        destinationIata: dest.iata,
        lat: snap.lat,
        lon: snap.lon,
        altitudeFt: snap.altitudeFt,
        geoAltitudeFt: snap.altitudeFt + 320,
        groundSpeedKts: snap.groundSpeedKts,
        trueAirspeedKts: snap.trueAirspeedKts,
        indicatedAirspeedKts: ias,
        mach: snap.mach,
        headingDeg: Math.round(trueHeadingDeg * 10) / 10,
        trackDeg: Math.round(snap.headingDeg * 10) / 10,
        verticalRateFpm: snap.verticalRateFpm,
        pitchDeg: Math.round(basePitch * 10) / 10,
        rollDeg: Math.round(rollDeg * 10) / 10,
        windDirDeg: wind.dirDeg,
        windSpeedKts: wind.speedKts,
        oatCelsius: oat,
        squawk,
        onGround: phase === 'GROUND',
        phase: isEmerg ? 'EMERGENCY' : phase,
        progress: flight.progress,
        distanceFlownNm,
        distanceRemainingNm,
        totalDistanceNm: Math.round(flight.totalDistanceNm),
        schedule: {
          scheduledDepUtc: flight.departureTimeMs - 4 * 60 * 1000,
          estimatedDepUtc: flight.departureTimeMs,
          scheduledArrUtc,
          estimatedArrUtc: etaMs,
        },
        lastContact: now,
        source: 'SIM',
        selectedAltitudeFt,
        nextWaypoint: seed.waypoints[wpIndex] ?? dest.icao,
        nextWaypointDistNm,
        trail: [...flight.trail],
      });
    }

    return results;
  },
};
