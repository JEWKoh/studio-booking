import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-about-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>About</h1>
    <p>Kiln and Clay Studio is a fictional pottery studio. It was made up for a demo project that shows how a booking site can be built.</p>
    <p>There is no real studio behind it. For that reason this site gives no street address and no phone number, and nothing you book is real.</p>
    <p>The six classes, their texts and their drawings were written for this project. Times are shown in the studio zone, Singapore time.</p>
    <p><a routerLink="/classes">See the classes</a></p>`,
})
export class AboutPage {}
