import * as Sequelize from 'sequelize';
import { DataTypes, Model, Optional } from 'sequelize';
import type { dt_constancia, dt_constanciaId } from './dt_constancia';

export interface ct_constancia_layoutAttributes {
  id_layout: number;
  nombre_layout: string;
  descripcion?: string;
  imagen_fondo?: string;
  orientacion: 'horizontal' | 'vertical';
  ancho: number;
  alto: number;
  posicion_nombre_x: number;
  posicion_nombre_y: number;
  posicion_curso_x: number;
  posicion_curso_y: number;
  posicion_fecha_x: number;
  posicion_fecha_y: number;
  posicion_duracion_x: number;
  posicion_duracion_y: number;
  posicion_responsable_x: number;
  posicion_responsable_y: number;
  posicion_qr_x: number;
  posicion_qr_y: number;
  fuente_nombre: string;
  'tamaño_fuente_nombre': number;
  fuente_curso: string;
  'tamaño_fuente_curso': number;
  fuente_fecha: string;
  'tamaño_fuente_fecha': number;
  estado: number;
  created_at?: Date;
  updated_at?: Date;
  created_by?: number;
  updated_by?: number;
}

export type ct_constancia_layoutPk = "id_layout";
export type ct_constancia_layoutId = ct_constancia_layout[ct_constancia_layoutPk];
export type ct_constancia_layoutOptionalAttributes = "id_layout" | "descripcion" | "imagen_fondo" | "orientacion" | "ancho" | "alto" | "posicion_nombre_x" | "posicion_nombre_y" | "posicion_curso_x" | "posicion_curso_y" | "posicion_fecha_x" | "posicion_fecha_y" | "posicion_duracion_x" | "posicion_duracion_y" | "posicion_responsable_x" | "posicion_responsable_y" | "posicion_qr_x" | "posicion_qr_y" | "fuente_nombre" | "tamaño_fuente_nombre" | "fuente_curso" | "tamaño_fuente_curso" | "fuente_fecha" | "tamaño_fuente_fecha" | "estado" | "created_at" | "updated_at" | "created_by" | "updated_by";
export type ct_constancia_layoutCreationAttributes = Optional<ct_constancia_layoutAttributes, ct_constancia_layoutOptionalAttributes>;

export class ct_constancia_layout extends Model<ct_constancia_layoutAttributes, ct_constancia_layoutCreationAttributes> implements ct_constancia_layoutAttributes {
  id_layout!: number;
  nombre_layout!: string;
  descripcion?: string;
  imagen_fondo?: string;
  orientacion!: 'horizontal' | 'vertical';
  ancho!: number;
  alto!: number;
  posicion_nombre_x!: number;
  posicion_nombre_y!: number;
  posicion_curso_x!: number;
  posicion_curso_y!: number;
  posicion_fecha_x!: number;
  posicion_fecha_y!: number;
  posicion_duracion_x!: number;
  posicion_duracion_y!: number;
  posicion_responsable_x!: number;
  posicion_responsable_y!: number;
  posicion_qr_x!: number;
  posicion_qr_y!: number;
  fuente_nombre!: string;
  'tamaño_fuente_nombre'!: number;
  fuente_curso!: string;
  'tamaño_fuente_curso'!: number;
  fuente_fecha!: string;
  'tamaño_fuente_fecha'!: number;
  estado!: number;
  created_at?: Date;
  updated_at?: Date;
  created_by?: number;
  updated_by?: number;

  // ct_constancia_layout hasMany dt_constancia via id_layout
  dt_constancia!: dt_constancia[];
  getDt_constancia!: Sequelize.HasManyGetAssociationsMixin<dt_constancia>;
  setDt_constancia!: Sequelize.HasManySetAssociationsMixin<dt_constancia, dt_constanciaId>;
  addDt_constancium!: Sequelize.HasManyAddAssociationMixin<dt_constancia, dt_constanciaId>;
  addDt_constancia!: Sequelize.HasManyAddAssociationsMixin<dt_constancia, dt_constanciaId>;
  createDt_constancium!: Sequelize.HasManyCreateAssociationMixin<dt_constancia>;
  removeDt_constancium!: Sequelize.HasManyRemoveAssociationMixin<dt_constancia, dt_constanciaId>;
  removeDt_constancia!: Sequelize.HasManyRemoveAssociationsMixin<dt_constancia, dt_constanciaId>;
  hasDt_constancium!: Sequelize.HasManyHasAssociationMixin<dt_constancia, dt_constanciaId>;
  hasDt_constancia!: Sequelize.HasManyHasAssociationsMixin<dt_constancia, dt_constanciaId>;
  countDt_constancia!: Sequelize.HasManyCountAssociationsMixin;

  static initModel(sequelize: Sequelize.Sequelize): typeof ct_constancia_layout {
    return ct_constancia_layout.init({
    id_layout: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    nombre_layout: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    descripcion: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    imagen_fondo: {
      type: DataTypes.STRING(500),
      allowNull: true
    },
    orientacion: {
      type: DataTypes.ENUM('horizontal','vertical'),
      allowNull: false,
      defaultValue: "horizontal"
    },
    ancho: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 595
    },
    alto: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 842
    },
    posicion_nombre_x: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 300
    },
    posicion_nombre_y: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 400
    },
    posicion_curso_x: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 300
    },
    posicion_curso_y: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 450
    },
    posicion_fecha_x: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 300
    },
    posicion_fecha_y: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 500
    },
    posicion_duracion_x: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 300
    },
    posicion_duracion_y: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 550
    },
    posicion_responsable_x: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 300
    },
    posicion_responsable_y: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 600
    },
    posicion_qr_x: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 500
    },
    posicion_qr_y: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 700
    },
    fuente_nombre: {
      type: DataTypes.STRING(100),
      allowNull: false,
      defaultValue: "Helvetica-Bold"
    },
    'tamaño_fuente_nombre': {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 16
    },
    fuente_curso: {
      type: DataTypes.STRING(100),
      allowNull: false,
      defaultValue: "Helvetica"
    },
    'tamaño_fuente_curso': {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 14
    },
    fuente_fecha: {
      type: DataTypes.STRING(100),
      allowNull: false,
      defaultValue: "Helvetica"
    },
    'tamaño_fuente_fecha': {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 12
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
    tableName: 'ct_constancia_layout',
    timestamps: false,
    indexes: [
      {
        name: "PRIMARY",
        unique: true,
        using: "BTREE",
        fields: [
          { name: "id_layout" },
        ]
      },
    ]
  });
  }
}
