import * as XLSX from 'xlsx';
import { Express } from 'express';

export interface ParticipantData {
  nombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  curp: string;
  correo: string;
  curso: string;
  duracion: number;
  fechaInicio: string;
  fechaFin: string;
}

export class ExcelService {
  /**
   * Procesar archivo Excel con datos de participantes
   */
  async processParticipantsFile(file: Express.Multer.File): Promise<ParticipantData[]> {
    try {
      // Leer el archivo Excel
      const workbook = XLSX.readFile(file.path);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      
      // Convertir a JSON
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      
      if (jsonData.length < 2) {
        throw new Error('El archivo Excel debe contener al menos una fila de encabezados y una fila de datos');
      }

      // Obtener encabezados (fila 5, después de los mensajes informativos)
      const headers = jsonData[5] as string[];
      
      // Debug: Mostrar los encabezados encontrados
      console.log('🔍 Encabezados encontrados en el Excel:', headers);
      
      // Mapear encabezados a índices
      const headerMap = this.mapHeaders(headers);
      
      // Debug: Mostrar el mapeo de encabezados
      console.log('🗺️ Mapeo de encabezados:', headerMap);
      
      // Procesar datos (empezar desde la fila 6, después de los encabezados)
      const participants: ParticipantData[] = [];
      
      for (let i = 6; i < jsonData.length; i++) {
        const row = jsonData[i] as any[];
        
        if (row.length === 0 || !row[0]) {
          continue; // Saltar filas vacías
        }

        const participant: ParticipantData = {
          nombre: this.getCellValue(row, headerMap.nombre) || '',
          apellidoPaterno: this.getCellValue(row, headerMap.apellidoPaterno) || '',
          apellidoMaterno: this.getCellValue(row, headerMap.apellidoMaterno) || '',
          curp: this.getCellValue(row, headerMap.curp) || '',
          correo: this.getCellValue(row, headerMap.correo) || '',
          curso: this.getCellValue(row, headerMap.curso) || '',
          duracion: Number(this.getCellValue(row, headerMap.duracion)) || 0,
          fechaInicio: this.normalizeDate(this.getCellValue(row, headerMap.fechaInicio)) || '',
          fechaFin: this.normalizeDate(this.getCellValue(row, headerMap.fechaFin)) || ''
        };

        // Debug: Mostrar datos del participante antes de validar
        console.log(`🔍 Procesando fila ${i}:`, {
          nombre: participant.nombre,
          apellidoPaterno: participant.apellidoPaterno,
          apellidoMaterno: participant.apellidoMaterno,
          curp: participant.curp,
          correo: participant.correo,
          curso: participant.curso,
          duracion: participant.duracion,
          fechaInicio: participant.fechaInicio,
          fechaFin: participant.fechaFin
        });

        // Validar datos del participante
        const isValid = this.validateParticipant(participant);
        console.log(`✅ Participante ${i} es válido:`, isValid);
        
        if (isValid) {
          participants.push(participant);
        } else {
          console.log(`❌ Participante ${i} no pasó la validación`);
        }
      }

      if (participants.length === 0) {
        throw new Error('No se encontraron participantes válidos en el archivo Excel');
      }

      return participants;
    } catch (error) {
      console.error('Error procesando archivo Excel:', error);
      throw new Error('Error al procesar el archivo Excel: ' + (error instanceof Error ? error.message : String(error)));
    }
  }

