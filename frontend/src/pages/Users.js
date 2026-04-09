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
import { Avatar, AvatarFallback, AvatarImage } from '../components/ui/avatar';
import { 
  Users as UsersIcon, Shield, ShieldCheck, User, UserX, UserCheck
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const Users = () => {
  const { user: currentUser, isOwner, isAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchUsers = async () => {
    try {
      const response = await fetch(`${API_URL}/api/users`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setUsers(data);
      }
    } catch (error) {
      toast.error('Error al cargar usuarios');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const updateRole = async (userId, newRole) => {
    try {
      const response = await fetch(`${API_URL}/api/users/${userId}/role`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ role: newRole })
      });

      if (response.ok) {
        toast.success('Rol actualizado');
        fetchUsers();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Error al actualizar rol');
      }
    } catch (error) {
      toast.error('Error de conexion');
    }
  };

  const updateStatus = async (userId, newStatus) => {
    try {
      const response = await fetch(`${API_URL}/api/users/${userId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: newStatus })
      });

      if (response.ok) {
        toast.success(newStatus === 'active' ? 'Usuario activado' : 'Usuario desactivado');
        fetchUsers();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Error al actualizar estado');
      }
    } catch (error) {
      toast.error('Error de conexion');
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const getRoleBadge = (role) => {
    const styles = {
      owner: 'status-badge info',
      admin: 'status-badge success',
      staff: 'status-badge neutral'
    };
    const labels = {
      owner: 'Propietario',
      admin: 'Admin',
      staff: 'Staff'
    };
    return <span className={styles[role] || 'status-badge neutral'}>{labels[role] || role}</span>;
  };

  const getRoleIcon = (role) => {
    switch (role) {
      case 'owner':
        return <ShieldCheck className="w-4 h-4 text-blue-600" />;
      case 'admin':
        return <Shield className="w-4 h-4 text-green-600" />;
      default:
        return <User className="w-4 h-4 text-slate-400" />;
    }
  };

  const getStatusBadge = (status) => {
    return status === 'active' 
      ? <span className="status-badge success">Activo</span>
      : <span className="status-badge error">Inactivo</span>;
  };

  return (
    <div className="space-y-6 animate-in" data-testid="users-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Gestion de Usuarios</h1>
          <p className="text-sm text-slate-500 mt-1">
            Administra los usuarios y sus permisos
          </p>
        </div>
      </div>

      {/* Info Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 rounded-md flex items-center justify-center">
                <UsersIcon className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-semibold">{users.length}</p>
                <p className="text-xs text-slate-500 uppercase tracking-wider">Total Usuarios</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-100 rounded-md flex items-center justify-center">
                <UserCheck className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-semibold">{users.filter(u => u.status === 'active').length}</p>
                <p className="text-xs text-slate-500 uppercase tracking-wider">Activos</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-purple-100 rounded-md flex items-center justify-center">
                <Shield className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-semibold">{users.filter(u => u.role === 'admin' || u.role === 'owner').length}</p>
                <p className="text-xs text-slate-500 uppercase tracking-wider">Admins</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Roles Description */}
      <Card className="border-slate-200">
        <CardHeader className="pb-2">
          <CardTitle className="section-title">Roles y Permisos</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-blue-600 mt-0.5" />
              <div>
                <p className="font-medium">Propietario</p>
                <p className="text-slate-500">Control total. Puede configurar integraciones y gestionar todos los usuarios.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Shield className="w-5 h-5 text-green-600 mt-0.5" />
              <div>
                <p className="font-medium">Admin</p>
                <p className="text-slate-500">Gestiona agentes, usuarios y tiene acceso a todas las funciones excepto configuracion.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <User className="w-5 h-5 text-slate-400 mt-0.5" />
              <div>
                <p className="font-medium">Staff</p>
                <p className="text-slate-500">Realiza y revisa llamadas. Gestiona contactos.</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card className="border-slate-200">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="table-header">Usuario</TableHead>
                <TableHead className="table-header">Email</TableHead>
                <TableHead className="table-header">Rol</TableHead>
                <TableHead className="table-header">Estado</TableHead>
                <TableHead className="table-header hidden md:table-cell">Creado</TableHead>
                {isOwner && <TableHead className="table-header text-right">Acciones</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8">
                    <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-slate-500 py-8">
                    No hay usuarios
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <TableRow 
                    key={user.user_id} 
                    className={`table-row-hover ${user.user_id === currentUser?.user_id ? 'bg-blue-50' : ''}`}
                    data-testid={`user-row-${user.user_id}`}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="w-8 h-8">
                          <AvatarImage src={user.picture} alt={user.name} />
                          <AvatarFallback className="bg-slate-100 text-slate-600 text-sm">
                            {user.name?.charAt(0)?.toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-slate-900">
                            {user.name}
                            {user.user_id === currentUser?.user_id && (
                              <span className="text-xs text-blue-600 ml-2">(Tu)</span>
                            )}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">{user.email}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getRoleIcon(user.role)}
                        {getRoleBadge(user.role)}
                      </div>
                    </TableCell>
                    <TableCell>{getStatusBadge(user.status)}</TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-slate-500">
                      {formatDate(user.created_at)}
                    </TableCell>
                    {isOwner && (
                      <TableCell>
                        <div className="flex items-center justify-end gap-2">
                          {user.user_id !== currentUser?.user_id && (
                            <>
                              <Select 
                                value={user.role}
                                onValueChange={(val) => updateRole(user.user_id, val)}
                              >
                                <SelectTrigger className="w-28 h-8 text-xs" data-testid={`role-select-${user.user_id}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="owner">Propietario</SelectItem>
                                  <SelectItem value="admin">Admin</SelectItem>
                                  <SelectItem value="staff">Staff</SelectItem>
                                </SelectContent>
                              </Select>
                              <Button
                                variant={user.status === 'active' ? 'outline' : 'default'}
                                size="sm"
                                onClick={() => updateStatus(user.user_id, user.status === 'active' ? 'inactive' : 'active')}
                                className={user.status === 'active' ? 'text-red-600 border-red-200 hover:bg-red-50' : 'bg-green-600 hover:bg-green-700'}
                                data-testid={`status-toggle-${user.user_id}`}
                              >
                                {user.status === 'active' ? (
                                  <>
                                    <UserX className="w-3.5 h-3.5 mr-1" />
                                    Desactivar
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3.5 h-3.5 mr-1" />
                                    Activar
                                  </>
                                )}
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default Users;
