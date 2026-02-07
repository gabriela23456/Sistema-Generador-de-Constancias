export interface Constancia {
  id: string;
  folio: string;
  nombre: string;
  curp: string;
  correo: string;
  curso: string;
  duracion?: number;
  fechaInicio: string;
  fechaFin: string;
  fechaEmision: Date;
  orientacion: 'vertical' | 'horizontal';
  posicionX: number;
  posicionY: number;
  imagenFondo?: string;
  qrCode: string;
  validationUrl: string;
  estado: 'activa' | 'revocada';
  createdAt: Date;
  updatedAt?: Date;
}

export interface ConstanciaCreateData {
  folio: string;
  nombre: string;
  curp: string;
  correo: string;
  curso: string;
  duracion?: number;
  fechaInicio: string;
  fechaFin: string;
  orientacion: 'vertical' | 'horizontal';
  posicionX: number;
  posicionY: number;
  imagenFondo?: string;
}

export interface ConstanciaUpdateData {
  nombre?: string;
  curp?: string;
  correo?: string;
  curso?: string;
  duracion?: number;
  fechaInicio?: string;
  fechaFin?: string;
  orientacion?: 'vertical' | 'horizontal';
  posicionX?: number;
  posicionY?: number;
  imagenFondo?: string;
  qrCode?: string;
  estado?: 'activa' | 'revocada';
}