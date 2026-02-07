import { Request, Response, NextFunction } from "express";
import { getModels } from "../../models/modelsPromette"; // Importa los modelos
import dotenv from "dotenv";
import { Op } from "sequelize"; // Importar Op directamente
import axios from "axios";
import { Router } from 'express';
import { PuestoAreaHelper } from "../../helpers/puestoarea.helper";

//interfaces
interface RequestWithUser extends Request {
  user?: {
    id_usuario: number;
    [key: string]: any;
  };
}

const PDFDocument = require("pdfkit");
import swaggerJSDoc from "swagger-jsdoc";
import { json } from "sequelize";

import { Writable } from "stream";
import multer from "multer";
import path from "path";
import fs from "fs";
import { sendEmail } from "../../helpers/send.email.helper";
import bcrypt from "bcryptjs";
import generatePassword from "generate-password";


// Cargar variables de entorno
dotenv.config();

//obtencion de modelos

let promette: any;
getModels(process.env.DBNAMES || "")
  .then((models) => {
    promette = models;
  })
  .catch((error) => {
    console.error("Error al inicializar los modelos:", error);
  });

//verificar si los modelos se pueden usar correctamente
const modelsValidator = async (req: Request, res: Response) => {
  if (!promette) {
    res.status(500).json({ message: "Error de conexión con la base de datos" });
    return;
  }
};

// Configuración de multer para la carga de archivos
const configureMulterCorrespondencia = (uploadBasePath: string) => {
  if (!uploadBasePath) {
    console.warn('Advertencia: La variable de entorno UPLOAD_BASE_PATH no está definida. No se creará la carpeta para archivos.');
    return null;
  }

  const correspondenciaFolder = path.join(
    uploadBasePath,
    "correspondenciaFile"
  );

  const storage = multer.diskStorage({
    destination: function (req, file, cb) {
      if (!fs.existsSync(correspondenciaFolder)) {
        fs.mkdirSync(correspondenciaFolder, { recursive: true });
      }
      cb(null, correspondenciaFolder);
    },
    filename: function (req, file, cb) {
      // Usar un nombre temporal
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(null, "temp-" + uniqueSuffix + ".pdf");
    },
  });

  return multer({
    storage: storage,
    fileFilter: function (req, file, cb) {
      if (file.mimetype !== "application/pdf") {
        return cb(new Error("Solo se permiten archivos PDF"));
      }
      cb(null, true);
    },
  });
};

// Inicializar multer con la ruta base
const upload = configureMulterCorrespondencia(
  process.env.UPLOAD_BASE_PATH || ""
);
// Función para obtener los estados de correspondencia
export const obtenerEstadosCorrespondencia = async (
  req: Request,
  res: Response
) => {
  try {
    if (!promette) {
      return res
        .status(500)
        .json({ message: "Error de conexión con la base de datos" });
    }

    const estadosCorrespondencia =
      await promette.ct_correspondencia_estado.findAll({
        attributes: ['id_correspondencia_estado', 'nombre_estado']
      });
    
    res.status(200).json({ success: true, data: estadosCorrespondencia });
  } catch (error) {
    console.error("Error al obtener los estados de correspondencia:", error);
    res.status(500).json({
      success: false,
      message: "Error al obtener los estados de correspondencia",
    });
  }
};

// Función para obtener las formas de entrega
export const obtenerFormasEntrega = async (req: Request, res: Response) => {
  try {
    if (!promette) {
      return res
        .status(500)
        .json({ message: "Error de conexión con la base de datos" });
    }

    const formasEntrega = await promette.ct_forma_entrega.findAll();
    res.status(200).json({ success: true, data: formasEntrega });
  } catch (error) {
    console.error("Error al obtener las formas de entrega:", error);
    res.status(500).json({
      success: false,
      message: "Error al obtener las formas de entrega",
    });
  }
};

// Función para obtener las clasificaciones de prioridad
export const obtenerClasificacionesPrioridad = async (
  req: Request,
  res: Response
) => {
  try {
    if (!promette) {
      return res
        .status(500)
        .json({ message: "Error de conexión con la base de datos" });
    }

    const clasificacionesPrioridad =
      await promette.ct_clasificacion_prioridad.findAll();
    res.status(200).json({ success: true, data: clasificacionesPrioridad });
  } catch (error) {
    console.error("Error al obtener las clasificaciones de prioridad:", error);
    res.status(500).json({
      success: false,
      message: "Error al obtener las clasificaciones de prioridad",
    });
  }
};

// Variable para almacenar el valor incremental (puedes usar la base de datos para persistirlo)
let contadorFolio = 0;

function formatearFecha(fechaISO: string): string {
  const fecha = new Date(fechaISO);

  const yyyy = fecha.getFullYear();
  const mm = String(fecha.getMonth() + 1).padStart(2, '0');
  const dd = String(fecha.getDate()).padStart(2, '0');

  // Forzar hora fija a medio día para evitar desfases
  return `${yyyy}-${mm}-${dd} 12:00:00`;
}



const obtenerIdUsuarioRupeetPorCurp = async (
  curp: string, 
  token: string, 
  // Nuevos parámetros opcionales para búsqueda múltiple
  nombre?: string, 
  apellidoPaterno?: string, 
  apellidoMaterno?: string, 
  rfc?: string,
  // Parámetro para habilitar actualización automática
  autoUpdate: boolean = true // Por defecto habilitado para insertar correspondencia
): Promise<number | null> => {
  try {
    console.log(`📞 Llamando a PuestoAreaHelper con datos múltiples para CURP: ${curp}`, {
      autoUpdate
    });
    const { PuestoAreaHelper } = await import('../../helpers/puestoarea.helper');
    const idUsuario = await PuestoAreaHelper.obtenerIdUsuarioRupeetPorCurp(
      curp, 
      token, 
      nombre, 
      apellidoPaterno, 
      apellidoMaterno, 
      rfc,
      autoUpdate // Habilitar actualización automática
    );
    
    console.log(`📥 Respuesta de PuestoAreaHelper para ${curp}: ${idUsuario}`);
    
    if (idUsuario) {
      console.log(`✅ ID de usuario RUPEET encontrado: ${curp} → id_usuario: ${idUsuario}`);
      return idUsuario;
    } else {
      console.warn(`⚠️ No se pudo obtener ID de usuario RUPEET para CURP: ${curp}`);
      return null;
    }
  } catch (error) {
    console.error('❌ Error al obtener ID de usuario RUPEET:', error);
    return null;
  }
};

