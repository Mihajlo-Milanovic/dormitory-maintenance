import { Component, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

@Component({
  imports: [MatIcon],
  selector: 'app-error-container',
  styleUrl: 'error-container.component.scss',
  templateUrl: 'error-container.component.html',
})
export class ErrorContainerComponent {
  message = input<string>('');
}
