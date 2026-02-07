import PDFDocument from 'pdfkit';
import * as QRCode from 'qrcode';
import { Constancia } from '../models/constancia.model';
import * as path from 'path';
import * as fs from 'fs';
import sharp from 'sharp';

export interface PDFConstanciaData extends Omit<Constancia, 'qrCode'> {
  qrCode: string;
}

export class PDFService {
  private readonly CM_TO_PX = 300 / 2.54; // 300 DPI -> ~118.11 px/cm (for PNG preview)
  private readonly CM_TO_PT = 72 / 2.54;  // PDF points -> ~28.346 pt/cm (for PDF)

  // Parsear fecha 'YYYY-MM-DD' como fecha LOCAL (evita desfase por UTC)
  private parseLocalDate(dateStr: string | Date | undefined | null): Date {
    if (!dateStr) return new Date();
    if (dateStr instanceof Date) {
      // Si ya es un Date, extraer solo la fecha sin conversión de zona horaria
      const year = dateStr.getUTCFullYear();
      const month = dateStr.getUTCMonth();
      const day = dateStr.getUTCDate();
      return new Date(year, month, day, 0, 0, 0, 0);
    }
    // Si viene como 'YYYY-MM-DD', construir Date local
    const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(String(dateStr));
    if (m) {
      const y = Number(m[1]);
      const mo = Number(m[2]) - 1;
      const d = Number(m[3]);
      return new Date(y, mo, d, 0, 0, 0, 0);
    }
    // Fallback: confiar en Date
    return new Date(dateStr);
  }

  private resolveImagePath(imageRef?: string): string | null {
    if (!imageRef) return null;
    if (path.isAbsolute(imageRef)) return imageRef;
    const candidate = path.join(process.cwd(), 'uploads', 'constancias', imageRef);
    if (fs.existsSync(candidate)) return candidate;
    if (fs.existsSync(imageRef)) return imageRef;
    return null;
  }

  private getDefaultImages() {
    return {
      logoSepe: path.join(process.cwd(), 'public', 'logo-sin-relleno.jpeg'), // Logo sin fondo original
      flor: path.join(process.cwd(), 'public', 'flor-sin-fondo.jpeg'), // Flor sin fondo original
      // Usar los fondos proporcionados en el frontend por nombre exacto
      fondoHorizontal: path.join(process.cwd(), '..', 'promette-front', 'src', 'assets', 'images', 'Fondo Horizontal.jpg'),
      fondoVertical: path.join(process.cwd(), '..', 'promette-front', 'src', 'assets', 'images', 'Fondo Vertical.jpg')
    };
  }

  private cmToPx(valueCm: number): number {
    if (typeof valueCm !== 'number' || isNaN(valueCm)) return 0;
    return valueCm * this.CM_TO_PX;
  }

  private cmToPt(valueCm: number): number {
    if (typeof valueCm !== 'number' || isNaN(valueCm)) return 0;
    return valueCm * this.CM_TO_PT;
  }
  /**
   * Generar PDF de constancia
   */
  async generateConstanciaPDF(constanciaData: PDFConstanciaData): Promise<Buffer> {
    return new Promise(async (resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: constanciaData.orientacion === 'horizontal' ? 'A4' : 'A4',
          layout: constanciaData.orientacion === 'horizontal' ? 'landscape' : 'portrait'
        });

        const buffers: Buffer[] = [];
        
        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => {
          const pdfData = Buffer.concat(buffers);
          resolve(pdfData);
        });

        // Configurar márgenes
        const margin = 50;
        const pageWidth = doc.page.width;
        const pageHeight = doc.page.height;
        const defaultImages = this.getDefaultImages();

        // Determinar orientación una sola vez al inicio
        const isLandscape = constanciaData.orientacion === 'horizontal';