// Función para crear usuario en RUPEET con apellidos separados
const crearUsuarioEnRupeet = async (
  curp: string, 
  nombre: string, 
  apellidoPaterno: string,
  apellidoMaterno: string,
  rfc: string, 
  token: string
): Promise<boolean> => {
  try {
    // Preparar datos para RUPEET con apellidos ya separados
    const datosRupeet = {
      curp: curp.trim().toUpperCase(),
      nombre: nombre.trim(),
      apellido_paterno: apellidoPaterno.trim(),
      apellido_materno: apellidoMaterno.trim(),
      rfc: rfc || null,
      ct_estado_civil_id: null,
      lugar_nacimiento: null,
      nacionalidad: 'MEXICANA',
    };

    console.log(`📤 Enviando a RUPEET: ${datosRupeet.nombre} ${datosRupeet.apellido_paterno} ${datosRupeet.apellido_materno}`);

    // Llamar al servicio de RUPEET
    const rupeetUrl = `${process.env.RUPEET_API}/users/registrarDatosPersonalesPromette`;
    const response = await axios.post(rupeetUrl, datosRupeet, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (response.data && (response.status === 200 || response.status === 201)) {
      console.log(`✅ Usuario creado/actualizado en RUPEET: ${curp}`);
      return true;
    }

    return false;
  } catch (error) {
    console.error('Error al crear usuario en RUPEET:', error);
    return false;
  }
};

// Función para crear usuario automáticamente cuando RUPEET no encuentra el CURP
const crearUsuarioAutomatico = async (
  curp: string, 
  nombre: string,
  apellidoPaterno: string,
  apellidoMaterno: string,
  rfc: string, 
  token: string
): Promise<{ id_usuario: number; nombre_usuario: string; contrasena: string; yaExistia: boolean } | null> => {
  try {
    const curpLimpio = curp.trim().toUpperCase();

    // VALIDACIÓN 1: Verificar si ya existe en RUPEET (fuente principal)
    console.log(`🔍 PASO 1: Verificando si usuario existe en RUPEET: ${curpLimpio}`);
    const idRupeetExistente = await obtenerIdUsuarioRupeetPorCurp(
      curpLimpio, 
      token,
      nombre,
      apellidoPaterno,
      apellidoMaterno,
      rfc
    );
    
    if (idRupeetExistente) {
      console.log(`✅ Usuario EXISTE en RUPEET: ${curpLimpio} (ID RUPEET: ${idRupeetExistente})`);
      
      // Verificar si también existe en PROMETTE
      const usuarioExistentePromette = await promette.ct_usuario.findOne({
        where: { curp: curpLimpio }
      });
      
      if (usuarioExistentePromette) {
        console.log(`✅ Usuario también existe en PROMETTE: ${curpLimpio} (ID local: ${usuarioExistentePromette.id_usuario})`);
        return {
          id_usuario: idRupeetExistente, // SIEMPRE ID de RUPEET
          nombre_usuario: usuarioExistentePromette.nombre_usuario,
          contrasena: 'Ya existe',
          yaExistia: true
        };
      } else {
        console.log(`⚠️ Usuario existe en RUPEET pero NO en PROMETTE: ${curpLimpio}`);
        console.log(`🔄 Creando usuario en PROMETTE con datos proporcionados...`);
        
        // Crear en PROMETTE con los datos proporcionados
        const usuarioCreado = await crearUsuarioEnPromette(curp, nombre, apellidoPaterno, apellidoMaterno, rfc);
        
        if (usuarioCreado) {
          console.log(`✅ Usuario creado en PROMETTE: ${curpLimpio} con nombre: ${usuarioCreado.nombre_usuario}`);
          return {
            id_usuario: idRupeetExistente, // Usar ID de RUPEET (NO el ID local de PROMETTE)
            nombre_usuario: usuarioCreado.nombre_usuario,
            contrasena: 'Ya existe',
            yaExistia: true
          };
        } else {
          console.error(`❌ Error al crear usuario en PROMETTE para CURP: ${curpLimpio}`);
          return null;
        }
      }
    } else {
      console.log(`⚠️ Usuario NO EXISTE en RUPEET: ${curpLimpio}`);
      console.log(`🔄 PASO 2: Verificando si existe en PROMETTE...`);
      
      // VALIDACIÓN 2: Verificar si existe en PROMETTE (caso especial)
      const usuarioExistentePromette = await promette.ct_usuario.findOne({
        where: { curp: curpLimpio }
      });

      if (usuarioExistentePromette) {
        console.log(`⚠️ Usuario existe en PROMETTE pero NO en RUPEET: ${curpLimpio} (ID local: ${usuarioExistentePromette.id_usuario})`);
        console.log(`🔄 Creando usuario en RUPEET con datos proporcionados...`);
        
        // Crear en RUPEET con los datos proporcionados
        const creadoEnRupeet = await crearUsuarioEnRupeet(curp, nombre, apellidoPaterno, apellidoMaterno, rfc, token);
        
        if (creadoEnRupeet) {
          console.log(`✅ Usuario creado en RUPEET: ${curpLimpio}`);
          
          // Esperar un momento para que RUPEET procese el registro
          await new Promise(resolve => setTimeout(resolve, 2000));
          
          // Obtener el ID de RUPEET
          const idRupeetDespuesCrear = await obtenerIdUsuarioRupeetPorCurp(
            curpLimpio, 
            token,
            nombre,
            apellidoPaterno,
            apellidoMaterno,
            rfc
          );
          
          if (idRupeetDespuesCrear) {
            console.log(`✅ ID de RUPEET obtenido: ${curpLimpio} (ID RUPEET: ${idRupeetDespuesCrear})`);
            return {
              id_usuario: idRupeetDespuesCrear, // ID de RUPEET, NO el ID local de PROMETTE
              nombre_usuario: usuarioExistentePromette.nombre_usuario,
              contrasena: 'Ya existe',
              yaExistia: true
            };
          } else {
            console.error(`❌ No se pudo obtener ID de RUPEET después de crear para CURP: ${curpLimpio}`);
            return null;
          }
        } else {
          console.error(`❌ No se pudo crear usuario en RUPEET para CURP: ${curpLimpio}`);
          return null;
        }
      } else {
        console.log(`⚠️ Usuario NO EXISTE en ningún sistema: ${curpLimpio}`);
        console.log(`🔄 PASO 3: Creando usuario completamente nuevo...`);
        
        // Crear usuario completamente nuevo
        return await crearUsuarioNuevo(curp, nombre, apellidoPaterno, apellidoMaterno, rfc, token);
      }
    }

  } catch (error) {
    console.error('Error al crear usuario automático:', error);
    return null;
  }
};

// Función auxiliar para crear usuario en PROMETTE
const crearUsuarioEnPromette = async (
  curp: string,
  nombre: string,
  apellidoPaterno: string,
  apellidoMaterno: string,
  rfc: string
): Promise<{ nombre_usuario: string } | null> => {
  try {
    const curpLimpio = curp.trim().toUpperCase();
    
    // Generar nombre de usuario único
    const nombreLimpio = nombre.trim();
    const apellidoPaternoLimpio = apellidoPaterno.trim();
    const apellidoMaternoLimpio = apellidoMaterno.trim();

    let usuarioBase = `${nombreLimpio.charAt(0)}${apellidoPaternoLimpio}${apellidoMaternoLimpio.charAt(0)}`.toLowerCase();
    let nombreUsuario = usuarioBase;
    let usuarioExiste;

    // Bucle para asegurar que el nombre de usuario sea único
    do {
      usuarioExiste = await promette.ct_usuario.findOne({ 
        where: { nombre_usuario: nombreUsuario } 
      });
      if (usuarioExiste) {
        nombreUsuario = `${usuarioBase}${Math.floor(1000 + Math.random() * 9000)}`;
      }
    } while (usuarioExiste);

    // Generar contraseña automática
    const contrasena = generatePassword.generate({
      length: 10,
      numbers: true,
      symbols: false,
      uppercase: true,
      excludeSimilarCharacters: true,
    });

    // Crear el usuario en PROMETTE
    const nuevoUsuario = await promette.ct_usuario.create({
      nombre_usuario: nombreUsuario,
      contrasena: bcrypt.hashSync(contrasena, 10),
      telefono: '246123321',
      email: 'pendiente@septlaxcala.gob.mx',
      curp: curpLimpio,
      estado: 1,
      ct_usuario_in: 1,
    });

    console.log(`✅ Usuario creado en PROMETTE: ${nombreUsuario} con CURP: ${curpLimpio} (ID local: ${nuevoUsuario.id_usuario})`);
    console.log(`🔍 DEBUG - NO retornando ID local de PROMETTE: ${nuevoUsuario.id_usuario}`);
    
    return {
      nombre_usuario: nombreUsuario
    };
  } catch (error) {
    console.error('Error al crear usuario en PROMETTE:', error);
    return null;
  }
};

// Función para parsear nombre completo en partes
const parsearNombreCompleto = (nombreCompleto: string): { nombre: string; apellidoPaterno: string; apellidoMaterno: string } => {
  const partes = nombreCompleto.trim().split(/\s+/);
  
  if (partes.length === 1) {
    return {
      nombre: partes[0],
      apellidoPaterno: 'PENDIENTE',
      apellidoMaterno: 'PENDIENTE'
    };
  } else if (partes.length === 2) {
    return {
      nombre: partes[0],
      apellidoPaterno: partes[1],
      apellidoMaterno: 'PENDIENTE'
    };
  } else {
    // 3 o más partes
    return {
      nombre: partes.slice(0, -2).join(' '), // Todo menos los últimos 2 es el nombre
      apellidoPaterno: partes[partes.length - 2],
      apellidoMaterno: partes[partes.length - 1]
    };
  }
};

// Función para crear usuario SIN CURP (solo con nombre)
const crearUsuarioSinCurp = async (
  nombreCompleto: string,
  token: string
): Promise<{ id_usuario: number; nombre_usuario: string; contrasena: string; curp_generado: string } | null> => {
  try {
    console.log(`🆕 Creando usuario SIN CURP - Nombre: ${nombreCompleto}`);
    
    // Parsear el nombre completo
    const { nombre, apellidoPaterno, apellidoMaterno } = parsearNombreCompleto(nombreCompleto);
    
    console.log(`📝 Nombre parseado: ${nombre} / ${apellidoPaterno} / ${apellidoMaterno}`);
    
    // Generar CURP temporal único
    const timestamp = Date.now().toString().slice(-10);
    const curpTemporal = `TEMP${timestamp}XXX`;
    
    console.log(`🔖 CURP temporal generado: ${curpTemporal}`);
    
    // Generar nombre de usuario único
    const nombreLimpio = nombre.trim();
    const apellidoPaternoLimpio = apellidoPaterno.trim();
    const apellidoMaternoLimpio = apellidoMaterno.trim();

    let usuarioBase = `${nombreLimpio.charAt(0)}${apellidoPaternoLimpio}${apellidoMaternoLimpio.charAt(0)}`.toLowerCase();
    let nombreUsuario = usuarioBase;
    let usuarioExiste;

    // Bucle para asegurar que el nombre de usuario sea único
    do {
      usuarioExiste = await promette.ct_usuario.findOne({ 
        where: { nombre_usuario: nombreUsuario } 
      });
      if (usuarioExiste) {
        nombreUsuario = `${usuarioBase}${Math.floor(1000 + Math.random() * 9000)}`;
      }
    } while (usuarioExiste);

    // Generar contraseña automática
    const contrasena = generatePassword.generate({
      length: 10,
      numbers: true,
      symbols: false,
      uppercase: true,
      excludeSimilarCharacters: true,
    });

    console.log(`👤 Usuario generado: ${nombreUsuario} / Contraseña: ${contrasena}`);

    // 1. Crear en RUPEET primero
    try {
      const datosRupeet = {
        curp: curpTemporal,
        nombre: nombreLimpio,
        apellido_paterno: apellidoPaternoLimpio,
        apellido_materno: apellidoMaternoLimpio,
        rfc: null,
        ct_estado_civil_id: null,
        lugar_nacimiento: null,
        nacionalidad: 'MEXICANA',
      };

      const rupeetUrl = `${process.env.RUPEET_API}/users/registrarDatosPersonalesPromette`;
      const response = await axios.post(rupeetUrl, datosRupeet, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.data && (response.status === 200 || response.status === 201)) {
        console.log(`✅ Usuario creado en RUPEET con CURP temporal: ${curpTemporal}`);
      }
    } catch (error) {
      console.warn(`⚠️ No se pudo crear en RUPEET, continuando con PROMETTE`);
    }

    // 2. Crear en PROMETTE
    const nuevoUsuario = await promette.ct_usuario.create({
      nombre_usuario: nombreUsuario,
      contrasena: bcrypt.hashSync(contrasena, 10),
      telefono: '246123321',
      email: 'pendiente@septlaxcala.gob.mx',
      curp: curpTemporal,
      estado: 1,
      ct_usuario_in: 1,
    });

    console.log(`✅ Usuario creado en PROMETTE: ${nombreUsuario} (ID local: ${nuevoUsuario.id_usuario})`);

    // 3. Obtener ID de RUPEET
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const idRupeet = await obtenerIdUsuarioRupeetPorCurp(
      curpTemporal,
      token,
      nombreLimpio,
      apellidoPaternoLimpio,
      apellidoMaternoLimpio,
      ''
    );

    if (idRupeet) {
      console.log(`✅ Usuario sin CURP creado exitosamente - ID RUPEET: ${idRupeet}`);
      return {
        id_usuario: idRupeet,
        nombre_usuario: nombreUsuario,
        contrasena: contrasena,
        curp_generado: curpTemporal
      };
    } else {
      console.warn(`⚠️ No se pudo obtener ID de RUPEET, usando ID local de PROMETTE`);
      return {
        id_usuario: nuevoUsuario.id_usuario,
        nombre_usuario: nombreUsuario,
        contrasena: contrasena,
        curp_generado: curpTemporal
      };
    }

  } catch (error) {
    console.error('❌ Error al crear usuario sin CURP:', error);
    return null;
  }
};

// Función auxiliar para crear usuario completamente nuevo
const crearUsuarioNuevo = async (
  curp: string,
  nombre: string,
  apellidoPaterno: string,
  apellidoMaterno: string,
  rfc: string,
  token: string
): Promise<{ id_usuario: number; nombre_usuario: string; contrasena: string; yaExistia: boolean } | null> => {
  try {
    const curpLimpio = curp.trim().toUpperCase();

    // 1. Crear en RUPEET primero
    const creadoEnRupeet = await crearUsuarioEnRupeet(curp, nombre, apellidoPaterno, apellidoMaterno, rfc, token);
    if (!creadoEnRupeet) {
      console.warn(`⚠️ No se pudo crear el usuario en RUPEET, continuando con creación local`);
    }

    // 2. Crear en PROMETTE
    const usuarioPromette = await crearUsuarioEnPromette(curp, nombre, apellidoPaterno, apellidoMaterno, rfc);
    if (!usuarioPromette) {
      console.error(`❌ No se pudo crear usuario en PROMETTE`);
      return null;
    }

    // 3. Obtener ID de RUPEET
    console.log(`🔄 Consultando RUPEET para obtener ID después de crear usuario...`);
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const idRupeetDespuesCrear = await obtenerIdUsuarioRupeetPorCurp(
      curpLimpio, 
      token,
      nombre,
      apellidoPaterno,
      apellidoMaterno,
      rfc
    );
    
    if (idRupeetDespuesCrear) {
      console.log(`✅ Usuario nuevo creado exitosamente: ${curpLimpio} (ID RUPEET: ${idRupeetDespuesCrear})`);
      return {
        id_usuario: idRupeetDespuesCrear, // SIEMPRE ID de RUPEET, nunca el ID local de PROMETTE
        nombre_usuario: usuarioPromette.nombre_usuario,
        contrasena: 'Nueva contraseña generada',
        yaExistia: false
      };
    } else {
      console.error(`❌ No se pudo obtener ID de RUPEET después de crear usuario para CURP: ${curpLimpio}`);
      return null;
    }

  } catch (error) {
    console.error('Error al crear usuario nuevo:', error);
    return null;
  }
};


// Función para insertar datos en dt_correspondencia (VERSION SIMPLIFICADA)
export const insertarCorrespondencia = async (req: Request, res: Response) => {
  try {
    // El archivo es opcional; si existe, debe ser PDF
    if (req.file && req.file.mimetype !== 'application/pdf') {
      return res.status(400).json({ message: 'Solo se permiten archivos PDF' });
    }

    let {
      // REMITENTE (quien envía la correspondencia)
      curp_remitente,
      nombre_remitente,
      apellido_paterno_remitente,
      apellido_materno_remitente,
      rfc_remitente,
      
      // DESTINATARIO PRINCIPAL (quien recibe la correspondencia)
      curp_destinatario,
      nombre_destinatario,
      apellido_paterno_destinatario,
      apellido_materno_destinatario,
      rfc_destinatario,
      
      // DESTINATARIOS ADICIONALES (otros que también reciben - nombre confuso pero correcto)
      curps_remitentes_adicionales,
      nombres_remitentes_adicionales,
      apellidos_paternos_remitentes_adicionales,
      apellidos_maternos_remitentes_adicionales,
      rfcs_remitentes_adicionales,
      
      // IDs opcionales (si ya se tienen)
      id_usuario_puesto,        
      id_usuario_puesto_2,      
      
      // Datos de la correspondencia
      ct_clasificacion_prioridad_id,
      ct_forma_entrega_id,
      folio_correspondencia,
      resumen_correspondencia,
      dias_habiles,
      fecha_correspondencia,
    } = req.body;


    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
      return res.status(401).json({ 
        success: false, 
        message: "No se pudo verificar su sesión. Por favor, inicie sesión nuevamente." 
      });
    }

    // ============ RESOLVER REMITENTE (quien envía) - Obtener ID de RUPEET ============
    let id_remitente_rupeet: number | null = null; // ID de RUPEET del remitente
    
    if (curp_remitente) {
      console.log(`🔍 Resolviendo REMITENTE: ${curp_remitente}`);
      const idRupeetRem = await obtenerIdUsuarioRupeetPorCurp(
        curp_remitente, 
        token, 
        nombre_remitente, 
        apellido_paterno_remitente, 
        apellido_materno_remitente, 
        rfc_remitente
      );
      
      if (idRupeetRem) {
        id_remitente_rupeet = idRupeetRem;
        console.log(`✅ REMITENTE encontrado en RUPEET: ID ${idRupeetRem}`);
      } else {
        if (nombre_remitente && apellido_paterno_remitente && apellido_materno_remitente) {
          console.log(`🆕 Creando REMITENTE: ${nombre_remitente} ${apellido_paterno_remitente}`);
          const usuarioCreado = await crearUsuarioAutomatico(
            curp_remitente,
            nombre_remitente,
            apellido_paterno_remitente,
            apellido_materno_remitente,
            rfc_remitente || '',
            token
          );

          if (usuarioCreado) {
            id_remitente_rupeet = usuarioCreado.id_usuario;
            console.log(`✅ REMITENTE creado: ID RUPEET ${usuarioCreado.id_usuario}`);
          } else {
            console.error(`❌ Error al crear REMITENTE: ${curp_remitente}`);
            return res.status(400).json({
              success: false,
              message: 'No se pudo crear la correspondencia. Por favor, verifique los datos del remitente.'
            });
          }
        } else {
          console.error(`❌ Datos incompletos del REMITENTE`);
          return res.status(400).json({
            success: false,
            message: 'No se pudo crear la correspondencia. Faltan datos del remitente.'
          });
        }
      }
    } else if (!curp_remitente && nombre_remitente) {
      // ============ CASO ESPECIAL: REMITENTE SIN CURP (solo nombre completo) ============
      console.log(`⚠️ REMITENTE sin CURP - Solo nombre: ${nombre_remitente}`);
      console.log(`🆕 Creando usuario automáticamente con nombre completo...`);
      
      const usuarioCreado = await crearUsuarioSinCurp(nombre_remitente, token);
      
      if (usuarioCreado) {
        id_remitente_rupeet = usuarioCreado.id_usuario;
        curp_remitente = usuarioCreado.curp_generado; // Guardar CURP temporal para búsqueda en PROMETTE
        console.log(`✅ REMITENTE creado sin CURP: ID RUPEET ${usuarioCreado.id_usuario}`);
        console.log(`📋 Credenciales generadas: Usuario: ${usuarioCreado.nombre_usuario} / CURP temporal: ${usuarioCreado.curp_generado}`);
      } else {
        console.error(`❌ Error al crear REMITENTE sin CURP`);
        return res.status(400).json({ 
          success: false, 
          message: 'No se pudo crear el remitente. Por favor, proporcione el CURP o verifique el nombre completo.' 
        });
      }
    }

    // ============ RESOLVER DESTINATARIO PRINCIPAL (quien recibe) - NO CREAR AUTOMÁTICAMENTE ============
    if (curp_destinatario && !id_usuario_puesto) {
      console.log(`🔍 Resolviendo DESTINATARIO: ${curp_destinatario}`);
      const idRupeetDest = await obtenerIdUsuarioRupeetPorCurp(
        curp_destinatario, 
        token, 
        nombre_destinatario, 
        apellido_paterno_destinatario, 
        apellido_materno_destinatario, 
        rfc_destinatario
      );
      
      if (idRupeetDest) {
        id_usuario_puesto = idRupeetDest;
        console.log(`✅ DESTINATARIO encontrado: ID ${idRupeetDest}`);
      } else {
        console.error(`❌ DESTINATARIO no encontrado: ${curp_destinatario}`);
        return res.status(400).json({ 
          success: false, 
          message: `No se pudo crear la correspondencia. El destinatario con CURP ${curp_destinatario} no está registrado en el sistema. Por favor, verifique el CURP o registre primero al usuario.` 
        });
      }
    } else if (!curp_destinatario && nombre_destinatario && !id_usuario_puesto) {
      // ============ CASO ESPECIAL: DESTINATARIO SIN CURP - NO PERMITIDO ============
      console.error(`❌ DESTINATARIO sin CURP proporcionado: ${nombre_destinatario}`);
      return res.status(400).json({ 
        success: false, 
        message: 'No se pudo crear la correspondencia. El CURP del destinatario es obligatorio. Por favor, proporcione el CURP del destinatario.' 
      });
    }


    // ============ OBTENER ct_usuarios_in del REQUEST ============
    // ct_usuarios_in viene del body (ID local de PROMETTE del usuario que está creando)
    const reqWithUser = req as RequestWithUser;
    const ct_usuarios_in = reqWithUser.user?.id_usuario || null;
    
    if (!ct_usuarios_in) {
      console.error(`❌ No se pudo obtener el ID del usuario autenticado`);
      return res.status(401).json({
        success: false,
        message: 'No se pudo crear la correspondencia. Usuario no autenticado.'
      });
    }
    
    console.log(`👤 Usuario autenticado (ct_usuarios_in): ${ct_usuarios_in}`);
    console.log(`👤 ID Remitente RUPEET (id_remitente): ${id_remitente_rupeet}`);
    

    let destinatariosAdicionales: number[] = [];
    
    if (curps_remitentes_adicionales) {
      let listaCurps: string[] = [];
    
      if (Array.isArray(curps_remitentes_adicionales)) {
        listaCurps = curps_remitentes_adicionales;
      } else if (typeof curps_remitentes_adicionales === "string") {
        try {
          const parsed = JSON.parse(curps_remitentes_adicionales);
          if (Array.isArray(parsed)) {
            listaCurps = parsed;
          }
        } catch (e) {
          console.warn(`⚠️ Error al parsear destinatarios adicionales:`, e);
        }
      } else if (typeof curps_remitentes_adicionales === 'object') {
        const keys = Object.keys(curps_remitentes_adicionales);
        keys.forEach(key => {
          if (curps_remitentes_adicionales[key]) {
            listaCurps.push(curps_remitentes_adicionales[key]);
          }
        });
      }
    
      if (listaCurps.length > 0) {
        console.log(`📋 Procesando ${listaCurps.length} destinatarios adicionales`);
      }
    
      for (let i = 0; i < listaCurps.length; i++) {
        const curp = listaCurps[i];
        
        if (curp && typeof curp === "string" && curp.trim()) {
          const curpLimpio = curp.trim().toUpperCase();
          
          const nombreAdicional = nombres_remitentes_adicionales?.[i] || '';
          const apellidoPaternoAdicional = apellidos_paternos_remitentes_adicionales?.[i] || '';
          const apellidoMaternoAdicional = apellidos_maternos_remitentes_adicionales?.[i] || '';
          const rfcAdicional = rfcs_remitentes_adicionales?.[i] || '';
          
          const idUsuarioAdicional = await obtenerIdUsuarioRupeetPorCurp(
            curpLimpio, 
            token, 
            nombreAdicional, 
            apellidoPaternoAdicional, 
            apellidoMaternoAdicional, 
            rfcAdicional
          );
          
          if (idUsuarioAdicional) {
            destinatariosAdicionales.push(idUsuarioAdicional);
            console.log(`✅ Destinatario adicional ${i + 1}: ID ${idUsuarioAdicional}`);
          } else {
            console.warn(`⚠️ Destinatario adicional ${i + 1} NO encontrado (CURP: ${curpLimpio}) - OMITIDO`);
            // NO crear usuario automáticamente, solo omitir
          }
        }
      }
    }
    
    // ============ VALIDAR DESTINATARIOS ADICIONALES (NO crear usuarios sin CURP) ============
    if (destinatariosAdicionales.length > 0) {
      const idsInvalidos = destinatariosAdicionales.filter(id => !id || id <= 0);
      if (idsInvalidos.length > 0) {
        console.error(`❌ IDs inválidos en destinatarios adicionales`);
        return res.status(400).json({
          success: false,
          message: 'No se pudo validar todos los destinatarios. Por favor, verifique los datos.'
        });
      }
      console.log(`✅ ${destinatariosAdicionales.length} destinatarios adicionales procesados`);
    }


    // Validar campos requeridos
    const errores: string[] = [];
    
    // VALIDACIÓN: Debe tener ID de RUPEET del destinatario principal
    if (!id_usuario_puesto) {
      console.error(`❌ CRÍTICO: No se obtuvo ID de RUPEET para el destinatario principal`);
      errores.push("No se pudo validar el destinatario principal. Por favor, verifique los datos.");
    }
    
    // VALIDACIÓN: Debe tener ID de RUPEET del remitente
    if (!id_remitente_rupeet) {
      console.error(`❌ CRÍTICO: No se obtuvo ID de RUPEET para el remitente`);
      errores.push("No se pudo validar el remitente. Por favor, verifique los datos.");
    }
    if (!ct_clasificacion_prioridad_id) errores.push("El campo de clasificación de prioridad es obligatorio.");
    if (!ct_forma_entrega_id) errores.push("El campo de forma de entrega es obligatorio.");
    if (!folio_correspondencia) errores.push("El folio es obligatorio.");
    if (folio_correspondencia && folio_correspondencia.length > 15) {
      errores.push("El folio no puede exceder los 15 caracteres.");
    }
    if (!resumen_correspondencia) errores.push("El resumen es obligatorio.");
    if (resumen_correspondencia && resumen_correspondencia.length > 300) {
      errores.push("El resumen no puede exceder los 300 caracteres.");
    }
    if (!fecha_correspondencia) errores.push("La fecha es obligatoria.");

    if (errores.length > 0) {
      return res.status(400).json({ 
        success: false, 
        message: "Por favor, complete todos los campos requeridos.", 
        errores 
      });
    }


    const fechaFormateada = formatearFecha(fecha_correspondencia);
    const folioSistema = await obtenerFolioSimplificado();

    if (folioSistema.length > 15) {
        return res.status(400).json({ 
            success: false, 
            message: 'El folio generado excede la longitud máxima permitida' 
        });
    }

    // Manejar archivo solo si fue enviado (si no, usar 'N/A')
    let rutaArchivoGuardada: string = 'N/A';
    if (req.file) {
      const oldPath = req.file.path;
      const newPath = path.join(
        path.dirname(oldPath),
        `${folioSistema}.pdf`
      );
      fs.renameSync(oldPath, newPath);
      rutaArchivoGuardada = `${folioSistema}.pdf`;
    }

    const correspondencia = await promette.dt_correspondencia.create({
      ct_clasificacion_prioridad_id,
      ct_forma_entrega_id,
      fecha_correspondencia: fechaFormateada,
      folio_correspondencia,
      resumen_correspondencia,
      ruta_correspondencia: rutaArchivoGuardada,
      dias_habiles: dias_habiles || 0,
      folio_sistema: folioSistema,
      ct_usuarios_in, // ID local de PROMETTE del usuario autenticado que crea la correspondencia
      id_remitente: id_remitente_rupeet // ID de RUPEET del remitente (nuevo campo)
    });

    const id_correspondencia = correspondencia.id_correspondencia;

    const todosLosDestinatarios = [id_usuario_puesto]; // Destinatario principal
    todosLosDestinatarios.push(...destinatariosAdicionales); // Destinatarios adicionales

    // ✅ VALIDACIÓN CRÍTICA: Verificar que todos los IDs sean válidos
    console.log(`🎯 VALIDACIÓN CRÍTICA - Verificando IDs:`);
    console.log(`👤 Usuario autenticado (ct_usuarios_in): ${ct_usuarios_in} (ID local PROMETTE)`);
    console.log(`👤 Remitente RUPEET (id_remitente): ${id_remitente_rupeet} (ID de RUPEET)`);
    console.log(`👤 Destinatario principal: ${id_usuario_puesto} (ID de RUPEET)`);
    console.log(`👥 Destinatarios adicionales: ${destinatariosAdicionales.length} (IDs de RUPEET)`);
    
    // DEBUG: Mostrar todos los IDs que vamos a validar
    console.log(`🔍 DEBUG - IDs a validar:`);
    console.log(`🔍 DEBUG - todosLosDestinatarios:`, todosLosDestinatarios);
    console.log(`🔍 DEBUG - ct_usuarios_in:`, ct_usuarios_in);
    console.log(`🔍 DEBUG - Array completo para validar:`, [...todosLosDestinatarios, ct_usuarios_in]);
    
    // VALIDACIÓN CRÍTICA: Verificar que los IDs sean válidos (pueden existir en ambos sistemas)
    // Los IDs de RUPEET pueden coincidir con IDs de PROMETTE si son los mismos usuarios
    console.log(`🔍 DEBUG - Verificando que los IDs sean válidos...`);
    
    // Verificar que todos los IDs sean números positivos
    const idsInvalidos = [...todosLosDestinatarios, ct_usuarios_in].filter(id => 
      !id || typeof id !== 'number' || id <= 0 || !Number.isInteger(id)
    );
    
    if (idsInvalidos.length > 0) {
      console.error(`❌ CRÍTICO: Se detectaron IDs inválidos:`, idsInvalidos);
      return res.status(500).json({
        success: false,
        message: 'Error al procesar la correspondencia. Por favor, intente nuevamente.'
      });
    }
    
    // VALIDACIÓN: Verificar que ct_usuarios_in sea un ID válido de PROMETTE
    if (!ct_usuarios_in) {
      console.error(`❌ CRÍTICO: ct_usuarios_in es null o undefined`);
      return res.status(500).json({
        success: false,
        message: 'Error al procesar el remitente. Por favor, intente nuevamente.'
      });
    }
    
    // Verificar que ct_usuarios_in existe en ct_usuario de PROMETTE
    const usuarioRemitenteExiste = await promette.ct_usuario.findOne({
      where: { id_usuario: ct_usuarios_in },
      attributes: ['id_usuario', 'nombre_usuario']
    });
    
    if (!usuarioRemitenteExiste) {
      console.error(`❌ Remitente no válido: ID ${ct_usuarios_in}`);
      return res.status(500).json({
        success: false,
        message: 'El remitente no está registrado en el sistema.'
      });
    }
    
    console.log(`✅ Validación exitosa - Total destinatarios: ${todosLosDestinatarios.length}`);

    const registrosEstado = todosLosDestinatarios.map(id_rupeet_destinatario => ({
      dt_correspondencia_id: id_correspondencia,
      ruppet_id_info: id_rupeet_destinatario,
      ct_correspondencia_estado: 1,
      observaciones: '',
      ct_usuarios_in: ct_usuarios_in,
      createdAt: new Date()
    }));
    
    const registrosCreados = await promette.rl_correspondencia_usuario_estado.bulkCreate(registrosEstado);
    console.log(`✅ Correspondencia creada - Folio: ${folioSistema}`);

    // Notificar a todos los DESTINATARIOS
    try {
      for (const rupeet_id of todosLosDestinatarios) {
        try {
          // Obtener token del header Authorization
          const token = req.headers.authorization?.split(" ")[1];
          if (token) {
            await notificarDestinatario(rupeet_id, folioSistema, resumen_correspondencia, token);
          } else {
            console.warn('Token no disponible para notificación');
          }
        } catch (e) {
          console.warn(`No se pudo notificar al usuario con RUPEET ID ${rupeet_id}:`, e);
        }
      }
    } catch (e) {
      console.warn('Error general en notificaciones:', e);
    }

    res.status(201).json({
      success: true,
      message: "Correspondencia guardada exitosamente",
      data: {
        folio_sistema: folioSistema,
        id_correspondencia: id_correspondencia,
        dias_habiles: dias_habiles || 0,
        total_destinatarios: todosLosDestinatarios.length,
        destinatario_principal: id_usuario_puesto,
        destinatarios_adicionales: destinatariosAdicionales,
        todos_destinatarios: todosLosDestinatarios,
        usuario_creador: ct_usuarios_in, // ID local del usuario autenticado que creó la correspondencia
        remitente_rupeet: id_remitente_rupeet, // ID de RUPEET del remitente
        detalles: {
          destinatarios_procesados: destinatariosAdicionales.length,
          curps_proporcionados: curps_remitentes_adicionales ? (Array.isArray(curps_remitentes_adicionales) ? curps_remitentes_adicionales.length : 1) : 0
        }
      }
    });
  } catch (error) {
    console.error('❌ Error al insertar correspondencia:', error instanceof Error ? error.message : error);
    if (error instanceof Error) {
      console.error('Stack:', error.stack);
    }
    
      res.status(500).json({ 
        success: false,
        message: 'No se pudo crear la correspondencia. Por favor, intente nuevamente.',
      error: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
    });
  }
};

