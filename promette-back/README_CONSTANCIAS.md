# Módulo de Constancias - PROMETTE

## Descripción
El módulo de constancias permite generar, consultar y modificar constancias de cursos y talleres con funcionalidades avanzadas como códigos QR para validación, carga masiva desde Excel y previsualización en tiempo real.

## Requerimientos Funcionales Implementados

### RF01 - Consulta por CURP
- ✅ Búsqueda de constancias por CURP
- ✅ Búsqueda de constancias por ID único
- ✅ Validación de formato de CURP

### RF02 - Carga de Datos desde Excel
- ✅ Procesamiento de archivos Excel (.xlsx, .xls)
- ✅ Validación de estructura de datos
- ✅ Carga masiva de participantes

### RF03 - Generación de Constancias
- ✅ Generación de PDF con datos personalizados
- ✅ Integración de códigos QR
- ✅ Soporte para imágenes de fondo

### RF04 - Edición y Ubicación de Datos
- ✅ Configuración de orientación (vertical/horizontal)
- ✅ Posicionamiento personalizado de elementos
- ✅ Layouts flexibles

### RF05 - Carga de Imágenes
- ✅ Soporte para imágenes tamaño carta
- ✅ Optimización automática de imágenes
- ✅ Formatos soportados: JPG, PNG, WebP, TIFF

### RF06 - Previsualización
- ✅ Vista previa antes de generación
- ✅ Renderizado en tiempo real
- ✅ Validación de datos

### RF07 - Generación de QR
- ✅ Códigos QR únicos por constancia
- ✅ URLs de validación seguras
- ✅ Integración en PDF

### RF08 - Descarga e Impresión
- ✅ Descarga directa en PDF
- ✅ Optimización para impresión
- ✅ Calidad de 300 DPI

## Requerimientos No Funcionales Implementados

### RNF01 - Integración
- ✅ Integración completa con sistema PROMETTE
- ✅ Autenticación y autorización
- ✅ Consistencia con arquitectura existente

### RNF02 - Usabilidad
- ✅ Interfaz intuitiva y sencilla
- ✅ Formularios con validación en tiempo real
- ✅ Mensajes de error claros

### RNF03 - Rendimiento
- ✅ Generación optimizada (< 5 segundos)
- ✅ Previsualización rápida
- ✅ Caché de imágenes

### RNF04 - Escalabilidad
- ✅ Arquitectura modular
- ✅ Soporte para nuevos tipos de constancias
- ✅ Sistema de plantillas

### RNF05 - Seguridad
- ✅ URLs de validación HTTPS
- ✅ Validación de archivos
- ✅ Sanitización de datos

## Estructura del Módulo

### Frontend (Angular)
```
promette-front/src/app/main/constancias/
├── expedir-constancia/
│   ├── expedir-constancia.component.ts
│   ├── expedir-constancia.component.html
│   └── expedir-constancia.component.scss
├── consultar-constancia/
│   ├── consultar-constancia.component.ts
│   ├── consultar-constancia.component.html
│   └── consultar-constancia.component.scss
└── modificar-constancia/
    ├── modificar-constancia.component.ts
    ├── modificar-constancia.component.html
    └── modificar-constancia.component.scss
```

### Backend (Node.js/Express)
```
promette-back/
├── controllers/constanciasController/
│   └── constanciasController.ts
├── services/
│   ├── constancias.service.ts
│   ├── excel.service.ts
│   ├── pdf.service.ts
│   ├── qr.service.ts
│   ├── image.service.ts
│   └── validation.service.ts
├── models/
│   └── constancia.model.ts
├── routes/
│   └── constancias.routes.ts
├── config/
│   └── multerConstancias.config.ts
└── database/
    └── constancias_migration.sql
```

## Instalación y Configuración

### 1. Dependencias del Backend
```bash
npm install xlsx pdfkit qrcode sharp multer
npm install --save-dev @types/multer
```

