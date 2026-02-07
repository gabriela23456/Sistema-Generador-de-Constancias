// Script de prueba para verificar la estructura del Excel generado
const XLSX = require('xlsx');

// Simular la generación de la plantilla
function generateTestTemplate() {
  // Orden exacto del formulario: nombre, apellidoPaterno, apellidoMaterno, curp, correo, curso, duracion, fechaInicio, fechaFin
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

  return workbook;
}

// Función para validar la estructura
function validateStructure(headers) {
  const expectedOrder = [
    'Nombre(s)', 'Apellido Paterno', 'Apellido Materno', 'CURP', 
    'Correo Electrónico', 'Nombre del Curso', 'Duración (horas)', 
    'Fecha de Inicio', 'Fecha de Fin'
  ];
  
  console.log('Estructura esperada:', expectedOrder);
  console.log('Estructura actual:', headers);
  
  const isValid = JSON.stringify(headers) === JSON.stringify(expectedOrder);
  console.log('¿Estructura válida?', isValid);
  
  return isValid;
}

// Generar y probar la plantilla
const workbook = generateTestTemplate();
const worksheet = workbook.Sheets['Plantilla Constancias'];
const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

// Obtener los encabezados (primera fila)
const headers = jsonData[0];

// Validar la estructura
const isValid = validateStructure(headers);

if (isValid) {
  console.log('✅ La estructura del Excel es correcta y coincide con el formulario');
  XLSX.writeFile(workbook, 'plantilla_constancias_validada.xlsx');
  console.log('Archivo generado: plantilla_constancias_validada.xlsx');
} else {
  console.log('❌ La estructura del Excel no coincide con el formulario');
}

// Mostrar información detallada
console.log('\n=== INFORMACIÓN DETALLADA ===');
console.log('Orden del formulario:');
console.log('1. nombre');
console.log('2. apellidoPaterno');
console.log('3. apellidoMaterno');
console.log('4. curp');
console.log('5. correo');
console.log('6. curso');
console.log('7. duracion');
console.log('8. fechaInicio');
console.log('9. fechaFin');

console.log('\nOrden del Excel:');
headers.forEach((header, index) => {
  console.log(`${index + 1}. ${header}`);
});
