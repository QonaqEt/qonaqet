import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PageSkeleton } from '@qonaqet/ui';

/** Skelet: son dizayn UI qaydalarından sonra gəlir (CLAUDE.md → "Angular UI guidelines"). */
@Component({
  selector: 'qn-home',
  imports: [PageSkeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<qn-page-skeleton title="Admin və korporativ portal" />',
})
export class Home {}
