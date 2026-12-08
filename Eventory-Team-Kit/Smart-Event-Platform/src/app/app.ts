import { Component, inject, isDevMode } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { DevPageDirectory } from './layouts/dev-page-directory/dev-page-directory';

@Component({
  imports: [RouterOutlet, DevPageDirectory],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly router = inject(Router);
  private readonly development = isDevMode();

  protected readonly showDevelopmentDirectory = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() =>
        this.development &&
        this.router.routerState.snapshot.root.firstChild?.data['hideDevelopmentDirectory'] !== true,
      ),
    ),
    { initialValue: false },
  );
}
