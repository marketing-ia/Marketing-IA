import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { Phone, Bot, Users, BarChart3, ArrowRight, CheckCircle, Settings } from 'lucide-react';

const LandingPage = () => {
  const { login, user, loading } = useAuth();
  const navigate = useNavigate();

  // If already logged in, redirect to dashboard
  React.useEffect(() => {
    if (user && !loading) {
      navigate('/dashboard');
    }
  }, [user, loading, navigate]);

  const features = [
    {
      icon: Phone,
      title: 'Llamadas Inteligentes',
      description: 'Realiza llamadas salientes y gestiona entrantes con agentes de voz IA'
    },
    {
      icon: Bot,
      title: 'Agentes de Voz IA',
      description: 'Crea y personaliza agentes de voz para diferentes propositos'
    },
    {
      icon: Users,
      title: 'Gestion de Contactos',
      description: 'Organiza tus contactos e historial de llamadas en un solo lugar'
    },
    {
      icon: BarChart3,
      title: 'Dashboard Analitico',
      description: 'Visualiza metricas clave y rendimiento de tu equipo'
    }
  ];

  const benefits = [
    'Transcripciones automaticas de llamadas',
    'Resumenes generados por IA',
    'Importacion masiva de contactos',
    'Control de roles y permisos'
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="mt-4 text-slate-600">Cargando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white" data-testid="landing-page">
      {/* Header */}
      <header className="border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-blue-600 rounded-md flex items-center justify-center">
                <Phone className="w-4 h-4 text-white" />
              </div>
              <span className="text-lg font-semibold text-slate-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
                Call Assistant
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Button 
                variant="outline"
                onClick={() => window.open('https://app.retellai.com', '_blank')}
                className="hidden sm:flex"
                data-testid="config-retell-btn"
              >
                <Settings className="w-4 h-4 mr-2" />
                Configurar Retell AI
              </Button>
              <Button 
                onClick={login}
                className="bg-blue-600 hover:bg-blue-700 text-white"
                data-testid="login-btn"
              >
                Iniciar Sesion
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="hero-pattern absolute inset-0 opacity-50"></div>
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-24 lg:py-32 relative">
          <div className="max-w-3xl">
            <span className="inline-block px-3 py-1 bg-blue-100 text-blue-700 text-xs font-bold uppercase tracking-[0.15em] rounded-full mb-6">
              Asistente de Llamadas con IA
            </span>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-slate-900 leading-tight" style={{ fontFamily: 'Outfit, sans-serif' }}>
              Gestiona tus operaciones telefonicas con inteligencia artificial
            </h1>
            <p className="mt-6 text-lg text-slate-600 leading-relaxed max-w-2xl">
              Call Assistant te permite realizar llamadas salientes, gestionar entrantes y automatizar tu 
              comunicacion con agentes de voz potenciados por Retell AI.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row gap-4">
              <Button 
                onClick={login}
                size="lg"
                className="bg-blue-600 hover:bg-blue-700 text-white px-8"
                data-testid="get-started-btn"
              >
                Comenzar Ahora
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
              Todo lo que necesitas para gestionar llamadas
            </h2>
            <p className="mt-4 text-slate-600 max-w-2xl mx-auto">
              Una plataforma completa para tu equipo de comunicaciones
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <div 
                key={index}
                className="bg-white border border-slate-200 rounded-md p-6 transition-shadow hover:shadow-md"
                data-testid={`feature-card-${index}`}
              >
                <div className="w-10 h-10 bg-blue-100 rounded-md flex items-center justify-center mb-4">
                  <feature.icon className="w-5 h-5 text-blue-600" strokeWidth={1.5} />
                </div>
                <h3 className="text-lg font-medium text-slate-900 mb-2" style={{ fontFamily: 'Outfit, sans-serif' }}>
                  {feature.title}
                </h3>
                <p className="text-sm text-slate-600">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-900 mb-6" style={{ fontFamily: 'Outfit, sans-serif' }}>
                Potenciado por Retell AI
              </h2>
              <p className="text-slate-600 mb-8">
                Integra la tecnologia de voz mas avanzada para automatizar y mejorar tus comunicaciones con clientes.
              </p>
              <ul className="space-y-4">
                {benefits.map((benefit, index) => (
                  <li key={index} className="flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                    <span className="text-slate-700">{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="relative">
              <div className="aspect-video bg-slate-100 rounded-lg overflow-hidden border border-slate-200">
                <img 
                  src="https://images.unsplash.com/photo-1757101608973-48dd82b6ee7c?crop=entropy&cs=srgb&fm=jpg&w=800&q=80"
                  alt="Call Center Dashboard"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-blue-600">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 text-center">
          <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-white mb-4" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Comienza a gestionar tus llamadas hoy
          </h2>
          <p className="text-blue-100 mb-8 max-w-2xl mx-auto">
            Accede a tu cuenta con Google y empieza a usar Call Assistant en minutos.
          </p>
          <Button 
            onClick={login}
            size="lg"
            variant="secondary"
            className="bg-white text-blue-600 hover:bg-blue-50"
            data-testid="cta-login-btn"
          >
            Acceder con Google
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 py-8">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 bg-blue-600 rounded flex items-center justify-center">
                <Phone className="w-3 h-3 text-white" />
              </div>
              <span className="text-sm text-slate-600">Call Assistant</span>
            </div>
            <p className="text-sm text-slate-500">
              Desarrollado con Retell AI
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