  /**
   * Mapear encabezados a índices de columna
   */
  private mapHeaders(headers: string[]): { 
    nombre: number; 
    apellidoPaterno: number; 
    apellidoMaterno: number; 
    curp: number; 
    correo: number; 
    curso: number; 
    duracion: number; 
    fechaInicio: number; 
    fechaFin: number; 
  } {
    const headerMap = { 
      nombre: -1, 
      apellidoPaterno: -1, 
      apellidoMaterno: -1, 
      curp: -1, 
      correo: -1, 
      curso: -1, 
      duracion: -1, 
      fechaInicio: -1, 
      fechaFin: -1 
    };
    
    headers.forEach((header, index) => {
      const normalizedHeader = header.toLowerCase().trim();
      
      // Debug: Mostrar cada encabezado procesado
      console.log(`📋 Procesando encabezado [${index}]: "${header}" -> "${normalizedHeader}"`);
      
      // Reconocer nombres de encabezados que coinciden con las etiquetas del formulario
      // IMPORTANTE: Verificar patrones más específicos primero para evitar conflictos
      
      // Verificar curso PRIMERO (antes que nombre) para evitar que "nombre del curso" se mapee como nombre
      if (normalizedHeader.includes('curso') || normalizedHeader.includes('course') || normalizedHeader === 'nombre del curso' || normalizedHeader.includes('nombre del curso')) {
        headerMap.curso = index;
        console.log(`✅ Mapeado: curso -> columna ${index}`);
      } 
      // Verificar apellidos específicos
      else if ((normalizedHeader.includes('apellido') && normalizedHeader.includes('paterno')) || normalizedHeader === 'apellido paterno') {
        headerMap.apellidoPaterno = index;
        console.log(`✅ Mapeado: apellidoPaterno -> columna ${index}`);
      } else if ((normalizedHeader.includes('apellido') && normalizedHeader.includes('materno')) || normalizedHeader === 'apellido materno') {
        headerMap.apellidoMaterno = index;
        console.log(`✅ Mapeado: apellidoMaterno -> columna ${index}`);
      } 
      // Verificar fechas específicas
      else if ((normalizedHeader.includes('fecha') && normalizedHeader.includes('inicio')) || normalizedHeader === 'fecha de inicio') {
        headerMap.fechaInicio = index;
        console.log(`✅ Mapeado: fechaInicio -> columna ${index}`);
      } else if ((normalizedHeader.includes('fecha') && normalizedHeader.includes('fin')) || normalizedHeader === 'fecha de fin') {
        headerMap.fechaFin = index;
        console.log(`✅ Mapeado: fechaFin -> columna ${index}`);
      }
      // Verificar duración específica
      else if (normalizedHeader.includes('duracion') || normalizedHeader.includes('duration') || normalizedHeader.includes('horas') || normalizedHeader === 'duración (horas)') {
        headerMap.duracion = index;
        console.log(`✅ Mapeado: duracion -> columna ${index}`);
      }
      // Verificar campos simples
      else if (normalizedHeader.includes('curp') || normalizedHeader === 'curp') {
        headerMap.curp = index;
        console.log(`✅ Mapeado: curp -> columna ${index}`);
      } else if (normalizedHeader.includes('correo') || normalizedHeader.includes('email') || normalizedHeader.includes('mail') || normalizedHeader === 'correo electrónico') {
        headerMap.correo = index;
        console.log(`✅ Mapeado: correo -> columna ${index}`);
      } 
      // Verificar nombre AL FINAL para evitar conflictos con "nombre del curso"
      else if ((normalizedHeader.includes('nombre') || normalizedHeader.includes('name')) && !normalizedHeader.includes('curso') && normalizedHeader !== 'nombre del curso') {
        headerMap.nombre = index;
        console.log(`✅ Mapeado: nombre -> columna ${index}`);
      } else {
        console.log(`❌ No reconocido: "${normalizedHeader}"`);
      }
    });

    // Verificar que se encontraron todos los encabezados requeridos
    console.log('🔍 Verificando encabezados requeridos...');
    
    if (headerMap.nombre === -1) {
      throw new Error(`No se encontró la columna de nombre en el archivo Excel. Encabezados encontrados: ${headers.join(', ')}`);
    }
    if (headerMap.apellidoPaterno === -1) {
      throw new Error(`No se encontró la columna de apellido paterno en el archivo Excel. Encabezados encontrados: ${headers.join(', ')}`);
    }
    if (headerMap.apellidoMaterno === -1) {
      throw new Error(`No se encontró la columna de apellido materno en el archivo Excel. Encabezados encontrados: ${headers.join(', ')}`);
    }
    if (headerMap.curp === -1) {
      throw new Error(`No se encontró la columna de CURP en el archivo Excel. Encabezados encontrados: ${headers.join(', ')}`);
    }
    if (headerMap.correo === -1) {
      throw new Error(`No se encontró la columna de correo en el archivo Excel. Encabezados encontrados: ${headers.join(', ')}`);
    }
    if (headerMap.curso === -1) {
      throw new Error(`No se encontró la columna de curso en el archivo Excel. Encabezados encontrados: ${headers.join(', ')}`);
    }
    if (headerMap.duracion === -1) {
      throw new Error(`No se encontró la columna de duración en el archivo Excel. Encabezados encontrados: ${headers.join(', ')}`);
    }
    if (headerMap.fechaInicio === -1) {
      throw new Error(`No se encontró la columna de fecha de inicio en el archivo Excel. Encabezados encontrados: ${headers.join(', ')}`);
    }
    if (headerMap.fechaFin === -1) {
      throw new Error(`No se encontró la columna de fecha de fin en el archivo Excel. Encabezados encontrados: ${headers.join(', ')}`);
    }

    console.log('✅ Todos los encabezados requeridos fueron encontrados');

    return headerMap;
  }

