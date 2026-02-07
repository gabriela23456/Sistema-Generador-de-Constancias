// Script para generar un archivo Excel de ejemplo con la nueva estructura
const XLSX = require('xlsx');

// Datos de la plantilla con la estructura exacta del formulario
const templateData = [
  // Encabezados con nombres descriptivos que coinciden con las etiquetas del formulario
  ['Nombre(s)', 'Apellido Paterno', 'Apellido Materno', 'CURP', 'Correo Electrónico', 'Nombre del Curso', 'Duración (horas)', 'Fecha de Inicio', 'Fecha de Fin'],
  // Ejemplos de datos
  ['JUAN', 'PÉREZ', 'GARCÍA', 'PERJ800101HDFRRL01', 'juan.perez@ejemplo.com', 'CURSO DE CAPACITACIÓN', '8', '2024-01-15', '2024-01-15'],
  ['MARÍA', 'LÓPEZ', 'HERNÁNDEZ', 'LOPM850215MDFRRL02', 'maria.lopez@ejemplo.com', 'TALLER DE DESARROLLO', '16', '2024-02-01', '2024-02-02'],
  // Fila vacía para que el usuario pueda agregar más datos
  ['', '', '', '', '', '', '', '', '']
];

const worksheet = XLSX.utils.aoa_to_sheet(templateData);

// Configurar ancho de columnas optimizado
const columnWidths = [
  { wch: 20 }, // Nombre(s)
  { wch: 18 }, // Apellido Paterno
  { wch: 18 }, // Apellido Materno
  { wch: 20 }, // CURP
  { wch: 30 }, // Correo Electrónico
  { wch: 35 }, // Nombre del Curso
  { wch: 15 }, // Duración (horas)
  { wch: 15 }, // Fecha de Inicio
  { wch: 15 }  // Fecha de Fin
];
worksheet['!cols'] = columnWidths;

// Aplicar formato a la primera fila (encabezados)
const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1:I1');
for (let col = range.s.c; col <= range.e.c; col++) {
  const cellAddress = XLSX.utils.encode_cell({ r: 0, c: col });
  if (!worksheet[cellAddress]) continue;
  
  worksheet[cellAddress].s = {
    font: { bold: true, color: { rgb: "FFFFFF" } },
    fill: { fgColor: { rgb: "366092" } },
    alignment: { horizontal: "center", vertical: "center" }
  };
}

const workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook, worksheet, 'Plantilla Constancias');

// Escribir el archivo
XLSX.writeFile(workbook, 'plantilla_constancias_ejemplo.xlsx');

console.log('Archivo Excel de ejemplo generado: plantilla_constancias_ejemplo.xlsx');
