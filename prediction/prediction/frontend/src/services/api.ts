 /**
 * API Service - Healthcare Prediction System
 * Handles all communication with the backend Flask server
 */

const BASE_URL = 'http://127.0.0.1:5000/api';

/**
 * Get authentication headers for API requests
 */
const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  return headers;
};

/**
 * Make authenticated API request
 */
const authenticatedFetch = async (url: string, options: RequestInit = {}) => {
  const headers = {
    ...getAuthHeaders(),
    ...options.headers
  };

  return fetch(url, {
    ...options,
    headers
  });
};

/**
 * API Response Types
 */

export interface FeatureAnalysis {
  name: string;
  value: number;
  unit: string;
  normal_range: string;
  status: string;
}

export interface HealthReport {
  report_id: string;
  generated_at: string;
  summary: {
    disease_context: string;
    risk_level: string;
    confidence_score: number;
    overall_assessment: string;
  };
  feature_analysis: FeatureAnalysis[];
  risk_factors: Record<string, string>;
  drug_report: {
    prescribed: string;
    validated_drugs: string[];
    suggestions: string[];
    interactions_detected: string[];
    interaction_severity: string;
  };
  recommendations: string[];
  disclaimer: string;
}

export interface PredictionResponse {
  risk: 'High' | 'Moderate' | 'Low';
  confidence: number;
  disease: string;
  explanation: Record<string, string>;
  matched_drugs: string[];
  suggestions: string[];
  drug_interactions: string[];
  drug_details: Record<string, any>;
  report?: HealthReport;
  error?: string;
}

export interface PredictionRequest {
  features: number[];
  prescription: string;
  disease?: string;
}

export interface ImagePredictionResponse {
  classification: string;
  confidence: number;
  severity: string;
  description: string;
  recommended_action: string;
  differential_diagnosis: { label: string; confidence: number }[];
  disclaimer: string;
  error?: string;
}

export interface ModelInfo {
  available: boolean;
  disease_context?: string;
  models: {
    id: string;
    name: string;
    accuracy: number;
    is_best: boolean;
  }[];
  best_model?: string;
  ensemble_strategy?: string;
  disclaimer?: string;
  message?: string;
}

/**
 * Predict diabetes risk and get medication recommendations
 */
export const predictAPI = async (
  data: PredictionRequest
): Promise<PredictionResponse | null> => {
  try {
    const response = await authenticatedFetch(`${BASE_URL}/predict`, {
      method: 'POST',
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      console.error(`HTTP Error: ${response.status}`);
      return { 
        error: `Server returned status ${response.status}`,
        risk: 'Low',
        confidence: 0,
        disease: 'Unknown',
        matched_drugs: [],
        suggestions: [],
        drug_interactions: [],
        drug_details: {},
        explanation: {}
      };
    }

    const result: PredictionResponse = await response.json();
    return result;
  } catch (err) {
    console.error('API Error:', err);
    return null;
  }
};

/**
 * Upload a medical image for classification
 */
export const imagePredictAPI = async (
  file: File
): Promise<ImagePredictionResponse | null> => {
  try {
    const formData = new FormData();
    formData.append('image', file);

    const response = await fetch(`${BASE_URL}/image-predict`, {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        error: errData.error || `Server returned status ${response.status}`,
        classification: '',
        confidence: 0,
        severity: '',
        description: '',
        recommended_action: '',
        differential_diagnosis: [],
        disclaimer: ''
      };
    }

    return await response.json();
  } catch (err) {
    console.error('Image API Error:', err);
    return null;
  }
};

/**
 * Get model performance metadata for trust dashboard
 */
export const getModelInfoAPI = async (
  disease: string = 'diabetes'
): Promise<ModelInfo | null> => {
  try {
    const response = await fetch(`${BASE_URL}/model-info?disease=${disease}`);
    if (!response.ok) return null;
    return await response.json();
  } catch (err) {
    console.error('Model Info API Error:', err);
    return null;
  }
};

/**
 * Records API Types
 */
export interface PatientRecord {
  record_id: string;
  patient_id: string;
  doctor_id: string;
  doctor_name?: string;
  symptoms: string[];
  prediction_result: {
    risk: string;
    confidence: number;
    disease: string;
    explanation: Record<string, string>;
  };
  timestamp: string;
  created_by: string;
  role: string;
  notes?: string;
  status?: string;
  followup_date?: string;
  updated_prediction_result?: {
    risk: string;
    confidence: number;
    disease: string;
    explanation: Record<string, string>;
  };
  last_updated?: string;
  last_updated_by?: string;
}

export interface RecordsResponse {
  success: boolean;
  records: PatientRecord[];
  count: number;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
  doctor_stats?: any[];
  error?: string;
}

export interface SubmitRecordRequest {
  patient_id: string;
  symptoms: string[];
  prediction_result: {
    risk: string;
    confidence: number;
    disease: string;
    explanation: Record<string, string>;
  };
}

/**
 * Submit a new patient record (Doctor only)
 */
export const submitRecordAPI = async (
  data: SubmitRecordRequest
): Promise<{ success: boolean; record_id?: string; error?: string }> => {
  try {
    const response = await authenticatedFetch(`${BASE_URL}/records/submit`, {
      method: 'POST',
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return { success: false, error: errData.error || `Server returned status ${response.status}` };
    }

    return await response.json();
  } catch (err) {
    console.error('Submit Record API Error:', err);
    return { success: false, error: 'Network error' };
  }
};

/**
 * Get patient records (Patient can only access own records)
 */
export const getPatientRecordsAPI = async (
  patientId: string
): Promise<RecordsResponse | null> => {
  try {
    const response = await authenticatedFetch(`${BASE_URL}/records/patient/${patientId}`);

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return { success: false, records: [], count: 0, error: errData.error };
    }

    return await response.json();
  } catch (err) {
    console.error('Get Patient Records API Error:', err);
    return null;
  }
};

/**
 * Get doctor records (Doctor can only access own records)
 */
export const getDoctorRecordsAPI = async (
  doctorId: string
): Promise<RecordsResponse | null> => {
  try {
    const response = await authenticatedFetch(`${BASE_URL}/records/doctor/${doctorId}`);

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return { success: false, records: [], count: 0, error: errData.error };
    }

    return await response.json();
  } catch (err) {
    console.error('Get Doctor Records API Error:', err);
    return null;
  }
};

