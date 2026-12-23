import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The public statement. It must match docs/ACCESSIBILITY.md section 1 (NF-A11Y-07 R2) and makes no conformance claim. */
@Component({
  selector: 'app-accessibility-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Accessibility statement</h1>
    <p>This demo site is built towards WCAG 2.2 level AA. No conformance claim is made.</p>
    <h2>Automated checks</h2>
    <p>The project defines four automated checks. They run in GitHub Actions, and this page reports no result of them.</p>
    <ul aria-label="Automated checks">
      <li>axe checks in a real browser at 320, 768 and 1280 CSS px, in the light and the dark theme</li>
      <li>A keyboard-only run of the whole booking flow, with no mouse</li>
      <li>Emulated forced colours</li>
      <li>A script that computes the contrast of every colour pair in both themes</li>
    </ul>
    <h2>Not tested</h2>
    <ul aria-label="Not tested">
      <li>No real screen reader (NVDA, JAWS, VoiceOver, TalkBack)</li>
      <li>No test with disabled users</li>
    </ul>
    <p>Automated checks find only part of the possible problems. The list of WCAG 2.2 criteria and where each one is met is in docs/ACCESSIBILITY.md in the project repository.</p>
    <h2>Tell us about a problem</h2>
    <p>If something does not work for you, write to hello&#64;example.com.</p>`,
})
export class AccessibilityPage {}