const obtenerRemitente = async (id_usuario_puesto: number): Promise<string> => {
  // Retorna valor por defecto ya que ahora usamos folios simplificados
  console.warn('obtenerRemitente está siendo usada con folios simplificados. Considerar actualizar editarCorrespondencia.');
  return 'AREA';
};

// Función simplificada para generar folio incremental
const obtenerFolioSimplificado = async (): Promise<string> => {
  try {
    // Obtener el último folio numérico para incrementar
    const ultimaCorrespondencia = await promette.dt_correspondencia.findOne({
      attributes: ['folio_sistema'],
      order: [['id_correspondencia', 'DESC']]
    });

    if (!ultimaCorrespondencia) {
      return '000000'; // Primer folio
    }

    // Extraer número del folio actual y incrementar
    const folioActual = ultimaCorrespondencia.folio_sistema;
    const numeroActual = parseInt(folioActual, 10);
    
    if (isNaN(numeroActual)) {
      // Si hay folios con formato anterior, buscar el número más alto
      const correspondencias = await promette.dt_correspondencia.findAll({
        attributes: ['folio_sistema']
      });
      
      let maxNumero = 0;
      correspondencias.forEach((corr: any) => {
        const numero = parseInt(corr.folio_sistema, 10);
        if (!isNaN(numero) && numero > maxNumero) {
          maxNumero = numero;
        }
      });
      
      return (maxNumero + 1).toString().padStart(6, '0');
    }

    // Siguiente número incremental, formateado a 6 dígitos
    return (numeroActual + 1).toString().padStart(6, '0');
  } catch (error) {
    console.error('Error en obtenerFolioSimplificado:', error);
    throw new Error('Error al obtener el folio simplificado: ' + (error instanceof Error ? error.message : 'Error desconocido'));
  }
};

const obtenerValorIncremental = async (): Promise<string> => {
  try {
    // Obtener todos los folios que NO terminan en -1
    const correspondencias = await promette.dt_correspondencia.findAll({
      where: {
        folio_sistema: {
          [Op.notLike]: '%-1'
        }
      },
      attributes: ['folio_sistema']
    });

    if (!correspondencias || correspondencias.length === 0) {
      return '0000';
    }

    // Extraer el valor incremental de cada folio y encontrar el mayor
    let maxIncremental = 0;
    correspondencias.forEach((corr: any) => {
      const partes = corr.folio_sistema.split('-');
      const valor = parseInt(partes[partes.length - 1], 10);
      if (!isNaN(valor) && valor > maxIncremental) {
        maxIncremental = valor;
      }
    });

    // Siguiente valor incremental, formateado a 4 dígitos
    return (maxIncremental + 1).toString().padStart(4, '0');
  } catch (error) {
    console.error('Error en obtenerValorIncremental:', error);
    throw new Error('Error al obtener el valor incremental: ' + (error instanceof Error ? error.message : 'Error desconocido'));
  }
};

// === Notificaciones por correo ===
const getDestinatarioEmailByUsuarioPuesto = async (rupeet_id: number, token: string): Promise<{ email?: string; nombre?: string } | null> => {
  try {
    if (!promette) return null;
    
    // Primero intentar buscar directamente en ct_usuario por id_usuario (puede ser un usuario local)
    const usuarioLocal = await promette.ct_usuario.findOne({
      where: { id_usuario: rupeet_id },
      attributes: ['id_usuario', 'email_institucional', 'email', 'nombre_usuario', 'curp']
    });

    if (usuarioLocal) {
      // Usuario encontrado localmente
      const email = usuarioLocal.email_institucional || usuarioLocal.email || undefined;
      const nombre = usuarioLocal.nombre_usuario || undefined;
      console.log(`✅ Email obtenido de ct_usuario local: ${email} para usuario ${nombre}`);
      return { email, nombre };
    }

    // Si no existe localmente, intentar obtener de RUPEET
    try {
    const { PuestoAreaHelper } = await import('../../helpers/puestoarea.helper');
    
      // Obtener información del usuario desde RUPEET usando el ID
    const resultadoRupeet = await PuestoAreaHelper.getUserFullNameByIdUsuario(rupeet_id, token);
    
    if (!resultadoRupeet.success || !resultadoRupeet.curp) {
      console.warn(`No se pudo obtener CURP para rupeet_id: ${rupeet_id}`);
      return null;
    }
    
      // Buscar en ct_usuario por CURP para obtener el email
    const usuario = await promette.ct_usuario.findOne({
      where: { curp: resultadoRupeet.curp },
      attributes: ['id_usuario', 'email_institucional', 'email', 'nombre_usuario']
    });
    
    if (!usuario) {
      console.warn(`No se encontró usuario con CURP: ${resultadoRupeet.curp}`);
      return null;
    }
    
    const email = usuario.email_institucional || usuario.email || undefined;
    const nombre = resultadoRupeet.nombre || usuario.nombre_usuario || undefined;
    
    return { email, nombre };
    } catch (errorRupeet) {
      console.warn(`Error al consultar RUPEET para rupeet_id ${rupeet_id}:`, errorRupeet);
      return null;
    }
  } catch (error) {
    console.error('Error en getDestinatarioEmailByUsuarioPuesto:', error);
    return null;
  }
};


const notificarDestinatario = async (rupeet_id: number, folio_sistema: string, resumen: string, token: string) => {
  try {
    const credsUser = process.env.NOTIFY_EMAIL_USER || process.env.MAIL_USER || '';
    const credsPass = process.env.NOTIFY_EMAIL_PASS || process.env.MAIL_PASS || '';
    if (!credsUser || !credsPass) {
      console.warn('Advertencia: Credenciales de correo no configuradas (NOTIFY_EMAIL_USER/NOTIFY_EMAIL_PASS).');
      return;
    }
    
    const info = await getDestinatarioEmailByUsuarioPuesto(rupeet_id, token);
    if (!info?.email) {
      console.warn(`No se pudo obtener email para rupeet_id: ${rupeet_id}`);
      return;
    }
    
    const subject = `Nueva correspondencia ${folio_sistema}`;
    const html = `
      <div style="font-family: Arial, sans-serif; font-size: 14px; color: #333;">
        <p>Hola${info?.nombre ? ' ' + info.nombre : ''},</p>
        <p>Tienes una nueva correspondencia asignada.</p>
        <ul>
          <li><strong>Folio:</strong> ${folio_sistema}</li>
          <li><strong>Resumen:</strong> ${resumen || 'Sin resumen'}</li>
        </ul>
        <p>Ingresa a PROMETTE para revisarla.</p>
      </div>`;
    await sendEmail(credsUser, credsPass, info.email, html, subject);
  } catch (e) {
    console.error('Error al enviar notificación de correspondencia:', e);
  }
};


