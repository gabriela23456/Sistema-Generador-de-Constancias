import * as Sequelize from 'sequelize';
import { DataTypes, Model, Optional, literal } from 'sequelize';

export interface dt_logs_constanciasAttributes {
  id_log: number;
  id_ct_constancia_detalle?: number | null;
  accion: string;
  descripcion?: string | null;
  datos_anteriores?: object | null;
  datos_nuevos?: object | null;
  ip_address?: string | null;
  user_agent?: string | null;
  fecha_accion?: Date;
  id_ct_usuario_accion?: number | null;
  estado?: number;
}

export type dt_logs_constanciasPk = "id_log";
export type dt_logs_constanciasId = dt_logs_constancias[dt_logs_constanciasPk];
export type dt_logs_constanciasOptionalAttributes =
  | "id_log"
  | "id_ct_constancia_detalle"
  | "descripcion"
  | "datos_anteriores"
  | "datos_nuevos"
  | "ip_address"
  | "user_agent"
  | "fecha_accion"
  | "id_ct_usuario_accion"
  | "estado";
export type dt_logs_constanciasCreationAttributes = Optional<
  dt_logs_constanciasAttributes,
  dt_logs_constanciasOptionalAttributes
>;

export class dt_logs_constancias
  extends Model<dt_logs_constanciasAttributes, dt_logs_constanciasCreationAttributes>
  implements dt_logs_constanciasAttributes
{
  id_log!: number;
  id_ct_constancia_detalle?: number | null;
  accion!: string;
  descripcion?: string | null;
  datos_anteriores?: object | null;
  datos_nuevos?: object | null;
  ip_address?: string | null;
  user_agent?: string | null;
  fecha_accion?: Date;
  id_ct_usuario_accion?: number | null;
  estado?: number;

  static initModel(sequelize: Sequelize.Sequelize): typeof dt_logs_constancias {
    return dt_logs_constancias.init(
      {
        id_log: {
          autoIncrement: true,
          type: DataTypes.BIGINT,
          allowNull: false,
          primaryKey: true,
        },
        id_ct_constancia_detalle: {
          type: DataTypes.BIGINT,
          allowNull: true,
        },
        accion: {
          type: DataTypes.STRING(50),
          allowNull: false,
        },
        descripcion: {
          type: DataTypes.TEXT,
          allowNull: true,
        },
        datos_anteriores: {
          type: DataTypes.JSON,
          allowNull: true,
        },
        datos_nuevos: {
          type: DataTypes.JSON,
          allowNull: true,
        },
        ip_address: {
          type: DataTypes.STRING(45),
          allowNull: true,
        },
        user_agent: {
          type: DataTypes.TEXT,
          allowNull: true,
        },
        fecha_accion: {
          type: DataTypes.DATE,
          allowNull: true,
          defaultValue: literal('CURRENT_TIMESTAMP'),
        },
        id_ct_usuario_accion: {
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
        tableName: 'dt_logs_constancias',
        timestamps: false,
        indexes: [
          {
            name: 'PRIMARY',
            unique: true,
            using: 'BTREE',
            fields: [{ name: 'id_log' }],
          },
        ],
      }
    );
  }
}


