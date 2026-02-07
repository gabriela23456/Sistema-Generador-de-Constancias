import sharp from 'sharp';
import * as path from 'path';
import * as fs from 'fs';

export class ImageService {
  private uploadsDir: string;

  constructor() {
    this.uploadsDir = path.join(process.cwd(), 'uploads', 'constancias');
    this.ensureUploadsDir();
  }

  /**
   * Procesar imagen de fondo para constancia
   */
  async processBackgroundImage(file: any): Promise<string> {
    try {
      const filename = `bg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}.jpg`;
      const outputPath = path.join(this.uploadsDir, filename);

      // Procesar imagen con Sharp con alta calidad
      await sharp(file.buffer || file.path)
        .resize(2480, 3508, { // Tamaño carta en 300 DPI
          fit: 'cover',
          position: 'center',
          kernel: sharp.kernel.lanczos3, // Mejor algoritmo de redimensionamiento
          withoutEnlargement: false
        })
        .jpeg({
          quality: 95, // Mayor calidad
          progressive: true,
          mozjpeg: true // Usar mozjpeg para mejor compresión
        })
        .toFile(outputPath);

      return filename;
    } catch (error) {
      console.error('Error procesando imagen de fondo:', error);
      throw new Error('Error al procesar la imagen de fondo');
    }
  }

  /**
   * Redimensionar imagen
   */
  async resizeImage(inputPath: string, width: number, height: number, outputPath?: string): Promise<string> {
    try {
      const finalOutputPath = outputPath || inputPath;

      await sharp(inputPath)
        .resize(width, height, {
          fit: 'cover',
          position: 'center'
        })
        .jpeg({
          quality: 90,
          progressive: true
        })
        .toFile(finalOutputPath);

      return finalOutputPath;
    } catch (error) {
      console.error('Error redimensionando imagen:', error);
      throw new Error('Error al redimensionar la imagen');
    }
  }

  /**
   * Optimizar imagen
   */
  async optimizeImage(inputPath: string, outputPath?: string): Promise<string> {
    try {
      const finalOutputPath = outputPath || inputPath;

      await sharp(inputPath)
        .jpeg({
          quality: 85,
          progressive: true,
          mozjpeg: true
        })
        .toFile(finalOutputPath);

      return finalOutputPath;
    } catch (error) {
      console.error('Error optimizando imagen:', error);
      throw new Error('Error al optimizar la imagen');
    }
  }

  /**
   * Convertir imagen a formato específico
   */
  async convertImage(inputPath: string, format: 'jpeg' | 'png' | 'webp', outputPath?: string): Promise<string> {
    try {
      const finalOutputPath = outputPath || inputPath.replace(/\.[^/.]+$/, `.${format}`);

      let sharpInstance = sharp(inputPath);

      switch (format) {
        case 'jpeg':
          sharpInstance = sharpInstance.jpeg({ quality: 90, progressive: true });
          break;
        case 'png':
          sharpInstance = sharpInstance.png({ compressionLevel: 9 });
          break;
        case 'webp':
          sharpInstance = sharpInstance.webp({ quality: 90 });
          break;
      }

      await sharpInstance.toFile(finalOutputPath);

      return finalOutputPath;
    } catch (error) {
      console.error('Error convirtiendo imagen:', error);
      throw new Error('Error al convertir la imagen');
    }
  }

  /**
   * Obtener metadatos de imagen
   */
  async getImageMetadata(inputPath: string): Promise<any> {
    try {
      const metadata = await sharp(inputPath).metadata();
      return metadata;
    } catch (error) {
      console.error('Error obteniendo metadatos de imagen:', error);
      throw new Error('Error al obtener metadatos de la imagen');
    }
  }

  /**
   * Validar si un archivo es una imagen válida
   */
  async validateImage(file: any): Promise<boolean> {
    try {
      const buffer = file.buffer || file.path;
      const metadata = await sharp(buffer).metadata();
      
      // Verificar que sea una imagen válida
      if (!metadata.format) {
        return false;
      }

      // Verificar formatos soportados
      const supportedFormats = ['jpeg', 'jpg', 'png', 'webp', 'tiff'];
      if (!supportedFormats.includes(metadata.format)) {
        return false;
      }

      // Verificar tamaño mínimo
      if (metadata.width && metadata.height) {
        if (metadata.width < 100 || metadata.height < 100) {
          return false;
        }
      }

      return true;
    } catch (error) {
      console.error('Error validando imagen:', error);
      return false;
    }
  }

  /**
   * Eliminar imagen
   */
  async deleteImage(filename: string): Promise<boolean> {
    try {
      const filePath = path.join(this.uploadsDir, filename);
      
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('Error eliminando imagen:', error);
      return false;
    }
  }

  /**
   * Obtener ruta completa de imagen
   */
  getImagePath(filename: string): string {
    return path.join(this.uploadsDir, filename);
  }

  /**
   * Obtener URL de imagen
   */
  getImageUrl(filename: string): string {
    return `/uploads/constancias/${filename}`;
  }

  /**
   * Asegurar que el directorio de uploads existe
   */
  private ensureUploadsDir(): void {
    if (!fs.existsSync(this.uploadsDir)) {
      fs.mkdirSync(this.uploadsDir, { recursive: true });
    }
  }
}

