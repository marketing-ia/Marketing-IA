import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from '../components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { 
  Plus, Edit2, Trash2, Bot, Volume2, Target
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const Agents = () => {
  const { isAdmin } = useAuth();
  const [agents, setAgents] = useState([]);
  const [voices, setVoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    voice_id: '',
    purpose: '',
    description: ''
  });
  const [saving, setSaving] = useState(false);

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
      toast.error('Error al cargar agentes');
    } finally {
      setLoading(false);
    }
  };

  const fetchVoices = async () => {
    try {
      const response = await fetch(`${API_URL}/api/agents/voices/list`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setVoices(data);
      }
    } catch (error) {
      console.error('Error fetching voices:', error);
    }
  };

  useEffect(() => {
    fetchAgents();
    fetchVoices();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    
    try {
      const url = editingAgent 
        ? `${API_URL}/api/agents/${editingAgent.agent_id}`
        : `${API_URL}/api/agents`;
      
      const response = await fetch(url, {
        method: editingAgent ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        toast.success(editingAgent ? 'Agente actualizado' : 'Agente creado');
        setIsDialogOpen(false);
        resetForm();
        fetchAgents();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Error al guardar agente');
      }
    } catch (error) {
      toast.error('Error de conexion');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (agentId) => {
    if (!window.confirm('¿Estas seguro de eliminar este agente?')) return;

    try {
      const response = await fetch(`${API_URL}/api/agents/${agentId}`, {
        method: 'DELETE',
        credentials: 'include'
      });

      if (response.ok) {
        toast.success('Agente eliminado');
        fetchAgents();
      } else {
        toast.error('Error al eliminar agente');
      }
    } catch (error) {
      toast.error('Error de conexion');
    }
  };

  const openEditDialog = (agent) => {
    setEditingAgent(agent);
    setFormData({
      name: agent.name,
      voice_id: agent.voice_id,
      purpose: agent.purpose,
      description: agent.description || ''
    });
    setIsDialogOpen(true);
  };

  const resetForm = () => {
    setEditingAgent(null);
    setFormData({ name: '', voice_id: '', purpose: '', description: '' });
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const getStatusBadge = (status) => {
    return status === 'active' 
      ? <span className="status-badge success">Activo</span>
      : <span className="status-badge neutral">Inactivo</span>;
  };

  const purposes = [
    'Calificacion de leads',
    'Seguimiento de clientes',
    'Ventas',
    'Soporte tecnico',
    'Encuestas',
    'Recordatorios',
    'General'
  ];

  return (
    <div className="space-y-6 animate-in" data-testid="agents-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">AI Agents</h1>
          <p className="text-sm text-slate-500 mt-1">
            Configura agentes de voz para diferentes propositos
          </p>
        </div>
        {isAdmin && (
          <Button 
            onClick={() => { resetForm(); setIsDialogOpen(true); }}
            className="bg-blue-600 hover:bg-blue-700"
            data-testid="add-agent-btn"
          >
            <Plus className="w-4 h-4 mr-2" />
            Nuevo Agente
          </Button>
        )}
      </div>

      {/* Agents Grid */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : agents.length === 0 ? (
        <Card className="border-slate-200">
          <CardContent className="py-16 text-center">
            <Bot className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-900 mb-2">No hay agentes</h3>
            <p className="text-slate-500 mb-4">Crea tu primer agente de voz para comenzar</p>
            {isAdmin && (
              <Button 
                onClick={() => { resetForm(); setIsDialogOpen(true); }}
                className="bg-blue-600 hover:bg-blue-700"
              >
                <Plus className="w-4 h-4 mr-2" />
                Crear Agente
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {agents.map((agent) => (
            <Card 
              key={agent.agent_id} 
              className="border-slate-200 card-hover"
              data-testid={`agent-card-${agent.agent_id}`}
            >
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="w-10 h-10 bg-purple-100 rounded-md flex items-center justify-center">
                    <Bot className="w-5 h-5 text-purple-600" />
                  </div>
                  {getStatusBadge(agent.status)}
                </div>
                
                <h3 className="text-lg font-medium text-slate-900 mb-1" style={{ fontFamily: 'Outfit, sans-serif' }}>
                  {agent.name}
                </h3>
                
                <div className="space-y-2 mt-4">
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <Target className="w-4 h-4 text-slate-400" />
                    <span>{agent.purpose}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <Volume2 className="w-4 h-4 text-slate-400" />
                    <span className="truncate">{agent.voice_id}</span>
                  </div>
                </div>

                {agent.description && (
                  <p className="text-sm text-slate-500 mt-3 line-clamp-2">
                    {agent.description}
                  </p>
                )}

                <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-100">
                  <span className="text-xs text-slate-400">
                    Creado: {formatDate(agent.created_at)}
                  </span>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <Button 
                        variant="ghost" 
                        size="icon"
                        onClick={() => openEditDialog(agent)}
                        data-testid={`edit-agent-${agent.agent_id}`}
                      >
                        <Edit2 className="w-4 h-4 text-slate-500" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon"
                        onClick={() => handleDelete(agent.agent_id)}
                        data-testid={`delete-agent-${agent.agent_id}`}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Agent Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) resetForm(); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingAgent ? 'Editar Agente' : 'Nuevo Agente'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nombre del Agente *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Ej: Asistente de Ventas"
                required
                data-testid="agent-name-input"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="voice">Voz *</Label>
              <Select 
                value={formData.voice_id} 
                onValueChange={(val) => setFormData({ ...formData, voice_id: val })}
              >
                <SelectTrigger data-testid="agent-voice-select">
                  <SelectValue placeholder="Selecciona una voz" />
                </SelectTrigger>
                <SelectContent>
                  {voices.map((voice) => (
                    <SelectItem key={voice.voice_id} value={voice.voice_id}>
                      {voice.voice_name} ({voice.provider})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="purpose">Proposito *</Label>
              <Select 
                value={formData.purpose} 
                onValueChange={(val) => setFormData({ ...formData, purpose: val })}
              >
                <SelectTrigger data-testid="agent-purpose-select">
                  <SelectValue placeholder="Selecciona un proposito" />
                </SelectTrigger>
                <SelectContent>
                  {purposes.map((purpose) => (
                    <SelectItem key={purpose} value={purpose}>
                      {purpose}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Descripcion</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe el comportamiento y personalidad del agente..."
                rows={3}
                data-testid="agent-description-input"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancelar
              </Button>
              <Button 
                type="submit" 
                className="bg-blue-600 hover:bg-blue-700"
                disabled={saving || !formData.name || !formData.voice_id || !formData.purpose}
                data-testid="save-agent-btn"
              >
                {saving ? 'Guardando...' : (editingAgent ? 'Guardar' : 'Crear')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Agents;
