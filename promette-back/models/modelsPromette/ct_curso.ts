import * as Sequelize from 'sequelize';
import { DataTypes, Model, Optional, literal } from 'sequelize';

export interface ct_cursoAttributes {
  id_ct_curso: number;
  nombre_curso: string;
  descripcion?: string | null;
  duracion?: number | null;
  fecha_inicio?: string | null; // DATE
  fecha_fin?: string | null; // DATE
  modalidad?: 'presencial' | 'virtual' | 'mixta' | null;
  fecha_in?: Date;
  fecha_up?: Date;
  id_ct_usuario_in?: number | null;
  id_ct_usuario_up?: number | null;
  estado?: number;
}

export type ct_cursoPk = "id_ct_curso";
export type ct_cursoId = ct_curso[ct_cursoPk];
export type ct_cursoOptionalAttributes =
  | "id_ct_curso"
  | "descripcion"
  | "duracion"
  | "fecha_inicio"
  | "fecha_fin"
  | "modalidad"
  | "fecha_in"
  | "fecha_up"
  | "id_ct_usuario_in"
  | "id_ct_usuario_up"
  | "estado";
export type ct_cursoCreationAttributes = Optional<
  ct_cursoAttributes,
  ct_cursoOptionalAttributes
>;

export class ct_curso
  extends Model<ct_cursoAttributes, ct_cursoCreationAttributes>
  implements ct_cursoAttributes
{
  id_ct_curso!: number;
  nombre_curso!: string;
  descripcion?: string | null;
  duracion?: number | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  modalidad?: 'presencial' | 'virtual' | 'mixta' | null;
  fecha_in?: Date;
  fecha_up?: Date;
  id_ct_usuario_in?: number | null;
  id_ct_usuario_up?: number | null;
  estado?: number;

  static initModel(sequelize: Sequelize.Sequelize): typeof ct_curso {
    return ct_curso.init(
      {
        id_ct_curso: {
          autoIncrement: true,
          type: DataTypes.BIGINT,
          allowNull: false,
          primaryKey: true,
        },
        nombre_curso: {
          type: DataTypes.TEXT,
          allowNull: false,
        },
        descripcion: {
          type: DataTypes.TEXT,
          allowNull: true,
        },
        duracion: {
          type: DataTypes.INTEGER,
          allowNull: true,
        },
        fecha_inicio: {
          type: DataTypes.DATEONLY,
          allowNull: true,
        },
        fecha_fin: {
          type: DataTypes.DATEONLY,
          allowNull: true,
        },
        modalidad: {
          type: DataTypes.ENUM('presencial','virtual','mixta'),
          allowNull: true,
          defaultValue: 'presencial',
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
        tableName: 'ct_curso',
        timestamps: false,
        indexes: [
          {
            name: 'PRIMARY',
            unique: true,
            using: 'BTREE',
            fields: [{ name: 'id_ct_curso' }],
          },
        ],
      }
    );
  }
}


