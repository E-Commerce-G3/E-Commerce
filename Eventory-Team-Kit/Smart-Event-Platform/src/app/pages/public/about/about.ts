import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

// Page 02 — About Us. Owner: P4 — Saif. Task: SAI-10 in tasks/saif.md.
// Static content from the project brief. The AI content is deferred.
@Component({
  selector: 'app-about',
  imports: [RouterLink],
  templateUrl: './about.html',
  styleUrls: ['../../saif-ui.css', './about.css'],
})
export class About {}
