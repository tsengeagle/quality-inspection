import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { CanAccessDirective } from './access/can-access.directive';
import { HasPermissionDirective } from './access/has-permission.directive';
import { IdentityScopeComponent } from './identity/identity-scope.component';
import { ListPagerComponent } from './paging/list-pager.component';
import { ProjectSelectComponent } from './projects/project-select.component';

/**
 * SharedModule — reusable UI components, pipes, directives.
 * portal51-lib is the shared UI library baseline and wrapper/style priority reference.
 * Component-level usage detail pending confirmation.
 */
@NgModule({
  imports: [
    CommonModule
  ],
  declarations: [
    HasPermissionDirective,
    CanAccessDirective,
    IdentityScopeComponent,
    ListPagerComponent,
    ProjectSelectComponent
  ],
  exports: [
    CommonModule,
    HasPermissionDirective,
    CanAccessDirective,
    IdentityScopeComponent,
    ListPagerComponent,
    ProjectSelectComponent
  ]
})
export class SharedModule { }
