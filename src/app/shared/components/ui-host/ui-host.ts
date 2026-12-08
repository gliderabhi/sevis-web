import { Component, inject } from '@angular/core';
import { UiService } from '../../services/ui.service';

@Component({
  selector: 'app-ui-host',
  templateUrl: './ui-host.html',
  styleUrl: './ui-host.css',
})
export class UiHostComponent {
  ui = inject(UiService);
}