export const obtenerCorrespondencia = async (req: RequestWithUser, res: Response) => {
  try {
    const { 
      fecha, 
      ct_clasificacion_prioridad_id, 
      ct_forma_entrega_id, 
      estado, 
      folio, 
      folio_sistema 
    } = req.body;

    // Obtener id_usuario del token JWT
    const id_usuario = req.user?.id_usuario;

    if (!promette) {
      return res.status(500).json({ message: "Error de conexión con la base de datos" });
    }

    if (!id_usuario) {
      console.error(`❌ No se pudo obtener id_usuario del token`);
      return res.status(401).json({ 
        success: false,
        message: "No se pudo identificar al usuario autenticado" 
      });
    }

    // Construir condiciones de filtro
    const whereConditions: any = {};
    
    if (fecha) {
      whereConditions.fecha_correspondencia = {
        [Op.between]: [
          new Date(new Date(fecha).setUTCHours(0, 0, 0, 0)).toISOString(),
          new Date(new Date(fecha).setUTCHours(23, 59, 59, 999)).toISOString()
        ]
      };
    }
    
    if (ct_clasificacion_prioridad_id) {
      whereConditions.ct_clasificacion_prioridad_id = ct_clasificacion_prioridad_id;
    }
    
    if (ct_forma_entrega_id) {
      whereConditions.ct_forma_entrega_id = ct_forma_entrega_id;
    }

    // Filtro por folio_sistema con búsqueda parcial
    const folioTerm = (folio_sistema || folio || '').toString().trim();
    if (folioTerm) {
      whereConditions.folio_sistema = { [Op.like]: `%${folioTerm}%` };
    }

    // Obtener todas las correspondencias con sus relaciones
    const correspondencias = await promette.dt_correspondencia.findAll({
      attributes: [
        "id_correspondencia", "folio_sistema", "fecha_correspondencia",
        "folio_correspondencia", "resumen_correspondencia",
        "ruta_correspondencia", "ct_usuarios_in", "dias_habiles", "id_remitente"
      ],
      include: [
        {
          model: promette.ct_clasificacion_prioridad,
          as: "ct_clasificacion_prioridad",
          attributes: ["nombre_prioridad"],
        },
        {
          model: promette.ct_forma_entrega,
          as: "ct_forma_entrega",
          attributes: ["nombre_entrega"],
        },
        {
          model: promette.rl_correspondencia_usuario_estado,
          as: "rl_correspondencia_usuario_estados",
          attributes: [
            "ct_correspondencia_estado", "observaciones",
            "id_correspondencia_usuario", "ct_usuarios_in",
            "ruppet_id_info", "createdAt"
          ],
          include: [
            {
              model: promette.ct_correspondencia_estado,
              as: "ct_correspondencia_estado_ct_correspondencia_estado",
              attributes: ["nombre_estado"]
            }
          ]
        }
      ],
      where: whereConditions,
      order: [['createdAt', 'DESC']]
    });

    // Obtener el ID de RUPEET del usuario actual para el filtrado
    let id_rupeet_usuario_actual: number | null = null;
    try {
      const usuarioActual = await promette.ct_usuario.findOne({
        where: { id_usuario: Number(id_usuario) },
        attributes: ['curp']
      });
      
      if (usuarioActual?.curp) {
        const token = req.headers.authorization?.split(" ")[1];
        if (token) {
          const rupeetApiUrl = `${process.env.RUPEET_API}/users/getRupeetInfoByCurp`;
          const config = {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          };

          try {
          const rupeetResponse = await axios.post(rupeetApiUrl, { curp: usuarioActual.curp }, config);
          
            if (rupeetResponse.data?.success && rupeetResponse.data?.usuario) {
            id_rupeet_usuario_actual = rupeetResponse.data.usuario.id_rupeet;
              console.log(`✅ ID RUPEET obtenido: ${id_rupeet_usuario_actual} (PROMETTE: ${id_usuario})`);
            }
          } catch (rupeetError: any) {
            // Si el usuario no existe en RUPEET (404), solo verá correspondencias como remitente
            if (rupeetError.response?.status === 404) {
              console.warn(`⚠️ Usuario no registrado en RUPEET - CURP: ${usuarioActual.curp}`);
          } else {
              console.error('❌ Error consulta RUPEET:', rupeetError.message);
            }
          }
        }
      } else {
        console.warn(`⚠️ Usuario sin CURP: ${id_usuario}`);
      }
    } catch (error) {
      console.error('❌ Error:', error instanceof Error ? error.message : error);
    }

    // Filtrar correspondencias según el usuario
    const correspondenciaFiltrada = correspondencias.filter((corr: any) => {
      const estados = corr.rl_correspondencia_usuario_estados || [];
      
      // Caso 1: El usuario es el remitente (ct_usuarios_in es ID de PROMETTE)
      const esRemitente = corr.ct_usuarios_in === Number(id_usuario);
      if (esRemitente) return true;
      
      // Caso 2: El usuario es un destinatario (ruppet_id_info son IDs de RUPEET)
      const esDestinatario = id_rupeet_usuario_actual && estados.some((estado: any) => 
        estado.ruppet_id_info === id_rupeet_usuario_actual
      );
      
      return esDestinatario || false;
    });
    
    console.log(`📋 Correspondencias encontradas: ${correspondenciaFiltrada.length} de ${correspondencias.length}`);

    // Formatear fechas y obtener nombres de usuarios
    const correspondenciaFinal = await Promise.all(
      correspondenciaFiltrada.map(async (item: any) => {
          const fechaLocal = new Date(item.fecha_correspondencia);
          fechaLocal.setMinutes(fechaLocal.getMinutes() - fechaLocal.getTimezoneOffset());
          
          // Obtener nombres de remitente y destinatario
          let nombreRemitente = null;
          let nombreDestinatario = null;
          
          if (item.rl_correspondencia_usuario_estados && item.rl_correspondencia_usuario_estados.length > 0) {
            try {
              const { PuestoAreaHelper } = await import('../../helpers/puestoarea.helper');
              const token = req.headers.authorization?.split(" ")[1];
              
              if (token) {
                // Obtener el estado más reciente
                const estadoMasReciente = item.rl_correspondencia_usuario_estados
                  .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
                
                // 1. Obtener nombre del remitente usando id_remitente (ID de RUPEET)
                if (item.id_remitente) {
                  const resultadoRemitente = await PuestoAreaHelper.getUserInfoFromRupeetId(item.id_remitente, token);
                  if (resultadoRemitente.success) {
                    nombreRemitente = resultadoRemitente.nombre;
                  }
                } else if (estadoMasReciente && estadoMasReciente.ct_usuarios_in) {
                  // Fallback: usar ct_usuarios_in si no hay id_remitente (compatibilidad con registros antiguos)
                  const resultadoRemitente = await PuestoAreaHelper.getUserFullNameByIdUsuario(estadoMasReciente.ct_usuarios_in, token);
                  if (resultadoRemitente.success) {
                    nombreRemitente = resultadoRemitente.nombre;
                  }
                }
                
                // 2. Obtener nombre del destinatario (ruppet_id_info)
                if (estadoMasReciente && estadoMasReciente.ruppet_id_info) {
                  const resultadoDestinatario = await PuestoAreaHelper.getUserInfoFromRupeetId(estadoMasReciente.ruppet_id_info, token);
                  if (resultadoDestinatario.success) {
                    nombreDestinatario = resultadoDestinatario.nombre;
                  }
                }
              }
            } catch (error) {
              console.warn('⚠️ Error al obtener nombres:', error instanceof Error ? error.message : error);
            }
          }
          
          return {
            ...item.dataValues,
            fecha_correspondencia: fechaLocal.toISOString().slice(0, 10),
            nombre_remitente: nombreRemitente,
            nombre_destinatario: nombreDestinatario
          };
        })
    );

    res.json({ success: true, data: correspondenciaFinal });
  } catch (error) {
    console.error("❌ Error al obtener correspondencia:", error instanceof Error ? error.message : error);
    res.status(500).json({ success: false, message: "Error al obtener la correspondencia" });
  }
};


export const editarObservacionesYEstado = async (req: Request, res: Response) => {
  try {
    if (!promette) {
      return res.status(500).json({ message: "Error de conexión con la base de datos" });
    }

    const {
      dt_correspondencia_id,
      observaciones,
      ct_correspondencia_estado,
      id_usuario_puesto_2,
      curp_nuevo_destinatario,
      nombre_nuevo_destinatario,
      apellido_paterno_nuevo_destinatario,
      apellido_materno_nuevo_destinatario,
      rfc_nuevo_destinatario,
      curp_destinatario,
      nombre_destinatario,
      apellido_paterno_destinatario,
      apellido_materno_destinatario,
      rfc_destinatario
    } = req.body;

    const estado = Number(ct_correspondencia_estado);
    const archivo = req.file;
    const errores: string[] = [];
    const token = req.headers.authorization?.split(" ")[1];

    if (!dt_correspondencia_id) errores.push("El ID de correspondencia es obligatorio.");
    if (ct_correspondencia_estado === undefined) errores.push("El estado es obligatorio.");

    const estadoExiste = await promette.ct_correspondencia_estado.findOne({
      where: { id_correspondencia_estado: estado }
    });
    if (!estadoExiste) errores.push("El estado proporcionado no es válido.");

    if (estado === 4 && !id_usuario_puesto_2 && !curp_nuevo_destinatario && !curp_destinatario) {
      errores.push("Para returnar la correspondencia debe seleccionar un destinatario.");
    }

    if (errores.length > 0) {
      return res.status(400).json({ success: false, message: "Por favor, complete todos los campos requeridos.", errores });
    }

    // Si viene CURP pero no ID, resolver el usuario
    let id_nuevo_destinatario = id_usuario_puesto_2;
    
    // Determinar qué CURP y datos usar (prioridad: curp_nuevo_destinatario > curp_destinatario)
    const curpParaResolver = curp_nuevo_destinatario || curp_destinatario;
    const nombreParaResolver = nombre_nuevo_destinatario || nombre_destinatario;
    const apellidoPaternoParaResolver = apellido_paterno_nuevo_destinatario || apellido_paterno_destinatario;
    const apellidoMaternoParaResolver = apellido_materno_nuevo_destinatario || apellido_materno_destinatario;
    const rfcParaResolver = rfc_nuevo_destinatario || rfc_destinatario;
    
    if (!id_nuevo_destinatario && curpParaResolver && token) {
      console.log(`🔍 Resolviendo destinatario para returnado: ${curpParaResolver}`);
      
      const idRupeet = await obtenerIdUsuarioRupeetPorCurp(
        curpParaResolver, 
        token,
        nombreParaResolver,
        apellidoPaternoParaResolver,
        apellidoMaternoParaResolver,
        rfcParaResolver
      );
      
      if (idRupeet) {
        id_nuevo_destinatario = idRupeet;
        console.log(`✅ Destinatario encontrado: ID ${idRupeet}`);
      } else {
        if (nombreParaResolver && apellidoPaternoParaResolver && apellidoMaternoParaResolver) {
          console.log(`🆕 Creando destinatario: ${nombreParaResolver} ${apellidoPaternoParaResolver}`);
          
          const usuarioCreado = await crearUsuarioAutomatico(
            curpParaResolver,
            nombreParaResolver,
            apellidoPaternoParaResolver,
            apellidoMaternoParaResolver,
            rfcParaResolver || '',
            token
          );

          if (usuarioCreado) {
            id_nuevo_destinatario = usuarioCreado.id_usuario;
            console.log(`✅ Destinatario creado: ID ${usuarioCreado.id_usuario}`);
          } else {
            console.error(`❌ Error al crear destinatario: ${curpParaResolver}`);
            return res.status(400).json({
              success: false,
              message: 'No se pudo procesar el destinatario. Por favor, verifique los datos.'
            });
          }
        } else {
          console.error(`❌ Datos incompletos del destinatario`);
          return res.status(400).json({
            success: false,
            message: 'No se pudo procesar el destinatario. Faltan datos requeridos.'
          });
        }
      }
    }

    const registroActual = await promette.rl_correspondencia_usuario_estado.findOne({
      where: { dt_correspondencia_id },
      order: [['createdAt', 'DESC']]
    });

    if (!registroActual) {
      return res.status(404).json({ success: false, message: "Registro no encontrado" });
    }

    // ============ VALIDACIÓN DE PERMISOS: Solo el destinatario actual puede editar ============
    if (token) {
      try {
        const reqWithUser = req as RequestWithUser;
        const id_usuario_autenticado = reqWithUser.user?.id_usuario;
        
        if (id_usuario_autenticado) {
          // Obtener CURP del usuario autenticado
          const usuarioAutenticado = await promette.ct_usuario.findOne({
            where: { id_usuario: id_usuario_autenticado },
            attributes: ['curp']
          });
          
          if (usuarioAutenticado?.curp) {
            // Obtener ID de RUPEET del usuario autenticado
            const rupeetApiUrl = `${process.env.RUPEET_API}/users/getRupeetInfoByCurp`;
            const config = {
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
            };
            
            const rupeetResponse = await axios.post(rupeetApiUrl, { curp: usuarioAutenticado.curp }, config);
            
            if (rupeetResponse.data?.success && rupeetResponse.data?.usuario) {
              const id_rupeet_usuario_autenticado = rupeetResponse.data.usuario.id_rupeet;
              
              // Validar que el usuario autenticado sea el destinatario actual
              if (registroActual.ruppet_id_info !== id_rupeet_usuario_autenticado) {
                console.error(`❌ Usuario no autorizado. Destinatario actual: ${registroActual.ruppet_id_info}, Usuario: ${id_rupeet_usuario_autenticado}`);
                return res.status(403).json({
                  success: false,
                  message: "No tiene permisos para editar esta correspondencia. Solo el destinatario actual puede modificarla."
                });
              }
              
              console.log(`✅ Usuario autorizado para editar: ${id_rupeet_usuario_autenticado}`);
            }
          }
        }
      } catch (errorPermisos) {
        console.warn(`⚠️ No se pudo validar permisos, continuando...`, errorPermisos);
      }
    }

    // Validación específica para returnado (estado 4): solo permitir si el estado actual es 1
    if (estado === 4 && registroActual.ct_correspondencia_estado !== 1) {
      const estadoActual = Number(registroActual.ct_correspondencia_estado);
      const estadosNombre: { [key: number]: string } = {
        1: "Pendiente",
        2: "Entregado", 
        3: "Respondido",
        4: "Returnado",
        5: "Rechazado",
        6: "Cancelado"
      };
      const nombreEstado = estadosNombre[estadoActual] || `Estado ${estadoActual}`;
      console.error(`❌ Returnado no permitido - Estado: ${nombreEstado}`);
      
      return res.status(400).json({
        success: false,
        message: `No se puede returnar una correspondencia en estado "${nombreEstado}". Solo se pueden returnar correspondencias pendientes.`
      });
    }

    // Validación para returnado (estado 4): no permitir returnar a sí mismo
    if (estado === 4 && id_nuevo_destinatario && registroActual.ruppet_id_info) {
      const destinatarioActual = Number(registroActual.ruppet_id_info);
      const nuevoDestinatario = Number(id_nuevo_destinatario);
      
      if (destinatarioActual === nuevoDestinatario) {
        console.error(`❌ Returnado al mismo destinatario`);
        return res.status(400).json({
          success: false,
          message: "No se puede returnar al mismo destinatario. Por favor, seleccione un destinatario diferente."
        });
      }
    }

    if ([2, 5, 6].includes(estado)) {
      await promette.rl_correspondencia_usuario_estado.update(
        {
          ct_correspondencia_estado: estado,
          observaciones: observaciones || null,
          ruppet_id_info: id_nuevo_destinatario || registroActual.ruppet_id_info
        },
        {
          where: { id_correspondencia_usuario: registroActual.id_correspondencia_usuario }
        }
      );

      return res.status(200).json({
        success: true,
        message: "Estado y observaciones actualizados correctamente"
      });
    }

    if (estado === 3) {
      if (archivo) {
        const correspondenciaOriginal = await promette.dt_correspondencia.findOne({
          where: { id_correspondencia: dt_correspondencia_id }
        });

        if (!correspondenciaOriginal) {
          return res.status(404).json({ success: false, message: "Correspondencia original no encontrada" });
        }

        if (correspondenciaOriginal.folio_sistema.endsWith('-1')) {
          return res.status(400).json({
            success: false,
            message: "No se puede responder a una correspondencia que ya es una respuesta"
          });
        }

        const folioRespuesta = `${correspondenciaOriginal.folio_sistema}-1`;
        const existeRespuesta = await promette.dt_correspondencia.findOne({
          where: { folio_sistema: folioRespuesta }
        });

        if (existeRespuesta) {
          return res.status(400).json({
            success: false,
            message: "Ya existe una respuesta para esta correspondencia"
          });
        }

        try {
          const nuevoFolio = `${correspondenciaOriginal.folio_sistema}-1`;
          const LIMITE_FOLIO = 15;
          if (nuevoFolio.length > LIMITE_FOLIO) {
            console.error(`❌ Folio demasiado largo: ${nuevoFolio}`);
            return res.status(400).json({
              success: false,
              message: 'El folio generado es demasiado largo. No se puede crear la respuesta.'
            });
          }

          let rutaGuardada = correspondenciaOriginal.ruta_correspondencia;
          const ext = path.extname(archivo.originalname);
          const nombreArchivo = `${nuevoFolio}${ext}`;
          const rutaBase = process.env.UPLOAD_BASE_PATH
            ? path.join(process.env.UPLOAD_BASE_PATH, "correspondenciaFile")
            : 'correspondenciaFile';
          const rutaFinal = path.join(rutaBase, nombreArchivo);

          if (!fs.existsSync(rutaBase)) fs.mkdirSync(rutaBase, { recursive: true });

          if (archivo.buffer) {
            fs.writeFileSync(rutaFinal, archivo.buffer);
          } else if (archivo.path) {
            fs.renameSync(archivo.path, rutaFinal);
          }

          rutaGuardada = nombreArchivo;

          const nuevaCorrespondencia = await promette.dt_correspondencia.create({
            ...correspondenciaOriginal.dataValues,
            id_correspondencia: undefined,
            folio_sistema: nuevoFolio,
            ruta_correspondencia: rutaGuardada,
            dias_habiles: correspondenciaOriginal.dias_habiles || 0, // Mantener días hábiles originales
            fecha_correspondencia: new Date().toISOString().slice(0, 19).replace('T', ' '),
            createdAt: new Date(),
            updatedAt: new Date()
          });

          const ruppet_id_info_original = registroActual.ruppet_id_info;

          await promette.rl_correspondencia_usuario_estado.create({
            dt_correspondencia_id: nuevaCorrespondencia.id_correspondencia,
            ruppet_id_info: id_nuevo_destinatario || ruppet_id_info_original,
            ct_correspondencia_estado: 3,
            observaciones: null,
            ct_usuarios_in: registroActual.ct_usuarios_in,
            createdAt: new Date()
          });

          await promette.rl_correspondencia_usuario_estado.update(
            {
              ct_correspondencia_estado: 3,
              observaciones: observaciones || null,
              ruppet_id_info: id_nuevo_destinatario || registroActual.ruppet_id_info
            },
            {
              where: { id_correspondencia_usuario: registroActual.id_correspondencia_usuario }
            }
          );

          return res.status(200).json({
            success: true,
            message: "Respuesta registrada correctamente",
            data: {
              nueva_correspondencia: {
                id_correspondencia: nuevaCorrespondencia.id_correspondencia,
                folio_sistema: nuevaCorrespondencia.folio_sistema
              }
            }
          });
        } catch (error) {
          console.error("❌ Error al registrar respuesta:", error instanceof Error ? error.message : error);
          return res.status(500).json({
            success: false,
            message: "No se pudo registrar la respuesta. Por favor, intente nuevamente."
          });
        }
      } else {
        await promette.rl_correspondencia_usuario_estado.update(
          {
            ct_correspondencia_estado: 3,
            observaciones: observaciones || null,
            ruppet_id_info: id_nuevo_destinatario || registroActual.ruppet_id_info
          },
          {
            where: { id_correspondencia_usuario: registroActual.id_correspondencia_usuario }
          }
        );

        return res.status(200).json({
          success: true,
          message: "Respuesta registrada correctamente"
        });
      }
    }

    // === ESTADO 4 - RETURNADO/DERIVACIÓN ===
    if (estado === 4) {
      try {
        console.log(`🔄 Returnando correspondencia ${dt_correspondencia_id} a destinatario ID ${id_nuevo_destinatario}`);
        
        // Actualizar el estado actual a 4 con observaciones y nuevo destinatario
        await promette.rl_correspondencia_usuario_estado.update(
          {
            ct_correspondencia_estado: 4,
            observaciones: observaciones || null,
            ruppet_id_info: id_nuevo_destinatario || registroActual.ruppet_id_info
          },
          {
            where: { id_correspondencia_usuario: registroActual.id_correspondencia_usuario }
          }
        );

        // Crear nuevo registro para el nuevo destinatario con estado 1
        await promette.rl_correspondencia_usuario_estado.create({
          dt_correspondencia_id: dt_correspondencia_id,
          ruppet_id_info: id_nuevo_destinatario,
          ct_correspondencia_estado: 1,
          observaciones: null,
          ct_usuarios_in: registroActual.ct_usuarios_in,
          createdAt: new Date(),
        });

        // Notificar al nuevo destinatario
        try {
          if (token) {
            await notificarDestinatario(id_nuevo_destinatario, String(dt_correspondencia_id), observaciones || '', token);
          }
        } catch (e) {
          console.warn('⚠️ No se pudo enviar notificación');
        }

        console.log(`✅ Correspondencia returnada exitosamente`);
        return res.status(200).json({
          success: true,
          message: "Correspondencia returnada correctamente",
          data: {
            dt_correspondencia_id: dt_correspondencia_id,
            nuevo_destinatario_id: id_nuevo_destinatario
          }
        });
      } catch (error) {
        console.error("❌ Error al returnar:", error instanceof Error ? error.message : error);
        return res.status(500).json({
          success: false,
          message: "No se pudo returnar la correspondencia. Por favor, intente nuevamente."
        });
      }
    }

    // Si el estado no es 2, 3, 4, 5 ni 6, retornar error
    console.error(`❌ Estado no válido: ${estado}`);
    return res.status(400).json({
      success: false,
      message: "Estado no válido para esta operación."
    });

  } catch (error) {
    console.error("❌ Error al editar estado:", error instanceof Error ? error.message : error);
    res.status(500).json({
      success: false,
      message: "No se pudo actualizar la correspondencia. Por favor, intente nuevamente."
    });
  }
};



