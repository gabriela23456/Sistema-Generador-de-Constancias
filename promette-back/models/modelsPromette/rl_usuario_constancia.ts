import * as Sequelize from 'sequelize';
import { DataTypes, Model, Optional, literal } from 'sequelize';

export interface rl_usuario_constanciaAttributes {
  id_rl_usuario_constancia: number;
  id_ct_constancia_detalle: number;
  id_ct_usuario?: number | null;
  id_ct_persona_externa?: number | null;
  tipo_persona: 'usuario_sistema' | 'externo';
  fecha_in?: Date;
  fecha_up?: Date;
  id_ct_usuario_in?: number | null;
  id_ct_usuario_up?: number | null;
  estado?: number;
}

export type rl_usuario_constanciaPk = "id_rl_usuario_constancia";
export type rl_usuario_constanciaId = rl_usuario_constancia[rl_usuario_constanciaPk];
export type rl_usuario_constanciaOptionalAttributes =
  | "id_rl_usuario_constancia"
  | "id_ct_usuario"
  | "id_ct_persona_externa"
  | "fecha_in"
  | "fecha_up"
  | "id_ct_usuario_in"
  | "id_ct_usuario_up"
  | "estado";
export type rl_usuario_constanciaCreationAttributes = Optional<
  rl_usuario_constanciaAttributes,
  rl_usuario_constanciaOptionalAttributes
>;

export class rl_usuario_constancia
  extends Model<rl_usuario_constanciaAttributes, rl_usuario_constanciaCreationAttributes>
  implements rl_usuario_constanciaAttributes
{
  id_rl_usuario_constancia!: number;
  id_ct_constancia_detalle!: number;
  id_ct_usuario?: number | null;
  id_ct_persona_externa?: number | null;
  tipo_persona!: 'usuario_sistema' | 'externo';
  fecha_in?: Date;
  fecha_up?: Date;
  id_ct_usuario_in?: number | null;
  id_ct_usuario_up?: number | null;
  estado?: number;

  static initModel(sequelize: Sequelize.Sequelize): typeof rl_usuario_constancia {
    return rl_usuario_constancia.init(
      {
        id_rl_usuario_constancia: {
          autoIncrement: true,
          type: DataTypes.BIGINT,
          allowNull: false,
          primaryKey: true,
        },
        id_ct_constancia_detalle: {
          type: DataTypes.BIGINT,
          allowNull: false,
        },
        id_ct_usuario: {
          type: DataTypes.INTEGER,
          allowNull: true,
        },
        id_ct_persona_externa: {
          type: DataTypes.BIGINT,
          allowNull: true,
        },
        tipo_persona: {
          type: DataTypes.ENUM('usuario_sistema', 'externo'),
          allowNull: false,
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
        tableName: 'rl_usuario_constancia',
        timestamps: false,
        indexes: [
          {
            name: 'PRIMARY',
            unique: true,
            using: 'BTREE',
            fields: [{ name: 'id_rl_usuario_constancia' }],
          },
        ],
      }
    );
  }
}


