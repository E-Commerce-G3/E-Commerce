import { ViewportScroller } from '@angular/common';
import { Component, inject, isDevMode } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet, Scroll } from '@angular/router';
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

  constructor() {
    const scroller = inject(ViewportScroller);
    let lastPath = '';
    this.router.events
      .pipe(filter((event): event is Scroll => event instanceof Scroll), takeUntilDestroyed())
      .subscribe((event) => {
        const path = this.router.url.split(/[?#]/)[0];
        if (event.position) scroller.scrollToPosition(event.position);
        else if (event.anchor) scroller.scrollToAnchor(event.anchor);
        else if (path !== lastPath) scroller.scrollToPosition([0, 0]);
        lastPath = path;
      });
  }
}