// Exportar las funciones
export { upload };
export const enviarCURPsARUPEET = async (req: Request, res: Response) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    return res.status(401).json({ msg: "Token de autenticación no proporcionado" });
  }

  try {
    const resultado = await PuestoAreaHelper.obtenerInformacionCURPs(token);
    return res.status(200).json(resultado);
  } catch (error) {
    console.error("Error al enviar CURPs a RUPEET:", error);
    return res.status(500).json({ msg: "Error al procesar la solicitud" });
  }
};

//Metodo para obtener un documento en esfecifio de un aspirante 
export const Documentscorrespondencia = async (req: Request, res: Response): Promise<void> => {
  try {
    const {fileRoute } = req.params;

    modelsValidator(req, res);

    const rutaInfografia = fileRoute;
    const uploadBasePath = `${process.env.UPLOAD_BASE_PATH}/correspondenciaFile/` || '';

    const rutaCompleta = path.join(uploadBasePath, rutaInfografia);

    // Verificar si el archivo existe
    if (!fs.existsSync(rutaCompleta)) {
      res.status(404).json({ success: false, message: "Archivo no encontrado" });
      return;
    }

    // Enviar el archivo como respuesta
    res.sendFile(rutaCompleta);
  } catch (error) {
    console.error("Error al obtener el documento:", error);
    res.status(400).json({
      success: false,
      message: "Error al obtener el documento",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};

// Función para generar PDF de correspondencia
export const generarPDFCorrespondencia = async (req: RequestWithUser, res: Response): Promise<void> => {
  try {
    const { id_correspondencia } = req.params;

    const correspondencia = await promette.dt_correspondencia.findOne({
      where: { id_correspondencia },
      include: [
        {
          model: promette.ct_clasificacion_prioridad,
          as: "ct_clasificacion_prioridad",
          attributes: ["nombre_prioridad"],
        },
        {
          model: promette.ct_forma_entrega,
          as: "ct_forma_entrega",
          attributes: ["nombre_entrega"],
        },
        {
          model: promette.rl_correspondencia_usuario_estado,
          as: "rl_correspondencia_usuario_estados",
          include: [
            {
              model: promette.ct_correspondencia_estado,
              as: "ct_correspondencia_estado_ct_correspondencia_estado",
              attributes: ["nombre_estado"],
            },
          ],
        },
        {
          model: promette.ct_usuario,
          as: "ct_usuarios_in_ct_usuario",
          attributes: ["id_usuario", "curp"],
        },
      ],
    });

    if (!correspondencia) {
      res.status(404).json({ success: false, message: "Correspondencia no encontrada" });
      return;
    }

    const token = req.headers.authorization?.split(" ")[1] || "";
    const baseUrlOC = 'https://computo.septlaxcala.gob.mx/AP/servicios/plantillaOC/obtenerDatosPersonalOC.php';
    
    // REMITENTE: obtener desde id_remitente (ID de RUPEET del remitente)
    let nombreRemitente = "N/A";
    let areaRemitente = "N/A";
    let puestoRemitente = "N/A";
    
    console.log(`🔍 PDF - id_remitente:`, correspondencia.id_remitente);
    console.log(`🔍 PDF - ct_usuarios_in:`, correspondencia.ct_usuarios_in);
    
    // Usar id_remitente (ID de RUPEET) para obtener información del remitente
    if (correspondencia.id_remitente) {
      try {
        console.log(`🔍 PDF - Obteniendo info remitente desde RUPEET ID: ${correspondencia.id_remitente}`);
        
        // Obtener CURP desde RUPEET usando id_remitente
        const rupeetApiUrl = `${process.env.RUPEET_API}/users/getRupeetInfoByCurp`;
        const rupeetConfig = {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        };

        const rupeetResponse = await axios.post(rupeetApiUrl, { id_rupeet: correspondencia.id_remitente }, rupeetConfig);
        
        if (rupeetResponse.data && rupeetResponse.data.success && rupeetResponse.data.usuario) {
          const curpRemitente = rupeetResponse.data.usuario.curp;
          console.log(`✅ PDF - CURP Remitente obtenido: ${curpRemitente}`);
          
          // Consultar servicio OC con el CURP
          const bodyOC = new URLSearchParams();
          bodyOC.append('curp', curpRemitente);
          bodyOC.append('usu', 'datosPersonalOC');
          bodyOC.append('pass', 'BVO846i6s0BsrW5aC18eP65');
          
          console.log(`🔍 PDF - Consultando OC para remitente CURP: ${curpRemitente}`);
          
          const { data } = await axios.post(baseUrlOC, bodyOC.toString(), {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: 10000,
          });

          console.log(`🔍 PDF - Respuesta OC remitente:`, JSON.stringify(data, null, 2));
          
          const resultados: any[] = Array.isArray(data) ? data : Array.isArray(data?.result) ? data.result : [];
          
          if (resultados.length > 0) {
            const persona = resultados[0];
            console.log(`🔍 PDF - Persona encontrada remitente:`, persona);
            
            const nombre = persona.nombre || '';
            const paterno = persona.paterno || '';
            const materno = persona.materno || '';
            nombreRemitente = `${nombre} ${paterno} ${materno}`.trim() || "N/A";
            areaRemitente = persona.areaPertenece || "N/A";
            puestoRemitente = persona.puesto || "N/A";
            
            console.log(`✅ PDF - Remitente obtenido:`, {
              nombre: nombreRemitente,
              area: areaRemitente,
              puesto: puestoRemitente
            });
          } else {
            console.log(`⚠️ PDF - No se encontraron resultados para remitente CURP: ${curpRemitente}`);
          }
        }
      } catch (error) {
        console.error("❌ Error al obtener remitente:", error instanceof Error ? error.message : error);
      }
    } else if (correspondencia.ct_usuarios_in_ct_usuario && correspondencia.ct_usuarios_in_ct_usuario.curp) {
      // Fallback: compatibilidad con registros antiguos que no tienen id_remitente
      try {
        const curpRemitente = correspondencia.ct_usuarios_in_ct_usuario.curp;
        console.log(`⚠️ PDF - Usando fallback (ct_usuarios_in) para remitente CURP: ${curpRemitente}`);
        
        const bodyOC = new URLSearchParams();
        bodyOC.append('curp', curpRemitente);
        bodyOC.append('usu', 'datosPersonalOC');
        bodyOC.append('pass', 'BVO846i6s0BsrW5aC18eP65');
        
        const { data } = await axios.post(baseUrlOC, bodyOC.toString(), {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          timeout: 10000,
        });
        
        const resultados: any[] = Array.isArray(data) ? data : Array.isArray(data?.result) ? data.result : [];
        
        if (resultados.length > 0) {
          const persona = resultados[0];
          const nombre = persona.nombre || '';
          const paterno = persona.paterno || '';
          const materno = persona.materno || '';
          nombreRemitente = `${nombre} ${paterno} ${materno}`.trim() || "N/A";
          areaRemitente = persona.areaPertenece || "N/A";
          puestoRemitente = persona.puesto || "N/A";
        }
      } catch (error) {
        console.error("❌ Error al obtener remitente (fallback):", error instanceof Error ? error.message : error);
      }
    } else {
      console.log(`⚠️ PDF - No se encontró id_remitente ni CURP para el remitente`);
    }

    // DESTINATARIO: quien recibe la correspondencia (ruppet_id_info - ID de RUPEET)
    let nombreDestinatario = "N/A";
    
    const estados = correspondencia.rl_correspondencia_usuario_estados || [];
    const estadoMasReciente = estados.sort((a: any, b: any) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )[0];
    
    const rupeetIdDestinatario = estadoMasReciente?.ruppet_id_info;
    console.log(`🔍 PDF - Estados disponibles:`, estados.length);
    console.log(`🔍 PDF - Estado más reciente:`, estadoMasReciente);
    console.log(`🔍 PDF - RUPEET ID Destinatario: ${rupeetIdDestinatario}`);
    
    if (rupeetIdDestinatario) {
      try {
        // PASO 1: Obtener CURP desde RUPEET
        console.log(`🔍 PDF - Obteniendo CURP del destinatario RUPEET ID: ${rupeetIdDestinatario}`);
        
        const rupeetApiUrl = `${process.env.RUPEET_API}/users/getRupeetInfoByCurp`;
        const rupeetConfig = {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        };

        const rupeetResponse = await axios.post(rupeetApiUrl, { id_rupeet: rupeetIdDestinatario }, rupeetConfig);
        
        if (rupeetResponse.data && rupeetResponse.data.success && rupeetResponse.data.usuario) {
          const curpDestinatario = rupeetResponse.data.usuario.curp;
          console.log(`✅ PDF - CURP Destinatario obtenido: ${curpDestinatario}`);
          
          // PASO 2: Consultar servicio OC con el CURP
          const bodyOC = new URLSearchParams();
          bodyOC.append('curp', curpDestinatario);
          bodyOC.append('usu', 'datosPersonalOC');
          bodyOC.append('pass', 'BVO846i6s0BsrW5aC18eP65');
          
          console.log(`🔍 PDF - Consultando OC para destinatario CURP: ${curpDestinatario}`);
          
          const { data } = await axios.post(baseUrlOC, bodyOC.toString(), {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: 10000,
          });

          console.log(`🔍 PDF - Respuesta OC destinatario:`, JSON.stringify(data, null, 2));
          
          const resultados: any[] = Array.isArray(data) ? data : Array.isArray(data?.result) ? data.result : [];
          
          if (resultados.length > 0) {
            const persona = resultados[0];
            console.log(`🔍 PDF - Persona encontrada destinatario:`, persona);
            
            const nombre = persona.nombre || '';
            const paterno = persona.paterno || '';
            const materno = persona.materno || '';
            nombreDestinatario = `${nombre} ${paterno} ${materno}`.trim() || "N/A";
            
            console.log(`✅ PDF - Destinatario obtenido:`, {
              nombre: nombreDestinatario
            });
          } else {
            console.log(`⚠️ PDF - No se encontraron resultados para destinatario CURP: ${curpDestinatario}`);
          }
        } else {
          console.log(`⚠️ PDF - No se encontró información en RUPEET para ID: ${rupeetIdDestinatario}`);
        }
      } catch (error) {
        console.error("❌ Error al obtener destinatario:", error instanceof Error ? error.message : error);
      }
    } else {
      console.log(`⚠️ PDF - No hay RUPEET ID para el destinatario`);
    }

    const doc = new PDFDocument({ size: "A4", margin: 20 });

       // Agregar imagen de fondo
       const fondoPath = path.join(__dirname, '../../public/florfondo.jpg');
       if (fs.existsSync(fondoPath)) {
         doc.image(fondoPath, 5, 10, { width: doc.page.width - 100, height: doc.page.height - 100 });
       }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=correspondencia.pdf`
    );

    const dimensionesRecuadros = [
     { x: 20, y: 30, ancho: 400, alto: 70 },
     { x: 420, y: 30, ancho: 170, alto: 70 },
     { x: 20, y: 100, ancho: 320, alto: 600 },
     { x: 330, y: 100, ancho: 270, alto: 430 },
     { x: 20, y: 690, ancho: 320, alto: 150 },
     { x: 330, y: 520, ancho: 270, alto: 320 },
    ];

    const margen = 10;

    const calcularAlturaNecesaria = (contenido: string, anchoDisponible: number, fontSize: number = 9): number => {
      if (!contenido) return 0;
      const caracteresPorLinea = Math.floor(anchoDisponible / (fontSize * 0.6));
      const numeroLineas = Math.ceil(contenido.length / caracteresPorLinea);
      return numeroLineas * fontSize * 1.2;
    };

    // Calcular alturas dinámicas
    const alturaCase2 = calcularAlturaNecesaria(correspondencia.resumen_correspondencia || '', 300) + 200;
    const observaciones = correspondencia.rl_correspondencia_usuario_estados
      .filter((estado: any) => estado.observaciones && estado.observaciones.trim() !== '')
      .map((estado: any) => estado.observaciones)
      .join(' ');
    const alturaCase3 = calcularAlturaNecesaria(observaciones, 250) + 150;
    const alturaCase5 = calcularAlturaNecesaria(correspondencia.resumen_correspondencia || '', 300) + 100;

    // Ajustar dimensiones
    dimensionesRecuadros[2].alto = Math.max(600, alturaCase2);
    dimensionesRecuadros[3].alto = Math.max(430, alturaCase3);
    dimensionesRecuadros[5].alto = Math.max(320, alturaCase5);

    // Solo ajustar casos específicos
    const ajustarCasosEspecificos = {
      resumen: true,        // Case 2 - Asunto
      observaciones: true,  // Case 3 - Observaciones
      acuerdos: true        // Case 5 - Resumen
    };

    // Aplicar solo donde se necesite
    if (ajustarCasosEspecificos.resumen) {
      dimensionesRecuadros[2].alto = Math.max(600, calcularAlturaNecesaria(correspondencia.resumen_correspondencia || '', 300) + 200);
    }

    if (ajustarCasosEspecificos.observaciones) {
      dimensionesRecuadros[3].alto = Math.max(430, calcularAlturaNecesaria(observaciones, 250) + 150);
    }

    if (ajustarCasosEspecificos.acuerdos) {
      dimensionesRecuadros[5].alto = Math.max(320, calcularAlturaNecesaria(correspondencia.resumen_correspondencia || '', 300) + 100);
    }

    // Constante para separación consistente entre etiquetas y datos
    const SEPARACION_ETIQUETA_DATO = 8;

    for (let i = 0; i < dimensionesRecuadros.length; i++) {
      const recuadro = dimensionesRecuadros[i];
      const { x, y, ancho, alto } = recuadro;

      doc.roundedRect(x, y, ancho - margen * 2, alto - margen * 2, 10).stroke();

      switch (i) {
        case 0:
          // === CONFIGURACIÓN AJUSTABLE DE LA IMAGEN Y EL TEXTO ===
          // --- Imagen ---
          // Ajusta estos valores para mover la imagen
          const imgWidth = 200; // Ancho de la imagen
          let imgHeight = 30;  // Alto de la imagen (se ajusta automáticamente si es posible)
          const imgOffsetX = 10; // Desplazamiento horizontal de la imagen dentro del recuadro
          const imgOffsetY = 3; // Desplazamiento vertical de la imagen dentro del recuadro

          // --- Texto ---
          // Ajusta estos valores para mover el texto
          const textoFontSize = 18; // Tamaño de fuente del texto
          const textoOffsetX = 20; // Espacio entre la imagen y el texto
          const textoOffsetY = 0;  // Desplazamiento vertical extra del texto
          const textoWidth = 200;  // Ancho del área del texto

          const usetPathCase0 = path.join(__dirname, '../../public/USET.png');
          if (fs.existsSync(usetPathCase0)) {
            try {
              const sizeOf = require('image-size');
              const dimensions = sizeOf(usetPathCase0);
              imgHeight = Math.round(dimensions.height * (imgWidth / dimensions.width));
            } catch (e) {
              imgHeight = 50;
            }
            doc.image(
              usetPathCase0,
              x + imgOffsetX, // Mueve la imagen horizontalmente
              y + imgOffsetY, // Mueve la imagen verticalmente
              { width: imgWidth, height: imgHeight }
            );
          }

          // Posición horizontal del texto: después de la imagen + espacio extra
          const textoX = x + imgOffsetX + imgWidth + textoOffsetX;
          // Posición vertical del texto: centrado respecto al recuadro, más offset
          const textoY = y + ((alto - textoFontSize) / 2) + textoOffsetY;

          doc.fontSize(textoFontSize)
            .fillColor("#000000")
            .text(
              "ACUSE",
              textoX,
              textoY,
              {
                width: textoWidth, // Puedes ajustar el ancho del área del texto
                align: "center"
              }
            );
          break;
        case 1:
          doc.fontSize(11).fillColor("#000000").text(`Folio: ${correspondencia.folio_sistema}`, x + 10, y + 25, {
            width: ancho - margen * 2,
            align: "left",
          });
         
          break;
        case 2:
          doc.font('Helvetica-Bold').fontSize(10).fillColor("#000000").text("DESCRIPCIÓN DE LA CORRESPONDENCIA", x + 10, y + 15, {
            width: ancho - margen * 2,
            align: "center",
          });

          let yOffset = y + 45;
          const anchoDisponible = ancho - margen * 2;
          const anchoEtiqueta = 120;
          const anchoValor = anchoDisponible - anchoEtiqueta - 10;

          const agregarCampo = (etiqueta: string, valor: string | undefined) => {
            const valorTexto = valor || "N/A";
            
            // MODIFICAR TAMAÑO DE LETRA DE ETIQUETAS: cambiar fontSize(9) por el tamaño deseado
            doc.font('Helvetica-Bold').fontSize(9).fillColor("#000000").text(`${etiqueta}:`, x + 10, yOffset, {
              width: anchoEtiqueta,
              align: "left"
            });
            
            // MODIFICAR TAMAÑO DE LETRA DE VALORES: cambiar fontSize(9) por el tamaño deseado
            // MODIFICAR ESPACIO HORIZONTAL ENTRE ETIQUETA Y VALOR: cambiar + 20 por el espaciado deseado
            doc.font('Helvetica').fontSize(9).fillColor("#000000").text(valorTexto, x + anchoEtiqueta + SEPARACION_ETIQUETA_DATO, yOffset, {
              width: anchoValor,
              align: "left"
            });
            
            // MODIFICAR ALTURA ENTRE CAMPOS: cambiar yOffset += 25 por el espaciado deseado
            yOffset += 25;
          };

          agregarCampo("Fecha de Recepción", correspondencia.createdAt ? new Date(correspondencia.createdAt).toLocaleDateString() : undefined);
          agregarCampo("Fecha de la correspondencia", correspondencia.fecha_correspondencia ? new Date(correspondencia.fecha_correspondencia).toLocaleDateString() : undefined);
          agregarCampo("Fecha límite de respuesta", correspondencia.fecha_correspondencia ? new Date(correspondencia.fecha_correspondencia).toLocaleDateString() : undefined);
          agregarCampo("Número de Oficio", correspondencia.folio_correspondencia);
          agregarCampo("Tipo", correspondencia.ct_forma_entrega?.nombre_entrega);
          agregarCampo("En respuesta", "N/A");
          agregarCampo("Asunto", correspondencia.resumen_correspondencia);
          
          // MODIFICAR ESPACIADO EXTRA ANTES DE REMITENTE/DESTINATARIO: cambiar yOffset += 15 por el espaciado deseado
          yOffset += 10;
          // Log final values before adding to PDF
          console.log(`📄 PDF - Valores finales para PDF:`, {
            remitente: { nombre: nombreRemitente, area: areaRemitente, puesto: puestoRemitente },
            destinatario: { nombre: nombreDestinatario }
          });
          
          agregarCampo("Remitente", `${nombreRemitente}`);
          agregarCampo("Puesto", `${puestoRemitente}`);
          agregarCampo("Área", `${areaRemitente}`);
          agregarCampo("Destinatario Inicial", `${nombreDestinatario}`);
          
          // MODIFICAR ESPACIADO EXTRA ANTES DEL ÚLTIMO CAMPO: cambiar yOffset += 10 por el espaciado deseado
          yOffset += 5;
          agregarCampo("DETALLE", "N/A");
          
          // MODIFICAR ESPACIADO DESPUÉS DE CAMPOS PREDEFINIDOS: cambiar yOffset += 8 por el espaciado deseado (2mm aprox)
          yOffset += 5;
          break;
        case 3:
          doc.font('Helvetica-Bold').fontSize(11).fillColor("#000000").text("TURNAR A:", x + 10, y + 15, {
            width: ancho - margen * 2,
            align: "center",
          });

          // Mostrar personas y áreas a quienes se turnó o retornó (estado 4)
          let yTurno = y + 45;
          const anchoTurno = ancho - margen * 2 - 10;
          const estadosTurno = (correspondencia.rl_correspondencia_usuario_estados || []).filter((estado: any) => estado.ct_correspondencia_estado === 4);

          if (estadosTurno.length === 0) {
            // Si no hay turnos, mostrar el usuario actual o quien la terminó
            const estados = correspondencia.rl_correspondencia_usuario_estados || [];
            let usuarioFinalId = null;
            let estadoFinal = null;
            if (estados.length > 0) {
              // Ordenar por fecha descendente para obtener el último
              const ultimoEstado = estados.slice().sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
              usuarioFinalId = ultimoEstado.ruppet_id_info;
              estadoFinal = ultimoEstado.ct_correspondencia_estado;
            }
            let nombreFinal = "N/A";
            let areaFinal = "N/A";
            let puestoFinal = "N/A";
            
            if (usuarioFinalId) {
              try {
                // Obtener CURP desde RUPEET
                const rupeetApiUrl = `${process.env.RUPEET_API}/users/getRupeetInfoByCurp`;
                const rupeetConfig = {
                  headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                  },
                };

                const rupeetResponse = await axios.post(rupeetApiUrl, { id_rupeet: usuarioFinalId }, rupeetConfig);
                
                if (rupeetResponse.data && rupeetResponse.data.success && rupeetResponse.data.usuario) {
                  const curpFinal = rupeetResponse.data.usuario.curp;
                  
                  // Consultar servicio OC con el CURP
                  const bodyOC = new URLSearchParams();
                  bodyOC.append('curp', curpFinal);
                  bodyOC.append('usu', 'datosPersonalOC');
                  bodyOC.append('pass', 'BVO846i6s0BsrW5aC18eP65');
                  
                  const { data } = await axios.post(baseUrlOC, bodyOC.toString(), {
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    timeout: 10000,
                  });

                  const resultados: any[] = Array.isArray(data) ? data : Array.isArray(data?.result) ? data.result : [];
                  
                  if (resultados.length > 0) {
                    const persona = resultados[0];
                    const nombre = persona.nombre || '';
                    const paterno = persona.paterno || '';
                    const materno = persona.materno || '';
                    nombreFinal = `${nombre} ${paterno} ${materno}`.trim() || "N/A";
                    areaFinal = persona.areaPertenece || "N/A";
                    puestoFinal = persona.puesto || "N/A";
                  }
                }
              } catch (error) {
                console.error("❌ Error al obtener info usuario final:", error instanceof Error ? error.message : error);
              }
            }
            let textoEstado = "Usuario actual con la correspondencia:";
            if (estadoFinal === 5 || estadoFinal === 6) {
              textoEstado = "Usuario que concluyó la correspondencia:";
            }
            doc.font('Helvetica-Bold').fontSize(10).fillColor("#000000").text(textoEstado, x + 15, yTurno);
            yTurno += 18;
            
            // === DATOS CON SEPARACIÓN CONSISTENTE ===
            // Calcular ancho de etiqueta "Persona:" y aplicar separación
            const anchoEtiquetaPersona = doc.font('Helvetica-Bold').fontSize(10).widthOfString("Persona:");
            doc.font('Helvetica-Bold').fontSize(10).fillColor("#000000").text("Persona:", x + 15, yTurno);
            doc.font('Helvetica').fontSize(9).fillColor("#000000").text(nombreFinal, x + 15 + anchoEtiquetaPersona + SEPARACION_ETIQUETA_DATO, yTurno, {
              width: anchoTurno - (15 + anchoEtiquetaPersona + SEPARACION_ETIQUETA_DATO),
              align: "left",
            });
            yTurno += 25;
            
            // Calcular ancho de etiqueta "Puesto:" y aplicar separación
            const anchoEtiquetaPuesto = doc.font('Helvetica-Bold').fontSize(10).widthOfString("Puesto:");
            doc.font('Helvetica-Bold').fontSize(10).fillColor("#000000").text("Puesto:", x + 15, yTurno);
            doc.font('Helvetica').fontSize(9).fillColor("#000000").text(puestoFinal, x + 15 + anchoEtiquetaPuesto + SEPARACION_ETIQUETA_DATO, yTurno, {
              width: anchoTurno - (15 + anchoEtiquetaPuesto + SEPARACION_ETIQUETA_DATO),
              align: "left",
            });
            yTurno += 20;
            
            // Calcular ancho de etiqueta "Área:" y aplicar separación
            const anchoEtiquetaArea = doc.font('Helvetica-Bold').fontSize(10).widthOfString("Área:");
            doc.font('Helvetica-Bold').fontSize(10).fillColor("#000000").text("Área:", x + 15, yTurno);
            doc.font('Helvetica').fontSize(9).fillColor("#000000").text(areaFinal, x + 15 + anchoEtiquetaArea + SEPARACION_ETIQUETA_DATO, yTurno, {
              width: anchoTurno - (15 + anchoEtiquetaArea + SEPARACION_ETIQUETA_DATO),
              align: "left",
            });
            yTurno += 18;
            
            // Agregar observaciones desde rl_correspondencia_usuario_estado
            const observacionesTurno = correspondencia.rl_correspondencia_usuario_estados
              .filter((estado: any) => estado.observaciones && estado.observaciones.trim() !== '')
              .map((estado: any) => estado.observaciones);
            
            if (observacionesTurno.length > 0) {
              // Calcular ancho de etiqueta "Observaciones:" y aplicar separación
              const anchoEtiquetaObs = doc.font('Helvetica-Bold').fontSize(10).widthOfString("Observaciones:");
              doc.font('Helvetica-Bold').fontSize(10).fillColor("#000000").text("Observaciones:", x + 15, yTurno);
              yTurno += 15;
              
              observacionesTurno.forEach((obs: string) => {
                // Las observaciones deben estar alineadas a la izquierda con sangría, no después de la etiqueta
                doc.font('Helvetica').fontSize(10).fillColor("#000000").text(`• ${obs}`, x + 30, yTurno, {
                  width: anchoTurno - 30,
                  align: "left",
                });
                yTurno += 20;
              });
            }
          }
          break;
        case 4:
          doc.font('Helvetica-Bold').fontSize(11).fillColor("#000000").text("REVISIÓN", x + 10, y + 15, {
            width: ancho - margen * 2,
            align: "center",
          });
          
          let yHistorial = y + 45;
          const anchoObservaciones = ancho - margen * 2 - 10;
          
          // === DATOS CON SEPARACIÓN CONSISTENTE ===
          // Calcular ancho de etiqueta "Destinatario:" y aplicar separación
          const anchoEtiquetaDestinatario = doc.font('Helvetica-Bold').fontSize(10).widthOfString("Destinatario:");
          doc.font('Helvetica-Bold').fontSize(10).fillColor("#000000").text("Destinatario:", x + 15, yHistorial);
          doc.font('Helvetica').fontSize(10).fillColor("#000000").text(`${nombreDestinatario}`, x + 15 + anchoEtiquetaDestinatario + SEPARACION_ETIQUETA_DATO, yHistorial, {
            width: anchoObservaciones - (15 + anchoEtiquetaDestinatario + SEPARACION_ETIQUETA_DATO),
            align: "left",
          });
          yHistorial += 30;
          break;
        case 5:
          doc.font('Helvetica-Bold').fontSize(11).fillColor("#000000").text("ACUERDOS / INSTRUCCIONES", x + 5, y + 10, {
            width: ancho - margen * 2,
            align: "center",
          });
          
          let yAcuerdos = y + 45;
          const anchoAcuerdos = ancho - margen * 2 - 10;
          
          // Mostrar el resumen de la correspondencia como acuerdos/instrucciones
          if (correspondencia.resumen_correspondencia) {
            doc.font('Helvetica-Bold').fontSize(10).fillColor("#000000").text("Resumen de la correspondencia:", x + 15, yAcuerdos);
            yAcuerdos += 18;
            doc.font('Helvetica').fontSize(9).fillColor("#000000").text(correspondencia.resumen_correspondencia, x + 15, yAcuerdos, {
              width: anchoAcuerdos,
              align: "left",
            });
            yAcuerdos += 30;
          }
          
          // === DATOS CON SEPARACIÓN CONSISTENTE ===
          // Mostrar información de prioridad como instrucción
          if (correspondencia.ct_clasificacion_prioridad?.nombre_prioridad) {
            yAcuerdos += 10;
            // Calcular ancho de etiqueta "Prioridad:" y aplicar separación
            const anchoEtiquetaPrioridad = doc.font('Helvetica-Bold').fontSize(10).widthOfString("Prioridad:");
            doc.font('Helvetica-Bold').fontSize(10).fillColor("#000000").text("Prioridad:", x + 15, yAcuerdos);
            doc.font('Helvetica').fontSize(9).fillColor("#000000").text(correspondencia.ct_clasificacion_prioridad.nombre_prioridad, x + 15 + anchoEtiquetaPrioridad + SEPARACION_ETIQUETA_DATO, yAcuerdos, {
              width: anchoAcuerdos - (15 + anchoEtiquetaPrioridad + SEPARACION_ETIQUETA_DATO),
              align: "left",
            });
          }
          break;
      }
    }

    doc.pipe(res);
    doc.end();
  } catch (error) {
    console.error("❌ Error al generar PDF:", error instanceof Error ? error.message : error);
    res.status(500).json({
      success: false,
      message: "No se pudo generar el PDF. Por favor, intente nuevamente."
    });
  }
}

export const obtenerResumenCorrespondenciaPorArea = async (req: Request, res: Response) => {
  try {
    if (!promette) {
      return res.status(500).json({ message: "Error de conexión con la base de datos" });
    }

    const { fechaInicio, ruppet_id_info } = req.query;
    const condiciones: any = {};

    // Filtro por fecha
    if (fechaInicio) {
      const fechaInicioDate = new Date(fechaInicio as string);
      if (isNaN(fechaInicioDate.getTime())) {
        return res.status(400).json({ message: "Formato de fecha inválido" });
      }

      const inicioDelDia = new Date(fechaInicioDate.setUTCHours(0, 0, 0, 0));
      const finDelDia = new Date(fechaInicioDate.setUTCHours(23, 59, 59, 999));

      condiciones.createdAt = {
        [Op.between]: [inicioDelDia, finDelDia],
      };
    }

    // Filtro por puesto (opcional)
    if (ruppet_id_info) {
      condiciones.ruppet_id_info = ruppet_id_info;
    }

    // Obtener todas las relaciones con información completa de área, con filtro opcional
    const correspondencias = await promette.rl_correspondencia_usuario_estado.findAll({
      include: [
        {
          model: promette.rl_usuario_puesto,
          as: "rl_usuario_puesto",
          include: [
            {
              model: promette.ct_puesto,
              as: "ct_puesto",
              attributes: ["ct_area_id"], // Solo necesitamos ct_area_id
            },
          ],
        },
        {
          model: promette.ct_correspondencia_estado,
          as: "ct_correspondencia_estado_ct_correspondencia_estado",
          attributes: ["id_correspondencia_estado"], // Incluir el estado
        },
      ],
      where: condiciones,
      order: [['createdAt', 'DESC']],
    });

    // Obtener la lista de áreas desde INFRAESTRUCTURA_API
    const infraestructuraApiUrl = `${process.env.INFRAESTRUCTURA_API as string}/area`;
    const infraestructuraResponse = await axios.get(infraestructuraApiUrl);
    const areasExternas = infraestructuraResponse.data; // Lista de áreas con id_area y nombre

    // Crear un mapa para relacionar id_area con el nombre del área
    const areaMap = new Map();
    areasExternas.forEach((area: any) => {
      areaMap.set(area.id_area, area.nombre);
    });

    // Mapa para consolidar los totales por área
    const resumenPorArea = new Map<number, {
      nombre_area: string;
      total_correspondencias: number;
      resueltas: number;
      concluidas: number;
    }>();

    // Contar correspondencias por área
    correspondencias.forEach((corr: any) => {
      const areaId = corr.rl_usuario_puesto?.ct_puesto?.ct_area_id;
      if (!areaId) return;

      const areaNombre = areaMap.get(areaId) || 'Área no encontrada';

      if (!resumenPorArea.has(areaId)) {
        resumenPorArea.set(areaId, {
          nombre_area: areaNombre,
          total_correspondencias: 0,
          resueltas: 0,
          concluidas: 0,
        });
      }

      const areaData = resumenPorArea.get(areaId)!;
      areaData.total_correspondencias++;

      // Obtener el estado de la correspondencia
      const estado = corr.ct_correspondencia_estado_ct_correspondencia_estado?.id_correspondencia_estado;

      // Contar resueltas (estados 2, 3, 4, 6)
      if ([1,2, 3, 4, 6].includes(estado)) {
        areaData.resueltas++;
      }

      // Contar concluidas (estados 5, 6)
      if ([5, 6].includes(estado)) {
        areaData.concluidas++;
      }
    });

    // Convertir el mapa en un array de resultados
    const resultados = Array.from(resumenPorArea.values());

    // Filtrar áreas que tienen al menos una correspondencia
    const areasConCorrespondencias = resultados.filter(area => area.total_correspondencias > 0);

    return res.status(200).json({
      success: true,
      data: areasConCorrespondencias,
    });
  } catch (error) {
    console.error("Error al obtener resumen de correspondencia por área:", error);
    return res.status(500).json({
      success: false,
      message: "Error al obtener resumen de correspondencia por área",
      error: error instanceof Error ? error.message : "Error desconocido",
    });
  }
};



export const editarCorrespondencia = async (req: Request, res: Response) => {
  try {
    console.log("🚀 Iniciando edición de correspondencia...");
    
    if (!promette) {
      console.error("❌ Error: promette no está disponible");
      return res.status(500).json({ message: "Error de conexión con la base de datos" });
    }

    const { 
      id_correspondencia,
      ct_usuarios_in,
      folio_correspondencia, 
      resumen_correspondencia,
      ct_clasificacion_prioridad_id,
      ct_forma_entrega_id,
      dias_habiles,
      fecha_correspondencia,
      
      // CURP del REMITENTE (para validar permisos)
      curp_remitente,
      nombre_remitente,
      apellido_paterno_remitente,
      apellido_materno_remitente,
      rfc_remitente,
      
      // CURP del DESTINATARIO
      curp_destinatario,
      nombre_destinatario,
      apellido_paterno_destinatario,
      apellido_materno_destinatario,
      rfc_destinatario
    } = req.body;

    const archivo = req.file;
    const errores: string[] = [];
    const token = req.headers.authorization?.split(" ")[1];
    
    console.log("📋 Datos recibidos:", {
      id_correspondencia,
      ct_usuarios_in,
      curp_destinatario,
      nombre_destinatario,
      apellido_paterno_destinatario,
      apellido_materno_destinatario,
      rfc_destinatario,
      tiene_archivo: !!archivo,
      tiene_token: !!token
    });

    if (!token) {
      return res.status(401).json({ 
        success: false, 
        message: "No se pudo editar la correspondencia. Token de autenticación no proporcionado." 
      });
    }

    // Validaciones obligatorias
    if (!id_correspondencia) errores.push("El campo 'id_correspondencia' es obligatorio");

    if (errores.length > 0) {
      return res.status(400).json({ success: false, message: "Error de validación", errores });
    }

    // Obtener la correspondencia original
    console.log(`🔍 Buscando correspondencia con ID: ${id_correspondencia}`);
    const correspondencia = await promette.dt_correspondencia.findOne({
      where: { id_correspondencia }
    });

    if (!correspondencia) {
      console.error(`❌ Correspondencia no encontrada: ${id_correspondencia}`);
      return res.status(404).json({ success: false, message: "Correspondencia no encontrada" });
    }
    
    console.log(`✅ Correspondencia encontrada: ${correspondencia.folio_sistema}`);

    // ============ VALIDAR PERMISOS CON ct_usuarios_in (NO SE PERMITE CAMBIAR) ============
    console.log("🔐 Iniciando validación de permisos...");
    let usuario_autorizado = false;
    
    if (curp_remitente) {
      console.log(`🔍 Validando permisos con CURP remitente: ${curp_remitente}`);
      console.log(`🔍 Validando permisos del REMITENTE: ${curp_remitente}`);
      const idRupeetValidacion = await obtenerIdUsuarioRupeetPorCurp(
        curp_remitente, 
        token,
        nombre_remitente,
        apellido_paterno_remitente,
        apellido_materno_remitente,
        rfc_remitente
      );
      
      if (idRupeetValidacion) {
        console.log(`✅ REMITENTE encontrado en RUPEET: ${curp_remitente} (ID: ${idRupeetValidacion})`);
        
        // Verificar si el usuario tiene permisos (es el remitente original o tiene autorización)
        if (correspondencia.ct_usuarios_in === Number(idRupeetValidacion)) {
          console.log(`✅ Usuario autorizado: ${curp_remitente} es el remitente original`);
          usuario_autorizado = true;
        } else {
          console.error(`❌ Usuario NO autorizado: ${curp_remitente} no es el remitente original`);
          return res.status(403).json({
            success: false,
            message: "No tiene permisos para editar esta correspondencia. Solo el remitente original puede editarla."
          });
        }
      } else {
        console.error(`❌ REMITENTE no encontrado en RUPEET: ${curp_remitente}`);
        return res.status(400).json({
          success: false,
          message: `No se pudo validar el usuario con CURP: ${curp_remitente}. Usuario no encontrado en RUPEET.`
        });
      }
    } else {
      // Si no se proporciona CURP, asumir que está autorizado (para compatibilidad)
      usuario_autorizado = true;
    }

    // ============ PERMITIR EDICIÓN DE DESTINATARIO (ruppet_id_info) ============
    console.log("👤 Iniciando validación de destinatario...");
    let nuevo_destinatario_id = null; // No cambiar por defecto
    let es_cambio_destinatario = false; // Flag para detectar si es cambio de destinatario
    
    // Detectar si es cambio de destinatario o solo actualización de campos
    const tiene_info_destinatario = curp_destinatario || nombre_destinatario || apellido_paterno_destinatario;
    console.log(`🔍 Tiene info destinatario: ${tiene_info_destinatario}`, {
      curp_destinatario,
      nombre_destinatario,
      apellido_paterno_destinatario
    });
    
    if (tiene_info_destinatario) {
      es_cambio_destinatario = true;
      console.log(`🔄 Detectado cambio de destinatario`);
      
      if (curp_destinatario) {
        console.log(`🔍 Validando nuevo DESTINATARIO: ${curp_destinatario}`);
        
        try {
          const idRupeetDestinatario = await obtenerIdUsuarioRupeetPorCurp(
            curp_destinatario, 
            token,
            nombre_destinatario,
            apellido_paterno_destinatario,
            apellido_materno_destinatario,
            rfc_destinatario
          );
          
          if (idRupeetDestinatario) {
            console.log(`✅ Nuevo DESTINATARIO encontrado en RUPEET: ${curp_destinatario} (ID: ${idRupeetDestinatario})`);
            nuevo_destinatario_id = idRupeetDestinatario;
          } else {
            console.warn(`⚠️ DESTINATARIO no encontrado en RUPEET: ${curp_destinatario}. Intentando crear usuario...`);
            
            // Intentar crear el usuario en RUPEET si no se encuentra
            if (nombre_destinatario && apellido_paterno_destinatario && apellido_materno_destinatario) {
              console.log(`🔨 Creando usuario en RUPEET para destinatario: ${nombre_destinatario} ${apellido_paterno_destinatario} ${apellido_materno_destinatario}`);
              
              const usuarioCreado = await crearUsuarioEnRupeet(
                curp_destinatario,
                nombre_destinatario,
                apellido_paterno_destinatario,
                apellido_materno_destinatario,
                rfc_destinatario || null,
                token
              );
              
              if (usuarioCreado) {
                // Intentar obtener el ID nuevamente después de crear el usuario
                const idRupeetNuevo = await obtenerIdUsuarioRupeetPorCurp(
                  curp_destinatario, 
                  token,
                  nombre_destinatario,
                  apellido_paterno_destinatario,
                  apellido_materno_destinatario,
                  rfc_destinatario
                );
                if (idRupeetNuevo) {
                  nuevo_destinatario_id = idRupeetNuevo;
                  console.log(`✅ Usuario creado y obtenido ID: ${idRupeetNuevo}`);
                } else {
                  console.error(`❌ No se pudo obtener ID después de crear usuario: ${curp_destinatario}`);
                  return res.status(400).json({
                    success: false,
                    message: `No se pudo crear ni validar el destinatario con CURP: ${curp_destinatario}.`
                  });
                }
              } else {
                console.error(`❌ No se pudo crear usuario en RUPEET: ${curp_destinatario}`);
                return res.status(400).json({
                  success: false,
                  message: `No se pudo crear el destinatario con CURP: ${curp_destinatario}.`
                });
              }
            } else {
              console.error(`❌ DESTINATARIO no encontrado en RUPEET y falta información para crear: ${curp_destinatario}`);
              return res.status(400).json({
                success: false,
                message: `No se pudo validar el destinatario con CURP: ${curp_destinatario}. Usuario no encontrado en RUPEET y falta información para crear.`
              });
            }
          }
        } catch (error) {
          console.error(`❌ Error al consultar RUPEET para destinatario ${curp_destinatario}:`, error);
          
          // Si hay error en RUPEET, pero tenemos información del destinatario, intentar crear
          if (nombre_destinatario && apellido_paterno_destinatario && apellido_materno_destinatario) {
            console.log(`🔄 Error en RUPEET, intentando crear usuario directamente...`);
            
            try {
              const usuarioCreado = await crearUsuarioEnRupeet(
                curp_destinatario,
                nombre_destinatario,
                apellido_paterno_destinatario,
                apellido_materno_destinatario,
                rfc_destinatario || null,
                token
              );
              
              if (usuarioCreado) {
                const idRupeetNuevo = await obtenerIdUsuarioRupeetPorCurp(
                  curp_destinatario, 
                  token,
                  nombre_destinatario,
                  apellido_paterno_destinatario,
                  apellido_materno_destinatario,
                  rfc_destinatario
                );
                if (idRupeetNuevo) {
                  nuevo_destinatario_id = idRupeetNuevo;
                  console.log(`✅ Usuario creado después de error: ${idRupeetNuevo}`);
                }
              }
            } catch (createError) {
              console.error(`❌ Error al crear usuario después de error en consulta:`, createError);
            }
          }
          
          // Si aún no tenemos ID, devolver error
          if (!nuevo_destinatario_id) {
            return res.status(500).json({
              success: false,
              message: `Error al consultar RUPEET para el destinatario ${curp_destinatario}. Por favor, intente nuevamente.`
            });
          }
        }
      } else {
        // Si no hay CURP pero hay información del destinatario, crear usuario en RUPEET
        if (nombre_destinatario && apellido_paterno_destinatario && apellido_materno_destinatario) {
          console.log(`🔍 Creando nuevo usuario en RUPEET para destinatario: ${nombre_destinatario} ${apellido_paterno_destinatario} ${apellido_materno_destinatario}`);
          
          // Generar CURP temporal si no se proporciona
          const curpTemporal = curp_destinatario || `TEMP${Date.now()}`;
          
          // Crear usuario en RUPEET
          const usuarioCreado = await crearUsuarioEnRupeet(
            curpTemporal,
            nombre_destinatario,
            apellido_paterno_destinatario,
            apellido_materno_destinatario,
            rfc_destinatario || null,
            token
          );
          
          if (usuarioCreado) {
            // Obtener el ID del usuario recién creado
            const idRupeetNuevo = await obtenerIdUsuarioRupeetPorCurp(
              curpTemporal, 
              token,
              nombre_destinatario,
              apellido_paterno_destinatario,
              apellido_materno_destinatario,
              rfc_destinatario
            );
            if (idRupeetNuevo) {
              nuevo_destinatario_id = idRupeetNuevo;
              console.log(`✅ Usuario creado y obtenido ID: ${idRupeetNuevo}`);
            }
          }
        }
      }
    } else {
      console.log(`📝 Solo actualización de campos, sin cambio de destinatario`);
    }

    // Validar que la correspondencia esté en estado 1 (Pendiente) para poder editarla
    console.log(`🔍 Validando estado de correspondencia: ${id_correspondencia}`);
    const estadoActual = await promette.rl_correspondencia_usuario_estado.findOne({
      where: { dt_correspondencia_id: id_correspondencia },
      order: [['createdAt', 'DESC']],
    });

    if (!estadoActual) {
      console.error(`❌ No se encontró estado para correspondencia: ${id_correspondencia}`);
      return res.status(400).json({
        success: false,
        message: "No se puede editar la correspondencia. No se encontró información de estado."
      });
    }
    
    console.log(`📊 Estado actual: ${estadoActual.ct_correspondencia_estado}, Destinatario actual: ${estadoActual.ruppet_id_info}`);
    
    if (estadoActual.ct_correspondencia_estado !== 1) {
      console.error(`❌ Correspondencia no está en estado pendiente. Estado actual: ${estadoActual.ct_correspondencia_estado}`);
      return res.status(400).json({
        success: false,
        message: "No se puede editar la correspondencia. Solo se pueden editar correspondencias en estado pendiente."
      });
    }

    // Validar longitud de campos
    if (folio_correspondencia && folio_correspondencia.length > 15) {
      return res.status(400).json({
        success: false,
        message: "El folio no puede exceder los 15 caracteres."
      });
    }

    if (resumen_correspondencia && resumen_correspondencia.length > 300) {
      return res.status(400).json({
        success: false,
        message: "El resumen no puede exceder los 300 caracteres."
      });
    }

    // Campos a actualizar en dt_correspondencia (NO incluye ct_usuarios_in ni destinatario)
    const camposActualizar: any = {
      ...(folio_correspondencia && { folio_correspondencia }),
      ...(resumen_correspondencia && { resumen_correspondencia }),
      ...(ct_clasificacion_prioridad_id && { ct_clasificacion_prioridad_id }),
      ...(ct_forma_entrega_id && { ct_forma_entrega_id }),
      ...(dias_habiles !== undefined && { dias_habiles }),
      ...(fecha_correspondencia && { fecha_correspondencia: formatearFecha(fecha_correspondencia) }),
      // ct_usuarios_in NO se actualiza (remitente original se mantiene)
      ct_usuarios_at: correspondencia.ct_usuarios_in, // Quien editó (el remitente original)
      updatedAt: new Date()
    };

    // Manejo del archivo PDF (si se envía)
    if (archivo) {
      const rutaBase = process.env.UPLOAD_BASE_PATH 
        ? path.join(process.env.UPLOAD_BASE_PATH, "correspondenciaFile") 
        : 'correspondenciaFile';
      
      const nombreArchivo = `${correspondencia.folio_sistema}.pdf`;
      const rutaFinal = path.join(rutaBase, nombreArchivo);

      if (!fs.existsSync(rutaBase)) {
        fs.mkdirSync(rutaBase, { recursive: true });
      }

      // Validar que el archivo tenga buffer o path
      if (archivo.buffer) {
        fs.writeFileSync(rutaFinal, archivo.buffer);
      } else if (archivo.path) {
        fs.renameSync(archivo.path, rutaFinal);
      } else {
        throw new Error("El archivo no tiene buffer ni ruta temporal.");
      }

      camposActualizar.ruta_correspondencia = nombreArchivo;
    }

    // Actualizar la correspondencia principal
    console.log("💾 Actualizando correspondencia principal...", camposActualizar);
    await promette.dt_correspondencia.update(camposActualizar, {
      where: { id_correspondencia }
    });
    console.log("✅ Correspondencia principal actualizada");

    // Actualizar destinatario en la tabla de estados según el caso
    if (es_cambio_destinatario && nuevo_destinatario_id) {
      console.log(`🔄 Actualizando destinatario de ${estadoActual.ruppet_id_info} a ${nuevo_destinatario_id}`);
      
      await promette.rl_correspondencia_usuario_estado.update(
        {
          ruppet_id_info: nuevo_destinatario_id
        },
        {
          where: { id_correspondencia_usuario: estadoActual.id_correspondencia_usuario }
        }
      );
      
      console.log(`✅ Destinatario actualizado en la tabla de estados`);
    } else if (ct_usuarios_in && !es_cambio_destinatario) {
      // Caso 1: Solo se recibe ct_usuarios_in, actualizar el destinatario con este ID
      console.log(`🔄 Actualizando destinatario con ct_usuarios_in: ${ct_usuarios_in}`);
      
      await promette.rl_correspondencia_usuario_estado.update(
        {
          ruppet_id_info: ct_usuarios_in
        },
        {
          where: { id_correspondencia_usuario: estadoActual.id_correspondencia_usuario }
        }
      );
      
      console.log(`✅ Destinatario actualizado con ct_usuarios_in: ${ct_usuarios_in}`);
    }

    console.log(`✅ Correspondencia ${id_correspondencia} editada correctamente`);

    // Preparar respuesta según el tipo de actualización
    let mensaje = "Correspondencia actualizada correctamente";
    let tipoActualizacion = "campos";
    
    if (es_cambio_destinatario && nuevo_destinatario_id) {
      mensaje = "Correspondencia actualizada correctamente. Destinatario cambiado.";
      tipoActualizacion = "destinatario";
    } else if (ct_usuarios_in && !es_cambio_destinatario) {
      mensaje = "Correspondencia actualizada correctamente. Destinatario actualizado con ct_usuarios_in.";
      tipoActualizacion = "destinatario_ct_usuarios_in";
    }

    res.status(200).json({ 
      success: true,
      message: mensaje,
      data: {
        id_correspondencia,
        tipo_actualizacion: tipoActualizacion,
        remitente: correspondencia.ct_usuarios_in, // Se mantiene el original
        destinatario_anterior: estadoActual.ruppet_id_info,
        destinatario_nuevo: nuevo_destinatario_id || (ct_usuarios_in && !es_cambio_destinatario ? ct_usuarios_in : estadoActual.ruppet_id_info),
        editor: correspondencia.ct_usuarios_in,
        campos_actualizados: Object.keys(camposActualizar).filter(key => key !== 'ct_usuarios_at' && key !== 'updatedAt')
      }
    });
  } catch (error) {
    console.error("❌ Error al editar correspondencia:", error);
    
    // Logging detallado del error
    if (error instanceof Error) {
      console.error("❌ Error message:", error.message);
      console.error("❌ Error stack:", error.stack);
    } else {
      console.error("❌ Error object:", JSON.stringify(error, null, 2));
    }
    
    // Logging de los datos recibidos para debugging
    console.error("❌ Datos recibidos:", {
      id_correspondencia: req.body.id_correspondencia,
      ct_usuarios_in: req.body.ct_usuarios_in,
      curp_destinatario: req.body.curp_destinatario,
      nombre_destinatario: req.body.nombre_destinatario,
      tiene_archivo: !!req.file
    });
    
    res.status(500).json({ 
      success: false, 
      message: "No se pudo editar la correspondencia. Por favor, intente nuevamente.",
      error: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
    });
  }
};

export const buscarPersonalOC = async (req: Request, res: Response) => {
  try {
    const rawTerm = (req.query.term as string) || '';
    const term = (rawTerm || '').trim();
    if (!term) {
      return res.status(200).json({ success: true, data: [] });
    }

    // Endpoint oficial (Centro de Cómputo): requiere POST con parámetro 'nombre'
    const baseUrl = 'https://computo.septlaxcala.gob.mx/AP/servicios/plantillaOC/obtenerDatosPersonalOC.php';

    // Usamos x-www-form-urlencoded para evitar dependencia de multipart; el servicio lo acepta
    const body = new URLSearchParams();
    body.append('nombre', term);
    body.append('usu', 'datosPersonalOC');
    body.append('pass', 'BVO846i6s0BsrW5aC18eP65');
    const { data } = await axios.post(baseUrl, body.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      timeout: 9000,
    });

    // Normalizar distintas posibles estructuras del servicio externo
    const resultados: any[] = Array.isArray(data)
      ? data
      : Array.isArray(data?.result)
        ? data.result
        : Array.isArray(data?.data)
          ? data.data
          : [];

    // Mapear a estructura utilizada por el front (nombreCompleto, area, id_usuario_puesto, etc.)
    const mappedBase = resultados.map((p: any) => {
      const informacion = p.informacion || p;
      const nombre = informacion?.nombre || p?.nombre || '';
      const ap1 = informacion?.apellido_paterno || p?.paterno || p?.apellido_paterno || '';
      const ap2 = informacion?.apellido_materno || p?.materno || p?.apellido_materno || '';
      const curp = informacion?.curp || p?.curp || p?.CURP || '';
      const puesto = p?.puesto || p?.nombre_puesto || '';
      const area = p?.area || p?.nombre_area || '';
      const id_usuario_puesto = p?.id_usuario_puesto || p?.id || undefined;
      const nombreCompletoApi = p?.nombreCompleto;
      const nombreCompletoCompuesto = `${`${nombre} ${ap1} ${ap2}`.trim()}${puesto ? ' - ' + puesto : ''}${area ? ' - ' + area : ''}`.trim();
      return {
        ...p,
        informacion: informacion,
        curp,
        id_usuario_puesto,
        puesto,
        area,
        nombre_area: area,
        // Preferir el nombreCompleto del API de Centro de Cómputo si viene; si no, construirlo
        nombreCompleto: nombreCompletoApi || nombreCompletoCompuesto,
      };
    });

    // Buscar también en RUPEET por nombre (sin hacer búsquedas individuales por CURP) 
    const token = req.headers.authorization?.split(' ')[1] || '';
    let resultadosRupeet: any[] = [];

    if (token && term.length >= 2) {
      try {
        const rupeetApiUrl = `${process.env.RUPEET_API}/users/?search=${encodeURIComponent(term)}`;
        const { data: rupeetData } = await axios.get(rupeetApiUrl, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          timeout: 5000,
        });
        
        if (rupeetData?.success && rupeetData?.usuarios) {
          resultadosRupeet = rupeetData.usuarios;
          console.log(`🔍 RUPEET: ${resultadosRupeet.length} usuarios encontrados para "${term}"`);
        }
      } catch (errorRupeet: any) {
        console.log(`⚠️ Error RUPEET:`, errorRupeet?.message || errorRupeet);
      }
    }

    // Mapear resultados de RUPEET a la estructura esperada
    const mappedRupeet = resultadosRupeet.map((u: any) => {
      const nombreCompleto = u.nombre_completo || 
        `${u.nombre || ''} ${u.apellido_paterno || ''} ${u.apellido_materno || ''}`.trim();
      
      return {
        informacion: {
          nombre: u.nombre,
          apellido_paterno: u.apellido_paterno,
          apellido_materno: u.apellido_materno,
          curp: u.curp,
        },
        curp: u.curp,
        nombreCompleto,
        puesto: '',
        area: '',
        nombre_area: '',
        source: 'rupeet',
      };
    });

    console.log(`📊 Resultados: Centro Cómputo=${mappedBase.length}, RUPEET=${mappedRupeet.length}`);

    // Devolver resultados SEPARADOS por fuente
    return res.status(200).json({ 
      success: true, 
      data: {
        centro_computo: mappedBase.slice(0, 50),
        rupeet: mappedRupeet.slice(0, 50),
        total: {
          centro_computo: mappedBase.length,
          rupeet: mappedRupeet.length
        }
      }
    });
  } catch (error) {
    console.error('Error al consultar servicio externo OC:', error);
    return res.status(500).json({ success: false, message: 'No se pudo consultar la búsqueda externa' });
  }
};


// -------------------------------------- Notificaciones de correspondencias -------------------------------

export const obtenerCorrespondenciaNotificacion = async (req: Request, res: Response) => {
  try {
    if (!promette) {
      return res.status(500).json({ message: "Error de conexión con la base de datos" });
    }

    const {
      id_usuario
    } = req.body;

    const correspondenciasNotificacion = await promette.rl_correspondencia_usuario_estado.findAll({
      order: [['id_correspondencia_usuario', 'DESC']],
      attributes: ["id_correspondencia_usuario","ct_usuarios_in"],
      where: { ct_correspondencia_estado: 1 },
      include: [
        {
          model: promette.ct_usuario,
          as: "ct_usuarios_in_ct_usuario",
          attributes: ["nombre_usuario", "curp"],
        },
        {
          model: promette.rl_usuario_puesto,
          as: "rl_usuario_puesto",
          attributes: ["ct_usuario_id"],
          where: {ct_usuario_id: id_usuario},
          include: [
            {
              model: promette.ct_usuario,
              as: "ct_usuario",
              attributes: ["nombre_usuario", "curp"],
            },
          ],
        },
        {
          model: promette.dt_correspondencia,
          as: "dt_correspondencium",
          attributes: ["fecha_correspondencia", "folio_correspondencia", "resumen_correspondencia"],
        },
      ],
    });

    if (!correspondenciasNotificacion.length) {
      return res.status(404).json({ msg: "No se encontraron correspondencias" });
    }

    // === Token: reenvía tal cual ===
    const authHeader = req.headers.authorization ?? "";
    const axiosConfig = {
      headers: {
        "Content-Type": "application/json",
        ...(authHeader ? { Authorization: authHeader } : {}),
      },
    };

    const rupeetApiUrl = `${process.env.RUPEET_API}/users/details`;

    const correspondenciaCurps = [
      ...new Set(
        correspondenciasNotificacion
          .map((r: any) => r.ct_usuarios_in_ct_usuario?.curp)
          .filter(Boolean)
      ),
    ];

    console.log("CURP:", correspondenciaCurps);
    if (authHeader) {
      const mask = (s: string) => (s.length <= 16 ? "****" : s.slice(0, 8) + "…****…" + s.slice(-8));
      console.log("Auth header (masked):", mask(authHeader));
    } else {
      console.warn("No llegó Authorization en la petición del cliente.");
    }

    const rupeetDataByCurp: Record<string, string | null> = {};
    if (correspondenciaCurps.length) {
      const results = await Promise.allSettled(
        correspondenciaCurps.map(async (curp) => {
          if (!authHeader) return { curp, fullName: null }; // sin token no llamamos RUPEET
          try {
            const resp = await axios.post(rupeetApiUrl, { curp }, axiosConfig);
            const datos = resp.data?.usuario?.informacion_rupeet?.datos_personales;
            const fullName = datos
              ? `${datos.nombre ?? ""} ${datos.apellido_paterno ?? ""} ${datos.apellido_materno ?? ""}`.trim() || null
              : null;
            return { curp, fullName };
          } catch (err: any) {
            if (err?.response) {
              console.error("RUPEET error:", err.response.status, JSON.stringify(err.response.data), "at", rupeetApiUrl);
            } else {
              console.error("RUPEET error:", err?.message ?? String(err));
            }
            return { curp, fullName: null };
          }
        })
      );

      results.forEach((r: any) => {
        if (r.status === "fulfilled") {
          rupeetDataByCurp[r.value.curp] = r.value.fullName;
        }
      });
    }

    const MS_PER_DAY = 86_400_000;

    function getYMDInTZ(date: Date, timeZone = 'America/Mexico_City') {
      const parts = new Intl.DateTimeFormat('es-MX', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts(date);
      const y = +parts.find(p => p.type === 'year')!.value;
      const m = +parts.find(p => p.type === 'month')!.value;
      const d = +parts.find(p => p.type === 'day')!.value;
      return { y, m, d };
    }

    function startOfDayInTZ(date: Date, timeZone = 'America/Mexico_City') {
      const { y, m, d } = getYMDInTZ(date, timeZone);
      // Usamos UTC para fijar medianoche “real” de ese día en esa zona
      return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
    }

    function humanizeDateEsMx(iso: string, timeZone = 'America/Mexico_City') {
      if (!iso) return null;
      const now = new Date();
      const target = new Date(iso);
      const sodNow = startOfDayInTZ(now, timeZone);
      const sodTarget = startOfDayInTZ(target, timeZone);
      const deltaDays = Math.round((sodNow.getTime() - sodTarget.getTime()) / MS_PER_DAY);

      if (deltaDays === 0) return 'Hoy';
      if (deltaDays === 1) return 'Ayer';
      if (deltaDays > 1) return `Hace ${deltaDays} días`;
      if (deltaDays === -1) return 'Mañana';
      return `En ${Math.abs(deltaDays)} días`;
    }

    // Toma la fuente correcta: o es un array, o viene en .data
    const fuente = Array.isArray(correspondenciasNotificacion)
      ? correspondenciasNotificacion
      : (correspondenciasNotificacion?.data ?? []);

    // Construye todas las notificaciones (uno por cada registro de 'fuente')
    let notificacion = fuente.map((r: any) => {
      const curp = r?.ct_usuarios_in_ct_usuario?.curp ?? null;
      const nombreUsuario = r?.ct_usuarios_in_ct_usuario?.nombre_usuario ?? null;
      const nombreCompleto = (curp && rupeetDataByCurp?.[curp]) || nombreUsuario || null;
      const fechaISO = r?.dt_correspondencium?.fecha_correspondencia ?? null;

      return {
        id_correspondencia_usuario: r?.id_correspondencia_usuario ?? null,
        ct_usuario_id: r?.rl_usuario_puesto?.ct_usuario_id ?? null,
        nombre_usuario: nombreUsuario,
        curp,
        nombre_completo: nombreCompleto,
        fecha_correspondencia: r?.dt_correspondencium?.fecha_correspondencia ?? null,
        fecha_relativa: fechaISO ? humanizeDateEsMx(fechaISO) : null,
        folio_correspondencia: r?.dt_correspondencium?.folio_correspondencia ?? null,
        resumen_correspondencia: r?.dt_correspondencium?.resumen_correspondencia ?? null,
      };
    });

    notificacion = notificacion.sort((a:any, b:any) => {
      const fa = new Date(a.fecha_correspondencia ?? 0).getTime();
      const fb = new Date(b.fecha_correspondencia ?? 0).getTime();
      return fb - fa; // ascendente
    });
    
    return res.status(200).json({
      success: true,
      // data: correspondenciasNotificacion,
      // rupeetDataByCurp,
      notificacion
    });
  } catch (error: any) {
    console.error("Error al obtener la información para las notificaciones de correspondencia:", error?.message ?? String(error));
    return res.status(500).json({
      success: false,
      message: "Error al obtener la información para las notificaciones de correspondencia.",
    });
  }
};
