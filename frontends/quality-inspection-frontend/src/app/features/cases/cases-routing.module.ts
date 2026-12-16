import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { CaseListPageComponent } from './cases-worklist/case-list-page.component';
import { CaseDetailPageComponent } from './case-detail/case-detail-page.component';
import { CaseAssignmentPageComponent } from './cases-assignment-command/case-assignment-page.component';
import { InitialReviewPageComponent } from './cases-initial-review/initial-review-page.component';
import { RereviewPageComponent } from './cases-rereview/rereview-page.component';
import { RevisionHistoryPageComponent } from './revision-history/revision-history-page.component';
import { IdentityScopeComponent } from '@shared/identity/identity-scope.component';

// D-182（IDENTITY-02）：UI-010～UI-014 包在 IdentityScopeComponent 裡，身分改變時整個頁面重新建立。
// UI-009 自己處理身分改變（保留網址上的篩選），不包。
export const casesRoutes: Routes = [
  { path: '',                       component: CaseListPageComponent },       // UI-009
  { path: ':caseId',                component: IdentityScopeComponent, data: { page: CaseDetailPageComponent } },     // UI-010
  {
    path: ':caseId/assign',
    component: IdentityScopeComponent,
    data: {
      page: CaseAssignmentPageComponent,
      accessPage: 'UI_011_CASE_ASSIGNMENT',
      roles: ['HOSPITAL_MANAGER'],
      requiresHospitalScope: true
    }
  }, // UI-011
  // D-168 第 3 點（ROUTE-05）：作業頁只給持有對應角色的人進；是不是本案的醫師由後端的作業情境決定
  { path: ':caseId/initial-review', component: IdentityScopeComponent, data: { page: InitialReviewPageComponent, roles: ['REVIEWER'] } },   // UI-012
  { path: ':caseId/rereview',       component: IdentityScopeComponent, data: { page: RereviewPageComponent, roles: ['REREVIEWER'] } }, // UI-013
  { path: ':caseId/revisions',      component: IdentityScopeComponent, data: { page: RevisionHistoryPageComponent } } // UI-014
];

@NgModule({
  imports: [RouterModule.forChild(casesRoutes)],
  exports: [RouterModule]
})
export class CasesRoutingModule { }
