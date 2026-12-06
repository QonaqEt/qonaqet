import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PageSkeleton } from '@qonaqet/ui';

/** Hər bölmə üçün boş skelet; route `data`-dan başlıq və task alır. */
@Component({
  selector: 'qn-section-page',
  imports: [PageSkeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<qn-page-skeleton [title]="title()" [description]="'Tapşırıq: ' + task()" />`,
})
export class SectionPage {
  readonly title = input.required<string>();
  readonly task = input.required<string>();
}