        // Agregar imagen de fondo adaptada a orientación con alta calidad
        try {
          let backgroundPath: string | null = null;
          
          // Priorizar imagen de fondo personalizada si existe
          if (constanciaData.imagenFondo) {
            const customImagePath = this.resolveImagePath(constanciaData.imagenFondo);
            if (customImagePath && fs.existsSync(customImagePath)) {
              backgroundPath = customImagePath;
            }
          }
          
          // Si no hay imagen personalizada, usar fondo por defecto según orientación
          if (!backgroundPath) {
            backgroundPath = isLandscape
              ? defaultImages.fondoHorizontal
              : defaultImages.fondoVertical;
          }

          if (backgroundPath && fs.existsSync(backgroundPath)) {
            // Procesar imagen con alta calidad y resolución mejorada
            const bgBuffer = await sharp(backgroundPath)
              .resize(Math.ceil(pageWidth), Math.ceil(pageHeight), {
                fit: 'cover',
                position: 'center',
                kernel: sharp.kernel.lanczos3, // Mejor algoritmo de redimensionamiento
                withoutEnlargement: false
              })
              .jpeg({
                quality: 95, // Alta calidad
                progressive: true,
                mozjpeg: true // Usar mozjpeg para mejor compresión
              })
              .toBuffer();

            // Dibujar imagen de fondo con alta calidad
            doc.image(bgBuffer, 0, 0, {
              width: pageWidth,
              height: pageHeight
            });
          }
        } catch (error) {
          console.warn('Error cargando imagen de fondo:', error);
        }

        // Quitar todos los logos e imágenes adicionales: solo mostrar el fondo especificado
        
        // Ajustar espaciado del contenido principal con más espacio para logos grandes
        const titleFontSize = isLandscape ? 42 : 48;
        const titleY = isLandscape ? margin + 70 : margin + 90;  // Más espacio para logos grandes
        const subtitleY = isLandscape ? titleY + 50 : titleY + 60;
        const bodyStartY = isLandscape ? subtitleY + 35 : subtitleY + 40;

        doc.fontSize(24)
           .fillColor('#2c3e50')
           .font('Helvetica-Bold');

        // Título principal estilizado al centro
        const titleText = 'CONSTANCIA';
        doc.fillColor('#2EC4C7') // aqua
           .font('Helvetica-Bold')
           .fontSize(titleFontSize)
           .text(titleText, 0, titleY, { width: pageWidth, align: 'center' });
        
        // Subtítulo "a:" como en el ejemplo
        doc.fillColor('#000000')
           .font('Helvetica-Bold')
           .fontSize(12)
           .text('a:', 0, subtitleY, { width: pageWidth, align: 'center' });

        // Texto del cuerpo (centrado)
        doc.fontSize(14)
           .fillColor('#34495e')
           .font('Helvetica');

        const bodyY = bodyStartY;
        const contentWidth = pageWidth - margin * 2;

        // Texto de la constancia (centrado)
        const constanciaText = `La Secretaría de Educación Pública del Estado y la
Unidad de Servicios Educativos del Estado de Tlaxcala otorgan la presente`;
        doc.text(constanciaText, margin, bodyY, { width: contentWidth, align: 'center' });

        // Espaciado mucho más generoso para mejor legibilidad
        const lineSpacing = isLandscape ? 35 : 45;  // Espaciado aumentado significativamente
        const nameY = bodyY + lineSpacing;
        const participacionY = nameY + (isLandscape ? 45 : 55);  // Más espacio después del nombre
        const cursoY = participacionY + (isLandscape ? 35 : 40);
        const fechasY = cursoY + (isLandscape ? 45 : 55);       // Más espacio después del curso
        const duracionY = fechasY + (isLandscape ? 30 : 35);
        const validezY = duracionY + (isLandscape ? 35 : 45);
        const emisionY = validezY + (isLandscape ? 30 : 35);

        // Nombre del participante: directamente debajo de la línea anterior, centrado
        const nameFontSize = isLandscape ? 18 : 22;
        doc.fontSize(nameFontSize)
           .fillColor('#5E2CA5')
           .font('Helvetica-Bold');
        
        const nombreText = `${String(constanciaData.nombre || '').toUpperCase()}`;
        doc.text(nombreText, margin, nameY, { width: contentWidth, align: 'center' });

