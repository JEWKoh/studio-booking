import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Kiln and Clay Studio</h1>
    <p class="lead">Pottery classes for beginners and for people who already throw: wheel, hand-building, glazing and a class for small hands.</p>
    <p>Book a place in a class in three steps. No payment is taken when you book.</p>
    <p><a class="btn btn-primary" routerLink="/classes">Browse classes</a></p>
    <h2>How booking works</h2>
    <ol>
      <li>Pick a class and a time.</li>
      <li>Enter your name and e-mail.</li>
      <li>Review everything, then confirm.</li>
    </ol>`,
})
export class HomePage {}
