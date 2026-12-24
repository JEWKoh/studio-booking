import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ClassDetail } from '../../core/api/generated';
import { capitalise, formatSession, priceText } from '../../core/format';
import { count } from '../../core/plural';
import { NotFoundPage } from '../../pages/pages';
import { Status } from '../../ui/status';
import { ClassPageMeta, MISSING } from './class-page-resolver';
import { ClassPicture, PICTURE_ALT, PictureName } from './class-picture';

/** Class details (F-CLS-01) and the 404 page for an unknown or malformed slug (F-CLS-02). */
@Component({
  selector: 'app-class-details-page',
  imports: [RouterLink, Status, ClassPicture, NotFoundPage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@switch (page().state) {
    @case ('missing') {
      <app-not-found />
    }
    @case ('failed') {
      <h1 tabindex="-1">We could not load this class</h1>
      <p><app-status kind="error">The class details could not be loaded.</app-status></p>
      <button type="button" (click)="retry()">Retry</button>
      <p><a routerLink="/classes">Back to all classes</a></p>
    }
    @default {
      @if (page().cls; as cls) {
        <nav aria-label="Breadcrumb" class="breadcrumb">
          <ol>
            <li><a routerLink="/classes">Classes</a></li>
            <li aria-current="page">{{ cls.title }}</li>
          </ol>
        </nav>
        <article class="class-details">
          <div class="class-head">
            <div class="class-head-text">
              <h1>{{ cls.title }}</h1>
              <p class="lead">{{ cls.summary }}</p>
              <ul class="facts">
                <li>{{ level(cls) }}</li>
                <li>{{ cls.duration_minutes }} minutes</li>
                <li>{{ price(cls) }} per person</li>
                <li>Minimum age: {{ cls.min_age }}</li>
                <li>Up to {{ people(cls) }} in a group</li>
              </ul>
              <p><a class="btn btn-primary" routerLink="/book/time" [queryParams]="{ class: cls.slug }">Book this class</a></p>
            </div>
            <div class="class-head-art"><app-class-picture [picture]="cls.picture" [label]="alt(cls.picture)" /></div>
          </div>
          <h2>About this class</h2>
          <p>{{ cls.description }}</p>
          <h2>Good to know</h2>
          <h3>What is included</h3>
          <p>{{ cls.included }}</p>
          <h3>What to bring</h3>
          <p>{{ cls.what_to_bring }}</p>
          <h3>Room and access</h3>
          <p>{{ cls.accessibility_notes }}</p>
          <h3>Cancellation</h3>
          <p>{{ cls.cancellation_policy }}</p>
          <h2>Upcoming sessions</h2>
          @if (cls.sessions.length === 0) {
            <p>No sessions in the next 14 days.</p>
          } @else {
            <ul class="sessions" data-testid="sessions">
              @for (session of cls.sessions; track session.id) {
                <li>
                  {{ when(session.starts_at) }}:
                  @if (session.sold_out) {
                    <app-status kind="sold-out">no seats left</app-status>
                  } @else {
                    {{ seats(session.seats_left) }} left
                  }
                </li>
              }
            </ul>
          }
        </article>
      }
    }
  }`,
})
export class ClassDetailsPage {
  private readonly router = inject(Router);
  private readonly data = toSignal(inject(ActivatedRoute).data, { initialValue: inject(ActivatedRoute).snapshot.data });
  protected readonly page = () => (this.data()['meta'] as ClassPageMeta | undefined) ?? MISSING;

  protected alt = (picture: string): string => PICTURE_ALT[picture as PictureName] ?? 'Line drawing of a clay piece.';
  protected level = (cls: ClassDetail): string => capitalise(cls.level);
  protected price = (cls: ClassDetail): string => priceText(cls.currency, cls.price_per_person);
  protected people = (cls: ClassDetail): string => count(cls.max_group_size, 'person', 'people');
  protected seats = (n: number): string => count(n, 'seat', 'seats');
  protected when = (instant: string): string => formatSession(instant);

  protected retry(): void {
    void this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }
}
