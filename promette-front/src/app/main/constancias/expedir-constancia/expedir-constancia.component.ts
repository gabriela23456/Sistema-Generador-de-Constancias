import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { CoreAlertService } from '../../../core/services/core.alert.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-expedir-constancia',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './expedir-constancia.component.html',
  styleUrls: ['./expedir-constancia.component.scss']
})
export class ExpedirConstanciaComponent implements OnInit {
  @ViewChild('imageInput') imageInputRef!: ElementRef<HTMLInputElement>;
  @ViewChild('excelInput') excelInputRef!: ElementRef<HTMLInputElement>;
  constanciaForm: FormGroup;
  uploadedFile: File | null = null;
  previewImage: string | null = null;
  previewGenerated: string | null = null;
  isGenerating = false;
  environment = environment;
  today: string = '';
  useDefaultLayout = true;

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private alertService: CoreAlertService
  ) {
    this.constanciaForm = this.fb.group({
      nombre: ['', [Validators.required, this.nameValidator]],
      apellidoPaterno: ['', [Validators.required, this.nameValidator]],
      apellidoMaterno: ['', [Validators.required, this.nameValidator]],
      curp: ['', [Validators.required, Validators.pattern(/^[A-Z]{4}[0-9]{6}[HM][A-Z]{5}[A-Z0-9]{2}$/)]],
      correo: ['', [Validators.required, Validators.email]],
      curso: ['', [Validators.required, this.courseValidator]],
      duracion: [null, [Validators.required, Validators.min(1)]],
      fechaInicio: ['', Validators.required],
      fechaFin: ['', Validators.required],
      orientacion: ['vertical', Validators.required],
      posicionX: [5, Validators.required],
      posicionY: [5, Validators.required]
    });
  }

  ngOnInit(): void {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    this.today = `${yyyy}-${mm}-${dd}`;
  }

  // Validador personalizado para campos de nombre (solo letras, espacios y acentos)
  nameValidator(control: any) {
    if (!control.value) return null;
    
    const nameRegex = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/;
    const isValid = nameRegex.test(control.value);
    
    return isValid ? null : { invalidName: true };
  }

  // Validador personalizado para curso (sin símbolos + o -)
  courseValidator(control: any) {
    if (!control.value) return null;
    
    const courseRegex = /^[^+\-]+$/;
    const isValid = courseRegex.test(control.value);
    
    return isValid ? null : { invalidCourse: true };
  }

  // Filtrar caracteres en tiempo real para campos de nombre
  onNameInput(event: any, fieldName: string): void {
    const input = event.target;
    const value = input.value;
    
    // Permitir solo letras, espacios y acentos
    const filteredValue = value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g, '');
    
    if (value !== filteredValue) {
      input.value = filteredValue;
      this.constanciaForm.get(fieldName)?.setValue(filteredValue);
    }
  }

  // Filtrar caracteres en tiempo real para campo de curso
  onCourseInput(event: any): void {
    const input = event.target;
    const value = input.value;
    
    // No permitir símbolos + o -
    const filteredValue = value.replace(/[+\-]/g, '');
    
    if (value !== filteredValue) {
      input.value = filteredValue;
      this.constanciaForm.get('curso')?.setValue(filteredValue);
    }
  }

  onFileSelected(event: Event): void {
    const target = event.target as HTMLInputElement;
    if (!target || !target.files || target.files.length === 0) return;
    const file = target.files[0];
    if (file) {
      if (file.type.startsWith('image/')) {
        this.uploadedFile = file;
        const reader = new FileReader();
        reader.onload = (e) => {
          this.previewImage = e.target?.result as string;
        };
        reader.readAsDataURL(file);
      } else {
        this.alertService.error('Por favor selecciona un archivo de imagen válido.');
      }
    }
  }

  onCurpInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = (input.value || '').toUpperCase();
    input.value = value;
    this.constanciaForm.get('curp')?.setValue(value, { emitEvent: false });
  }

  onUppercaseInput(controlName: 'nombre' | 'apellidoPaterno' | 'apellidoMaterno' | 'curso'): void {
    const control = this.constanciaForm.get(controlName);
    if (!control) return;
    const current = (control.value || '').toString().toUpperCase();
    if (current !== control.value) {
      control.setValue(current, { emitEvent: false });
    }
  }

  onDefaultLayoutToggle(): void {
    if (this.useDefaultLayout) {
      // Limpiar imagen si se activa el layout por defecto
      this.uploadedFile = null;
      this.previewImage = null;
      if (this.imageInputRef?.nativeElement) {
        this.imageInputRef.nativeElement.value = '';
      }
    }
  }

  removeImage(): void {
    this.uploadedFile = null;
    this.previewImage = null;
    if (this.imageInputRef?.nativeElement) {
      this.imageInputRef.nativeElement.value = '';
    }
  }

  clearExcelFile(): void {
    if (this.excelInputRef?.nativeElement) {
      this.excelInputRef.nativeElement.value = '';
    }
    // Reset flags relacionadas por seguridad
    this.isGenerating = false;
    // No alteramos datos del formulario para evitar perder trabajo manual
    this.alertService.info('Archivo Excel limpiado');
  }

  clearForm(): void {
    this.constanciaForm.reset({
      nombre: '',
      apellidoPaterno: '',
      apellidoMaterno: '',
      curp: '',
      correo: '',
      curso: '',
      duracion: null,
      fechaInicio: '',
      fechaFin: '',
      orientacion: 'vertical',
      posicionX: 5,
      posicionY: 5
    });
    this.useDefaultLayout = true;
    this.previewGenerated = null;
    this.removeImage();
    this.alertService.info('Formulario limpiado');
  }

  onExcelFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file && file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
      this.processExcelFile(file);
    } else {
      this.alertService.error('Por favor selecciona un archivo Excel válido (.xlsx o .xls).');
    }
  }

  processExcelFile(file: File): void {
    const formData = new FormData();
    formData.append('excel', file);
    
    this.http.post(`${environment.apiUrlPromette}/constancias/process-excel`, formData)
      .subscribe({
        next: (response: any) => {
          if (response.success && response.data.length > 0) {
            const participantCount = response.data.length;
            
            // Confirmación estilizada y consistente
            const message = `Se van a generar ${participantCount} constancias.`;
            this.alertService
              .confirm(message, 'Confirmar generación masiva')
              .then((result: any) => {
                if (result?.isConfirmed) {
                  this.generateBulkConstancias(file);
                } else {
                  // Cancelar: no cargar datos del Excel en el formulario ni proceder
                  this.alertService.info('Operación cancelada');
                }
              });
          }
        },
        error: (error) => {
          console.error('Error procesando archivo Excel:', error);
          this.alertService.error('Error al procesar el archivo Excel.');
        }
      });
  }

  // Generar constancias masivamente
  private generateBulkConstancias(file: File): void {
    this.isGenerating = true;
    
    const formData = new FormData();
    formData.append('excel', file);

    this.http.post(`${environment.apiUrlPromette}/constancias/generate-bulk`, formData)
      .subscribe({
        next: (response: any) => {
          if (response.success) {
            const { total, generadas, errores } = response.data;
            this.alertService.success(`Se generaron ${generadas} de ${total} constancias${errores > 0 ? ` (${errores} errores)` : ''}`);

            // Intentar descargar automáticamente cada constancia generada
            const list = (response.data.constancias || []) as Array<{ id: string; folio: string }>;
            list.forEach((c, idx) => {
              const url = `${environment.apiUrlPromette}/constancias/download/${encodeURIComponent(c.id)}`;
              this.http.get(url, { responseType: 'blob' }).subscribe({
                next: (blob) => {
                  const link = document.createElement('a');
                  const dl = window.URL.createObjectURL(blob);
                  link.href = dl;
                  link.download = `constancia_${(c.folio || 'documento')}.pdf`;
                  document.body.appendChild(link);
                  link.click();
                  link.remove();
                  window.URL.revokeObjectURL(dl);
                },
                error: () => {
                  // Silencioso por cada documento fallido; el usuario ya fue notificado del conteo
                }
              });
            });
          } else {
            this.alertService.error('Error al generar constancias masivamente');
          }
          this.isGenerating = false;
        },
        error: (error) => {
          console.error('Error generando constancias masivamente:', error);
          this.alertService.error('Error al generar constancias masivamente');
          this.isGenerating = false;
        }
      });
  }

  generateConstancia(): void {
    if (this.constanciaForm.valid) {
      this.isGenerating = true;
      
      const formData = new FormData();
      const value = this.constanciaForm.value;
      
      // Ajustar fechas para evitar problemas de zona horaria
      const fechaInicio = value.fechaInicio ? new Date(value.fechaInicio + 'T00:00:00') : null;
      const fechaFin = value.fechaFin ? new Date(value.fechaFin + 'T00:00:00') : null;
      
      const payload = {
        ...value,
        nombre: `${(value.nombre || '').toString().toUpperCase()} ${(value.apellidoPaterno || '').toString().toUpperCase()} ${(value.apellidoMaterno || '').toString().toUpperCase()}`.trim(),
        curso: (value.curso || '').toString().toUpperCase(),
        duracion: Number(value.duracion),
        fechaInicio: fechaInicio ? fechaInicio.toISOString().split('T')[0] : value.fechaInicio,
        fechaFin: fechaFin ? fechaFin.toISOString().split('T')[0] : value.fechaFin,
        // Si usa layout por defecto, enviar posiciones por defecto
        posicionX: this.useDefaultLayout ? 5 : value.posicionX,
        posicionY: this.useDefaultLayout ? 5 : value.posicionY
      };
      formData.append('data', JSON.stringify(payload));
      
      if (this.uploadedFile) {
        formData.append('image', this.uploadedFile);
      }

      this.http.post(`${environment.apiUrlPromette}/constancias/generate`, formData, {
        responseType: 'blob'
      }).subscribe({
        next: (response) => {
          const blob = new Blob([response], { type: 'application/pdf' });
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          const fileName = `${payload.nombre}`.replace(/\s+/g, '_');
          link.download = `constancia_${fileName}.pdf`;
          link.click();
          window.URL.revokeObjectURL(url);
          this.isGenerating = false;
        },
        error: (error) => {
          console.error('Error generando constancia:', error);
          this.alertService.error('Error al generar la constancia.');
          this.isGenerating = false;
        }
      });
    } else {
      this.alertService.warning('Por favor completa todos los campos requeridos.');
    }
  }

  previewConstancia(): void {
    if (this.constanciaForm.valid) {
      const formData = new FormData();
      const value = this.constanciaForm.value;
      
      // Ajustar fechas para evitar problemas de zona horaria
      const fechaInicio = value.fechaInicio ? new Date(value.fechaInicio + 'T00:00:00') : null;
      const fechaFin = value.fechaFin ? new Date(value.fechaFin + 'T00:00:00') : null;
      
      const payload = {
        ...value,
        nombre: `${(value.nombre || '').toString().toUpperCase()} ${(value.apellidoPaterno || '').toString().toUpperCase()} ${(value.apellidoMaterno || '').toString().toUpperCase()}`.trim(),
        curso: (value.curso || '').toString().toUpperCase(),
        duracion: Number(value.duracion),
        fechaInicio: fechaInicio ? fechaInicio.toISOString().split('T')[0] : value.fechaInicio,
        fechaFin: fechaFin ? fechaFin.toISOString().split('T')[0] : value.fechaFin,
        posicionX: this.useDefaultLayout ? 5 : value.posicionX,
        posicionY: this.useDefaultLayout ? 5 : value.posicionY
      };
      formData.append('data', JSON.stringify(payload));
      
      if (this.uploadedFile) {
        formData.append('image', this.uploadedFile);
      }

      this.http.post(`${environment.apiUrlPromette}/constancias/preview`, formData, {
        responseType: 'blob'
      }).subscribe({
        next: (response) => {
          const blob = new Blob([response], { type: 'image/png' });
          const reader = new FileReader();
          reader.onload = () => {
            this.previewGenerated = reader.result as string;
          };
          reader.readAsDataURL(blob);
        },
        error: (error) => {
          console.error('Error generando previsualización:', error);
          this.alertService.error('Error al generar la previsualización.');
        }
      });
    } else {
      this.alertService.warning('Por favor completa todos los campos requeridos.');
    }
  }

  downloadExcelTemplate(): void {
    this.http.get(`${environment.apiUrlPromette}/constancias/download-template`, {
      responseType: 'blob'
    }).subscribe({
      next: (response) => {
        const blob = new Blob([response], { 
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'plantilla_constancias.xlsx';
        link.click();
        window.URL.revokeObjectURL(url);
        this.alertService.success('Plantilla Excel descargada exitosamente.');
      },
      error: (error) => {
        console.error('Error descargando plantilla Excel:', error);
        this.alertService.error('Error al descargar la plantilla Excel.');
      }
    });
  }
}

