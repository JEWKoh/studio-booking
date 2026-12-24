import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-about-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>About</h1>
    <p>Kiln and Clay Studio teaches pottery in six classes: wheel, hand-building, glazing, mugs, vases and one for small hands.</p>
    <p>To reach the studio, write to hello&#64;example.com.</p>
    <p>Times are shown in the studio zone, Singapore time.</p>
    <p><a routerLink="/classes">See the classes</a></p>`,
})
export class AboutPage {}
