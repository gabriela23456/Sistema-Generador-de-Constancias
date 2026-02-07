import * as Sequelize from 'sequelize';
import { DataTypes, Model, Optional, literal } from 'sequelize';

export interface ct_persona_externaAttributes {
  id_ct_persona_externa: number;
  nombre: string;
  apellido_paterno?: string | null;
  apellido_materno?: string | null;
  correo?: string | null;
  curp?: string | null;
  fecha_in?: Date;
  fecha_up?: Date;
  id_ct_usuario_in?: number | null;
  id_ct_usuario_up?: number | null;
  estado?: number;
}

export type ct_persona_externaPk = "id_ct_persona_externa";
export type ct_persona_externaId = ct_persona_externa[ct_persona_externaPk];
export type ct_persona_externaOptionalAttributes =
  | "id_ct_persona_externa"
  | "apellido_paterno"
  | "apellido_materno"
  | "correo"
  | "curp"
  | "fecha_in"
  | "fecha_up"
  | "id_ct_usuario_in"
  | "id_ct_usuario_up"
  | "estado";
export type ct_persona_externaCreationAttributes = Optional<
  ct_persona_externaAttributes,
  ct_persona_externaOptionalAttributes
>;

export class ct_persona_externa
  extends Model<ct_persona_externaAttributes, ct_persona_externaCreationAttributes>
  implements ct_persona_externaAttributes
{
  id_ct_persona_externa!: number;
  nombre!: string;
  apellido_paterno?: string | null;
  apellido_materno?: string | null;
  correo?: string | null;
  curp?: string | null;
  fecha_in?: Date;
  fecha_up?: Date;
  id_ct_usuario_in?: number | null;
  id_ct_usuario_up?: number | null;
  estado?: number;

  static initModel(sequelize: Sequelize.Sequelize): typeof ct_persona_externa {
    return ct_persona_externa.init(
      {
        id_ct_persona_externa: {
          autoIncrement: true,
          type: DataTypes.BIGINT,
          allowNull: false,
          primaryKey: true,
        },
        nombre: {
          type: DataTypes.TEXT,
          allowNull: false,
        },
        apellido_paterno: {
          type: DataTypes.TEXT,
          allowNull: true,
        },
        apellido_materno: {
          type: DataTypes.TEXT,
          allowNull: true,
        },
        correo: {
          type: DataTypes.STRING(255),
          allowNull: true,
        },
        curp: {
          type: DataTypes.STRING(18),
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
        tableName: 'ct_persona_externa',
        timestamps: false,
        indexes: [
          {
            name: 'PRIMARY',
            unique: true,
            using: 'BTREE',
            fields: [{ name: 'id_ct_persona_externa' }],
          },
        ],
      }
    );
  }
}


