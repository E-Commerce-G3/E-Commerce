import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Reveal } from '../../saif-reveal';

// Page 02 — About Us. Owner: P4 — Saif. Task: SAI-10 in tasks/saif.md.
// Static content from the project brief. The AI content is deferred.
@Component({
  selector: 'app-about',
  imports: [RouterLink, Reveal],
  templateUrl: './about.html',
  styleUrls: ['../../saif-ui.css', '../../saif-motion.css', './about.css'],
})
export class About {}