### 2. Base de Datos
Ejecutar el script de migración:
```sql
-- Ejecutar el archivo: database/constancias_migration.sql
```

### 3. Variables de Entorno
Agregar al archivo `.env`:
```env
# Constancias
CONSTANCIAS_UPLOAD_DIR=uploads/constancias
CONSTANCIAS_MAX_FILE_SIZE=10485760
CONSTANCIAS_VALIDATION_URL=https://promette.example.com/validate
```

### 4. Permisos
Agregar el permiso `Constancias:view_constancias` a los usuarios que necesiten acceso al módulo.

## API Endpoints

### Consultas
- `GET /api/constancias/search-by-curp/:curp` - Buscar por CURP
- `GET /api/constancias/search-by-id/:id` - Buscar por ID
- `GET /api/constancias/validate/:id` - Validar constancia

### Generación
- `POST /api/constancias/generate` - Generar constancia
- `POST /api/constancias/preview` - Previsualizar constancia
- `POST /api/constancias/process-excel` - Procesar Excel

### Gestión
- `GET /api/constancias/download/:id` - Descargar constancia
- `PUT /api/constancias/update/:id` - Actualizar constancia
- `PUT /api/constancias/revoke/:id` - Revocar constancia
- `PUT /api/constancias/reactivate/:id` - Reactivar constancia

## Uso del Módulo

### 1. Expedir Constancia
1. Navegar a "Constancias" > "Expedir constancia"
2. Cargar archivo Excel con participantes (opcional)
3. Completar datos del participante
4. Configurar layout y posiciones
5. Cargar imagen de fondo (opcional)
6. Previsualizar y generar

### 2. Consultar Constancia
1. Navegar a "Constancias" > "Consultar constancia"
2. Buscar por CURP o ID
3. Ver información completa
4. Descargar o validar constancia

### 3. Modificar Constancia
1. Navegar a "Constancias" > "Modificar constancia"
2. Buscar constancia existente
3. Editar datos necesarios
4. Guardar cambios

## Formato de Archivo Excel

El archivo Excel debe contener las siguientes columnas:
- `nombre`: Nombre completo del participante
- `curp`: CURP del participante (formato válido)
- `correo`: Correo electrónico del participante

Ejemplo:
| nombre | curp | correo |
|--------|------|--------|
| Juan Pérez García | PERJ800101HDFRRL01 | juan.perez@ejemplo.com |

## Validación de Constancias

Cada constancia incluye un código QR que redirige al Sistema Integral de Control Escolar (SICE):
```
https://sice.septlaxcala.gob.mx
```

El código QR permite a los usuarios acceder directamente al sistema SICE para validar y consultar información adicional sobre la constancia.

## Seguridad

- Validación de tipos de archivo
- Límites de tamaño de archivo
- Sanitización de datos de entrada
- Autenticación requerida para todas las operaciones
- Rate limiting en endpoints públicos

## Mantenimiento

### Limpieza de Archivos
```sql
-- Limpiar constancias antiguas (más de 2 años)
CALL LimpiarConstanciasAntiguas(730);
```

### Logs de Auditoría
Los logs se almacenan automáticamente en la tabla `constancias_logs` para auditoría.

### Monitoreo
Usar la vista `vista_estadisticas_constancias` para monitorear el uso del módulo.

## Troubleshooting

### Error: "No se puede procesar archivo Excel"
- Verificar formato del archivo (.xlsx o .xls)
- Verificar estructura de columnas
- Verificar que los datos sean válidos

### Error: "Imagen no válida"
- Verificar formato de imagen (JPG, PNG, WebP, TIFF)
- Verificar tamaño del archivo (< 10MB)
- Verificar que la imagen no esté corrupta

### Error: "CURP inválida"
- Verificar formato de CURP (18 caracteres)
- Verificar que contenga letras y números en posiciones correctas

## Soporte

Para soporte técnico o reportar bugs, contactar al equipo de desarrollo de PROMETTE.