/**
 * Get all records (Admin only)
 */
export const getAllRecordsAPI = async (
  page: number = 1,
  limit: number = 50,
  filters: { patient_id?: string; doctor_id?: string; risk_level?: string } = {}
): Promise<RecordsResponse | null> => {
  try {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      ...filters
    });

    const response = await authenticatedFetch(`${BASE_URL}/records/all?${params}`);

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return { success: false, records: [], count: 0, error: errData.error };
    }

    return await response.json();
  } catch (err) {
    console.error('Get All Records API Error:', err);
    return null;
  }
};

/**
 * Get system statistics (Admin only)
 */
/**
 * NEW PATIENT API FUNCTIONS
 */
export interface PatientProfile {
  patient_id: string;
  name: string;
  age: number;
  gender: string;
  email: string;
  phone: string;
  history_summary: {
    total_records: number;
    recent_records: any[];
    risk_distribution: Record<string, number>;
  };
}

export const createPatientAPI = async (patientData: Omit<PatientProfile, 'patient_id' | 'history_summary'>): Promise<{success: boolean; patient_id?: string; error?: string}> => {
  try {
    const response = await authenticatedFetch(`${BASE_URL}/patients`, {
      method: 'POST',
      body: JSON.stringify(patientData)
    });
    return await response.json();
  } catch (err) {
    return { success: false, error: 'Network error' };
  }
};

export const getPatientProfileAPI = async (patientId: string): Promise<{success: boolean; patient?: PatientProfile; error?: string}> => {
  try {
    const response = await authenticatedFetch(`${BASE_URL}/patients/${patientId}`);
    return await response.json();
  } catch (err) {
    return { success: false, error: 'Network error' };
  }
};

export const updatePatientAPI = async (patientId: string, updates: Partial<PatientProfile>): Promise<{success: boolean; error?: string}> => {
  try {
    const response = await authenticatedFetch(`${BASE_URL}/patients/${patientId}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
    return await response.json();
  } catch (err) {
    return { success: false, error: 'Network error' };
  }
};

export const searchPatientsAPI = async (query: string): Promise<{success: boolean; patients: PatientProfile[]}> => {
  try {
    const response = await authenticatedFetch(`${BASE_URL}/patients/search?q=${encodeURIComponent(query)}`);
    return await response.json();
  } catch (err) {
    return { success: false, patients: [] };
  }
};

/**
 * NEW RECORD UPDATE API
 */
export const updateRecordAPI = async (recordId: string, updates: Partial<PatientRecord>): Promise<{success: boolean; error?: string}> => {
  try {
    const response = await authenticatedFetch(`${BASE_URL}/records/${recordId}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
    return await response.json();
  } catch (err) {
    return { success: false, error: 'Network error' };
  }
};

export const getSystemStatsAPI = async (): Promise<any> => {
  try {
    const response = await authenticatedFetch(`${BASE_URL}/records/stats`);

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return { success: false, error: errData.error };
    }

    return await response.json();
  } catch (err) {
    console.error('Get System Stats API Error:', err);
    return { success: false, error: 'Network error' };
  }
};

export default { 
  predictAPI, imagePredictAPI, getModelInfoAPI, 
  submitRecordAPI, getPatientRecordsAPI, getDoctorRecordsAPI, getAllRecordsAPI, getSystemStatsAPI,
  // NEW
  createPatientAPI, getPatientProfileAPI, updatePatientAPI, searchPatientsAPI, updateRecordAPI 
};
