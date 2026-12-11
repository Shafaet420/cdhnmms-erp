import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import { AdmissionApplication } from '../../../types';

interface AdmissionAnalyticsDashboardProps {
  filteredAdmissions: AdmissionApplication[];
  getAppsByStage: (stageId: string) => AdmissionApplication[];
  currentSession?: string;
}

const COLORS = ['#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#64748b'];

export const AdmissionAnalyticsDashboard: React.FC<AdmissionAnalyticsDashboardProps> = ({
  filteredAdmissions,
  getAppsByStage,
  currentSession,
}) => {
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthlyCounts = monthNames.map((name, idx) => {
    const count = filteredAdmissions.filter((app) => {
      const dateStr = app.submitted_at || (app as any).application_date;
      if (!dateStr) return false;
      const d = new Date(dateStr);
      return !isNaN(d.getTime()) && d.getMonth() === idx;
    }).length;
    return { name, count };
  });
  const activeMonths = monthlyCounts.filter((m) => m.count > 0);
  const monthlyData = activeMonths.length > 0 ? activeMonths : monthlyCounts.slice(0, 6);

  const funnelData = [
    { name: 'Applied', value: filteredAdmissions.length },
    {
      name: 'Verified',
      value:
        getAppsByStage('Verified').length +
        getAppsByStage('Under Review').length +
        getAppsByStage('Approved').length +
        getAppsByStage('Completed').length,
    },
    {
      name: 'Interviewed',
      value:
        getAppsByStage('Under Review').length +
        getAppsByStage('Approved').length +
        getAppsByStage('Completed').length,
    },
    {
      name: 'Admitted',
      value: getAppsByStage('Approved').length + getAppsByStage('Completed').length,
    },
  ];

  const statusDistribution = [
    { name: 'Applied', value: getAppsByStage('Submitted').length },
    { name: 'Verified', value: getAppsByStage('Verified').length },
    { name: 'Interview Scheduled', value: getAppsByStage('Under Review').length },
    { name: 'Admitted', value: getAppsByStage('Approved').length },
    {
      name: 'Other',
      value:
        getAppsByStage('Need Correction').length +
        getAppsByStage('Rejected').length +
        getAppsByStage('Completed').length,
    },
  ].filter((d) => d.value > 0);

  if (statusDistribution.length === 0) statusDistribution.push({ name: 'No Data', value: 1 });

  return (
    <div className="flex-1 overflow-y-auto pb-6 space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Enrollment Funnel */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <h3 className="font-bold text-slate-800 dark:text-white mb-4">Enrollment Funnel</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#334155" opacity={0.2} />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" width={80} tick={{ fontSize: 12 }} />
                <RechartsTooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="value" fill="#10b981" radius={[0, 4, 4, 0]}>
                  {funnelData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Application Volume */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <h3 className="font-bold text-slate-800 dark:text-white mb-4">
            Application Volume ({currentSession || new Date().getFullYear()})
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <RechartsTooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Area type="monotone" dataKey="count" stroke="#3b82f6" fillOpacity={1} fill="url(#colorCount)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Conversion / Status Distribution */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <h3 className="font-bold text-slate-800 dark:text-white mb-4">Status Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {statusDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-emerald-50 dark:bg-emerald-900/30 p-4 rounded-xl border border-emerald-100 dark:border-emerald-800">
          <h4 className="text-emerald-600 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider mb-1">Total Applications</h4>
          <p className="text-2xl font-black text-emerald-900 dark:text-emerald-100">{filteredAdmissions.length}</p>
        </div>
        <div className="bg-blue-50 dark:bg-blue-900/30 p-4 rounded-xl border border-blue-100 dark:border-blue-800">
          <h4 className="text-blue-600 dark:text-blue-400 text-xs font-bold uppercase tracking-wider mb-1">Interviews Scheduled</h4>
          <p className="text-2xl font-black text-blue-900 dark:text-blue-100">{getAppsByStage('Under Review').length}</p>
        </div>
        <div className="bg-purple-50 dark:bg-purple-900/30 p-4 rounded-xl border border-purple-100 dark:border-purple-800">
          <h4 className="text-purple-600 dark:text-purple-400 text-xs font-bold uppercase tracking-wider mb-1">Admitted Students</h4>
          <p className="text-2xl font-black text-purple-900 dark:text-purple-100">{getAppsByStage('Approved').length}</p>
        </div>
        <div className="bg-amber-50 dark:bg-amber-900/30 p-4 rounded-xl border border-amber-100 dark:border-amber-800">
          <h4 className="text-amber-600 dark:text-amber-400 text-xs font-bold uppercase tracking-wider mb-1">Pending Verification</h4>
          <p className="text-2xl font-black text-amber-900 dark:text-amber-100">{getAppsByStage('Submitted').length}</p>
        </div>
      </div>
    </div>
  );
};
