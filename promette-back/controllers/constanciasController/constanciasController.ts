import { Request, Response } from 'express';
import { ConstanciasService } from '../../services/constancias.service';
import { ExcelService } from '../../services/excel.service';
import { PDFService } from '../../services/pdf.service';
import { QRService } from '../../services/qr.service';
import { ImageService } from '../../services/image.service';
import { ValidationService } from '../../services/validation.service';

export class ConstanciasController {
  private constanciasService: ConstanciasService;
  private excelService: ExcelService;
  private pdfService: PDFService;
  private qrService: QRService;
  private imageService: ImageService;
  private validationService: ValidationService;

  constructor() {
    this.constanciasService = new ConstanciasService();
    this.excelService = new ExcelService();
    this.pdfService = new PDFService();
    this.qrService = new QRService();
    this.imageService = new ImageService();
    this.validationService = new ValidationService();
  }

  /**
   * RF01 - Consulta por Folio
   */
  public searchByFolio = async (req: Request, res: Response): Promise<void> => {
    try {
      const { folio } = req.params;
      
      if (!folio || folio.trim() === '') {
        res.status(400).json({
          success: false,
          message: 'Folio requerido'
        });
        return;
      }

      const constancia = await this.constanciasService.findByFolio(folio);
      
      if (!constancia) {
        res.status(404).json({
          success: false,
          message: 'No se encontró ninguna constancia con ese folio'
        });
        return;
      }

      res.json({
        success: true,
        data: constancia
      });
    } catch (error) {
      console.error('Error buscando constancia por folio:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  };

  /**
   * RF01 - Consulta por CURP (mantener para compatibilidad)
   */
  public searchByCURP = async (req: Request, res: Response): Promise<void> => {
    try {
      const { curp } = req.params;
      
      if (!this.validationService.validateCURP(curp)) {
        res.status(400).json({
          success: false,
          message: 'CURP inválida'
        });
        return;
      }

      const constancias = await this.constanciasService.findAllByCURP(curp);
      
      if (!constancias || constancias.length === 0) {
        res.status(404).json({
          success: false,
          message: 'No se encontró ninguna constancia con esa CURP'
        });
        return;
      }

      res.json({
        success: true,
        data: constancias
      });
    } catch (error) {
      console.error('Error buscando constancia por CURP:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  };

  /**
   * RF01 - Consulta por ID
   */
  public searchById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      
      const constancia = await this.constanciasService.findById(id);
      
      if (!constancia) {
        res.status(404).json({
          success: false,
          message: 'No se encontró ninguna constancia con ese ID'
        });
        return;
      }

      res.json({
        success: true,
        data: constancia
      });
    } catch (error) {
      console.error('Error buscando constancia por ID:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  };

  /**
   * RF02 - Carga de Datos desde Excel
   */
  public processExcel = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'No se proporcionó archivo Excel'
        });
        return;
      }

      const participants = await this.excelService.processParticipantsFile(req.file);
      
      res.json({
        success: true,
        data: participants,
        message: `Se procesaron ${participants.length} participantes`
      });
    } catch (error) {
      console.error('Error procesando archivo Excel:', error);
      res.status(500).json({
        success: false,
        message: 'Error al procesar el archivo Excel'
      });
    }
  };

  /**
   * RF02.1 - Generación Masiva de Constancias desde Excel
   */
  public generateBulkConstancias = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'No se proporcionó archivo Excel'
        });
        return;
      }

      const participants = await this.excelService.processParticipantsFile(req.file);
      
      if (participants.length === 0) {
        res.status(400).json({
          success: false,
          message: 'No se encontraron participantes válidos en el archivo Excel'
        });
        return;
      }

      // En generación masiva desde Excel NO se procesa imagen de fondo desde req.file,
      // ya que req.file es el Excel. Si se desea imagen de fondo, se debe manejar
      // por registro o usar el fondo por defecto en PDFService.
      let processedImage: string | undefined = undefined;

      const generatedConstancias = [];
      const errors = [];

      // Generar constancias una por una
      for (let i = 0; i < participants.length; i++) {
        const participant = participants[i];
        
        try {
          // Generar ID único para la constancia
          const constanciaId = this.constanciasService.generateId();
          
          // Generar folio único para la constancia
          const folio = this.constanciasService.generateFolio();
          
          // Generar URL de validación con folio
          const validationUrl = `https://sistemaintegral.septlaxcala.gob.mx/validacion/verificaCertO.php?${folio}`;
          
          // Generar código QR
          const qrCode = await this.qrService.generateQR(validationUrl);
          
          // Crear fecha de emisión local
          const now = new Date();
          const fechaEmision = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          
          // Crear constancia
          const constancia = await this.constanciasService.create({
            id: constanciaId,
            folio,
            nombre: participant.nombre,
            curp: participant.curp,
            correo: participant.correo,
            curso: participant.curso,
            duracion: participant.duracion,
            fechaInicio: participant.fechaInicio,
            fechaFin: participant.fechaFin,
            fechaEmision,
            orientacion: 'vertical',
            posicionX: 5,
            posicionY: 5,
            imagenFondo: processedImage,
            qrCode,
            validationUrl,
            estado: 'activa'
          });

          generatedConstancias.push({
            id: constancia.id,
            folio: constancia.folio,
            nombre: constancia.nombre,
            curso: constancia.curso
          });

        } catch (error) {
          console.error(`Error generando constancia para participante ${i + 1}:`, error);
          errors.push({
            participante: i + 1,
            nombre: participant.nombre,
            error: error instanceof Error ? error.message : 'Error desconocido'
          });
        }
      }

      res.json({
        success: true,
        data: {
          total: participants.length,
          generadas: generatedConstancias.length,
          errores: errors.length,
          constancias: generatedConstancias,
          erroresDetalle: errors
        },
        message: `Se generaron ${generatedConstancias.length} de ${participants.length} constancias`
      });

    } catch (error) {
      console.error('Error generando constancias masivamente:', error);
      res.status(500).json({
        success: false,
        message: 'Error al generar constancias masivamente'
      });
    }
  };

  /**
   * RF03 - Generación de Constancias
   */
  public generateConstancia = async (req: Request, res: Response): Promise<void> => {
    try {
      const data = JSON.parse(req.body.data);
      // Normalizar fechas desde formato dd/MM/yyyy a yyyy-MM-dd si aplica
      const normalizeDate = (s: string) => {
        if (!s || typeof s !== 'string') return s;
        const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (m) {
          const [_, d, mo, y] = m;
          return `${y}-${mo}-${d}`; // yyyy-MM-dd
        }
        return s;
      };
      data.fechaInicio = normalizeDate(data.fechaInicio);
      data.fechaFin = normalizeDate(data.fechaFin);
      const imageFile = req.file;

      // Validar datos requeridos
      if (!this.validationService.validateConstanciaData(data)) {
        res.status(400).json({
          success: false,
          message: 'Datos de constancia inválidos'
        });
        return;
      }

      // Generar ID único para la constancia
      const constanciaId = this.constanciasService.generateId();
      
      // Generar folio único para la constancia
      const folio = this.constanciasService.generateFolio();
      
      // Generar URL de validación con folio
      const validationUrl = `https://sistemaintegral.septlaxcala.gob.mx/validacion/verificaCertO.php?${folio}`;
      
      // Generar código QR
      const qrCode = await this.qrService.generateQR(validationUrl);
      
      // Procesar imagen de fondo si se proporciona
      let processedImage = null;
      if (imageFile) {
        processedImage = await this.imageService.processBackgroundImage(imageFile);
      }

      // Crear fecha de emisión local (sin desfase de zona horaria)
      const now = new Date();
      const fechaEmisionLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      
      // Log para depuración
      console.log('🔍 Debug fechas:');
      console.log('  - Fecha actual (now):', now.toISOString());
      console.log('  - Fecha emisión local:', fechaEmisionLocal.toISOString());
      console.log('  - Fecha emisión local (formato local):', fechaEmisionLocal.toLocaleDateString('es-MX'));

      // Crear constancia en base de datos
      const constanciaData = {
        id: constanciaId,
        folio: folio,
        ...data,
        qrCode,
        validationUrl,
        fechaEmision: fechaEmisionLocal,
        estado: 'activa',
        imagenFondo: processedImage
      };

      const savedConstancia = await this.constanciasService.create(constanciaData);

      // Generar PDF
      const pdfBuffer = await this.pdfService.generateConstanciaPDF({
        ...savedConstancia,
        qrCode
      } as any);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="constancia_${data.nombre.replace(/\s+/g, '_')}.pdf"`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error('Error generando constancia:', error);
      res.status(500).json({
        success: false,
        message: 'Error al generar la constancia'
      });
    }
  };

  /**
   * RF06 - Previsualización
   */
  public previewConstancia = async (req: Request, res: Response): Promise<void> => {
    try {
      const data = JSON.parse(req.body.data);
      const normalizeDate = (s: string) => {
        if (!s || typeof s !== 'string') return s;
        const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (m) {
          const [_, d, mo, y] = m;
          return `${y}-${mo}-${d}`;
        }
        return s;
      };
      data.fechaInicio = normalizeDate(data.fechaInicio);
      data.fechaFin = normalizeDate(data.fechaFin);
      const imageFile = req.file;

      // Validar datos requeridos
      if (!this.validationService.validateConstanciaData(data)) {
        res.status(400).json({
          success: false,
          message: 'Datos de constancia inválidos'
        });
        return;
      }

      // Procesar imagen de fondo si se proporciona
      let processedImage = null;
      if (imageFile) {
        processedImage = await this.imageService.processBackgroundImage(imageFile);
      }

      // Generar URL de validación temporal y QR para previsualización
      const tempId = this.constanciasService.generateId();
      const validationUrl = `https://sistemaintegral.septlaxcala.gob.mx/validacion/verificaCertO.php?${tempId}`;
      const qrCode = await this.qrService.generateQR(validationUrl);

      // Generar previsualización con QR
      const previewBuffer = await this.pdfService.generatePreview({
        ...data,
        imagenFondo: processedImage,
        qrCode,
        validationUrl
      });

      res.setHeader('Content-Type', 'image/png');
      res.send(previewBuffer);
    } catch (error) {
      console.error('Error generando previsualización:', error);
      res.status(500).json({
        success: false,
        message: 'Error al generar la previsualización'
      });
    }
  };

  /**
   * RF08 - Descarga de Constancia
   */
  public downloadConstancia = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      
      const constancia = await this.constanciasService.findById(id);
      
      if (!constancia) {
        res.status(404).json({
          success: false,
          message: 'Constancia no encontrada'
        });
        return;
      }

      // Generar PDF
      const pdfBuffer = await this.pdfService.generateConstanciaPDF(constancia as any);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="constancia_${constancia.nombre.replace(/\s+/g, '_')}.pdf"`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error('Error descargando constancia:', error);
      res.status(500).json({
        success: false,
        message: 'Error al descargar la constancia'
      });
    }
  };

  /**
   * RF07 - Validación de Constancia
   */
  public validateConstancia = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      
      const constancia = await this.constanciasService.findById(id);
      
      if (!constancia) {
        res.status(404).json({
          success: false,
          message: 'Constancia no encontrada o inválida'
        });
        return;
      }

      res.json({
        success: true,
        data: {
          valida: constancia.estado === 'activa',
          constancia: {
            nombre: constancia.nombre,
            curso: constancia.curso,
            fechaEmision: constancia.fechaEmision,
            estado: constancia.estado
          }
        }
      });
    } catch (error) {
      console.error('Error validando constancia:', error);
      res.status(500).json({
        success: false,
        message: 'Error al validar la constancia'
      });
    }
  };

  /**
   * Actualizar Constancia
   */
  public updateConstancia = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const data = JSON.parse(req.body.data);
      const normalizeDate = (s: string) => {
        if (!s || typeof s !== 'string') return s;
        const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (m) {
          const [_, d, mo, y] = m;
          return `${y}-${mo}-${d}`;
        }
        return s;
      };
      if (data.fechaInicio) data.fechaInicio = normalizeDate(data.fechaInicio);
      if (data.fechaFin) data.fechaFin = normalizeDate(data.fechaFin);
      const imageFile = req.file;

      // Validar datos requeridos
      if (!this.validationService.validateConstanciaData(data)) {
        res.status(400).json({
          success: false,
          message: 'Datos de constancia inválidos'
        });
        return;
      }

      // Procesar nueva imagen de fondo si se proporciona
      if (imageFile) {
        data.imagenFondo = await this.imageService.processBackgroundImage(imageFile);
      }

      const updatedConstancia = await this.constanciasService.update(id, data);
      
      if (!updatedConstancia) {
        res.status(404).json({
          success: false,
          message: 'Constancia no encontrada'
        });
        return;
      }

      res.json({
        success: true,
        data: updatedConstancia,
        message: 'Constancia actualizada exitosamente'
      });
    } catch (error) {
      console.error('Error actualizando constancia:', error);
      res.status(500).json({
        success: false,
        message: 'Error al actualizar la constancia'
      });
    }
  };

  /**
   * Revocar Constancia
   */
  public revokeConstancia = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      
      const updatedConstancia = await this.constanciasService.updateStatus(id, 'revocada');
      
      if (!updatedConstancia) {
        res.status(404).json({
          success: false,
          message: 'Constancia no encontrada'
        });
        return;
      }

      res.json({
        success: true,
        data: updatedConstancia,
        message: 'Constancia revocada exitosamente'
      });
    } catch (error) {
      console.error('Error revocando constancia:', error);
      res.status(500).json({
        success: false,
        message: 'Error al revocar la constancia'
      });
    }
  };

  /**
   * Reactivar Constancia
   */
  public reactivateConstancia = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      
      const updatedConstancia = await this.constanciasService.updateStatus(id, 'activa');
      
      if (!updatedConstancia) {
        res.status(404).json({
          success: false,
          message: 'Constancia no encontrada'
        });
        return;
      }

      res.json({
        success: true,
        data: updatedConstancia,
        message: 'Constancia reactivada exitosamente'
      });
    } catch (error) {
      console.error('Error reactivando constancia:', error);
      res.status(500).json({
        success: false,
        message: 'Error al reactivar la constancia'
      });
    }
  };

  /**
   * Debug - Ver datos raw de la base de datos
   */
  public debugConstanciaData = async (req: Request, res: Response): Promise<void> => {
    try {
      const { curp } = req.params;
      
      if (!this.validationService.validateCURP(curp)) {
        res.status(400).json({
          success: false,
          message: 'CURP inválida'
        });
        return;
      }

      const rawData = await this.constanciasService.getRawDataByCURP(curp);
      
      res.json({
        success: true,
        data: rawData
      });
    } catch (error) {
      console.error('Error obteniendo datos raw:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  };

  /**
   * Regenerar QR Code de una constancia
   */
  public regenerateQR = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      
      const constancia = await this.constanciasService.findById(id);
      
      if (!constancia) {
        res.status(404).json({
          success: false,
          message: 'Constancia no encontrada'
        });
        return;
      }

      // Generar nuevo código QR
      const qrCode = await this.qrService.generateQR(constancia.validationUrl);
      
      // Actualizar la constancia con el nuevo QR code
      const updatedConstancia = await this.constanciasService.update(id, { qrCode });
      
      if (!updatedConstancia) {
        res.status(500).json({
          success: false,
          message: 'Error al actualizar la constancia'
        });
        return;
      }

      res.json({
        success: true,
        data: qrCode,
        message: 'QR Code regenerado exitosamente'
      });
    } catch (error) {
      console.error('Error regenerando QR code:', error);
      res.status(500).json({
        success: false,
        message: 'Error al regenerar el QR code'
      });
    }
  };

  /**
   * Debug - Ver todas las constancias (para obtener CURPs de prueba)
   */
  public debugAllConstancias = async (req: Request, res: Response): Promise<void> => {
    try {
      const allData = await this.constanciasService.getAllConstanciasForDebug();
      
      res.json({
        success: true,
        data: allData
      });
    } catch (error) {
      console.error('Error obteniendo todas las constancias:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  };

  /**
   * Descargar plantilla Excel
   */
  public downloadExcelTemplate = async (req: Request, res: Response): Promise<void> => {
    try {
      const templateBuffer = this.excelService.generateTemplate();
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="plantilla_constancias.xlsx"');
      res.send(templateBuffer);
    } catch (error) {
      console.error('Error generando plantilla Excel:', error);
      res.status(500).json({
        success: false,
        message: 'Error al generar la plantilla Excel'
      });
    }
  };
}

