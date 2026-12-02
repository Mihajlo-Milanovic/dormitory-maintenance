import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatRegistries } from './core/ui/material-modules';
import { NavbarComponent } from '@components/navbar/navbar.component';
import { Store } from '@ngrx/store';
import { selectIsAuthenticated } from '@store/auth/auth.selectors';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, NavbarComponent, RouterOutlet],
  styleUrl: 'app.scss',
  templateUrl: 'app.html',
})
export class App implements OnInit {
  private readonly store = inject(Store);
  private iconRegistry = inject(MatRegistries.MatIconRegistry);

  protected readonly isAuthenticated$ = this.store.select(selectIsAuthenticated);

  ngOnInit(): void {
    this.iconRegistry.setDefaultFontSetClass('material-symbols-outlined');
  }
}
