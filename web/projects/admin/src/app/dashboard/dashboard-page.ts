import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from '@qonaqet/ui';
import { DashboardStore } from './dashboard.store';

/** Admin paneli (E18-T05): diqqət tələb edən növbələrin sayları, hər biri öz bölməsinə keçid. */
@Component({
  selector: 'qn-dashboard-page',
  imports: [Button, RouterLink],
  providers: [DashboardStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard-page.html',
  styleUrls: ['../page.css', './dashboard-page.css'],
})
export class DashboardPage {
  protected readonly store = inject(DashboardStore);

  constructor() {
    void this.store.load();
  }
}