        // Texto de participación
        doc.fontSize(12)
           .fillColor('#111111')
           .font('Helvetica')
           .text('Por su valiosa participación en el curso', margin, participacionY, { width: contentWidth, align: 'center' });

        // Nombre del curso destacado
        const cursoFontSize = isLandscape ? 14 : 16;
        doc.fontSize(cursoFontSize)
           .fillColor('#5E2CA5')
           .font('Helvetica-Bold');
        const cursoNombreText = `${String(constanciaData.curso || '').toUpperCase()}`;
        doc.text(cursoNombreText, margin, cursoY, { width: contentWidth, align: 'center' });

        // Fechas
        doc.fontSize(12)
           .fillColor('#34495e')
           .font('Helvetica');
        
        const fechaInicio = this.parseLocalDate(constanciaData.fechaInicio).toLocaleDateString('es-MX');
        const fechaFin = this.parseLocalDate(constanciaData.fechaFin).toLocaleDateString('es-MX');
        
        const fechasText = `En fechas del ${String(fechaInicio).toUpperCase()} al ${String(fechaFin).toUpperCase()}`;
        doc.fillColor('#34495e').font('Helvetica').fontSize(12)
           .text(fechasText, margin, fechasY, { width: contentWidth, align: 'center' });

        // Duración
        const duracion = (constanciaData as any).duracion ?? this.calculateDuration(constanciaData.fechaInicio, constanciaData.fechaFin);
        const duracionText = `Con una duración de ${duracion} horas`;
        doc.text(duracionText, margin, duracionY, { width: contentWidth, align: 'center' });

        // Texto de validez
        doc.fontSize(12)
           .fillColor('#34495e')
           .font('Helvetica');
        
        const validezText = `Se extiende la presente constancia para los fines que al interesado convengan.`;
        doc.text(validezText, margin, validezY, { width: contentWidth, align: 'center' });

        // Fecha de emisión
        const fechaEmisionObj = this.parseLocalDate(constanciaData.fechaEmision as any);
        const fechaEmision = fechaEmisionObj.toLocaleDateString('es-MX');
        const emisionText = `EMITIDA EL ${String(fechaEmision).toUpperCase()}`;
        
        // Log para depuración
        console.log('🔍 Debug PDF fecha emisión:');
        console.log('  - fechaEmision original:', constanciaData.fechaEmision);
        console.log('  - fechaEmision parseada:', fechaEmisionObj.toISOString());
        console.log('  - fechaEmision formateada:', fechaEmision);
        doc.text(emisionText, margin, emisionY, { width: contentWidth, align: 'center' });

        // Código QR en esquina inferior derecha, con margen adecuado
        if (constanciaData.qrCode) {
          try {
            const qrSizePt = isLandscape ? 90 : 110; // QR un poco más pequeño
            const qrMarginPt = 30; // Margen fijo más grande
            let qrBuffer: Buffer;
            if (typeof constanciaData.qrCode === 'string' && constanciaData.qrCode.startsWith('data:image')) {
              const base64 = constanciaData.qrCode.split(',')[1] || '';
              qrBuffer = Buffer.from(base64, 'base64');
            } else {
              qrBuffer = await QRCode.toBuffer(constanciaData.qrCode, { width: qrSizePt, margin: 1 });
            }
            const qrX = pageWidth - qrMarginPt - qrSizePt;
            const qrY = pageHeight - qrMarginPt - qrSizePt;
            doc.image(qrBuffer, qrX, qrY, {
              width: qrSizePt,
              height: qrSizePt
            });
          } catch (error) {
            console.warn('Error generando código QR:', error);
          }
        }

