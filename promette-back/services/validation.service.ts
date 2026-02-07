export class ValidationService {
  /**
   * Validar formato de CURP
   */
  validateCURP(curp: string): boolean {
    if (!curp || typeof curp !== 'string') {
      return false;
    }

    const curpRegex = /^[A-Z]{4}[0-9]{6}[HM][A-Z]{5}[A-Z0-9]{2}$/;
    return curpRegex.test(curp.toUpperCase());
  }

  /**
   * Validar formato de email
   */
  validateEmail(email: string): boolean {
    if (!email || typeof email !== 'string') {
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Validar campos de nombre (solo letras, espacios y acentos)
   */
  validateNameField(name: string): boolean {
    if (!name || typeof name !== 'string') {
      return false;
    }
    // Permitir letras, espacios, acentos y caracteres especiales del español
    const nameRegex = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/;
    return nameRegex.test(name);
  }

  /**
   * Validar campo de curso (sin símbolos + o -)
   */
  validateCourseField(course: string): boolean {
    if (!course || typeof course !== 'string') {
      return false;
    }
    // No permitir símbolos + o - en el nombre del curso
    const courseRegex = /^[^+\-]+$/;
    return courseRegex.test(course);
  }

  /**
   * Validar datos de constancia
   */
  validateConstanciaData(data: any): boolean {
    if (!data || typeof data !== 'object') {
      return false;
    }

    // Validar campos requeridos
    const requiredFields = ['nombre', 'curp', 'correo', 'curso', 'fechaInicio', 'fechaFin'];
    
    for (const field of requiredFields) {
      if (!data[field] || typeof data[field] !== 'string' || data[field].trim().length === 0) {
        return false;
      }
    }

    // Validar nombre (solo letras, espacios y acentos)
    if (!this.validateNameField(data.nombre)) {
      return false;
    }

    // Validar apellidos si están presentes
    if (data.apellidoPaterno && !this.validateNameField(data.apellidoPaterno)) {
      return false;
    }

    if (data.apellidoMaterno && !this.validateNameField(data.apellidoMaterno)) {
      return false;
    }

    // Validar CURP
    if (!this.validateCURP(data.curp)) {
      return false;
    }

    // Validar email
    if (!this.validateEmail(data.correo)) {
      return false;
    }

    // Validar curso (sin símbolos + o -)
    if (!this.validateCourseField(data.curso)) {
      return false;
    }

    // Validar fechas
    if (!this.validateDate(data.fechaInicio) || !this.validateDate(data.fechaFin)) {
      return false;
    }

    // Validar que fecha de fin sea posterior o igual a fecha de inicio (permite cursos de un solo día)
    const fechaInicio = new Date(data.fechaInicio);
    const fechaFin = new Date(data.fechaFin);
    
    if (fechaFin < fechaInicio) {
      return false;
    }

    // Validar orientación si se proporciona
    if (data.orientacion && !['vertical', 'horizontal'].includes(data.orientacion)) {
      return false;
    }

    // Validar posiciones si se proporcionan
    if (data.posicionX !== undefined && (typeof data.posicionX !== 'number' || data.posicionX < 0)) {
      return false;
    }

    if (data.posicionY !== undefined && (typeof data.posicionY !== 'number' || data.posicionY < 0)) {
      return false;
    }

    // Validar duración si se proporciona (horas positivas)
    if (data.duracion !== undefined) {
      const n = Number(data.duracion);
      if (!Number.isFinite(n) || n <= 0) {
        return false;
      }
    }

    return true;
  }

  /**
   * Validar formato de fecha
   */
  validateDate(dateString: string): boolean {
    if (!dateString || typeof dateString !== 'string') {
      return false;
    }

    const date = new Date(dateString);
    return !isNaN(date.getTime());
  }

  /**
   * Validar ID de constancia
   */
  validateConstanciaId(id: string): boolean {
    if (!id || typeof id !== 'string') {
      return false;
    }

    // Formato: CONST_timestamp_random
    const idRegex = /^CONST_[a-z0-9]+_[a-z0-9]+$/i;
    return idRegex.test(id);
  }

  /**
   * Validar estado de constancia
   */
  validateConstanciaEstado(estado: string): boolean {
    return ['activa', 'revocada'].includes(estado);
  }

  /**
   * Validar datos de participante
   */
  validateParticipantData(data: any): boolean {
    if (!data || typeof data !== 'object') {
      return false;
    }

    const requiredFields = ['nombre', 'curp', 'correo'];
    
    for (const field of requiredFields) {
      if (!data[field] || typeof data[field] !== 'string' || data[field].trim().length === 0) {
        return false;
      }
    }

    return this.validateCURP(data.curp) && this.validateEmail(data.correo);
  }

  /**
   * Sanitizar texto
   */
  sanitizeText(text: string): string {
    if (!text || typeof text !== 'string') {
      return '';
    }

    return text
      .trim()
      .replace(/[<>]/g, '') // Remover caracteres HTML básicos
      .replace(/\s+/g, ' '); // Normalizar espacios
  }

  /**
   * Validar archivo de imagen
   */
  validateImageFile(file: any): boolean {
    if (!file) {
      return false;
    }

    // Verificar que sea un archivo
    if (!file.originalname && !file.filename) {
      return false;
    }

    // Verificar extensión
    const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.tiff'];
    const filename = file.originalname || file.filename || '';
    const extension = filename.toLowerCase().substring(filename.lastIndexOf('.'));
    
    if (!allowedExtensions.includes(extension)) {
      return false;
    }

    // Verificar tamaño (máximo 10MB)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size && file.size > maxSize) {
      return false;
    }

    return true;
  }

  /**
   * Validar archivo Excel
   */
  validateExcelFile(file: any): boolean {
    if (!file) {
      return false;
    }

    // Verificar que sea un archivo
    if (!file.originalname && !file.filename) {
      return false;
    }

    // Verificar extensión
    const allowedExtensions = ['.xlsx', '.xls'];
    const filename = file.originalname || file.filename || '';
    const extension = filename.toLowerCase().substring(filename.lastIndexOf('.'));
    
    if (!allowedExtensions.includes(extension)) {
      return false;
    }

    // Verificar tamaño (máximo 5MB)
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size && file.size > maxSize) {
      return false;
    }

    return true;
  }

  /**
   * Validar paginación
   */
  validatePagination(page: any, limit: any): { page: number; limit: number } {
    const defaultPage = 1;
    const defaultLimit = 10;
    const maxLimit = 100;

    let validPage = defaultPage;
    let validLimit = defaultLimit;

    if (page !== undefined) {
      const parsedPage = parseInt(page);
      if (!isNaN(parsedPage) && parsedPage > 0) {
        validPage = parsedPage;
      }
    }

    if (limit !== undefined) {
      const parsedLimit = parseInt(limit);
      if (!isNaN(parsedLimit) && parsedLimit > 0 && parsedLimit <= maxLimit) {
        validLimit = parsedLimit;
      }
    }

    return { page: validPage, limit: validLimit };
  }
}







