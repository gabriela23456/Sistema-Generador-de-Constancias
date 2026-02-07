import * as Sequelize from 'sequelize';
import { DataTypes, Model, Optional, literal } from 'sequelize';

export interface dt_constancia_detalleAttributes {
  id_ct_constancia_detalle: number;
  id_ct_curso: number;
  folio: string;
  fecha_emision: string; // DATEONLY
  orientacion?: 'vertical' | 'horizontal' | null;
  modalidad_participacion?: 'fisica' | 'digital' | 'ponente' | 'asistente' | null;
  posicion_x?: number | null;
  posicion_y?: number | null;
  imagen_fondo?: string | null;
  qr_url?: string | null;
  estado_constancia?: 'activa' | 'revocada' | null;
  fecha_in?: Date;
  fecha_up?: Date;
  id_ct_usuario_in?: number | null;
  id_ct_usuario_up?: number | null;
  estado?: number;
}

export type dt_constancia_detallePk = "id_ct_constancia_detalle";
export type dt_constancia_detalleId = dt_constancia_detalle[dt_constancia_detallePk];
export type dt_constancia_detalleOptionalAttributes =
  | "id_ct_constancia_detalle"
  | "orientacion"
  | "modalidad_participacion"
  | "posicion_x"
  | "posicion_y"
  | "imagen_fondo"
  | "qr_url"
  | "estado_constancia"
  | "fecha_in"
  | "fecha_up"
  | "id_ct_usuario_in"
  | "id_ct_usuario_up"
  | "estado";
export type dt_constancia_detalleCreationAttributes = Optional<
  dt_constancia_detalleAttributes,
  dt_constancia_detalleOptionalAttributes
>;

export class dt_constancia_detalle
  extends Model<dt_constancia_detalleAttributes, dt_constancia_detalleCreationAttributes>
  implements dt_constancia_detalleAttributes
{
  id_ct_constancia_detalle!: number;
  id_ct_curso!: number;
  folio!: string;
  fecha_emision!: string;
  orientacion?: 'vertical' | 'horizontal' | null;
  modalidad_participacion?: 'fisica' | 'digital' | 'ponente' | 'asistente' | null;
  posicion_x?: number | null;
  posicion_y?: number | null;
  imagen_fondo?: string | null;
  qr_url?: string | null;
  estado_constancia?: 'activa' | 'revocada' | null;
  fecha_in?: Date;
  fecha_up?: Date;
  id_ct_usuario_in?: number | null;
  id_ct_usuario_up?: number | null;
  estado?: number;

  static initModel(sequelize: Sequelize.Sequelize): typeof dt_constancia_detalle {
    return dt_constancia_detalle.init(
      {
        id_ct_constancia_detalle: {
          autoIncrement: true,
          type: DataTypes.BIGINT,
          allowNull: false,
          primaryKey: true,
        },
        id_ct_curso: {
          type: DataTypes.BIGINT,
          allowNull: false,
        },
        folio: {
          type: DataTypes.STRING(50),
          allowNull: false,
          unique: true,
        },
        fecha_emision: {
          type: DataTypes.DATEONLY,
          allowNull: false,
        },
        orientacion: {
          type: DataTypes.ENUM('vertical', 'horizontal'),
          allowNull: true,
          defaultValue: 'vertical',
        },
        modalidad_participacion: {
          type: DataTypes.ENUM('fisica','digital','ponente','asistente'),
          allowNull: true,
          defaultValue: 'asistente',
        },
        posicion_x: {
          type: DataTypes.DECIMAL(5,2),
          allowNull: true,
          defaultValue: 5.0,
        },
        posicion_y: {
          type: DataTypes.DECIMAL(5,2),
          allowNull: true,
          defaultValue: 5.0,
        },
        imagen_fondo: {
          type: DataTypes.TEXT,
          allowNull: true,
        },
        qr_url: {
          type: DataTypes.TEXT,
          allowNull: true,
        },
        estado_constancia: {
          type: DataTypes.ENUM('activa', 'revocada'),
          allowNull: true,
          defaultValue: 'activa',
        },
        fecha_in: {
          type: DataTypes.DATE,
          allowNull: true,
          defaultValue: literal('CURRENT_TIMESTAMP'),
        },
        fecha_up: {
          type: DataTypes.DATE,
          allowNull: true,
          defaultValue: literal('CURRENT_TIMESTAMP'),
        },
        id_ct_usuario_in: {
          type: DataTypes.INTEGER,
          allowNull: true,
        },
        id_ct_usuario_up: {
          type: DataTypes.INTEGER,
          allowNull: true,
        },
        estado: {
          type: DataTypes.SMALLINT,
          allowNull: true,
          defaultValue: 1,
        },
      },
      {
        sequelize,
        tableName: 'dt_constancia_detalle',
        timestamps: false,
        indexes: [
          {
            name: 'PRIMARY',
            unique: true,
            using: 'BTREE',
            fields: [{ name: 'id_ct_constancia_detalle' }],
          },
          {
            name: 'unique_folio',
            unique: true,
            using: 'BTREE',
            fields: [{ name: 'folio' }],
          },
        ],
      }
    );
  }
}


