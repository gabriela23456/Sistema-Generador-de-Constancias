import { Constancia, ConstanciaCreateData, ConstanciaUpdateData } from '../models/constancia.model';
import { promette, sequelize } from '../models/database.models';
import { Op } from 'sequelize';
import { QRService } from './qr.service';

export class ConstanciasService {
  private qrService: QRService;

  constructor() {
    this.qrService = new QRService();
  }

  private mapDbToConstancia = async (row: any): Promise<Constancia> => {
    // Intentar diferentes formas de acceder a los datos de persona
    let persona = null;
    if (row.rel_usuarios && row.rel_usuarios.length > 0) {
      persona = row.rel_usuarios[0].persona_externa;
    }
    
    const curso = row.curso;
    
    // Generar URL de validación basada en el folio
    const validationUrl = `https://sistemaintegral.septlaxcala.gob.mx/validacion/verificaCertO.php?${row.folio}`;
    
    // Generar código QR dinámicamente
    let qrCode = '';
    try {
      qrCode = await this.qrService.generateQR(validationUrl);
    } catch (error) {
      console.error('Error generando QR code:', error);
      qrCode = '';
    }
    
    return {
      id: String(row.id_ct_constancia_detalle),
      folio: row.folio || '',
      nombre: persona
        ? [persona.nombre, persona.apellido_paterno, persona.apellido_materno].filter(Boolean).join(' ')
        : '',
      curp: persona?.curp || '',
      correo: persona?.correo || '',
      curso: curso?.nombre_curso || '',
      duracion: typeof curso?.duracion === 'number' ? Number(curso?.duracion) : undefined,
      fechaInicio: curso?.fecha_inicio || '',
      fechaFin: curso?.fecha_fin || '',
      fechaEmision: new Date(row.fecha_emision),
      orientacion: (row.orientacion || 'vertical') as 'vertical' | 'horizontal',
      posicionX: Number(row.posicion_x ?? 5),
      posicionY: Number(row.posicion_y ?? 5),
      imagenFondo: row.imagen_fondo || undefined,
      qrCode: qrCode,
      validationUrl: validationUrl,
      estado: (row.estado_constancia || 'activa') as 'activa' | 'revocada',
      createdAt: new Date(row.fecha_in || Date.now()),
      updatedAt: row.fecha_up ? new Date(row.fecha_up) : undefined,
    };
  };

  public generateId(): string {
    const random = Math.random().toString(36).substring(2, 10);
    const timestamp = Date.now().toString(36);
    return `${timestamp}${random}`;
  }

