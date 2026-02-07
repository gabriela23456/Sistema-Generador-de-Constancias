import * as Sequelize from 'sequelize';
import { DataTypes, Model, Optional } from 'sequelize';
import type { ct_constancia_layout, ct_constancia_layoutId } from './ct_constancia_layout';
import type { dt_constancia_participante, dt_constancia_participanteId } from './dt_constancia_participante';

export interface dt_constanciaAttributes {
  id_constancia: number;
  uuid_constancia: string;
  nombre_constancia: string;
  clave_curso?: string;
  area?: string;
  tema?: string;
  responsable?: string;
  fecha_inicio?: Date;
  fecha_fin?: Date;
  duracion?: string;
  tipo?: string;
  modalidad?: string;
  lugar?: string;
  representante_legal?: string;
  id_layout: number;
  estado: number;
  created_at?: Date;
  updated_at?: Date;
  created_by?: number;
  updated_by?: number;
}

export type dt_constanciaPk = "id_constancia";
export type dt_constanciaId = dt_constancia[dt_constanciaPk];
export type dt_constanciaOptionalAttributes = "id_constancia" | "clave_curso" | "area" | "tema" | "responsable" | "fecha_inicio" | "fecha_fin" | "duracion" | "tipo" | "modalidad" | "lugar" | "representante_legal" | "estado" | "created_at" | "updated_at" | "created_by" | "updated_by";
export type dt_constanciaCreationAttributes = Optional<dt_constanciaAttributes, dt_constanciaOptionalAttributes>;

export class dt_constancia extends Model<dt_constanciaAttributes, dt_constanciaCreationAttributes> implements dt_constanciaAttributes {
  id_constancia!: number;
  uuid_constancia!: string;
  nombre_constancia!: string;
  clave_curso?: string;
  area?: string;
  tema?: string;
  responsable?: string;
  fecha_inicio?: Date;
  fecha_fin?: Date;
  duracion?: string;
  tipo?: string;
  modalidad?: string;
  lugar?: string;
  representante_legal?: string;
  id_layout!: number;
  estado!: number;
  created_at?: Date;
  updated_at?: Date;
  created_by?: number;
  updated_by?: number;

  // dt_constancia belongsTo ct_constancia_layout via id_layout
  id_layout_ct_constancia_layout!: ct_constancia_layout;
  getId_layout_ct_constancia_layout!: Sequelize.BelongsToGetAssociationMixin<ct_constancia_layout>;
  setId_layout_ct_constancia_layout!: Sequelize.BelongsToSetAssociationMixin<ct_constancia_layout, ct_constancia_layoutId>;
  createId_layout_ct_constancia_layout!: Sequelize.BelongsToCreateAssociationMixin<ct_constancia_layout>;
  // dt_constancia hasMany dt_constancia_participante via id_constancia
  dt_constancia_participantes!: dt_constancia_participante[];
  getDt_constancia_participantes!: Sequelize.HasManyGetAssociationsMixin<dt_constancia_participante>;
  setDt_constancia_participantes!: Sequelize.HasManySetAssociationsMixin<dt_constancia_participante, dt_constancia_participanteId>;
  addDt_constancia_participante!: Sequelize.HasManyAddAssociationMixin<dt_constancia_participante, dt_constancia_participanteId>;
  addDt_constancia_participantes!: Sequelize.HasManyAddAssociationsMixin<dt_constancia_participante, dt_constancia_participanteId>;
  createDt_constancia_participante!: Sequelize.HasManyCreateAssociationMixin<dt_constancia_participante>;
  removeDt_constancia_participante!: Sequelize.HasManyRemoveAssociationMixin<dt_constancia_participante, dt_constancia_participanteId>;
  removeDt_constancia_participantes!: Sequelize.HasManyRemoveAssociationsMixin<dt_constancia_participante, dt_constancia_participanteId>;
  hasDt_constancia_participante!: Sequelize.HasManyHasAssociationMixin<dt_constancia_participante, dt_constancia_participanteId>;
  hasDt_constancia_participantes!: Sequelize.HasManyHasAssociationsMixin<dt_constancia_participante, dt_constancia_participanteId>;
  countDt_constancia_participantes!: Sequelize.HasManyCountAssociationsMixin;

  static initModel(sequelize: Sequelize.Sequelize): typeof dt_constancia {
    return dt_constancia.init({
    id_constancia: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    uuid_constancia: {
      type: DataTypes.STRING(36),
      allowNull: false,
      unique: "uuid_constancia_unique"
    },
    nombre_constancia: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    clave_curso: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    area: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    tema: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    responsable: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    fecha_inicio: {
      type: DataTypes.DATE,
      allowNull: true
    },
    fecha_fin: {
      type: DataTypes.DATE,
      allowNull: true
    },
    duracion: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    tipo: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    modalidad: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    lugar: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    representante_legal: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    id_layout: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'ct_constancia_layout',
        key: 'id_layout'
      }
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
    },
    created_by: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    updated_by: {
      type: DataTypes.INTEGER,
      allowNull: true
    }
  }, {
    sequelize,
    tableName: 'dt_constancia',
    timestamps: false,
    indexes: [
      {
        name: "PRIMARY",
        unique: true,
        using: "BTREE",
        fields: [
          { name: "id_constancia" },
        ]
      },
      {
        name: "uuid_constancia",
        unique: true,
        using: "BTREE",
        fields: [
          { name: "uuid_constancia" },
        ]
      },
      {
        name: "uuid_constancia_unique",
        unique: true,
        using: "BTREE",
        fields: [
          { name: "uuid_constancia" },
        ]
      },
      {
        name: "id_layout",
        using: "BTREE",
        fields: [
          { name: "id_layout" },
        ]
      },
    ]
  });
  }
}
