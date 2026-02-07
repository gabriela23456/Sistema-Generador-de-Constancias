// Script para generar un archivo Excel de prueba con la estructura correcta
const XLSX = require('xlsx');

// Datos de prueba con la estructura exacta del formulario
const testData = [
  // Encabezados con nombres descriptivos que coinciden con las etiquetas del formulario
  ['Nombre(s)', 'Apellido Paterno', 'Apellido Materno', 'CURP', 'Correo Electrónico', 'Nombre del Curso', 'Duración (horas)', 'Fecha de Inicio', 'Fecha de Fin'],
  // Datos de prueba
  ['JUAN', 'PÉREZ', 'GARCÍA', 'PERJ800101HDFRRL01', 'juan.perez@ejemplo.com', 'CURSO DE CAPACITACIÓN', '8', '2024-01-15', '2024-01-15'],
  ['MARÍA', 'LÓPEZ', 'HERNÁNDEZ', 'LOPM850215MDFRRL02', 'maria.lopez@ejemplo.com', 'TALLER DE DESARROLLO', '16', '2024-02-01', '2024-02-02'],
  ['CARLOS', 'MARTÍNEZ', 'RODRÍGUEZ', 'MARC900315HDFRRL03', 'carlos.martinez@ejemplo.com', 'SEMINARIO DE LIDERAZGO', '24', '2024-03-10', '2024-03-12']
];

const worksheet = XLSX.utils.aoa_to_sheet(testData);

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
XLSX.writeFile(workbook, 'archivo_excel_prueba.xlsx');

console.log('✅ Archivo Excel de prueba generado: archivo_excel_prueba.xlsx');
console.log('\n📋 Estructura del archivo:');
testData[0].forEach((header, index) => {
  console.log(`${index + 1}. ${header}`);
});

console.log('\n📊 Datos de ejemplo incluidos:');
testData.slice(1).forEach((row, index) => {
  console.log(`Fila ${index + 1}: ${row.join(' | ')}`);
});

console.log('\n🔧 Instrucciones:');
console.log('1. Descarga este archivo Excel de prueba');
console.log('2. Intenta subirlo en el formulario de expedir constancia');
console.log('3. Verifica que se carguen los datos correctamente');
console.log('4. Si hay errores, revisa los logs del servidor para ver qué encabezados se están detectando');
