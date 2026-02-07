import * as Sequelize from 'sequelize';
import { DataTypes, Model, Optional, literal } from 'sequelize';

export interface dt_imagenAttributes {
  id_ct_imagen: number;
  id_ct_constancia_detalle: number;
  imagen?: Buffer | null;
  nombre_archivo?: string | null;
  tipo_mime?: string | null;
  tamaño_archivo?: number | null;
  fecha_in?: Date;
  fecha_up?: Date;
  id_ct_usuario_in?: number | null;
  id_ct_usuario_up?: number | null;
  estado?: number;
}

export type dt_imagenPk = "id_ct_imagen";
export type dt_imagenId = dt_imagen[dt_imagenPk];
export type dt_imagenOptionalAttributes =
  | "id_ct_imagen"
  | "imagen"
  | "nombre_archivo"
  | "tipo_mime"
  | "tamaño_archivo"
  | "fecha_in"
  | "fecha_up"
  | "id_ct_usuario_in"
  | "id_ct_usuario_up"
  | "estado";
export type dt_imagenCreationAttributes = Optional<
  dt_imagenAttributes,
  dt_imagenOptionalAttributes
>;

export class dt_imagen
  extends Model<dt_imagenAttributes, dt_imagenCreationAttributes>
  implements dt_imagenAttributes
{
  id_ct_imagen!: number;
  id_ct_constancia_detalle!: number;
  imagen?: Buffer | null;
  nombre_archivo?: string | null;
  tipo_mime?: string | null;
  tamaño_archivo?: number | null;
  fecha_in?: Date;
  fecha_up?: Date;
  id_ct_usuario_in?: number | null;
  id_ct_usuario_up?: number | null;
  estado?: number;

  static initModel(sequelize: Sequelize.Sequelize): typeof dt_imagen {
    return dt_imagen.init(
      {
        id_ct_imagen: {
          autoIncrement: true,
          type: DataTypes.BIGINT,
          allowNull: false,
          primaryKey: true,
        },
        id_ct_constancia_detalle: {
          type: DataTypes.BIGINT,
          allowNull: false,
        },
        imagen: {
          type: DataTypes.BLOB('long'),
          allowNull: true,
        },
        nombre_archivo: {
          type: DataTypes.STRING(255),
          allowNull: true,
        },
        tipo_mime: {
          type: DataTypes.STRING(100),
          allowNull: true,
        },
        tamaño_archivo: {
          type: DataTypes.BIGINT,
          allowNull: true,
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
        tableName: 'dt_imagen',
        timestamps: false,
        indexes: [
          {
            name: 'PRIMARY',
            unique: true,
            using: 'BTREE',
            fields: [{ name: 'id_ct_imagen' }],
          },
        ],
      }
    );
  }
}


