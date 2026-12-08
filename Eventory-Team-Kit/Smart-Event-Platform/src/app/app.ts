import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DevPageDirectory } from './layouts/dev-page-directory/dev-page-directory';

@Component({
  imports: [RouterOutlet, DevPageDirectory],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {}