  public generateFolio(): string {
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, '0');
    const day = String(new Date().getDate()).padStart(2, '0');
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `CONST-${year}${month}${day}-${random}`;
  }

  public async findByFolio(folio: string): Promise<Constancia | null> {
    const row = await promette.dt_constancia_detalle.findOne({
      where: { folio },
      include: [
        { model: promette.ct_curso, as: 'curso' },
        {
          model: promette.rl_usuario_constancia,
          as: 'rel_usuarios',
          include: [{ model: promette.ct_persona_externa, as: 'persona_externa' }],
        },
        { model: promette.dt_imagen, as: 'imagenes' },
      ],
    } as any);
    if (!row) return null;
    return await this.mapDbToConstancia(row);
  }

  public async findByCURP(curp: string): Promise<Constancia | null> {
    const row = await promette.dt_constancia_detalle.findOne({
      include: [
        { model: promette.ct_curso, as: 'curso' },
        {
          model: promette.rl_usuario_constancia,
          as: 'rel_usuarios',
          include: [{ model: promette.ct_persona_externa, as: 'persona_externa' }],
        },
        { model: promette.dt_imagen, as: 'imagenes' },
      ],
      where: {
        '$rel_usuarios.persona_externa.curp$': curp
      } as any
    } as any);
    if (!row) return null;
    return await this.mapDbToConstancia(row);
  }

  public async findAllByCURP(curp: string): Promise<Constancia[]> {
    const rows = await promette.dt_constancia_detalle.findAll({
      include: [
        { model: promette.ct_curso, as: 'curso' },
        {
          model: promette.rl_usuario_constancia,
          as: 'rel_usuarios',
          include: [{ model: promette.ct_persona_externa, as: 'persona_externa' }],
        },
        { model: promette.dt_imagen, as: 'imagenes' },
      ],
      where: {
        '$rel_usuarios.persona_externa.curp$': curp
      } as any,
      order: [["fecha_emision", "DESC"]] as any
    } as any);
    return Promise.all(rows.map((row: any) => this.mapDbToConstancia(row)));
  }

  public async findById(id: string): Promise<Constancia | null> {
    const row = await promette.dt_constancia_detalle.findByPk(id, {
      include: [
        { model: promette.ct_curso, as: 'curso' },
        {
          model: promette.rl_usuario_constancia,
          as: 'rel_usuarios',
          include: [{ model: promette.ct_persona_externa, as: 'persona_externa' }],
        },
        { model: promette.dt_imagen, as: 'imagenes' },
      ],
    } as any);
    if (!row) return null;
    return await this.mapDbToConstancia(row);
  }

  public async create(data: ConstanciaCreateData & { id: string; qrCode: string; validationUrl: string; fechaEmision: Date; estado: 'activa' | 'revocada'; imagenFondo?: string }): Promise<Constancia> {
    return await sequelize.transaction(async (t) => {
      // Upsert curso por nombre y fechas
      let curso = await promette.ct_curso.findOne({
        where: {
          nombre_curso: data.curso,
          fecha_inicio: data.fechaInicio,
          fecha_fin: data.fechaFin,
        },
        transaction: t,
      } as any);
      if (!curso) {
        curso = await promette.ct_curso.create(
          {
            nombre_curso: data.curso,
            descripcion: null,
            duracion: (data as any).duracion ?? null,
            fecha_inicio: data.fechaInicio,
            fecha_fin: data.fechaFin,
            modalidad: 'presencial',
          },
          { transaction: t } as any
        );
      } else if ((data as any).duracion !== undefined) {
        // Actualizar duración si se proporcionó en la creación
        await (curso as any).update({ duracion: (data as any).duracion }, { transaction: t } as any);
      }

      // Crear constancia detalle
      const detalle = await promette.dt_constancia_detalle.create(
        {
          id_ct_curso: (curso as any).id_ct_curso,
          folio: data.folio,
          fecha_emision: data.fechaEmision.toISOString().slice(0, 10),
          orientacion: data.orientacion,
          modalidad_participacion: 'asistente',
          posicion_x: data.posicionX,
          posicion_y: data.posicionY,
          imagen_fondo: data.imagenFondo || null,
          qr_url: data.qrCode, // Almacenar el código QR base64 en qr_url
          estado_constancia: data.estado,
        },
        { transaction: t } as any
      );

      // Upsert persona externa por CURP o correo
      let persona = await promette.ct_persona_externa.findOne({
        where: {
          [Op.or]: [{ curp: data.curp }, { correo: data.correo }],
        },
        transaction: t,
      } as any);
      if (!persona) {
        persona = await promette.ct_persona_externa.create(
          {
            nombre: data.nombre,
            apellido_paterno: '',
            apellido_materno: '',
            correo: data.correo,
            curp: data.curp,
          },
          { transaction: t } as any
        );
      }

      // Relación usuario/externo con constancia
      await promette.rl_usuario_constancia.create(
        {
          id_ct_constancia_detalle: (detalle as any).id_ct_constancia_detalle,
          id_ct_persona_externa: (persona as any).id_ct_persona_externa,
          tipo_persona: 'externo',
        },
        { transaction: t } as any
      );

      // Guardar imagen si viene como base64 (opcional: omitir si no aplica)
      // No almacenamos aquí si data.imagenFondo no es binario

      // Recuperar con joins para respuesta unificada
      const saved = await promette.dt_constancia_detalle.findByPk(
        (detalle as any).id_ct_constancia_detalle,
        {
          include: [
            { model: promette.ct_curso, as: 'curso' },
            {
              model: promette.rl_usuario_constancia,
              as: 'rel_usuarios',
              include: [{ model: promette.ct_persona_externa, as: 'persona_externa' }],
            },
          ],
          transaction: t,
        } as any
      );

      return await this.mapDbToConstancia(saved);
    });
  }

  public async update(id: string, data: ConstanciaUpdateData): Promise<Constancia | null> {
    const row = await promette.dt_constancia_detalle.findByPk(id);
    if (!row) return null;

    await row.update(
      {
        orientacion: data.orientacion ?? (row as any).orientacion,
        posicion_x: data.posicionX ?? (row as any).posicion_x,
        posicion_y: data.posicionY ?? (row as any).posicion_y,
        imagen_fondo: data.imagenFondo ?? (row as any).imagen_fondo,
        qr_url: data.qrCode ?? (row as any).qr_url,
        estado_constancia: (data as any).estado ?? (row as any).estado_constancia,
      } as any
    );

    // Si se envía duración o fechas/curso, actualizar el curso asociado
    const cursoId = (row as any).id_ct_curso;
    if (cursoId) {
      const updates: any = {};
      if ((data as any).duracion !== undefined) updates.duracion = (data as any).duracion;
      if (data.curso !== undefined) updates.nombre_curso = data.curso;
      if (data.fechaInicio !== undefined) updates.fecha_inicio = data.fechaInicio;
      if (data.fechaFin !== undefined) updates.fecha_fin = data.fechaFin;
      if (Object.keys(updates).length > 0) {
        const cursoRow = await promette.ct_curso.findByPk(cursoId);
        if (cursoRow) {
          await (cursoRow as any).update(updates as any);
        }
      }
    }

    return await this.findById(String(id));
  }

  public async updateStatus(id: string, status: 'activa' | 'revocada'): Promise<Constancia | null> {
    const row = await promette.dt_constancia_detalle.findByPk(id);
    if (!row) return null;
    await row.update({ estado_constancia: status } as any);
    return await this.findById(String(id));
  }

  public async getRawDataByCURP(curp: string): Promise<any> {
    const rows = await promette.dt_constancia_detalle.findAll({
      include: [
        { model: promette.ct_curso, as: 'curso' },
        {
          model: promette.rl_usuario_constancia,
          as: 'rel_usuarios',
          include: [{ model: promette.ct_persona_externa, as: 'persona_externa' }],
        },
        { model: promette.dt_imagen, as: 'imagenes' },
      ],
      where: {
        '$rel_usuarios.persona_externa.curp$': curp
      } as any,
      order: [["fecha_emision", "DESC"]] as any
    } as any);
    
    return rows.map((row: any) => ({
      raw: row.toJSON(),
      persona: row.rel_usuarios?.[0]?.persona_externa,
      curso: row.curso
    }));
  }

  public async getAllConstanciasForDebug(): Promise<any> {
    const rows = await promette.dt_constancia_detalle.findAll({
      include: [
        { model: promette.ct_curso, as: 'curso' },
        {
          model: promette.rl_usuario_constancia,
          as: 'rel_usuarios',
          include: [{ model: promette.ct_persona_externa, as: 'persona_externa' }],
        },
        { model: promette.dt_imagen, as: 'imagenes' },
      ],
      limit: 10,
      order: [["fecha_emision", "DESC"]] as any
    } as any);
    
    const mappedRows = await Promise.all(rows.map(async (row: any) => ({
      id: row.id_ct_constancia_detalle,
      folio: row.folio,
      raw: row.toJSON(),
      persona: row.rel_usuarios?.[0]?.persona_externa,
      curso: row.curso,
      mapped: await this.mapDbToConstancia(row)
    })));
    return mappedRows;
  }
}

export default ConstanciasService;





