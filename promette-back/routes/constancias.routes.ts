import { Router } from 'express';
import { ConstanciasController } from '../controllers/constanciasController/constanciasController';
import { uploadConstancias, uploadExcel, uploadImage } from '../config/multerConstancias.config';
import { rateLimitConfig } from '../config/rateLimit.config';

const router = Router();
const constanciasController = new ConstanciasController();

// Aplicar rate limiting
router.use(rateLimitConfig);

/**
 * RF01 - Consulta por Folio
 * GET /api/constancias/search-by-folio/:folio
 */
router.get('/search-by-folio/:folio', constanciasController.searchByFolio);

/**
 * RF01 - Consulta por CURP (mantener para compatibilidad)
 * GET /api/constancias/search-by-curp/:curp
 */
router.get('/search-by-curp/:curp', constanciasController.searchByCURP);

/**
 * RF01 - Consulta por ID
 * GET /api/constancias/search-by-id/:id
 */
router.get('/search-by-id/:id', constanciasController.searchById);

/**
 * RF02 - Carga de Datos desde Excel
 * POST /api/constancias/process-excel
 */
router.post('/process-excel', uploadExcel.single('excel'), constanciasController.processExcel);

/**
 * RF02.1 - Generación Masiva de Constancias desde Excel
 * POST /api/constancias/generate-bulk
 */
router.post('/generate-bulk', uploadExcel.single('excel'), constanciasController.generateBulkConstancias);

/**
 * RF03 - Generación de Constancias
 * POST /api/constancias/generate
 */
router.post('/generate', uploadImage.single('image'), constanciasController.generateConstancia);

/**
 * RF06 - Previsualización
 * POST /api/constancias/preview
 */
router.post('/preview', uploadImage.single('image'), constanciasController.previewConstancia);

/**
 * RF08 - Descarga de Constancia
 * GET /api/constancias/download/:id
 */
router.get('/download/:id', constanciasController.downloadConstancia);

/**
 * RF07 - Validación de Constancia
 * GET /api/constancias/validate/:id
 */
router.get('/validate/:id', constanciasController.validateConstancia);

/**
 * Actualizar Constancia
 * PUT /api/constancias/update/:id
 */
router.put('/update/:id', uploadImage.single('image'), constanciasController.updateConstancia);

/**
 * Regenerar QR Code
 * GET /api/constancias/:id/qr
 */
router.get('/:id/qr', constanciasController.regenerateQR);

/**
 * Revocar Constancia
 * PUT /api/constancias/revoke/:id
 */
router.put('/revoke/:id', constanciasController.revokeConstancia);

/**
 * Reactivar Constancia
 * PUT /api/constancias/reactivate/:id
 */
router.put('/reactivate/:id', constanciasController.reactivateConstancia);

/**
 * Debug - Ver datos raw de la base de datos
 * GET /api/constancias/debug/:curp
 */
router.get('/debug/:curp', constanciasController.debugConstanciaData);

/**
 * Debug - Ver todas las constancias
 * GET /api/constancias/debug-all
 */
router.get('/debug-all', constanciasController.debugAllConstancias);

/**
 * Descargar plantilla Excel
 * GET /api/constancias/download-template
 */
router.get('/download-template', constanciasController.downloadExcelTemplate);

export default router;
