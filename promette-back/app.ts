import dotenv from "dotenv";
import express from "express";
import retry from "async-retry";
import Server from "./config/server";
import { checkConnection, closeAllConnections, sequelize } from "./config/database";
import config from "./config";
import desgloseConceptoRoutes from './routes/excelRoutes/desgloseConcepto.routes';

// Configurar variables de entorno
dotenv.config();

const app = express();

const server = new Server();
//server.listen();

//* Sincroniza la base de datos y arranca el servidor
retry(
  async () => {
    console.log("Intentando conectar con la base de datos...");
    const connected = await checkConnection();
    if (!connected) {
      throw new Error("No se pudo conectar a la base de datos");
    }
  },
  {
    retries: 3,
    minTimeout: 2000,
  }
)
  .then(async () => {
    console.log("✅ Conexión a la base de datos establecida");
    if (!config.db.name) {
      console.warn("⚠️ DB_NAME no está configurado. Omitiendo sequelize.sync().");
    } else {
      await sequelize.sync();
      console.log("✅ Sincronización completada");
    }

    await server.listen();
    /*config.port, () => {
      console.log(
        `🚀 Servidor corriendo en el puerto ${config.port} (${config.nodeEnv})`
      );
    });*/

    //! Manejo de cierre gracioso
    /*
    process.on("SIGTERM", async () => {
      console.log("Recibida señal SIGTERM. Cerrando servidor...");
      server.app.close(async () => {
        await closeAllConnections();
        process.exit(0);
      });
    });*/

    //! Verificación periódica de la conexión
    setInterval(async () => {
      const isConnected = await checkConnection();
      if (!isConnected) {
        console.log("⚠️ Conexión perdida, intentando reconectar...");
        await checkConnection();
      }
    }, 30000); // Verificar cada 30 segundos

    app.use('/app/promette/api/excel', desgloseConceptoRoutes);
  })
  .catch((err: any) => {
    console.error(
      "❌ No se pudo conectar a la base de datos después de varios intentos:",
      err
    );
    console.error("❌ Detalles del error:", {
      message: err.message,
      code: err.code,
      errno: err.errno,
      sqlState: err.sqlState,
      sqlMessage: err.sqlMessage
    });
    console.error("❌ Variables de entorno requeridas:");
    console.error("   - DB_NAME o DBNAMES");
    console.error("   - DB_USER");
    console.error("   - DB_PASSWORD");
    console.error("   - DB_HOST");
    console.error("   - JWT_SECRET");
    console.error("   - ALLOWED_ORIGINS");
    process.exit(1);
  });

export default app;
