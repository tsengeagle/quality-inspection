import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { SamplingBatchListPageComponent } from './batch-list/sampling-batch-list-page.component';
import { SamplingExecutePageComponent } from './sampling-execute/sampling-execute-page.component';
import { IdentityScopeComponent } from '@shared/identity/identity-scope.component';

// CRITICAL: 'batches' literal MUST appear before ':projectId' wildcard.
// See docs/06-frontend/sampling-route-module-map-addendum.md §4.1.3
// D-182（IDENTITY-02）：兩頁都包在 IdentityScopeComponent 裡，身分改變時整個頁面重新建立。
export const samplingRoutes: Routes = [
  {
    path: 'batches',
    component: IdentityScopeComponent,
    data: {
      page: SamplingBatchListPageComponent,
      accessPage: 'UI_007_BATCH_LIST',
      roles: ['HOSPITAL_MANAGER', 'AUDITOR', 'SYSTEM_ADMIN']
    }
  },  // UI-007
  {
    path: ':projectId',
    component: IdentityScopeComponent,
    data: {
      page: SamplingExecutePageComponent,
      accessPage: 'UI_006_SAMPLING_EXECUTE',
      roles: ['HOSPITAL_MANAGER'],
      requiresHospitalScope: true
    }
  },    // UI-006
  { path: '',           redirectTo: 'batches', pathMatch: 'full' }
];

@NgModule({
  imports: [RouterModule.forChild(samplingRoutes)],
  exports: [RouterModule]
})
export class SamplingRoutingModule { }