  /**
   * Obtener valor de celda
   */
  private getCellValue(row: any[], index: number): string {
    if (index < 0 || index >= row.length) {
      return '';
    }
    
    const value = row[index];
    return value ? String(value).trim() : '';
  }

  /**
   * Validar datos del participante
   */
  private validateParticipant(participant: ParticipantData): boolean {
    console.log('🔍 Iniciando validación del participante...');
    
    // Validar nombre (solo letras, espacios y acentos)
    if (!participant.nombre || participant.nombre.length < 2) {
      console.log('❌ Validación fallida: nombre inválido');
      return false;
    }
    if (!this.validateNameField(participant.nombre)) {
      console.log('❌ Validación fallida: nombre contiene caracteres no permitidos (solo letras, espacios y acentos)');
      return false;
    }
    console.log('✅ Nombre válido');

    // Validar apellidos (solo letras, espacios y acentos)
    if (!participant.apellidoPaterno || participant.apellidoPaterno.length < 2) {
      console.log('❌ Validación fallida: apellido paterno inválido');
      return false;
    }
    if (!this.validateNameField(participant.apellidoPaterno)) {
      console.log('❌ Validación fallida: apellido paterno contiene caracteres no permitidos (solo letras, espacios y acentos)');
      return false;
    }
    console.log('✅ Apellido paterno válido');

    if (!participant.apellidoMaterno || participant.apellidoMaterno.length < 2) {
      console.log('❌ Validación fallida: apellido materno inválido');
      return false;
    }
    if (!this.validateNameField(participant.apellidoMaterno)) {
      console.log('❌ Validación fallida: apellido materno contiene caracteres no permitidos (solo letras, espacios y acentos)');
      return false;
    }
    console.log('✅ Apellido materno válido');

    // Validar CURP
    if (!participant.curp || !this.validateCURP(participant.curp)) {
      console.log('❌ Validación fallida: CURP inválido');
      return false;
    }
    console.log('✅ CURP válido');

    // Validar correo
    if (!participant.correo || !this.validateEmail(participant.correo)) {
      console.log('❌ Validación fallida: correo inválido');
      return false;
    }
    console.log('✅ Correo válido');

    // Validar curso (sin símbolos + o -)
    if (!participant.curso || participant.curso.length < 2) {
      console.log('❌ Validación fallida: curso inválido');
      return false;
    }
    if (!this.validateCourseField(participant.curso)) {
      console.log('❌ Validación fallida: nombre del curso contiene símbolos no permitidos (+ o -)');
      return false;
    }
    console.log('✅ Curso válido');

    // Validar duración
    if (!participant.duracion || participant.duracion <= 0) {
      console.log('❌ Validación fallida: duración inválida');
      return false;
    }
    console.log('✅ Duración válida');

    // Validar fechas
    if (!participant.fechaInicio || !this.validateDate(participant.fechaInicio)) {
      console.log('❌ Validación fallida: fecha de inicio inválida');
      return false;
    }
    console.log('✅ Fecha de inicio válida');

    if (!participant.fechaFin || !this.validateDate(participant.fechaFin)) {
      console.log('❌ Validación fallida: fecha de fin inválida');
      return false;
    }
    console.log('✅ Fecha de fin válida');

    console.log('✅ Todas las validaciones pasaron');
    return true;
  }

  /**
   * Validar campos de nombre (solo letras, espacios y acentos)
   */
  private validateNameField(name: string): boolean {
    // Permitir letras, espacios, acentos y caracteres especiales del español
    const nameRegex = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/;
    return nameRegex.test(name);
  }

