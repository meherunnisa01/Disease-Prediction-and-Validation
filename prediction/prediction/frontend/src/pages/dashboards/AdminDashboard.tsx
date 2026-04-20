import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { motion } from 'framer-motion';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import {
  Users, Stethoscope, Activity, AlertTriangle, Shield,
  FileText, TrendingUp, Search
} from 'lucide-react';
import { getAllRecordsAPI, getSystemStatsAPI, PatientRecord } from '../../services/api';

const DISEASE_COLORS: Record<string, string> = {
  diabetes: '#22d3ee',
  heart:    '#f43f5e',
  mental:   '#a855f7',
};

const PIE_COLORS = ['#ef4444', '#eab308', '#22c55e'];

const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const [records, setRecords] = useState<PatientRecord[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [doctorStats, setDoctorStats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [filterRisk, setFilterRisk] = useState<string>('all');
  const [filterDisease, setFilterDisease] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const getDoctorName = (record: PatientRecord) => {
    if (record.doctor_name && record.doctor_name.trim()) return record.doctor_name;
    const suffix = record.doctor_id?.slice(-4) || 'N/A';
    return `Dr. ${suffix}`;
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      // Load records
      const recordsResponse = await getAllRecordsAPI(currentPage, 50);
      if (recordsResponse?.success) {
        setRecords(recordsResponse.records);
        setDoctorStats(recordsResponse.doctor_stats || []);
      } else {
        setError(recordsResponse?.error || 'Failed to load records');
      }

      // Load system stats
      const statsResponse = await getSystemStatsAPI();
      if (statsResponse?.success) {
        setStats(statsResponse.stats);
      }

    } catch (err) {
      setError('Network error while loading data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Filter records based on current filters
  const filteredRecords = records.filter(record => {
    const matchRisk = filterRisk === 'all' || record.prediction_result.risk.toLowerCase() === filterRisk.toLowerCase();
    const matchDisease = filterDisease === 'all' || record.prediction_result.disease.toLowerCase() === filterDisease.toLowerCase();
    const matchSearch = !searchQuery ||
      record.patient_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (record.doctor_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      record.doctor_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      record.symptoms.some(symptom => symptom.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchRisk && matchDisease && matchSearch;
  });

  // Prepare chart data
  const riskDistribution = stats?.risk_distribution || [];
  const diseaseDistribution = stats?.disease_distribution || [];

  const barData = [
    { name: 'Patients', count: doctorStats.reduce((sum, doc) => sum + doc.total_patients, 0), fill: '#22d3ee' },
    { name: 'Records', count: stats?.total_records || 0, fill: '#a855f7' },
    { name: 'Doctors', count: doctorStats.length, fill: '#f43f5e' },
    { name: 'Recent', count: stats?.recent_records || 0, fill: '#eab308' }
  ];

  const riskPieData = riskDistribution.map((item: any) => ({
    name: item._id,
    value: item.count
  }));

  const diseasePieData = diseaseDistribution.map((item: any) => ({
    name: item._id,
    value: item.count
  }));

  const getRiskIcon = (risk: string) => {
    switch (risk) {
      case 'High':
        return <AlertTriangle size={16} className="text-red-400" />;
      case 'Moderate':
        return <Activity size={16} className="text-yellow-400" />;
      case 'Low':
        return <Shield size={16} className="text-green-400" />;
      default:
        return <Shield size={16} className="text-gray-400" />;
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in">
        <div className="text-white p-8 text-center">Loading Admin Dashboard...</div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in">
      {/* ═══ HEADER ═══ */}
      <div>
        <h1 className="text-3xl font-bold text-white flex items-center gap-3">
          <Shield className="text-cyan-400" size={28} />
          System Administration
        </h1>
        <p className="text-sm text-white/50 mt-1">Welcome, {user?.name} — Full platform overview with patient analytics.</p>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* ═══ STAT CARDS ═══ */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="bg-white/5 border border-white/10 rounded-xl p-5 text-center hover:border-cyan-500/30 transition-all duration-300">
          <Users size={20} className="text-cyan-400 mx-auto mb-2" />
          <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-1">Total Patients</p>
          <p className="text-3xl font-extrabold text-cyan-400">{doctorStats.reduce((sum, doc) => sum + doc.total_patients, 0)}</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
          className="bg-white/5 border border-white/10 rounded-xl p-5 text-center hover:border-purple-500/30 transition-all duration-300">
          <Stethoscope size={20} className="text-purple-400 mx-auto mb-2" />
          <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-1">Active Doctors</p>
          <p className="text-3xl font-extrabold text-purple-400">{doctorStats.length}</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="bg-white/5 border border-white/10 rounded-xl p-5 text-center hover:border-green-500/30 transition-all duration-300">
          <Activity size={20} className="text-green-400 mx-auto mb-2" />
          <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-1">Total Records</p>
          <p className="text-3xl font-extrabold text-green-400">{stats?.total_records || 0}</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
          className="bg-white/5 border border-white/10 rounded-xl p-5 text-center hover:border-red-500/30 transition-all duration-300">
          <AlertTriangle size={20} className="text-red-400 mx-auto mb-2" />
          <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-1">High Risk Cases</p>
          <p className="text-3xl font-extrabold text-red-400">{riskDistribution.find((r: any) => r._id === 'High')?.count || 0}</p>
        </motion.div>
      </div>

      {/* ═══ CHARTS ROW ═══ */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Bar Chart */}
        <div className="bg-white/5 border border-white/10 rounded-xl p-5">
          <h2 className="text-sm font-bold text-white/70 uppercase tracking-widest mb-4">Platform Overview</h2>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff15" />
                <XAxis dataKey="name" stroke="#ffffff40" fontSize={11} />
                <YAxis stroke="#ffffff40" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#111', border: '1px solid #333', borderRadius: '8px', color: '#fff', fontSize: 12 }} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {barData.map((entry, idx) => <Cell key={idx} fill={entry.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Risk Pie Chart */}
        <div className="bg-white/5 border border-white/10 rounded-xl p-5">
          <h2 className="text-sm font-bold text-white/70 uppercase tracking-widest mb-4">Risk Distribution</h2>
          <div className="h-48 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={riskPieData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                  {riskPieData.map((_: any, idx: number) => <Cell key={idx} fill={PIE_COLORS[idx]} />)}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#111', border: '1px solid #333', borderRadius: '8px', color: '#fff', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Disease Pie Chart */}
        <div className="bg-white/5 border border-white/10 rounded-xl p-5">
          <h2 className="text-sm font-bold text-white/70 uppercase tracking-widest mb-4">Disease Distribution</h2>
          <div className="h-48 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={diseasePieData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                  {diseasePieData.map((entry: any, idx: number) => <Cell key={idx} fill={DISEASE_COLORS[entry.name] || '#888'} />)}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#111', border: '1px solid #333', borderRadius: '8px', color: '#fff', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ═══ DOCTOR PERFORMANCE ═══ */}
      <div className="bg-white/5 border border-white/10 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <TrendingUp size={18} />
          Doctor Performance Metrics
        </h2>

        {doctorStats.length > 0 ? (
          <div className="space-y-4">
            {doctorStats.map((doctor: any) => (
              <div key={doctor.doctor_id} className="bg-white/5 border border-white/10 rounded-lg p-4">
                <div className="flex justify-between items-center mb-3">
                  <div>
                    <h3 className="text-white font-medium">{doctor.doctor_name || `Dr. ${doctor.doctor_id?.slice(0, 4)}`}</h3>
                    <p className="text-xs text-white/50">{doctor.total_records} total records</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-white/70">Patients Handled</p>
                    <p className="text-lg font-bold text-cyan-400">{doctor.total_patients}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-xs text-red-400 font-medium">High Risk</p>
                    <p className="text-lg font-bold text-red-400">{doctor.high_risk_count}</p>
                  </div>
                  <div>
                    <p className="text-xs text-yellow-400 font-medium">Moderate Risk</p>
                    <p className="text-lg font-bold text-yellow-400">{doctor.moderate_risk_count}</p>
                  </div>
                  <div>
                    <p className="text-xs text-green-400 font-medium">Low Risk</p>
                    <p className="text-lg font-bold text-green-400">{doctor.low_risk_count}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-white/50 text-sm">No doctor performance data available.</p>
        )}
      </div>

      {/* ═══ PATIENT RECORDS TABLE ═══ */}
      <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-white/10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <FileText size={18} className="text-cyan-400" />
                All Patient Records
                <span className="text-xs text-white/40 font-normal ml-2">({filteredRecords.length} of {records.length})</span>
              </h2>
              <div className="text-xs text-white/50 mt-2">Page {currentPage}</div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-xs text-white/80 hover:bg-white/10 transition-colors"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((prev) => prev + 1)}
                className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-xs text-white/80 hover:bg-white/10 transition-colors"
              >
                Next
              </button>
              {/* Search */}
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="text"
                  placeholder="Search records..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 pr-4 py-2 bg-black/20 border border-white/10 rounded-lg text-white placeholder-white/50 focus:outline-none focus:border-cyan-500 text-sm"
                />
              </div>

              {/* Risk Filter */}
              <select
                value={filterRisk}
                onChange={(e) => setFilterRisk(e.target.value)}
                className="px-3 py-2 bg-black/20 border border-white/10 rounded-lg text-white focus:outline-none focus:border-cyan-500 text-sm"
              >
                <option value="all">All Risks</option>
                <option value="high">High Risk</option>
                <option value="moderate">Moderate Risk</option>
                <option value="low">Low Risk</option>
              </select>

              {/* Disease Filter */}
              <select
                value={filterDisease}
                onChange={(e) => setFilterDisease(e.target.value)}
                className="px-3 py-2 bg-black/20 border border-white/10 rounded-lg text-white focus:outline-none focus:border-cyan-500 text-sm"
              >
                <option value="all">All Diseases</option>
                <option value="diabetes">Diabetes</option>
                <option value="heart">Heart Disease</option>
                <option value="mental">Mental Health</option>
              </select>
            </div>
          </div>
        </div>

        <div className="max-h-96 overflow-y-auto">
          {filteredRecords.length > 0 ? (
            <div className="divide-y divide-white/10">
              {filteredRecords.map((record) => (
                <div key={record.record_id} className="p-4 hover:bg-white/5 transition-colors">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-3">
                      <span className="text-white font-medium">Patient: {record.patient_id}</span>
                      <span className="text-white/50 text-sm">Doctor: {getDoctorName(record)}</span>
                      <div className="flex items-center gap-1">
                        {getRiskIcon(record.prediction_result.risk)}
                        <span className={`text-sm font-medium ${record.prediction_result.risk === 'High' ? 'text-red-400' :
                          record.prediction_result.risk === 'Moderate' ? 'text-yellow-400' : 'text-green-400'}`}>
                          {record.prediction_result.risk} Risk
                        </span>
                      </div>
                    </div>
                    <span className="text-xs text-white/50">
                      {new Date(record.timestamp).toLocaleDateString()} {new Date(record.timestamp).toLocaleTimeString()}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-white/70">Disease:</span>
                      <span className="text-white ml-2 capitalize">{record.prediction_result.disease}</span>
                    </div>
                    <div>
                      <span className="text-white/70">Confidence:</span>
                      <span className="text-white ml-2">{(record.prediction_result.confidence * 100).toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-white/70">Symptoms:</span>
                      <span className="text-white ml-2">{record.symptoms.join(', ') || 'None recorded'}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center">
              <FileText size={48} className="text-white/20 mx-auto mb-4" />
              <p className="text-white/50">No records match the current filters.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