        // Finalizar documento
        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Generar previsualización de constancia
   */
  async generatePreview(constanciaData: any): Promise<Buffer> {
    // Renderizar PNG para previsualización, respetando orientación y centrado
    const isLandscape = String(constanciaData.orientacion || 'vertical') === 'horizontal';
    const width = isLandscape ? 3508 : 2480;   // A4 @ 300 DPI
    const height = isLandscape ? 2480 : 3508;  // A4 @ 300 DPI
    const defaultImages = this.getDefaultImages();
    
    // Determinar imagen de fondo según orientación, priorizando imagen personalizada
    let bgPath: string | null = null;
    
    // Priorizar imagen de fondo personalizada si existe
    if (constanciaData.imagenFondo) {
      const customImagePath = this.resolveImagePath(constanciaData.imagenFondo);
      if (customImagePath && fs.existsSync(customImagePath)) {
        bgPath = customImagePath;
      }
    }
    
    // Si no hay imagen personalizada, usar fondo por defecto según orientación
    if (!bgPath) {
      bgPath = isLandscape
        ? defaultImages.fondoHorizontal
        : defaultImages.fondoVertical;
    }

    const base = bgPath && fs.existsSync(bgPath)
      ? await sharp(bgPath)
          .resize(width, height, { 
            fit: 'cover', 
            position: 'center',
            kernel: sharp.kernel.lanczos3, // Mejor algoritmo de redimensionamiento
            withoutEnlargement: false
          })
          .jpeg({
            quality: 95, // Alta calidad
            progressive: true,
            mozjpeg: true // Usar mozjpeg para mejor compresión
          })
          .toBuffer()
      : await sharp({ create: { width, height, channels: 3, background: { r: 255, g: 255, b: 255 } } }).png().toBuffer();

    // Texto centrado como en el PDF, con espaciado aumentado
    const PT_TO_PX = 300 / 72;
    const marginPx = Math.round(50 * PT_TO_PX);
    // Usar los mismos valores corregidos que en el PDF
    const titleY = isLandscape ? 50 + 70 : 50 + 90;  // Mismo espaciado que PDF
    const subtitleY = titleY + (isLandscape ? 50 : 60);
    const bodyStartY = subtitleY + (isLandscape ? 35 : 40);
    const bodyYPx = Math.round(bodyStartY * PT_TO_PX);
    const centerX = Math.round(width / 2);

    const safe = (v: any) => String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;');
    const safeName = safe(constanciaData.nombre);
    const safeCurp = safe(constanciaData.curp);
    const safeCurso = safe(constanciaData.curso);
    const fechaInicio = constanciaData.fechaInicio ?? '';
    const fechaFin = constanciaData.fechaFin ?? '';

    // Usar los mismos espaciados aumentados que en el PDF
    const lineSpacing = isLandscape ? 35 : 45;  // Mismo espaciado aumentado que PDF
    const nameOffsetPx = Math.round(lineSpacing * PT_TO_PX);
    const bigGapPx = Math.round((isLandscape ? 45 : 55) * PT_TO_PX);  // Espacios grandes aumentados
    const mediumGapPx = Math.round((isLandscape ? 35 : 45) * PT_TO_PX);

    const yName = bodyYPx + nameOffsetPx;
    const yParticipacion = yName + bigGapPx;  // Más espacio después del nombre
    const yCurso = yParticipacion + Math.round((isLandscape ? 35 : 40) * PT_TO_PX);
    const yFechas = yCurso + bigGapPx;  // Más espacio después del curso
    const yDuracion = yFechas + Math.round((isLandscape ? 30 : 35) * PT_TO_PX);
    const yValidez = yDuracion + mediumGapPx;
    const yEmision = yValidez + Math.round((isLandscape ? 30 : 35) * PT_TO_PX);

    const duracion = (constanciaData as any).duracion ?? this.calculateDuration(fechaInicio, fechaFin);

    // Tamaños de fuente adaptativos
    const nameFontSize = isLandscape ? 36 : 48; // Equivalente a 18pt vs 22pt
    const cursoFontSize = isLandscape ? 28 : 32; // Equivalente a 14pt vs 16pt

    const svg = Buffer.from(
      `<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n` +
      `<svg width=\"${width}\" height=\"${height}\" xmlns=\"http://www.w3.org/2000/svg\">` +
      `<style>
        .title { font: 700 64px Helvetica, Arial, sans-serif; fill: #2c3e50; }
        .name { font: 700 ${nameFontSize}px Helvetica, Arial, sans-serif; fill: #5E2CA5; }
        .curso { font: 700 ${cursoFontSize}px Helvetica, Arial, sans-serif; fill: #5E2CA5; }
        .label { font: 500 24px Helvetica, Arial, sans-serif; fill: #34495e; }
      </style>` +
      `<text x=\"${centerX}\" y=\"${bodyYPx}\" text-anchor=\"middle\" class=\"label\">La Secretaría de Educación Pública del Estado y la</text>` +
      `<text x=\"${centerX}\" y=\"${bodyYPx + 30}\" text-anchor=\"middle\" class=\"label\">Unidad de Servicios Educativos del Estado de Tlaxcala otorgan la presente</text>` +
      `<text x=\"${centerX}\" y=\"${yName}\" text-anchor=\"middle\" class=\"name\">${safeName}</text>` +
      `<text x=\"${centerX}\" y=\"${yParticipacion}\" text-anchor=\"middle\" class=\"label\">Por su valiosa participación en el curso</text>` +
      `<text x=\"${centerX}\" y=\"${yCurso}\" text-anchor=\"middle\" class=\"curso\">${safe(constanciaData.curso)}</text>` +
      `<text x=\"${centerX}\" y=\"${yFechas}\" text-anchor=\"middle\" class=\"label\">En fechas del ${safe(fechaInicio)} al ${safe(fechaFin)}</text>` +
      `<text x=\"${centerX}\" y=\"${yDuracion}\" text-anchor=\"middle\" class=\"label\">${safe(`Con una duración de ${duracion} horas`)}</text>` +
      `<text x=\"${centerX}\" y=\"${yValidez}\" text-anchor=\"middle\" class=\"label\">Se extiende la presente constancia para los fines que al interesado convengan.</text>` +
      `<text x=\"${centerX}\" y=\"${yEmision}\" text-anchor=\"middle\" class=\"label\">Emitida el ${safe(new Date().toLocaleDateString('es-MX'))}</text>` +
      `</svg>`
    );

    // Composición: solo texto (SVG) sobre el fondo; sin logos adicionales
    const composites: any[] = [{ input: svg, left: 0, top: 0 }];

    // Componer texto y logos encima del fondo
    const composedText = await sharp(base)
      .composite(composites)
      .png()
      .toBuffer();

    // Agregar QR en esquina inferior derecha si existe, con márgenes corregidos
    if (constanciaData.qrCode) {
      try {
        const qrSizePt = isLandscape ? 90 : 110; // Usar mismos tamaños corregidos que PDF
        const qrMarginPt = 30; // Margen fijo
        const qrPx = Math.round(qrSizePt * PT_TO_PX); // Convertir a píxeles
        const qrMarginPx = Math.round(qrMarginPt * PT_TO_PX);
        
        let qrBuffer: Buffer;
        if (typeof constanciaData.qrCode === 'string' && constanciaData.qrCode.startsWith('data:image')) {
          const base64 = constanciaData.qrCode.split(',')[1] || '';
          qrBuffer = Buffer.from(base64, 'base64');
        } else {
          qrBuffer = await QRCode.toBuffer(constanciaData.qrCode, { width: qrPx, margin: 1 });
        }
        const withQr = await sharp(composedText)
          .composite([{ input: qrBuffer, left: width - qrMarginPx - qrPx, top: height - qrMarginPx - qrPx }])
          .png()
          .toBuffer();
        return withQr;
      } catch (error) {
        console.warn('Error agregando QR en previsualización:', error);
        return composedText;
      }
    }

    return composedText;
  }

  /**
   * Calcular duración en horas entre dos fechas
   */
  private calculateDuration(fechaInicio: string, fechaFin: string): number {
    const inicio = this.parseLocalDate(fechaInicio);
    const fin = this.parseLocalDate(fechaFin);
    // Diferencia en días inclusiva (inicio y fin el mismo día => 1 día)
    const msPerDay = 1000 * 60 * 60 * 24;
    const start = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate()).getTime();
    const end = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate()).getTime();
    const diffDays = Math.floor((end - start) / msPerDay) + 1;
    const days = diffDays < 1 ? 1 : diffDays;
    // Asumir 8 horas por día de curso
    return days * 8;
  }
}

