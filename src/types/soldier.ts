export interface VitalSigns {
  heartRate: number;
  bodyTemperature: number;
  bloodOxygen: number;
  bloodPressure?: {
    systolic: number;
    diastolic: number;
  };
  respirationRate?: number;
  timestamp: Date;
}

export interface Equipment {
  id: string;
  name: string;
  type: 'weapon' | 'ammo' | 'gear' | 'medical' | 'communication';
  status: 'ready' | 'damaged' | 'missing';
  location: string;
  lastChecked: Date;
}

export interface SensorData {
  // IMU/Accelerometer
  ax: number;
  ay: number;
  az: number;

  // Gyroscope
  gxr: number;
  gyr: number;
  gzr: number;

  // Location
  lat: number;
  lon: number;
  alt: number;

  // Vital Signs
  heartRate: number;
  spo2: number; // blood oxygen
  temp: number; // body temperature

  // Status
  panic: number; // 0 or 1
  timestamp: Date;
  soldierID?: string;
}

export interface PersonnelProfile {
  name?: string;
  age?: number;
  rank?: string;
  unit?: string;
  specialty?: string;
  assignment?: string;
}

export interface Soldier {
  id: string;
  name: string;
  rank: string;
  unit: string;
  profile?: PersonnelProfile;
  status: 'healthy' | 'warning' | 'critical' | 'inactive';
  dataState: 'online' | 'stale' | 'invalid';
  vitalSigns: VitalSigns;
  sensorData: SensorData; // Raw sensor data
  equipment: Equipment[];
  location: {
    latitude: number;
    longitude: number;
    altitude: number;
  };
  missionTime: number;
  fatigueLevel: number;
  hydrationLevel: number;
  lastUpdate: Date;
}

export interface SoldierMetrics {
  totalActiveSoldiers: number;
  healthySoldiers: number;
  warningCount: number;
  criticalCount: number;
  averageHeartRate: number;
  averageTemperature: number;
  equipmentReadyRate: number;
}