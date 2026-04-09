import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
  DialogDescription,
} from '../components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { 
  Phone, PhoneOutgoing, Play, RefreshCw, FileText, Eye, Clock, User
} from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const Calls = () => {
  const navigate = useNavigate();
  const [calls, setCalls] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Call Flow Dialog
  const [isCallDialogOpen, setIsCallDialogOpen] = useState(false);
  const [callStep, setCallStep] = useState(1);
  const [selectedContact, setSelectedContact] = useState(null);
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [callPurpose, setCallPurpose] = useState('');
  const [launching, setLaunching] = useState(false);

  // Call Details Dialog
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [selectedCall, setSelectedCall] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  // Filters
  const [filterAgent, setFilterAgent] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  const fetchCalls = async () => {
    try {
      const params = new URLSearchParams();
      if (filterAgent !== 'all') params.append('agent_id', filterAgent);
      if (filterStatus !== 'all') params.append('status', filterStatus);

      const response = await fetch(`${API_URL}/api/calls?${params}`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setCalls(data);
      }
    } catch (error) {
      toast.error('Error al cargar llamadas');
    } finally {
      setLoading(false);
    }
  };

  const fetchContacts = async () => {
    try {
      const response = await fetch(`${API_URL}/api/contacts`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setContacts(data);
      }
    } catch (error) {
      console.error('Error fetching contacts:', error);
    }
  };

  const fetchAgents = async () => {
    try {
      const response = await fetch(`${API_URL}/api/agents`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setAgents(data.filter(a => a.status === 'active'));
      }
    } catch (error) {
      console.error('Error fetching agents:', error);
    }
  };

  useEffect(() => {
    fetchCalls();
    fetchContacts();
    fetchAgents();
  }, [filterAgent, filterStatus]);

  const launchCall = async () => {
    if (!selectedContact || !selectedAgent) {
      toast.error('Selecciona un contacto y un agente');
      return;
    }

    setLaunching(true);
    try {
      const response = await fetch(`${API_URL}/api/calls`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          contact_id: selectedContact.contact_id,
          agent_id: selectedAgent.agent_id,
          purpose: callPurpose
        })
      });

      if (response.ok) {
        const call = await response.json();
        toast.success('Llamada iniciada');
        setIsCallDialogOpen(false);
        resetCallFlow();
        fetchCalls();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Error al iniciar llamada');
      }
    } catch (error) {
      toast.error('Error de conexion');
    } finally {
      setLaunching(false);
    }
  };

  const refreshCall = async (callId) => {
    try {
      const response = await fetch(`${API_URL}/api/calls/${callId}/refresh`, {
        credentials: 'include'
      });
      if (response.ok) {
        const updatedCall = await response.json();
        setCalls(calls.map(c => c.call_id === callId ? updatedCall : c));
        if (selectedCall?.call_id === callId) {
          setSelectedCall(updatedCall);
        }
        toast.success('Estado actualizado');
      }
    } catch (error) {
      toast.error('Error al actualizar');
    }
  };

  const openDetails = async (call) => {
    setSelectedCall(call);
    setIsDetailsOpen(true);
    
    // Refresh call data
    setDetailsLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/calls/${call.call_id}/refresh`, {
        credentials: 'include'
      });
      if (response.ok) {
        const updatedCall = await response.json();
        setSelectedCall(updatedCall);
      }
    } catch (error) {
      console.error('Error refreshing call:', error);
    } finally {
      setDetailsLoading(false);
    }
  };

  const resetCallFlow = () => {
    setCallStep(1);
    setSelectedContact(null);
    setSelectedAgent(null);
    setCallPurpose('');
  };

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

  const getSentimentBadge = (sentiment) => {
    if (!sentiment) return null;
    const styles = {
      positive: 'status-badge success',
      negative: 'status-badge error',
      neutral: 'status-badge neutral'
    };
    const labels = {
      positive: 'Positivo',
      negative: 'Negativo',
      neutral: 'Neutral'
    };
    return <span className={styles[sentiment] || 'status-badge neutral'}>{labels[sentiment] || sentiment}</span>;
  };

  const purposes = [
    'Calificacion',
    'Seguimiento',
    'Venta',
    'Soporte',
    'Encuesta',
    'Otro'
  ];

  return (
    <div className="space-y-6 animate-in" data-testid="calls-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="page-title">Llamadas</h1>
        <Button 
          onClick={() => { resetCallFlow(); setIsCallDialogOpen(true); }}
          className="bg-blue-600 hover:bg-blue-700"
          data-testid="launch-call-btn"
        >
          <PhoneOutgoing className="w-4 h-4 mr-2" />
          Lanzar Llamada
        </Button>
      </div>

      {/* Filters */}
      <Card className="border-slate-200">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Label className="text-xs font-medium text-slate-500 mb-1.5 block">Agente</Label>
              <Select value={filterAgent} onValueChange={setFilterAgent}>
                <SelectTrigger data-testid="filter-agent">
                  <SelectValue placeholder="Todos los agentes" />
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
            </div>
            <div className="flex-1">
              <Label className="text-xs font-medium text-slate-500 mb-1.5 block">Estado</Label>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger data-testid="filter-status">
                  <SelectValue placeholder="Todos los estados" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="ongoing">En curso</SelectItem>
                  <SelectItem value="ended">Finalizadas</SelectItem>
                  <SelectItem value="failed">Fallidas</SelectItem>
                  <SelectItem value="pending">Pendientes</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Calls Table */}
      <Card className="border-slate-200">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="table-header">Contacto</TableHead>
                <TableHead className="table-header">Agente</TableHead>
                <TableHead className="table-header hidden md:table-cell">Proposito</TableHead>
                <TableHead className="table-header">Estado</TableHead>
                <TableHead className="table-header hidden lg:table-cell">Duracion</TableHead>
                <TableHead className="table-header hidden lg:table-cell">Fecha</TableHead>
                <TableHead className="table-header text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">
                    <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
                  </TableCell>
                </TableRow>
              ) : calls.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-slate-500 py-8">
                    No hay llamadas registradas
                  </TableCell>
                </TableRow>
              ) : (
                calls.map((call) => (
                  <TableRow key={call.call_id} className="table-row-hover" data-testid={`call-row-${call.call_id}`}>
                    <TableCell>
                      <div>
                        <p className="font-medium text-slate-900">{call.contact_name || '-'}</p>
                        <p className="text-xs text-slate-500">{call.contact_phone}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{call.agent_name || '-'}</TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-slate-600">
                      {call.purpose || '-'}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getStatusBadge(call.status)}
                        {call.status === 'ongoing' && (
                          <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm">
                      {formatDuration(call.duration_ms)}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm text-slate-500">
                      {formatDate(call.created_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => refreshCall(call.call_id)}
                          data-testid={`refresh-call-${call.call_id}`}
                        >
                          <RefreshCw className="w-4 h-4 text-slate-500" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => openDetails(call)}
                          data-testid={`view-call-${call.call_id}`}
                        >
                          <Eye className="w-4 h-4 text-slate-500" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Launch Call Dialog */}
      <Dialog open={isCallDialogOpen} onOpenChange={(open) => { setIsCallDialogOpen(open); if (!open) resetCallFlow(); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Lanzar Llamada</DialogTitle>
            <DialogDescription>
              Paso {callStep} de 3: {callStep === 1 ? 'Selecciona contacto' : callStep === 2 ? 'Selecciona agente' : 'Confirmar'}
            </DialogDescription>
          </DialogHeader>

          {/* Step 1: Select Contact */}
          {callStep === 1 && (
            <div className="space-y-4">
              <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-md">
                {contacts.length === 0 ? (
                  <p className="p-4 text-center text-slate-500">No hay contactos. Crea uno primero.</p>
                ) : (
                  contacts.map((contact) => (
                    <div
                      key={contact.contact_id}
                      onClick={() => setSelectedContact(contact)}
                      className={`
                        p-3 border-b border-slate-100 cursor-pointer transition-colors
                        ${selectedContact?.contact_id === contact.contact_id ? 'bg-blue-50' : 'hover:bg-slate-50'}
                      `}
                      data-testid={`select-contact-${contact.contact_id}`}
                    >
                      <p className="font-medium">{contact.name}</p>
                      <p className="text-sm text-slate-500">{contact.phone}</p>
                    </div>
                  ))
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCallDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button 
                  onClick={() => setCallStep(2)}
                  disabled={!selectedContact}
                  className="bg-blue-600 hover:bg-blue-700"
                  data-testid="call-step-1-next"
                >
                  Siguiente
                </Button>
              </DialogFooter>
            </div>
          )}

          {/* Step 2: Select Agent & Purpose */}
          {callStep === 2 && (
            <div className="space-y-4">
              <div>
                <Label>Agente de Voz</Label>
                <Select value={selectedAgent?.agent_id || ''} onValueChange={(val) => setSelectedAgent(agents.find(a => a.agent_id === val))}>
                  <SelectTrigger className="mt-1.5" data-testid="select-agent">
                    <SelectValue placeholder="Selecciona un agente" />
                  </SelectTrigger>
                  <SelectContent>
                    {agents.map((agent) => (
                      <SelectItem key={agent.agent_id} value={agent.agent_id}>
                        {agent.name} - {agent.purpose}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Proposito</Label>
                <Select value={callPurpose} onValueChange={setCallPurpose}>
                  <SelectTrigger className="mt-1.5" data-testid="select-purpose">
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
              <DialogFooter>
                <Button variant="outline" onClick={() => setCallStep(1)}>
                  Atras
                </Button>
                <Button 
                  onClick={() => setCallStep(3)}
                  disabled={!selectedAgent}
                  className="bg-blue-600 hover:bg-blue-700"
                  data-testid="call-step-2-next"
                >
                  Siguiente
                </Button>
              </DialogFooter>
            </div>
          )}

          {/* Step 3: Confirm */}
          {callStep === 3 && (
            <div className="space-y-4">
              <div className="bg-slate-50 rounded-md p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <User className="w-5 h-5 text-slate-400" />
                  <div>
                    <p className="text-sm text-slate-500">Contacto</p>
                    <p className="font-medium">{selectedContact?.name}</p>
                    <p className="text-sm text-slate-600">{selectedContact?.phone}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="w-5 h-5 text-slate-400" />
                  <div>
                    <p className="text-sm text-slate-500">Agente</p>
                    <p className="font-medium">{selectedAgent?.name}</p>
                  </div>
                </div>
                {callPurpose && (
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-slate-400" />
                    <div>
                      <p className="text-sm text-slate-500">Proposito</p>
                      <p className="font-medium">{callPurpose}</p>
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setCallStep(2)}>
                  Atras
                </Button>
                <Button 
                  onClick={launchCall}
                  disabled={launching}
                  className="bg-green-600 hover:bg-green-700"
                  data-testid="confirm-launch-call"
                >
                  {launching ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                      Iniciando...
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 mr-2" />
                      Lanzar Llamada
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Call Details Dialog */}
      <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detalles de Llamada</DialogTitle>
          </DialogHeader>
          
          {detailsLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : selectedCall && (
            <div className="space-y-6">
              {/* Basic Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-slate-500">Contacto</p>
                  <p className="font-medium">{selectedCall.contact_name}</p>
                  <p className="text-sm text-slate-600">{selectedCall.contact_phone}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Agente</p>
                  <p className="font-medium">{selectedCall.agent_name}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Estado</p>
                  <div className="mt-1">{getStatusBadge(selectedCall.status)}</div>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Duracion</p>
                  <p className="font-medium">{formatDuration(selectedCall.duration_ms)}</p>
                </div>
                {selectedCall.sentiment && (
                  <div>
                    <p className="text-sm text-slate-500">Sentimiento</p>
                    <div className="mt-1">{getSentimentBadge(selectedCall.sentiment)}</div>
                  </div>
                )}
                <div>
                  <p className="text-sm text-slate-500">Fecha</p>
                  <p className="font-medium">{formatDate(selectedCall.created_at)}</p>
                </div>
              </div>

              {/* Summary */}
              {selectedCall.summary && (
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-2">Resumen</p>
                  <div className="bg-slate-50 rounded-md p-3 text-sm">
                    {selectedCall.summary}
                  </div>
                </div>
              )}

              {/* Transcript */}
              {selectedCall.transcript && (
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-2">Transcripcion</p>
                  <div className="bg-slate-50 rounded-md p-3 text-sm max-h-48 overflow-y-auto whitespace-pre-wrap">
                    {selectedCall.transcript}
                  </div>
                </div>
              )}

              {/* Recording */}
              {selectedCall.recording_url && (
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-2">Grabacion</p>
                  <audio controls className="w-full">
                    <source src={selectedCall.recording_url} type="audio/wav" />
                    Tu navegador no soporta el elemento de audio.
                  </audio>
                </div>
              )}

              {/* Notes */}
              <div>
                <p className="text-sm font-medium text-slate-500 mb-2">Notas</p>
                <Textarea
                  value={selectedCall.notes || ''}
                  placeholder="Añade notas sobre esta llamada..."
                  rows={3}
                  onChange={async (e) => {
                    const newNotes = e.target.value;
                    setSelectedCall({ ...selectedCall, notes: newNotes });
                  }}
                  onBlur={async () => {
                    try {
                      await fetch(`${API_URL}/api/calls/${selectedCall.call_id}/notes`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'include',
                        body: JSON.stringify({ notes: selectedCall.notes })
                      });
                    } catch (error) {
                      console.error('Error saving notes:', error);
                    }
                  }}
                  data-testid="call-notes-input"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDetailsOpen(false)}>
              Cerrar
            </Button>
            <Button 
              onClick={() => refreshCall(selectedCall.call_id)}
              className="bg-blue-600 hover:bg-blue-700"
              data-testid="refresh-call-details"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Actualizar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Calls;
