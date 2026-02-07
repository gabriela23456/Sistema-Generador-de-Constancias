import * as Sequelize from 'sequelize';
import { DataTypes, Model, Optional } from 'sequelize';
import type { dt_constancia_participante, dt_constancia_participanteId } from './dt_constancia_participante';

export interface dt_constancia_validacionAttributes {
  id_validacion: number;
  uuid_validacion: string;
  id_participante: number;
  nombre_participante: string;
  nombre_constancia: string;
  fecha_emision: Date;
  fecha_consulta?: Date;
  ip_consulta?: string;
  user_agent?: string;
  contador_consultas: number;
  estado: number;
  created_at?: Date;
}

export type dt_constancia_validacionPk = "id_validacion";
export type dt_constancia_validacionId = dt_constancia_validacion[dt_constancia_validacionPk];
export type dt_constancia_validacionOptionalAttributes = "id_validacion" | "fecha_consulta" | "ip_consulta" | "user_agent" | "contador_consultas" | "estado" | "created_at";
export type dt_constancia_validacionCreationAttributes = Optional<dt_constancia_validacionAttributes, dt_constancia_validacionOptionalAttributes>;

export class dt_constancia_validacion extends Model<dt_constancia_validacionAttributes, dt_constancia_validacionCreationAttributes> implements dt_constancia_validacionAttributes {
  id_validacion!: number;
  uuid_validacion!: string;
  id_participante!: number;
  nombre_participante!: string;
  nombre_constancia!: string;
  fecha_emision!: Date;
  fecha_consulta?: Date;
  ip_consulta?: string;
  user_agent?: string;
  contador_consultas!: number;
  estado!: number;
  created_at?: Date;

  // dt_constancia_validacion belongsTo dt_constancia_participante via id_participante
  id_participante_dt_constancia_participante!: dt_constancia_participante;
  getId_participante_dt_constancia_participante!: Sequelize.BelongsToGetAssociationMixin<dt_constancia_participante>;
  setId_participante_dt_constancia_participante!: Sequelize.BelongsToSetAssociationMixin<dt_constancia_participante, dt_constancia_participanteId>;
  createId_participante_dt_constancia_participante!: Sequelize.BelongsToCreateAssociationMixin<dt_constancia_participante>;

  static initModel(sequelize: Sequelize.Sequelize): typeof dt_constancia_validacion {
    return dt_constancia_validacion.init({
    id_validacion: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    uuid_validacion: {
      type: DataTypes.STRING(36),
      allowNull: false,
      unique: "uuid_validacion_unique"
    },
    id_participante: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'dt_constancia_participante',
        key: 'id_participante'
      }
    },
    nombre_participante: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    nombre_constancia: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    fecha_emision: {
      type: DataTypes.DATE,
      allowNull: false
    },
    fecha_consulta: {
      type: DataTypes.DATE,
      allowNull: true
    },
    ip_consulta: {
      type: DataTypes.STRING(45),
      allowNull: true
    },
    user_agent: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    contador_consultas: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    estado: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: true
    }
  }, {
    sequelize,
    tableName: 'dt_constancia_validacion',
    timestamps: false,
    indexes: [
      {
        name: "PRIMARY",
        unique: true,
        using: "BTREE",
        fields: [
          { name: "id_validacion" },
        ]
      },
      {
        name: "uuid_validacion",
        unique: true,
        using: "BTREE",
        fields: [
          { name: "uuid_validacion" },
        ]
      },
      {
        name: "uuid_validacion_unique",
        unique: true,
        using: "BTREE",
        fields: [
          { name: "uuid_validacion" },
        ]
      },
      {
        name: "id_participante",
        using: "BTREE",
        fields: [
          { name: "id_participante" },
        ]
      },
    ]
  });
  }
}
