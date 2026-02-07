import * as QRCode from 'qrcode';

export class QRService {
  /**
   * Generar código QR
   */
  async generateQR(data: string): Promise<string> {
    try {
      const qrCodeDataURL = await QRCode.toDataURL(data, {
        width: 200,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      });
      
      return qrCodeDataURL;
    } catch (error) {
      console.error('Error generando código QR:', error);
      throw new Error('Error al generar código QR');
    }
  }

  /**
   * Generar código QR como buffer
   */
  async generateQRBuffer(data: string): Promise<Buffer> {
    try {
      const qrBuffer = await QRCode.toBuffer(data, {
        width: 200,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      });
      
      return qrBuffer;
    } catch (error) {
      console.error('Error generando código QR como buffer:', error);
      throw new Error('Error al generar código QR');
    }
  }

  /**
   * Generar código QR con opciones personalizadas
   */
  async generateQRCustom(data: string, options: {
    width?: number;
    margin?: number;
    color?: {
      dark?: string;
      light?: string;
    };
  } = {}): Promise<string> {
    try {
      const defaultOptions = {
        width: 200,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        },
        ...options
      };

      const qrCodeDataURL = await QRCode.toDataURL(data, defaultOptions);
      
      return qrCodeDataURL;
    } catch (error) {
      console.error('Error generando código QR personalizado:', error);
      throw new Error('Error al generar código QR personalizado');
    }
  }

  /**
   * Validar si una cadena es un código QR válido
   */
  validateQRData(data: string): boolean {
    try {
      // Verificar que la data no esté vacía
      if (!data || data.trim().length === 0) {
        return false;
      }

      // Verificar que sea una URL válida si contiene http
      if (data.includes('http')) {
        try {
          new URL(data);
          return true;
        } catch {
          return false;
        }
      }

      // Para otros tipos de datos, verificar longitud mínima
      return data.length >= 10;
    } catch (error) {
      console.error('Error validando datos de QR:', error);
      return false;
    }
  }
}







