import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { 
  Settings as SettingsIcon, Key, Phone, Webhook, Save, Eye, EyeOff, CheckCircle, AlertCircle
} from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const Settings = () => {
  const [settings, setSettings] = useState({
    retell_api_key: '',
    retell_api_key_masked: '',
    default_from_number: '',
    webhook_url: ''
  });
  const [phoneNumbers, setPhoneNumbers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [newApiKey, setNewApiKey] = useState('');

  const fetchSettings = async () => {
    try {
      const response = await fetch(`${API_URL}/api/settings`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setSettings(data);
      }
    } catch (error) {
      toast.error('Error al cargar configuracion');
    } finally {
      setLoading(false);
    }
  };

  const fetchPhoneNumbers = async () => {
    try {
      const response = await fetch(`${API_URL}/api/settings/phone-numbers`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setPhoneNumbers(data);
      }
    } catch (error) {
      console.error('Error fetching phone numbers:', error);
    }
  };

  useEffect(() => {
    fetchSettings();
    fetchPhoneNumbers();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updateData = {
        default_from_number: settings.default_from_number,
        webhook_url: settings.webhook_url
      };

      if (newApiKey) {
        updateData.retell_api_key = newApiKey;
      }

      const response = await fetch(`${API_URL}/api/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(updateData)
      });

      if (response.ok) {
        toast.success('Configuracion guardada');
        setNewApiKey('');
        fetchSettings();
        if (newApiKey) {
          fetchPhoneNumbers();
        }
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Error al guardar');
      }
    } catch (error) {
      toast.error('Error de conexion');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in" data-testid="settings-page">
      {/* Header */}
      <div>
        <h1 className="page-title">Configuracion</h1>
        <p className="text-sm text-slate-500 mt-1">
          Configura la integracion con Retell AI
        </p>
      </div>

      {/* API Key Section */}
      <Card className="border-slate-200">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-md flex items-center justify-center">
              <Key className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <CardTitle className="section-title">API Key de Retell</CardTitle>
              <CardDescription>
                Ingresa tu clave API de Retell AI para habilitar las llamadas
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {settings.retell_api_key_masked && (
            <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-md">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <div>
                <p className="text-sm font-medium text-green-800">API Key configurada</p>
                <p className="text-sm text-green-600">{settings.retell_api_key_masked}</p>
              </div>
            </div>
          )}
          
          <div className="space-y-2">
            <Label htmlFor="api-key">Nueva API Key</Label>
            <div className="relative">
              <Input
                id="api-key"
                type={showApiKey ? 'text' : 'password'}
                value={newApiKey}
                onChange={(e) => setNewApiKey(e.target.value)}
                placeholder="sk_..."
                className="pr-10"
                data-testid="api-key-input"
              />
              <button
                type="button"
                onClick={() => setShowApiKey(!showApiKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Obtén tu API key en{' '}
              <a 
                href="https://app.retellai.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                app.retellai.com
              </a>
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Phone Number Section */}
      <Card className="border-slate-200">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 rounded-md flex items-center justify-center">
              <Phone className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <CardTitle className="section-title">Numero de Telefono</CardTitle>
              <CardDescription>
                Selecciona el numero desde el cual se realizaran las llamadas
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {!settings.retell_api_key_masked && (
            <div className="flex items-center gap-3 p-3 bg-amber-50 border border-amber-200 rounded-md">
              <AlertCircle className="w-5 h-5 text-amber-600" />
              <p className="text-sm text-amber-800">
                Configura primero tu API Key para ver los numeros disponibles
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="phone-number">Numero Predeterminado</Label>
            {phoneNumbers.length > 0 ? (
              <Select 
                value={settings.default_from_number || ''} 
                onValueChange={(val) => setSettings({ ...settings, default_from_number: val })}
              >
                <SelectTrigger data-testid="phone-number-select">
                  <SelectValue placeholder="Selecciona un numero" />
                </SelectTrigger>
                <SelectContent>
                  {phoneNumbers.map((phone) => (
                    <SelectItem key={phone.phone_number} value={phone.phone_number}>
                      {phone.phone_number_pretty || phone.phone_number}
                      {phone.nickname && ` (${phone.nickname})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                id="phone-number"
                value={settings.default_from_number || ''}
                onChange={(e) => setSettings({ ...settings, default_from_number: e.target.value })}
                placeholder="+1234567890"
                data-testid="phone-number-input"
              />
            )}
            <p className="text-xs text-slate-500">
              Formato E.164 (ej: +1234567890). Debe estar configurado en tu cuenta de Retell.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Webhook Section */}
      <Card className="border-slate-200">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 rounded-md flex items-center justify-center">
              <Webhook className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <CardTitle className="section-title">Webhook URL</CardTitle>
              <CardDescription>
                URL para recibir eventos de llamadas desde Retell
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="webhook">URL del Webhook</Label>
            <Input
              id="webhook"
              value={settings.webhook_url || ''}
              onChange={(e) => setSettings({ ...settings, webhook_url: e.target.value })}
              placeholder="https://tu-dominio.com/api/webhooks/retell"
              data-testid="webhook-url-input"
            />
            <p className="text-xs text-slate-500">
              Configura esta URL en tu dashboard de Retell para recibir actualizaciones de llamadas.
            </p>
          </div>
          
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <p className="text-sm font-medium text-slate-700 mb-1">URL recomendada:</p>
            <code className="text-sm text-blue-600 break-all">
              {`${window.location.origin}/api/webhooks/retell`}
            </code>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button 
          onClick={handleSave}
          disabled={saving}
          className="bg-blue-600 hover:bg-blue-700"
          data-testid="save-settings-btn"
        >
          {saving ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
              Guardando...
            </>
          ) : (
            <>
              <Save className="w-4 h-4 mr-2" />
              Guardar Configuracion
            </>
          )}
        </Button>
      </div>
    </div>
  );
};

export default Settings;
