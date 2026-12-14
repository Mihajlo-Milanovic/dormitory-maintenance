import { Component, input } from '@angular/core';
import { MatModules } from '@app/core/ui/material-modules';

@Component({
  imports: [MatModules],
  selector: 'app-loading-container',
  styleUrl: 'loading-container.component.scss',
  templateUrl: 'loading-container.component.html',
})
export class LoadingContainerComponent {
  spinnerDiameter = input<number>(24);
}
