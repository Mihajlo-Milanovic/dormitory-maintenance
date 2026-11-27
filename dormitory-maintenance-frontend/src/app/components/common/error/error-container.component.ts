import { Component, input } from '@angular/core';

@Component({
  imports: [],
  selector: 'app-error-container',
  styleUrl: 'error-container.component.scss',
  templateUrl: 'error-container.component.html',
})
export class ErrorContainer {
  message = input<string>('');
}
