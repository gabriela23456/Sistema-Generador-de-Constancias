import { Component, Input } from '@angular/core';

@Component({
  selector: 'search-folio-modal',
  templateUrl: './search-folio-modal.component.html',
  styleUrls: ['./search-folio-modal.component.scss'],
})
export class SearchFolioModalComponent {
  @Input() data: any[] = [
    {
      folio: '12345',
      fecha: '2025-09-11',
      estado: 'Pendiente',
      prioridad: 'Alta',
    },
    {
      folio: '67890',
      fecha: '2025-09-10',
      estado: 'Completada',
      prioridad: 'Media',
    },
  ];

  closeModal() {
    // Implementar lógica para cerrar el modal
  }
}
