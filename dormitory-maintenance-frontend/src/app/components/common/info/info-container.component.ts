import { Component, input, output } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatIconButton } from '@angular/material/button';

@Component({
  imports: [MatIcon, MatIconButton],
  selector: 'app-info-container',
  styleUrl: 'info-container.component.scss',
  templateUrl: 'info-container.component.html',
})
export class InfoContainerComponent {
  close = output<void>();
}
