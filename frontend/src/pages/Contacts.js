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
  Plus, Search, Upload, Edit2, Trash2, Phone, Mail, FileText, X 
} from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const Contacts = () => {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    notes: ''
  });
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);

  const fetchContacts = async () => {
    try {
      const params = searchTerm ? `?search=${encodeURIComponent(searchTerm)}` : '';
      const response = await fetch(`${API_URL}/api/contacts${params}`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setContacts(data);
      }
    } catch (error) {
      toast.error('Error al cargar contactos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const debounce = setTimeout(() => {
      fetchContacts();
    }, 300);
    return () => clearTimeout(debounce);
  }, [searchTerm]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      const url = editingContact 
        ? `${API_URL}/api/contacts/${editingContact.contact_id}`
        : `${API_URL}/api/contacts`;
      
      const response = await fetch(url, {
        method: editingContact ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        toast.success(editingContact ? 'Contacto actualizado' : 'Contacto creado');
        setIsDialogOpen(false);
        resetForm();
        fetchContacts();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Error al guardar contacto');
      }
    } catch (error) {
      toast.error('Error de conexion');
    }
  };

  const handleDelete = async (contactId) => {
    if (!window.confirm('¿Estas seguro de eliminar este contacto?')) return;

    try {
      const response = await fetch(`${API_URL}/api/contacts/${contactId}`, {
        method: 'DELETE',
        credentials: 'include'
      });

      if (response.ok) {
        toast.success('Contacto eliminado');
        fetchContacts();
      } else {
        toast.error('Error al eliminar contacto');
      }
    } catch (error) {
      toast.error('Error de conexion');
    }
  };

  const handleImport = async (e) => {
    e.preventDefault();
    if (!importFile) return;

    setImporting(true);
    const formData = new FormData();
    formData.append('file', importFile);

    try {
      const response = await fetch(`${API_URL}/api/contacts/import`, {
        method: 'POST',
        credentials: 'include',
        body: formData
      });

      if (response.ok) {
        const result = await response.json();
        toast.success(`Importados: ${result.imported}, Duplicados: ${result.duplicates}`);
        if (result.errors.length > 0) {
          toast.warning(`Errores: ${result.errors.length}`);
        }
        setIsImportDialogOpen(false);
        setImportFile(null);
        fetchContacts();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Error al importar');
      }
    } catch (error) {
      toast.error('Error de conexion');
    } finally {
      setImporting(false);
    }
  };

  const openEditDialog = (contact) => {
    setEditingContact(contact);
    setFormData({
      name: contact.name,
      phone: contact.phone,
      email: contact.email || '',
      notes: contact.notes || ''
    });
    setIsDialogOpen(true);
  };

  const resetForm = () => {
    setEditingContact(null);
    setFormData({ name: '', phone: '', email: '', notes: '' });
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short'
    });
  };

  const getStatusBadge = (status) => {
    if (!status) return null;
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

  return (
    <div className="space-y-6 animate-in" data-testid="contacts-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="page-title">Contactos</h1>
        <div className="flex items-center gap-3">
          <Button 
            variant="outline"
            onClick={() => setIsImportDialogOpen(true)}
            data-testid="import-contacts-btn"
          >
            <Upload className="w-4 h-4 mr-2" />
            Importar CSV
          </Button>
          <Button 
            onClick={() => { resetForm(); setIsDialogOpen(true); }}
            className="bg-blue-600 hover:bg-blue-700"
            data-testid="add-contact-btn"
          >
            <Plus className="w-4 h-4 mr-2" />
            Nuevo Contacto
          </Button>
        </div>
      </div>

      {/* Search */}
      <Card className="border-slate-200">
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="Buscar por nombre, telefono o email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
              data-testid="search-contacts-input"
            />
          </div>
        </CardContent>
      </Card>

      {/* Contacts Table */}
      <Card className="border-slate-200">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="table-header">Nombre</TableHead>
                <TableHead className="table-header">Telefono</TableHead>
                <TableHead className="table-header hidden md:table-cell">Email</TableHead>
                <TableHead className="table-header hidden lg:table-cell">Ultima Llamada</TableHead>
                <TableHead className="table-header text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8">
                    <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
                  </TableCell>
                </TableRow>
              ) : contacts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-slate-500 py-8">
                    No hay contactos
                  </TableCell>
                </TableRow>
              ) : (
                contacts.map((contact) => (
                  <TableRow key={contact.contact_id} className="table-row-hover" data-testid={`contact-row-${contact.contact_id}`}>
                    <TableCell>
                      <div>
                        <p className="font-medium text-slate-900">{contact.name}</p>
                        {contact.notes && (
                          <p className="text-xs text-slate-500 truncate max-w-[200px]">{contact.notes}</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{contact.phone}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {contact.email ? (
                        <div className="flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <span className="truncate max-w-[180px]">{contact.email}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <div className="flex items-center gap-2">
                        {getStatusBadge(contact.last_call_status)}
                        <span className="text-sm text-slate-500">
                          {formatDate(contact.last_call_date)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => openEditDialog(contact)}
                          data-testid={`edit-contact-${contact.contact_id}`}
                        >
                          <Edit2 className="w-4 h-4 text-slate-500" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => handleDelete(contact.contact_id)}
                          data-testid={`delete-contact-${contact.contact_id}`}
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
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

      {/* Contact Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) resetForm(); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingContact ? 'Editar Contacto' : 'Nuevo Contacto'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nombre *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                data-testid="contact-name-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Telefono *</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                required
                placeholder="+1234567890"
                data-testid="contact-phone-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                data-testid="contact-email-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notas</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={3}
                data-testid="contact-notes-input"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" className="bg-blue-600 hover:bg-blue-700" data-testid="save-contact-btn">
                {editingContact ? 'Guardar' : 'Crear'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Import Dialog */}
      <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Importar Contactos</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleImport} className="space-y-4">
            <div className="space-y-2">
              <Label>Archivo CSV</Label>
              <p className="text-sm text-slate-500">
                El archivo debe tener columnas: name/nombre, phone/telefono, email/correo (opcional), notes/notas (opcional)
              </p>
              <Input
                type="file"
                accept=".csv"
                onChange={(e) => setImportFile(e.target.files[0])}
                data-testid="import-file-input"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsImportDialogOpen(false)}>
                Cancelar
              </Button>
              <Button 
                type="submit" 
                className="bg-blue-600 hover:bg-blue-700"
                disabled={!importFile || importing}
                data-testid="import-submit-btn"
              >
                {importing ? 'Importando...' : 'Importar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Contacts;
