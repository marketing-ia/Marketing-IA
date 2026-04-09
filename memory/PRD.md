# Call Assistant - PRD (Product Requirements Document)

## Problema Original
Construir una aplicación web interna llamada "Call Assistant" para gestionar operaciones telefónicas asistidas por IA únicamente con la integración de Retell AI.

## Arquitectura
- **Frontend**: React 19 con Tailwind CSS, Shadcn UI, Recharts
- **Backend**: FastAPI con Motor (MongoDB async driver)
- **Database**: MongoDB
- **Auth**: Emergent Google OAuth
- **Voice AI**: Retell AI SDK

## User Personas
1. **Owner**: Control total, configura integraciones y API keys
2. **Admin**: Gestiona agentes, usuarios, llamadas
3. **Staff**: Realiza llamadas, gestiona contactos

## Requisitos Core (Estáticos)
- [x] Landing page con botón de login
- [x] Autenticación con Google OAuth (Emergent)
- [x] Sistema de roles (Owner, Admin, Staff)
- [x] Dashboard con métricas
- [x] Gestión de contactos (CRUD + CSV import)
- [x] Gestión de llamadas
- [x] AI Agents management
- [x] Gestión de usuarios
- [x] Configuración de Retell AI

## Implementado (2026-04-09)
- [x] Backend completo con todos los endpoints
- [x] Integración con Retell AI SDK
- [x] Frontend con todas las páginas
- [x] Sistema de autenticación
- [x] Dashboard con gráficos
- [x] CRUD de contactos
- [x] Importación CSV de contactos
- [x] Flujo de lanzamiento de llamadas (3 pasos)
- [x] Gestión de AI Agents
- [x] Gestión de usuarios y roles
- [x] Configuración de API key y número de teléfono

## Backlog Priorizado

### P0 (Bloqueadores)
- Ninguno

### P1 (Alta prioridad)
- [ ] Configurar webhook URL en Retell para recibir actualizaciones en tiempo real
- [ ] Probar con API key real de Retell

### P2 (Media prioridad)
- [ ] Filtros de fecha en dashboard
- [ ] Paginación en tablas
- [ ] Exportación de historial de llamadas

### P3 (Baja prioridad)
- [ ] Notificaciones en tiempo real
- [ ] Reportes avanzados
- [ ] Templates de agentes predefinidos

## Próximas Tareas
1. El usuario debe configurar su API Key de Retell en Settings
2. Configurar el número de teléfono desde el cual se harán las llamadas
3. Crear al menos un AI Agent antes de realizar llamadas
4. Probar el flujo completo de llamadas
