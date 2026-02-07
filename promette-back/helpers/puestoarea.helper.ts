import { Op } from "sequelize";
import axios from "axios";
import { getModels } from "../models/modelsPromette";

export class PuestoAreaHelper {
  private static cache = new Map<string, any>();
  private static promette: any;

  static async inicializarModelos() {
    if (!this.promette) {
      this.promette = await getModels(process.env.DBNAMES || "");
    }
  }

  static async obtenerInformacionCURPs(token: string) {
    try {
      await this.inicializarModelos();

      const usuariosPuesto = await this.promette.rl_usuario_puesto.findAll({
        where: { estado: 1 },
        include: [
          {
            model: this.promette.ct_usuario,
            as: "ct_usuario",
            attributes: ["id_usuario", "curp"],
            where: { curp: { [Op.not]: null } },
          },
          {
            model: this.promette.ct_puesto,
            as: "ct_puesto",
            attributes: ["id_puesto", "nombre_puesto", "ct_area_id"],
          },
        ],
      });

      if (usuariosPuesto.length === 0) {
        throw new Error("No se encontraron usuarios activos con CURP");
      }

      const curpsUnicos = new Map<string, Array<{
        id_usuario_puesto: number;
        puesto: string;
        area_id: number;
      }>>();

      usuariosPuesto.forEach((up: any) => {
        if (up.ct_usuario?.curp && up.ct_puesto) {
          const curp = up.ct_usuario.curp;
          const datos = {
            id_usuario_puesto: up.id_usuario_puesto,
            puesto: up.ct_puesto.nombre_puesto,
            area_id: up.ct_puesto.ct_area_id,
          };

          if (curpsUnicos.has(curp)) {
            curpsUnicos.get(curp)?.push(datos);
          } else {
            curpsUnicos.set(curp, [datos]);
          }
        }
      });

      const rupeetApiUrl = `${process.env.RUPEET_API}/users/details`;
      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      };

      const infraestructuraApiUrl = `${process.env.INFRAESTRUCTURA_API}/area`;
      const infraestructuraResponse = await axios.get(infraestructuraApiUrl, config);
      const areasExternas = infraestructuraResponse.data;
      const areaMap = new Map(areasExternas.map((area: any) => [area.id_area, area.nombre]));

      const resultados = await Promise.all(
        Array.from(curpsUnicos.entries()).map(async ([curp, puestosYAreas]) => {
          if (this.cache.has(curp)) {
            return this.cache.get(curp);
          }

          try {
            const response = await axios.post(rupeetApiUrl, { curp }, config);
            const informacion = response.data?.usuario?.informacion_rupeet?.datos_personales || null;
            
            // Solo tomar el primer puesto por CURP
            const primerPuesto = puestosYAreas[0];
            const resultado = {
              curp,
              informacion,
              puestosYAreas: [{
                id_usuario_puesto: primerPuesto.id_usuario_puesto,
                puesto: primerPuesto.puesto,
                area: areaMap.get(primerPuesto.area_id) || 'Área no encontrada',
              }],
              success: true,
            };

            this.cache.set(curp, resultado);
            return resultado;
          } catch (error) {
            console.error(`Error al consultar RUPEET para CURP ${curp}:`, error);
            
            // Solo tomar el primer puesto por CURP
            const primerPuesto = puestosYAreas[0];
            return {
              curp,
              informacion: null,
              puestosYAreas: [{
                id_usuario_puesto: primerPuesto.id_usuario_puesto,
                puesto: primerPuesto.puesto,
                area: areaMap.get(primerPuesto.area_id) || 'Área no encontrada',
              }],
              success: false,
            };
          }
        })
      );

      const todasExitosas = resultados.every(resultado => resultado.success);

      return {
        msg: "Información de RUPEET, puestos, áreas e id_usuario_puesto obtenida correctamente",
        todasExitosas,
        resultados,
      };
    } catch (error) {
      console.error("Error al obtener información de CURPs:", error);
      throw new Error("Error al procesar la solicitud");
    }
  }

  static async obtenerNombrePorUsuarioPuesto(rl_usuario_puesto_id: number, token: string) {
    try {
      await this.inicializarModelos();

      const usuarioPuesto = await this.promette.rl_usuario_puesto.findOne({
        where: { id_usuario_puesto: rl_usuario_puesto_id },
        include: [
          {
            model: this.promette.ct_usuario,
            as: "ct_usuario",
            attributes: ["id_usuario", "curp"],
          },
          {
            model: this.promette.ct_puesto,
            as: "ct_puesto",
            attributes: ["id_puesto", "nombre_puesto", "ct_area_id"],
          },
        ],
      });

      if (!usuarioPuesto) {
        return {
          success: false,
          nombre: "Usuario puesto no encontrado",
          area: "N/A",
          puesto: "N/A",
          error: "Usuario puesto no encontrado"
        };
      }

      const curp = usuarioPuesto.ct_usuario?.curp;
      if (!curp) {
        return {
          success: false,
          nombre: "CURP no disponible",
          area: "N/A",
          puesto: "N/A",
          error: "El usuario no tiene CURP registrado"
        };
      }

      const resultado = await this.obtenerInformacionPorCurp(curp, token);
      
      if (resultado.success && resultado.informacion) {
        const info = resultado.informacion;
        const nombreCompleto = `${info.nombre} ${info.apellido_paterno} ${info.apellido_materno}`;
        
        const areaId = usuarioPuesto.ct_puesto?.ct_area_id;
        let area: string = "Área no encontrada";
        
        if (areaId) {
          try {
            const infraestructuraApiUrl = `${process.env.INFRAESTRUCTURA_API}/area`;
            const infraestructuraResponse = await axios.get(infraestructuraApiUrl);
            const areasExternas = infraestructuraResponse.data;
            const areaEncontrada = areasExternas.find((area: any) => area.id_area === areaId);
            area = areaEncontrada?.nombre || "Área no encontrada";
          } catch (error) {
            console.error('Error al obtener área:', error);
            area = "Error al obtener área";
          }
        }
        
        return {
          success: true,
          nombre: nombreCompleto,
          curp: curp,
          area: area,
          puesto: usuarioPuesto.ct_puesto?.nombre_puesto || "Puesto no encontrado",
          informacion: resultado.informacion
        };
      } else {
        return {
          success: false,
          nombre: "No registrado en RUPEET",
          curp: curp,
          area: "N/A",
          puesto: "N/A",
          error: "No se pudo obtener información de RUPEET"
        };
      }

    } catch (error) {
      console.error('Error en obtenerNombrePorUsuarioPuesto:', error);
      return {
        success: false,
        nombre: "Error al obtener información",
        area: "N/A",
        puesto: "N/A",
        error: error instanceof Error ? error.message : "Error desconocido"
      };
    }
  }

  static async obtenerInformacionPorCurp(curp: string, token: string) {
    try {
      if (this.cache.has(curp)) {
        return this.cache.get(curp);
      }

      const rupeetApiUrl = `${process.env.RUPEET_API}/users/details`;
      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      };

      const response = await axios.post(rupeetApiUrl, { curp }, config);
      const informacion = response.data?.usuario?.informacion_rupeet?.datos_personales || null;
      const idRupeet = response.data?.usuario?.id || null; // Obtener ID de RUPEET
      
      const resultado = {
        success: true,
        informacion,
        id_rupeet: idRupeet, // Agregar ID de RUPEET
        curp
      };

      this.cache.set(curp, resultado);
      
      return resultado;
    } catch (error) {
      console.error(`Error al consultar RUPEET para CURP ${curp}:`, error);
      return {
        success: false,
        informacion: null,
        id_rupeet: null, // ID de RUPEET en caso de error
        curp,
        error: error instanceof Error ? error.message : "Error desconocido"
      };
    }
  }

  static async obtenerIdRupeetPorCurp(curp: string, token: string): Promise<number | null> {
    try {
      const resultado = await this.obtenerInformacionPorCurp(curp, token);
      return resultado.success && resultado.id_rupeet ? resultado.id_rupeet : null;
    } catch (error) {
      console.error(`Error al obtener ID de RUPEET para CURP ${curp}:`, error);
      return null;
    }
  }

  static async obtenerIdUsuarioRupeetPorCurp(
    curp: string, 
    token: string, 
    // Nuevos parámetros opcionales para búsqueda secuencial
    nombre?: string, 
    apellidoPaterno?: string, 
    apellidoMaterno?: string, 
    rfc?: string,
    // Parámetro para actualización automática
    autoUpdate?: boolean
  ): Promise<number | null> {
    try {
      const curpLimpio = curp.trim().toUpperCase();
      console.log(`🔍 [PuestoAreaHelper] Búsqueda secuencial iniciada:`, {
        curp: curpLimpio.substring(0, 4) + '...',
        nombre,
        apellidoPaterno,
        apellidoMaterno,
        rfc: rfc?.substring(0, 4) + '...'
      });
      
      // Validación de CURP: advertir si no tiene 18 caracteres pero continuar con la búsqueda
      if (curpLimpio.length !== 18) {
        console.warn(`⚠️ CURP con longitud inusual (${curpLimpio.length} caracteres): ${curpLimpio} - Continuando búsqueda...`);
      }

      if (curpLimpio === 'ZZZZZZZZZZZZZZZZZZ') {
        console.warn(`⚠️ CURP placeholder detectado: ${curpLimpio}`);
        return null;
      }
      
      // Si el CURP es muy corto (menos de 10 caracteres), no intentar búsqueda por CURP
      const curpMuyCorto = curpLimpio.length < 10;

      // Crear clave de caché que incluya todos los datos (excluir si autoUpdate está habilitado)
      const cacheKey = `${curpLimpio}-${nombre || ''}-${apellidoPaterno || ''}-${apellidoMaterno || ''}-${rfc || ''}`;
      
      // No usar caché si autoUpdate está habilitado para asegurar datos frescos
      if (!autoUpdate && this.cache.has(cacheKey)) {
        const cached = this.cache.get(cacheKey);
        console.log(`💾 Usuario encontrado en caché: ${cacheKey} → ${cached?.id_usuario}`);
        return cached?.id_usuario || null;
      }

      const rupeetApiUrl = `${process.env.RUPEET_API}/users/getRupeetInfoByCurp`;
      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      };

      // BÚSQUEDA SECUENCIAL AUTOMÁTICA: CURP → RFC → NOMBRE COMPLETO
      // NO enviamos tipo_busqueda para que RUPEET haga búsqueda secuencial automática
      
      console.log(`🔍 Iniciando búsqueda secuencial automática en RUPEET`);
      
      const responseBusqueda = await axios.post(rupeetApiUrl, { 
        curp: curpLimpio,
        rfc: rfc || undefined,
        nombre: nombre || undefined,
        apellido_paterno: apellidoPaterno || undefined,
        apellido_materno: apellidoMaterno || undefined,
        // NO incluir tipo_busqueda para activar búsqueda secuencial en RUPEET
        auto_update: autoUpdate || false
      }, config);
      
      // Verificar si la respuesta fue exitosa
      if (responseBusqueda.data?.success && responseBusqueda.data?.usuario) {
        const idRupeet = responseBusqueda.data.usuario.id_rupeet || responseBusqueda.data.usuario.id_usuario;
        const criterioUsado = responseBusqueda.data.criterio_busqueda || 'desconocido';
        
        console.log(`✅ BÚSQUEDA EXITOSA: Usuario encontrado por ${criterioUsado}: ${idRupeet}`);
        console.log(`📋 Usuario: ${responseBusqueda.data.usuario.nombre} ${responseBusqueda.data.usuario.apellido_paterno} ${responseBusqueda.data.usuario.apellido_materno}`);
        
        // Guardar en caché solo si no se actualizó
        if (!autoUpdate) {
          this.cache.set(cacheKey, {
            id_usuario: idRupeet,
            curp: responseBusqueda.data.usuario.curp || curpLimpio,
            nombre: responseBusqueda.data.usuario.nombre,
            apellido_paterno: responseBusqueda.data.usuario.apellido_paterno,
            apellido_materno: responseBusqueda.data.usuario.apellido_materno,
            rfc: responseBusqueda.data.usuario.rfc,
            criterio_busqueda: criterioUsado,
            timestamp: Date.now()
          });
        }

        // Log de actualización si se realizó
        if (autoUpdate && responseBusqueda.data?.actualizacion?.realizada) {
          console.log(`🔄 Usuario actualizado automáticamente. Campos: ${responseBusqueda.data.actualizacion.campos_actualizados.join(', ')}`);
        }
        
        return idRupeet;
      } else {
        console.log(`❌ BÚSQUEDA COMPLETADA: Usuario no encontrado con ningún criterio (CURP, RFC, nombre completo)`);
        console.log(`📋 Criterios enviados:`, {
          curp: !!curpLimpio,
          rfc: !!rfc,
          nombre_completo: !!(nombre && apellidoPaterno && apellidoMaterno)
        });
        return null;
      }
      
    } catch (error: any) {
      console.error('❌ Error en búsqueda secuencial automática:', error);
      
      // Distinguir entre error de conexión y usuario no encontrado
      if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT' || error.code === 'ENOTFOUND') {
        console.warn(`⚠️ ERROR DE CONEXIÓN con RUPEET. No se puede conectar al servidor.`);
      } else if (error.response?.status === 404) {
        console.log(`ℹ️ Usuario no encontrado en RUPEET (se creará automáticamente)`);
      } else if (error.response) {
        console.warn(`⚠️ RUPEET respondió con error ${error.response.status}:`, error.response.data);
      } else {
        console.warn(`⚠️ Error al consultar RUPEET: ${error.message}`);
      }
      return null;
    }
  }

  static async obtenerNombrePorCurp(curp: string, token: string) {
    try {
      await this.inicializarModelos();

      // Buscar el usuario por CURP en rl_usuario_puesto
      const usuarioPuesto = await this.promette.rl_usuario_puesto.findOne({
        where: { estado: 1 },
        include: [
          {
            model: this.promette.ct_usuario,
            as: "ct_usuario",
            where: { curp: curp },
            attributes: ["id_usuario", "curp"],
          },
          {
            model: this.promette.ct_puesto,
            as: "ct_puesto",
            attributes: ["id_puesto", "nombre_puesto", "ct_area_id"],
          },
        ],
      });

      if (!usuarioPuesto) {
        return {
          success: false,
          nombre: "Usuario no encontrado",
          area: "N/A",
          puesto: "N/A",
          error: "Usuario no encontrado con ese CURP"
        };
      }

      // Obtener información de RUPEET
      const resultado = await this.obtenerInformacionPorCurp(curp, token);
      
      if (resultado.success && resultado.informacion) {
        const info = resultado.informacion;
        const nombreCompleto = `${info.nombre} ${info.apellido_paterno} ${info.apellido_materno}`;
        
        // Obtener área
        const areaId = usuarioPuesto.ct_puesto?.ct_area_id;
        let area: string = "Área no encontrada";
        
        if (areaId) {
          try {
            const infraestructuraApiUrl = `${process.env.INFRAESTRUCTURA_API}/area`;
            const config = {
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
            };
            const infraestructuraResponse = await axios.get(infraestructuraApiUrl, config);
            const areasExternas = infraestructuraResponse.data;
            const areaEncontrada = areasExternas.find((area: any) => area.id_area === areaId);
            area = areaEncontrada?.nombre || "Área no encontrada";
          } catch (error) {
            console.error('Error al obtener área:', error);
            area = "Error al obtener área";
          }
        }
        
        return {
          success: true,
          nombre: nombreCompleto,
          curp: curp,
          area: area,
          puesto: usuarioPuesto.ct_puesto?.nombre_puesto || "Puesto no encontrado",
          informacion: resultado.informacion
        };
      } else {
        return {
          success: false,
          nombre: "No registrado en RUPEET",
          curp: curp,
          area: "N/A",
          puesto: "N/A",
          error: "No se pudo obtener información de RUPEET"
        };
      }

    } catch (error) {
      console.error('Error en obtenerNombrePorCurp:', error);
      return {
        success: false,
        nombre: "Error al obtener información",
        area: "N/A",
        puesto: "N/A",
        error: error instanceof Error ? error.message : "Error desconocido"
      };
    }
  }

  /**
   * Obtener información de PROMETTE desde ID de RUPEET
   * Proceso inverso: ID de RUPEET -> CURP -> información de PROMETTE
   */
  static async getUserInfoFromRupeetId(rupeetId: number, token: string) {
    try {
      await this.inicializarModelos();

      // PASO 1: Obtener información desde RUPEET usando el ID de RUPEET
      const rupeetApiUrl = `${process.env.RUPEET_API}/users/getRupeetInfoByCurp`;
      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      };

      // Usar el endpoint modificado que acepta id_rupeet
      const rupeetResponse = await axios.post(rupeetApiUrl, { id_rupeet: rupeetId }, config);
      
      if (rupeetResponse.data && rupeetResponse.data.success && rupeetResponse.data.usuario) {
        const usuario = rupeetResponse.data.usuario;
        const nombreCompleto = `${usuario.nombre} ${usuario.apellido_paterno || ''} ${usuario.apellido_materno || ''}`.trim();
        
        // PASO 2: Buscar en PROMETTE por CURP para obtener el ID local
        let id_usuario_promette = null;
        let nombre_usuario_promette = null;
        
        if (usuario.curp) {
          const usuarioPromette = await this.promette.ct_usuario.findOne({
            where: { curp: usuario.curp.trim().toUpperCase() },
            attributes: ['id_usuario', 'nombre_usuario']
          });
          
          if (usuarioPromette) {
            id_usuario_promette = usuarioPromette.id_usuario;
            nombre_usuario_promette = usuarioPromette.nombre_usuario;
          }
        }
        
        return {
          success: true,
          nombre: nombreCompleto,
          curp: usuario.curp,
          id_rupeet: rupeetId,
          id_usuario_promette: id_usuario_promette,
          nombre_usuario_promette: nombre_usuario_promette,
          source: 'rupeet_to_promette'
        };
      } else {
        return {
          success: false,
          nombre: "Usuario no encontrado",
          error: "No se encontró información en RUPEET"
        };
      }

    } catch (error: any) {
      console.error(`Error al obtener información desde ID de RUPEET ${rupeetId}:`, error);
      return {
        success: false,
        nombre: "Error al obtener información",
        error: error instanceof Error ? error.message : "Error desconocido"
      };
    }
  }

  static async getUserFullNameByIdUsuario(id_usuario: number, token: string) {
    try {
      await this.inicializarModelos();

      // ESTRATEGIA 1: Buscar directamente en RUPEET por ID (para IDs de RUPEET)
      try {
        const rupeetApiUrl = `${process.env.RUPEET_API}/users/details`;
        const config = {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        };

        // Intentar buscar por ID directamente en RUPEET
        // CORRECCIÓN: Usar el campo correcto para la búsqueda por ID en RUPEET
        const response = await axios.post(rupeetApiUrl, { id_rupeet: id_usuario }, config);
        const informacion = response.data?.usuario?.informacion_rupeet?.datos_personales || null;

        if (informacion) {
          const nombreCompleto = `${informacion.nombre || ''} ${informacion.apellido_paterno || ''} ${informacion.apellido_materno || ''}`.trim();
          
          return {
            success: true,
            nombre: nombreCompleto || "Nombre no disponible",
            curp: informacion.curp || null,
            informacion: informacion
          };
        }
      } catch (errorRupeet) {
        console.log(`⚠️ No se pudo obtener por ID directo de RUPEET ${id_usuario}, intentando por CURP...`);
      }

      // ESTRATEGIA 2: Buscar en tabla local y luego en RUPEET por CURP
      const usuario = await this.promette.ct_usuario.findOne({
        where: { id_usuario: id_usuario },
        attributes: ["id_usuario", "curp", "nombre_usuario", "email"]
      });

      if (!usuario) {
        return {
          success: false,
          nombre: "Usuario no encontrado",
          error: "Usuario no encontrado en la base de datos"
        };
      }

      const curp = usuario.curp;
      if (!curp) {
        return {
          success: false,
          nombre: "CURP no disponible",
          error: "El usuario no tiene CURP asociada"
        };
      }

      // Consultar RUPEET para obtener información completa por CURP
      const rupeetApiUrl = `${process.env.RUPEET_API}/users/details`;
      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      };

      const response = await axios.post(rupeetApiUrl, { curp }, config);
      const informacion = response.data?.usuario?.informacion_rupeet?.datos_personales || null;

      if (informacion) {
        const nombreCompleto = `${informacion.nombre || ''} ${informacion.apellido_paterno || ''} ${informacion.apellido_materno || ''}`.trim();
        
        return {
          success: true,
          nombre: nombreCompleto || "Nombre no disponible",
          curp: curp,
          informacion: informacion
        };
      } else {
        return {
          success: false,
          nombre: "No registrado en RUPEET",
          curp: curp,
          error: "No se pudo obtener información de RUPEET"
        };
      }

    } catch (error) {
      console.error('Error en getUserFullNameByIdUsuario:', error);
      return {
        success: false,
        nombre: "Error al obtener información",
        error: error instanceof Error ? error.message : "Error desconocido"
      };
    }
  }
}