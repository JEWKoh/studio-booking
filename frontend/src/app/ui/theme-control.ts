import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ThemeChoice, ThemeService } from '../core/theme.service';

@Component({
  selector: 'app-theme-control',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<fieldset class="theme-control">
    <legend>Colour theme</legend>
    @for (o of options; track o.value) {
      <span class="theme-option">
        <input type="radio" name="theme" [id]="'theme-' + o.value" [value]="o.value" [checked]="theme.choice() === o.value" (change)="theme.set(o.value)" />
        <label [for]="'theme-' + o.value">{{ o.label }}</label>
      </span>
    }
  </fieldset>`,
})
export class ThemeControl {
  protected readonly theme = inject(ThemeService);
  protected readonly options: { value: ThemeChoice; label: string }[] = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];
}