  /**
   * Validar campo de curso (sin símbolos + o -)
   */
  private validateCourseField(course: string): boolean {
    // No permitir símbolos + o - en el nombre del curso
    const courseRegex = /^[^+\-]+$/;
    return courseRegex.test(course);
  }

  /**
   * Validar formato de CURP
   */
  private validateCURP(curp: string): boolean {
    const curpRegex = /^[A-Z]{4}[0-9]{6}[HM][A-Z]{5}[A-Z0-9]{2}$/;
    return curpRegex.test(curp.toUpperCase());
  }

  /**
   * Validar formato de email
   */
  private validateEmail(email: string): boolean {
    // Regex más flexible para emails - permite algunos casos edge
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const isValid = emailRegex.test(email);
    
    if (!isValid) {
      console.log(`❌ Email inválido: "${email}" - No cumple con el formato estándar`);
      console.log(`💡 Sugerencia: Verificar que el email tenga formato válido como: usuario@dominio.com`);
    }
    
    return isValid;
  }

  /**
   * Normalizar fecha a formato YYYY-MM-DD
   */
  private normalizeDate(dateString: string): string {
    if (!dateString || dateString.trim() === '') {
      return '';
    }

    try {
      // Verificar si es un número de serie de Excel (como 45945)
      const numericValue = Number(dateString);
      if (!isNaN(numericValue) && numericValue > 25000) {
        // Es un número de serie de Excel, convertir a fecha
        // Excel cuenta días desde 1900-01-01, pero hay un bug de 1900 que se considera año bisiesto
        const excelEpoch = new Date(1900, 0, 1); // 1 de enero de 1900
        const days = numericValue - 2; // Restar 2 para corregir el bug de Excel
        const date = new Date(excelEpoch.getTime() + days * 24 * 60 * 60 * 1000);
        
        if (!isNaN(date.getTime())) {
          const year = date.getFullYear();
          const month = String(date.getMonth() + 1).padStart(2, '0');
          const day = String(date.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        }
      }

      // Manejar formato DD/MM/YYYY específicamente
      const ddMMyyyyMatch = dateString.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (ddMMyyyyMatch) {
        const [, day, month, year] = ddMMyyyyMatch;
        const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        if (!isNaN(date.getTime())) {
          const formattedYear = date.getFullYear();
          const formattedMonth = String(date.getMonth() + 1).padStart(2, '0');
          const formattedDay = String(date.getDate()).padStart(2, '0');
          return `${formattedYear}-${formattedMonth}-${formattedDay}`;
        }
      }

      // Intentar parsear la fecha directamente
      const date = new Date(dateString);
      
      if (isNaN(date.getTime())) {
        return dateString; // Devolver original si no se puede parsear
      }
      
      // Convertir a formato YYYY-MM-DD
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      
      return `${year}-${month}-${day}`;
    } catch {
      return dateString; // Devolver original si hay error
    }
  }

  /**
   * Validar formato de fecha
   */
  private validateDate(dateString: string): boolean {
    if (!dateString || dateString.trim() === '') {
      return false;
    }

    // Aceptar múltiples formatos de fecha (priorizar DD/MM/YYYY)
    const dateFormats = [
      /^\d{2}\/\d{2}\/\d{4}$/, // DD/MM/YYYY (formato preferido)
      /^\d{1,2}\/\d{1,2}\/\d{4}$/, // D/M/YYYY o DD/MM/YYYY
      /^\d{4}-\d{2}-\d{2}$/, // YYYY-MM-DD
      /^\d{2}-\d{2}-\d{4}$/, // DD-MM-YYYY
      /^\d{1,2}-\d{1,2}-\d{4}$/, // D-M-YYYY o DD-MM-YYYY
      /^\d{4}\/\d{1,2}\/\d{1,2}$/, // YYYY/M/D o YYYY/MM/DD
    ];
    
    // Verificar si coincide con algún formato
    const isValidFormat = dateFormats.some(format => format.test(dateString));
    
    if (!isValidFormat) {
      return false;
    }
    
    // Intentar crear un objeto Date para validar que sea una fecha válida
    try {
      const date = new Date(dateString);
      const isValid = !isNaN(date.getTime());
      
      // Verificar que la fecha sea razonable (entre 1900 y 2100)
      if (isValid) {
        const year = date.getFullYear();
        return year >= 1900 && year <= 2100;
      }
      
      return false;
    } catch {
      return false;
    }
  }

  /**
   * Validar que la estructura del Excel coincida con el formulario
   */
  validateExcelStructure(headers: string[]): boolean {
    const expectedHeaders = [
      'nombre', 'apellidoPaterno', 'apellidoMaterno', 'curp', 'correo', 
      'curso', 'duracion', 'fechaInicio', 'fechaFin'
    ];
    
    const headerMap = this.mapHeaders(headers);
    
    // Verificar que todos los campos requeridos estén presentes
    return headerMap.nombre !== -1 && 
           headerMap.apellidoPaterno !== -1 && 
           headerMap.apellidoMaterno !== -1 && 
           headerMap.curp !== -1 && 
           headerMap.correo !== -1 && 
           headerMap.curso !== -1 && 
           headerMap.duracion !== -1 && 
           headerMap.fechaInicio !== -1 && 
           headerMap.fechaFin !== -1;
  }

  /**
   * Generar archivo Excel de plantilla
   */
  generateTemplate(): Buffer {
    // Orden exacto del formulario: nombre, apellidoPaterno, apellidoMaterno, curp, correo, curso, duracion, fechaInicio, fechaFin
    const templateData = [
      // Mensaje informativo sobre el propósito del archivo
      ['INFORMACIÓN IMPORTANTE:', '', '', '', '', '', '', '', ''],
      ['', 'Este archivo se utiliza para generar MÚLTIPLES constancias a la vez', '', '', '', '', '', '', ''],
      ['', 'Los datos mostrados a continuación son SOLO EJEMPLOS de muestra', '', '', '', '', '', '', ''],
      ['', 'Reemplace los datos de ejemplo con la información real de los participantes', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      // Encabezados con nombres descriptivos que coinciden con las etiquetas del formulario
      ['Nombre(s)', 'Apellido Paterno', 'Apellido Materno', 'CURP', 'Correo Electrónico', 'Nombre del Curso', 'Duración (horas)', 'Fecha de Inicio', 'Fecha de Fin'],
      // Ejemplo de datos (solo una persona)
      ['JUAN', 'PÉREZ', 'GARCÍA', 'PERJ800101HDFRRL01', 'juan.perez@ejemplo.com', 'CURSO DE CAPACITACIÓN', '8', '15/01/2024', '15/01/2024'],
      // Fila vacía para que el usuario pueda agregar más datos
      ['', '', '', '', '', '', '', '', '']
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(templateData);
    
    // Configurar ancho de columnas optimizado
    const columnWidths = [
      { wch: 20 }, // Nombre(s)
      { wch: 18 }, // Apellido Paterno
      { wch: 18 }, // Apellido Materno
      { wch: 20 }, // CURP
      { wch: 30 }, // Correo Electrónico
      { wch: 35 }, // Nombre del Curso
      { wch: 15 }, // Duración (horas)
      { wch: 15 }, // Fecha de Inicio
      { wch: 15 }  // Fecha de Fin
    ];
    worksheet['!cols'] = columnWidths;

    // Aplicar formato a las filas de mensajes informativos
    for (let row = 0; row < 5; row++) {
      const cellAddress = XLSX.utils.encode_cell({ r: row, c: 0 });
      if (worksheet[cellAddress]) {
        worksheet[cellAddress].s = {
          font: { bold: true, color: { rgb: "FF0000" }, size: 12 },
          fill: { fgColor: { rgb: "FFFF00" } },
          alignment: { horizontal: "left", vertical: "center" }
        };
      }
    }

    // Aplicar formato a la fila de encabezados (fila 5)
    const headerRow = 5;
    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1:I1');
    for (let col = range.s.c; col <= range.e.c; col++) {
      const cellAddress = XLSX.utils.encode_cell({ r: headerRow, c: col });
      if (!worksheet[cellAddress]) continue;
      
      worksheet[cellAddress].s = {
        font: { bold: true, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "366092" } },
        alignment: { horizontal: "center", vertical: "center" }
      };
    }

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Plantilla Constancias');

    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }
}

