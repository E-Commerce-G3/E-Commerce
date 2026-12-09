import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Logo } from '../../shared/logo/logo';
import { UiPhoto } from '../../shared/ui';

@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, RouterLink, Logo, UiPhoto],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.css',
})
export class AuthLayout {}
