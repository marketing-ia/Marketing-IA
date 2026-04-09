import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from '../components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { 
  Phone, PhoneOutgoing, PhoneIncoming, PhoneMissed, 
  Bot, Users, Clock, TrendingUp, RefreshCw 
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const StatCard = ({ icon: Icon, label, value, subValue, color = 'blue' }) => {
  const colors = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    amber: 'bg-amber-100 text-amber-600',
    red: 'bg-red-100 text-red-600',
    purple: 'bg-purple-100 text-purple-600'
  };

  return (
    <div className="stat-card" data-testid={`stat-${label.toLowerCase().replace(/\s/g, '-')}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="stat-value">{value}</p>
          <p className="stat-label">{label}</p>
          {subValue && (
            <p className="text-xs text-slate-500 mt-1">{subValue}</p>
          )}
        </div>
        <div className={`w-10 h-10 rounded-md flex items-center justify-center ${colors[color]}`}>
          <Icon className="w-5 h-5" strokeWidth={1.5} />
        </div>
      </div>
    </div>
  );
};

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [agents, setAgents] = useState([]);
  const [selectedAgent, setSelectedAgent] = useState('all');
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    try {
      const params = new URLSearchParams();
      if (selectedAgent !== 'all') {
        params.append('agent_id', selectedAgent);
      }

      const response = await fetch(`${API_URL}/api/dashboard/stats?${params}`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setStats(data);
      }
    } catch (error) {
      toast.error('Error al cargar estadisticas');
    } finally {
      setLoading(false);
    }
  };

  const fetchAgents = async () => {
    try {
      const response = await fetch(`${API_URL}/api/agents`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setAgents(data);
      }
    } catch (error) {
      console.error('Error fetching agents:', error);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchAgents();
  }, [selectedAgent]);

  const formatDuration = (ms) => {
    if (!ms) return '-';
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusBadge = (status) => {
    const styles = {
      ongoing: 'status-badge info',
      ended: 'status-badge success',
      failed: 'status-badge error',
      pending: 'status-badge warning'
    };
    const labels = {
      ongoing: 'En curso',
      ended: 'Finalizada',
      failed: 'Fallida',
      pending: 'Pendiente'
    };
    return <span className={styles[status] || 'status-badge neutral'}>{labels[status] || status}</span>;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in" data-testid="dashboard-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="page-title">Dashboard</h1>
        <div className="flex items-center gap-3">
          <Select value={selectedAgent} onValueChange={setSelectedAgent}>
            <SelectTrigger className="w-48" data-testid="agent-filter">
              <SelectValue placeholder="Filtrar por agente" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los agentes</SelectItem>
              {agents.map((agent) => (
                <SelectItem key={agent.agent_id} value={agent.agent_id}>
                  {agent.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button 
            variant="outline" 
            size="icon"
            onClick={fetchStats}
            data-testid="refresh-stats-btn"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          icon={Phone}
          label="Total Llamadas"
          value={stats?.total_calls || 0}
          color="blue"
        />
        <StatCard 
          icon={PhoneOutgoing}
          label="Salientes"
          value={stats?.outbound_calls || 0}
          subValue={`${stats?.connected_calls || 0} conectadas`}
          color="green"
        />
        <StatCard 
          icon={PhoneMissed}
          label="Fallidas"
          value={stats?.failed_calls || 0}
          color="red"
        />
        <StatCard 
          icon={Bot}
          label="Agentes Activos"
          value={stats?.active_agents || 0}
          color="purple"
        />
      </div>

      {/* Secondary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard 
          icon={Users}
          label="Total Contactos"
          value={stats?.total_contacts || 0}
          color="blue"
        />
        <StatCard 
          icon={Clock}
          label="Duracion Promedio"
          value={formatDuration(stats?.avg_duration_ms)}
          color="amber"
        />
        <StatCard 
          icon={TrendingUp}
          label="Tasa de Exito"
          value={stats?.total_calls > 0 
            ? `${Math.round((stats?.connected_calls / stats?.total_calls) * 100)}%` 
            : '-'
          }
          color="green"
        />
      </div>

      {/* Chart and Recent Calls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart */}
        <Card className="border-slate-200">
          <CardHeader className="pb-2">
            <CardTitle className="section-title">Llamadas por Dia</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.calls_by_day || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fontSize: 12 }}
                    tickFormatter={(value) => new Date(value).toLocaleDateString('es-ES', { weekday: 'short' })}
                  />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip 
                    contentStyle={{ 
                      borderRadius: '6px', 
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
                    }}
                    labelFormatter={(value) => new Date(value).toLocaleDateString('es-ES')}
                  />
                  <Bar dataKey="calls" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Recent Calls */}
        <Card className="border-slate-200">
          <CardHeader className="pb-2">
            <CardTitle className="section-title">Llamadas Recientes</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="table-header">Contacto</TableHead>
                  <TableHead className="table-header">Estado</TableHead>
                  <TableHead className="table-header">Fecha</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(stats?.recent_calls || []).slice(0, 5).map((call) => (
                  <TableRow key={call.call_id} className="table-row-hover">
                    <TableCell className="font-medium">{call.contact_name || '-'}</TableCell>
                    <TableCell>{getStatusBadge(call.status)}</TableCell>
                    <TableCell className="text-slate-500 text-sm">
                      {formatDate(call.created_at)}
                    </TableCell>
                  </TableRow>
                ))}
                {(!stats?.recent_calls || stats.recent_calls.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-slate-500 py-8">
                      No hay llamadas recientes
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
