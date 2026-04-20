import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getAllRecordsAPI,
  getDoctorRecordsAPI,
  getPatientRecordsAPI,
  PatientRecord as ApiPatientRecord
} from '../services/api';

export interface PatientRecord {
  id: string;
  doctorId: string;
  timestamp: string;
  glucose: number;
  bloodPressure: number;
  bmi: number;
  risk: string;
  confidence: number;
  matchedDrugs: string[];
  disease: string;
  notes?: string;
  status?: string;
  followupDate?: string;
  lastUpdated?: string;
}

export const usePatientData = () => {
  const { user, isAdmin } = useAuth();
  const [history, setHistory] = useState<PatientRecord[]>([]);

  useEffect(() => {
    loadData();
  }, [user]);

  const mapApiRecordToHistory = (record: ApiPatientRecord): PatientRecord => {
    const prediction = record.updated_prediction_result || record.prediction_result;
    return {
      id: record.patient_id,
      doctorId: record.doctor_id,
      timestamp: record.last_updated || record.timestamp,
      glucose: 0,
      bloodPressure: 0,
      bmi: 0,
      risk: prediction?.risk || 'Low',
      confidence: prediction?.confidence || 0,
      matchedDrugs: [],
      disease: prediction?.disease || 'unknown',
      notes: record.notes,
      status: record.status,
      followupDate: record.followup_date,
      lastUpdated: record.last_updated
    };
  };

  const loadData = async () => {
    if (!user) {
      setHistory([]);
      return;
    }

    try {
      const response = isAdmin
        ? await getAllRecordsAPI(1, 200)
        : user.role === 'doctor'
        ? await getDoctorRecordsAPI(user.id)
        : await getPatientRecordsAPI(user.id);

      if (response?.success) {
        setHistory(response.records.map(mapApiRecordToHistory));
        return;
      }
    } catch (error) {
      console.error('Failed to fetch history from backend:', error);
    }

    // Fallback for legacy local demo records
    const rawData = localStorage.getItem('carepredict_history');
    if (!rawData) {
      setHistory([]);
      return;
    }
    const allRecords: PatientRecord[] = JSON.parse(rawData);
    if (isAdmin) {
      setHistory(allRecords);
    } else {
      setHistory(allRecords.filter((r) => r.doctorId === user.id));
    }
  };

  const addRecord = (record: Omit<PatientRecord, 'id' | 'doctorId' | 'timestamp'>) => {
    if (!user) return;
    
    const newRecord: PatientRecord = {
      ...record,
      id: `pat_${Math.random().toString(36).substr(2, 9)}`,
      doctorId: user.id,
      timestamp: new Date().toISOString(),
    };

    const rawData = localStorage.getItem('carepredict_history');
    const currentRecords: PatientRecord[] = rawData ? JSON.parse(rawData) : [];
    
    const updatedRecords = [newRecord, ...currentRecords];
    localStorage.setItem('carepredict_history', JSON.stringify(updatedRecords));
    
    loadData();
    return newRecord;
  };

  const clearHistory = () => {
    if (isAdmin) {
      localStorage.removeItem('carepredict_history');
      setHistory([]);
    }
  };

  return { history, addRecord, clearHistory };
};
