import { ref, get } from 'firebase/database';
import { db } from '../config/firebase';
import type { Soldier } from '../types/soldier';

export const fetchSoldiersFromFirebase = async (): Promise<Soldier[]> => {
  try {
    // Reference to the soldiers data path in Realtime Database
    const dbRef = ref(db, 'data/history');
    const snapshot = await get(dbRef);
    
    if (!snapshot.exists()) {
      console.warn('No data found at /data/history path');
      return [];
    }

    const data = snapshot.val();
    const soldiers: Soldier[] = [];

    // Handle different data structures
    if (Array.isArray(data)) {
      // If data is an array
      data.forEach((item: any, index: number) => {
        if (item) {
          soldiers.push(transformSoldierData(item, String(index)));
        }
      });
    } else if (typeof data === 'object') {
      // If data is an object with keys
      Object.entries(data).forEach(([key, value]: [string, any]) => {
        if (value) {
          soldiers.push(transformSoldierData(value, key));
        }
      });
    }

    return soldiers;
  } catch (error) {
    console.error('Error fetching soldiers from Firebase Realtime Database:', error);
    return [];
  }
};

export const fetchSoldierById = async (id: string): Promise<Soldier | null> => {
  try {
    const dbRef = ref(db, `data/history/${id}`);
    const snapshot = await get(dbRef);
    
    if (!snapshot.exists()) {
      console.warn(`No soldier found with ID: ${id}`);
      return null;
    }

    return transformSoldierData(snapshot.val(), id);
  } catch (error) {
    console.error('Error fetching soldier from Firebase Realtime Database:', error);
    return null;
  }
};

// Helper function to transform Realtime Database data to Soldier type
const transformSoldierData = (data: any, id: string): Soldier => {
  return {
    id: data.id || id,
    name: data.name || 'Unknown Soldier',
    rank: data.rank || 'PVT',
    unit: data.unit || 'Unknown Unit',
    status: data.status || 'healthy',
    dataState: data.dataState === 'stale' || data.dataState === 'invalid' ? data.dataState : 'online',
    vitalSigns: {
      heartRate: data.vitalSigns?.heartRate || data.heartRate || 70,
      bodyTemperature: data.vitalSigns?.bodyTemperature || data.bodyTemperature || 37.0,
      bloodOxygen: data.vitalSigns?.bloodOxygen || data.bloodOxygen || 98,
      bloodPressure: data.vitalSigns?.bloodPressure || data.bloodPressure || { systolic: 120, diastolic: 80 },
      respirationRate: data.vitalSigns?.respirationRate || data.respirationRate || 16,
      timestamp: data.vitalSigns?.timestamp 
        ? new Date(data.vitalSigns.timestamp) 
        : data.timestamp 
        ? new Date(data.timestamp)
        : new Date(),
    },
    sensorData: {
      ax: data.sensorData?.ax ?? Number.NaN,
      ay: data.sensorData?.ay ?? Number.NaN,
      az: data.sensorData?.az ?? Number.NaN,
      gxr: data.sensorData?.gxr ?? Number.NaN,
      gyr: data.sensorData?.gyr ?? Number.NaN,
      gzr: data.sensorData?.gzr ?? Number.NaN,
      lat: data.sensorData?.lat ?? data.location?.latitude ?? data.latitude ?? 0,
      lon: data.sensorData?.lon ?? data.location?.longitude ?? data.longitude ?? 0,
      alt: data.sensorData?.alt ?? data.location?.altitude ?? data.altitude ?? 0,
      heartRate: data.sensorData?.heartRate ?? data.vitalSigns?.heartRate ?? data.heartRate ?? 70,
      spo2: data.sensorData?.spo2 ?? data.vitalSigns?.bloodOxygen ?? data.bloodOxygen ?? 98,
      temp: data.sensorData?.temp ?? data.vitalSigns?.bodyTemperature ?? data.bodyTemperature ?? 37.0,
      panic: data.sensorData?.panic === true || data.sensorData?.panic === 1 || data.panic === true || data.panic === 1 ? 1 : 0,
      timestamp: data.sensorData?.timestamp
        ? new Date(data.sensorData.timestamp)
        : data.vitalSigns?.timestamp
        ? new Date(data.vitalSigns.timestamp)
        : data.timestamp
        ? new Date(data.timestamp)
        : new Date(),
      soldierID: data.sensorData?.soldierID || data.id || id,
    },
    equipment: Array.isArray(data.equipment) 
      ? data.equipment.map((item: any) => ({
          id: item.id || Math.random().toString(),
          name: item.name || 'Equipment',
          type: item.type || 'gear',
          status: item.status || 'ready',
          location: item.location || 'Unknown',
          lastChecked: item.lastChecked ? new Date(item.lastChecked) : new Date(),
        }))
      : [],
    location: {
      latitude: data.location?.latitude || data.latitude || 0,
      longitude: data.location?.longitude || data.longitude || 0,
      altitude: data.location?.altitude || data.altitude || 0,
    },
    missionTime: data.missionTime || 0,
    fatigueLevel: data.fatigueLevel || 0,
    hydrationLevel: data.hydrationLevel || 100,
    lastUpdate: data.lastUpdate 
      ? new Date(data.lastUpdate) 
      : new Date(),
  };
};
