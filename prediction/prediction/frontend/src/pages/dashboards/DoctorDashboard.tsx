import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Loader2, Plus, FileText, AlertTriangle, ShieldCheck, Activity, User } from 'lucide-react';
import { getDoctorRecordsAPI, predictAPI, submitRecordAPI, PatientRecord } from '../../services/api';

interface PredictionFormData {
  patient_id: string;
  symptoms: string;
  features: number[];
}

const DoctorDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [records, setRecords] = useState<PatientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState<PredictionFormData>({
    patient_id: '',
    symptoms: '',
    features: [0, 0, 0, 0, 0, 0, 0, 0] // 8 features required
  });

  useEffect(() => {
    if (user?.id) {
      loadDoctorRecords();
    }
  }, [user]);

  const loadDoctorRecords = async () => {
    try {
      setLoading(true);
      const response = await getDoctorRecordsAPI(user!.id);
      if (response?.success) {
        setRecords(response.records);
      } else {
        setError(response?.error || 'Failed to load records');
      }
    } catch (err) {
      setError('Network error while loading records');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleContinueToDiagnosis = () => {
    if (!formData.patient_id.trim()) {
      setError('Please enter patient ID before continuing to diagnosis');
      return;
    }

    const symptomsArray = formData.symptoms.split(',').map(s => s.trim()).filter(Boolean);
    navigate('/diagnosis', {
      state: {
        patient_id: formData.patient_id,
        symptoms: symptomsArray,
        fromDoctor: true
      }
    });
  };

  const handleSubmitRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.patient_id.trim() || formData.features.some(f => f === 0)) {
      setError('Please fill in all required fields');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      const prediction = await predictAPI({
        features: formData.features,
        prescription: '',
        disease: 'diabetes'
      });

      if (!prediction) {
        throw new Error('Cannot reach backend API. Please ensure backend server is running.');
      }

      if ((prediction as any).error) {
        throw new Error((prediction as any).error || 'Prediction failed');
      }

      // Then submit the record
      const symptomsArray = formData.symptoms.split(',').map(s => s.trim()).filter(s => s);
      const recordData = {
        patient_id: formData.patient_id,
        symptoms: symptomsArray,
        prediction_result: {
          risk: prediction.risk,
          confidence: prediction.confidence,
          disease: prediction.disease,
          explanation: prediction.explanation || {}
        }
      };

      const submitResponse = await submitRecordAPI(recordData);

      if (submitResponse.success) {
        setSuccess('Patient record submitted successfully!');
        setFormData({
          patient_id: '',
          symptoms: '',
          features: [0, 0, 0, 0, 0, 0, 0, 0]
        });
        setShowForm(false);
        await loadDoctorRecords(); // Refresh records
        navigate('/diagnosis', {
          state: {
            patient_id: recordData.patient_id,
            symptoms: symptomsArray,
            fromDoctor: true
          }
        });
      } else {
        setError(submitResponse.error || 'Failed to submit record');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to submit record';
      setError(message);
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const getRiskIcon = (risk: string) => {
    switch (risk) {
      case 'High':
        return <AlertTriangle size={16} className="text-red-400" />;
      case 'Moderate':
        return <Activity size={16} className="text-yellow-400" />;
      case 'Low':
        return <ShieldCheck size={16} className="text-green-400" />;
      default:
        return <ShieldCheck size={16} className="text-gray-400" />;
    }
  };

  if (loading) return <div className="text-white p-8">Loading Doctor Dashboard...</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Clinical Dashboard - Dr. {user?.name}
          </h1>
          <p className="text-sm text-white/70 mt-1">Manage patient records and diagnoses</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded-lg hover:bg-cyan-500/30 transition-colors font-medium flex items-center gap-2"
        >
          <Plus size={16} />
          New Patient Record
        </button>
      </div>

      {/* Success/Error Messages */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {success && (
        <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
          <p className="text-green-400 text-sm">{success}</p>
        </div>
      )}

      {/* New Record Form */}
      {showForm && (
        <div className="bg-white/5 border border-white/10 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Submit New Patient Record</h2>
          <form onSubmit={handleSubmitRecord} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">Patient ID</label>
                <input
                  type="text"
                  value={formData.patient_id}
                  onChange={(e) => setFormData({...formData, patient_id: e.target.value})}
                  className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-cyan-500 transition-colors"
                  placeholder="Enter patient ID"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">Symptoms (comma-separated)</label>
                <input
                  type="text"
                  value={formData.symptoms}
                  onChange={(e) => setFormData({...formData, symptoms: e.target.value})}
                  className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-cyan-500 transition-colors"
                  placeholder="e.g. fever, cough, fatigue"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-white/70 mb-2">Clinical Features (8 values required)</label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {formData.features.map((feature, index) => (
                  <input
                    key={index}
                    type="number"
                    step="0.01"
                    value={feature}
                    onChange={(e) => {
                      const newFeatures = [...formData.features];
                      newFeatures[index] = parseFloat(e.target.value) || 0;
                      setFormData({...formData, features: newFeatures});
                    }}
                    className="bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-cyan-500 transition-colors text-sm"
                    placeholder={`Feature ${index + 1}`}
                    required
                  />
                ))}
              </div>
              <p className="text-xs text-white/50 mt-1">Enter 8 numerical clinical features for prediction</p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded-lg hover:bg-cyan-500/30 transition-colors font-medium flex items-center gap-2 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus size={16} />}
                {submitting ? 'Submitting...' : 'Submit Record'}
              </button>
              <button
                type="button"
                onClick={handleContinueToDiagnosis}
                className="px-6 py-3 bg-white/10 text-white border border-white/10 rounded-lg hover:bg-white/20 transition-colors"
              >
                Continue to Diagnosis
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-6 py-3 bg-white/5 text-white/70 border border-white/10 rounded-lg hover:bg-white/10 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Patient Records */}
      <div className="bg-white/5 border border-white/10 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <FileText size={18} />
          My Patient Records ({records.length})
        </h2>

        {records.length > 0 ? (
          <div className="space-y-4">
            {records.map((record) => (
              <div key={record.record_id} className="bg-white/5 border border-white/10 rounded-lg p-4">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-3">
                    <User size={16} className="text-white/50" />
                    <span className="text-white font-medium">Patient: {record.patient_id}</span>
                    <div className="flex items-center gap-2">
                      {getRiskIcon(record.prediction_result.risk)}
                      <span className={`font-semibold ${record.prediction_result.risk === 'High' ? 'text-red-400' :
                        record.prediction_result.risk === 'Moderate' ? 'text-yellow-400' : 'text-green-400'}`}>
                        {record.prediction_result.disease} - {record.prediction_result.risk} Risk
                      </span>
                    </div>
                  </div>
                  <span className="text-xs text-white/50">
                    {new Date(record.timestamp).toLocaleDateString()} at {new Date(record.timestamp).toLocaleTimeString()}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                  <div>
                    <p className="text-xs text-white/70 mb-1">Symptoms</p>
                    <div className="flex flex-wrap gap-1">
                      {record.symptoms.length > 0 ? record.symptoms.map((symptom, idx) => (
                        <span key={idx} className="px-2 py-1 bg-blue-500/10 text-blue-400 text-xs rounded-full border border-blue-500/20">
                          {symptom}
                        </span>
                      )) : (
                        <span className="text-white/50 text-xs">No symptoms recorded</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-white/70 mb-1">Prediction Details</p>
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-xs text-white/70">Confidence:</span>
                        <span className="text-xs text-white">{(record.prediction_result.confidence * 100).toFixed(1)}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-xs text-white/70">Disease:</span>
                        <span className="text-xs text-white capitalize">{record.prediction_result.disease}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {record.prediction_result.explanation && Object.keys(record.prediction_result.explanation).length > 0 && (
                  <div>
                    <p className="text-xs text-white/70 mb-1">Clinical Notes</p>
                    <p className="text-xs text-white/80">{Object.values(record.prediction_result.explanation).join('. ')}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <FileText size={48} className="text-white/20 mx-auto mb-4" />
            <p className="text-white/50 text-sm">No patient records found.</p>
            <p className="text-white/30 text-xs mt-1">Submit your first patient record using the form above.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DoctorDashboard;
