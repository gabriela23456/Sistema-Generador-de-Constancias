import * as Sequelize from 'sequelize';
import { DataTypes, Model, Optional } from 'sequelize';
import type { dt_constancia, dt_constanciaId } from './dt_constancia';
import type { dt_constancia_validacion, dt_constancia_validacionId } from './dt_constancia_validacion';

export interface dt_constancia_participanteAttributes {
  id_participante: number;
  id_constancia: number;
  folio_participante: string;
  nombre_completo: string;
  curp: string;
  email?: string;
  fecha_emision?: Date;
  uuid_validacion: string;
  qr_code?: string;
  estado: number;
  created_at?: Date;
  updated_at?: Date;
}

export type dt_constancia_participantePk = "id_participante";
export type dt_constancia_participanteId = dt_constancia_participante[dt_constancia_participantePk];
export type dt_constancia_participanteOptionalAttributes = "id_participante" | "email" | "fecha_emision" | "qr_code" | "estado" | "created_at" | "updated_at";
export type dt_constancia_participanteCreationAttributes = Optional<dt_constancia_participanteAttributes, dt_constancia_participanteOptionalAttributes>;

export class dt_constancia_participante extends Model<dt_constancia_participanteAttributes, dt_constancia_participanteCreationAttributes> implements dt_constancia_participanteAttributes {
  id_participante!: number;
  id_constancia!: number;
  folio_participante!: string;
  nombre_completo!: string;
  curp!: string;
  email?: string;
  fecha_emision?: Date;
  uuid_validacion!: string;
  qr_code?: string;
  estado!: number;
  created_at?: Date;
  updated_at?: Date;

  // dt_constancia_participante belongsTo dt_constancia via id_constancia
  id_constancia_dt_constancium!: dt_constancia;
  getId_constancia_dt_constancium!: Sequelize.BelongsToGetAssociationMixin<dt_constancia>;
  setId_constancia_dt_constancium!: Sequelize.BelongsToSetAssociationMixin<dt_constancia, dt_constanciaId>;
  createId_constancia_dt_constancium!: Sequelize.BelongsToCreateAssociationMixin<dt_constancia>;
  // dt_constancia_participante hasMany dt_constancia_validacion via id_participante
  dt_constancia_validacions!: dt_constancia_validacion[];
  getDt_constancia_validacions!: Sequelize.HasManyGetAssociationsMixin<dt_constancia_validacion>;
  setDt_constancia_validacions!: Sequelize.HasManySetAssociationsMixin<dt_constancia_validacion, dt_constancia_validacionId>;
  addDt_constancia_validacion!: Sequelize.HasManyAddAssociationMixin<dt_constancia_validacion, dt_constancia_validacionId>;
  addDt_constancia_validacions!: Sequelize.HasManyAddAssociationsMixin<dt_constancia_validacion, dt_constancia_validacionId>;
  createDt_constancia_validacion!: Sequelize.HasManyCreateAssociationMixin<dt_constancia_validacion>;
  removeDt_constancia_validacion!: Sequelize.HasManyRemoveAssociationMixin<dt_constancia_validacion, dt_constancia_validacionId>;
  removeDt_constancia_validacions!: Sequelize.HasManyRemoveAssociationsMixin<dt_constancia_validacion, dt_constancia_validacionId>;
  hasDt_constancia_validacion!: Sequelize.HasManyHasAssociationMixin<dt_constancia_validacion, dt_constancia_validacionId>;
  hasDt_constancia_validacions!: Sequelize.HasManyHasAssociationsMixin<dt_constancia_validacion, dt_constancia_validacionId>;
  countDt_constancia_validacions!: Sequelize.HasManyCountAssociationsMixin;

  static initModel(sequelize: Sequelize.Sequelize): typeof dt_constancia_participante {
    return dt_constancia_participante.init({
    id_participante: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    id_constancia: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'dt_constancia',
        key: 'id_constancia'
      }
    },
    folio_participante: {
      type: DataTypes.STRING(50),
      allowNull: false
    },
    nombre_completo: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    curp: {
      type: DataTypes.STRING(18),
      allowNull: false
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    fecha_emision: {
      type: DataTypes.DATE,
      allowNull: true
    },
    uuid_validacion: {
      type: DataTypes.STRING(36),
      allowNull: false,
      unique: "uuid_validacion_unique"
    },
    qr_code: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    estado: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: true
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: true
    }
  }, {
    sequelize,
    tableName: 'dt_constancia_participante',
    timestamps: false,
    indexes: [
      {
        name: "PRIMARY",
        unique: true,
        using: "BTREE",
        fields: [
          { name: "id_participante" },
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
        name: "idx_constancia_curp",
        using: "BTREE",
        fields: [
          { name: "id_constancia" },
          { name: "curp" },
        ]
      },
    ]
  });
  }
}
