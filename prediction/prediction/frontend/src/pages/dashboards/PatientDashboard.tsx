import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import AudioRecorder from '../../components/ui/AudioRecorder';
import FileUpload from '../../components/ui/FileUpload';
import { FileText, AlertTriangle, ShieldCheck, Activity } from 'lucide-react';
import { getPatientRecordsAPI, PatientRecord } from '../../services/api';

const PatientDashboard: React.FC = () => {
  const { user } = useAuth();
  const [records, setRecords] = useState<PatientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.id) {
      loadPatientRecords();
    }
  }, [user]);

  const loadPatientRecords = async () => {
    try {
      setLoading(true);
      const response = await getPatientRecordsAPI(user!.id);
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

  const handleAudio = async (blob: Blob) => {
    const formData = new FormData();
    formData.append('audio', blob, 'recording.wav');
    formData.append('patient_id', user?.id || 'guest');

    // Call multi-modal endpoint
    try {
      const res = await fetch('http://localhost:5000/api/upload-audio', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      alert(`Transcription: ${data.transcription}\nProcessed! See history.`);
      loadPatientRecords(); // Refresh records
    } catch (e) {
      console.error(e);
      alert('Upload failed');
    }
  };

  const handleImage = async (file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('patient_id', user?.id || 'guest');

    try {
      const res = await fetch('http://localhost:5000/api/upload-prescription', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      alert(`Data Extracted. Detected Drugs: ${data?.extracted_data?.drugs?.join(', ')}`);
      loadPatientRecords(); // Refresh records
    } catch (e) {
      console.error(e);
      alert('Upload failed');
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

  if (loading) return <div className="text-white p-8">Loading Patient Dashboard...</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">
          Patient Portal - Welcome, {user?.name}
        </h1>
        <p className="text-sm text-white/70 mt-1">Manage your health records and input symptoms.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <AudioRecorder onAudioReady={handleAudio} />
        <FileUpload onFileSelect={handleImage} label="Upload Prescription (Image)" accept="image/*" />
      </div>

      {/* Medical History Section */}
      <div className="bg-white/5 border border-white/10 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <FileText size={18} />
          Medical History
        </h2>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 mb-4">
            <p className="text-red-400 text-sm">{error}</p>
          </div>
        )}

        {records.length > 0 ? (
          <div className="space-y-4">
            {records.map((record) => (
              <div key={record.record_id} className="bg-white/5 border border-white/10 rounded-lg p-4">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-2">
                    {getRiskIcon(record.prediction_result.risk)}
                    <span className={`font-semibold ${record.prediction_result.risk === 'High' ? 'text-red-400' :
                      record.prediction_result.risk === 'Moderate' ? 'text-yellow-400' : 'text-green-400'}`}>
                      {record.prediction_result.disease} - {record.prediction_result.risk} Risk
                    </span>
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
                    <p className="text-xs text-white/70 mb-1">Additional Notes</p>
                    <p className="text-xs text-white/80">{Object.values(record.prediction_result.explanation).join('. ')}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <FileText size={48} className="text-white/20 mx-auto mb-4" />
            <p className="text-white/50 text-sm">No medical records found.</p>
            <p className="text-white/30 text-xs mt-1">Your medical history will appear here after consultations.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default PatientDashboard;
