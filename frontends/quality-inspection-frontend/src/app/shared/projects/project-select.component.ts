import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges } from '@angular/core';
import { Subscription } from 'rxjs';

import { ProjectOption, ReviewProjectsService } from './review-projects.service';

export const ALL_PROJECTS_LABEL = '全部專案';

export interface ProjectSelection {
  /** 空字串表示全部專案。 */
  projectId: string;
  /** 選單上顯示的字，給頁面的條件摘要用。 */
  label: string;
}

/**
 * 專案的下拉選單（D-117；UI-015 §3.1、UI-009 §4.3）。
 * 自己載入選項；載入失敗時只剩「全部專案」並顯示提示，不退回文字框、不自動重試。
 * 誰看得到由用它的頁面決定（醫師的案件列表不放這個元件）。
 */
@Component({
  selector: 'app-project-select',
  templateUrl: './project-select.component.html'
})
export class ProjectSelectComponent implements OnInit, OnChanges, OnDestroy {

  /** 目前選的 projectId；空字串是全部專案。 */
  @Input() value = '';
  @Input() disabled = false;
  @Input() selectId = 'project-select';
  /**
   * 身分的識別。沒有給（undefined）時進入頁面載入一次；給 null 表示身分還沒確定，先不載入；
   * 值改變時重新載入，並丟掉上一個身分還沒回來的回應。
   */
  @Input() reloadKey: string | null | undefined;

  @Output() readonly selectionChange = new EventEmitter<ProjectSelection>();

  readonly allLabel = ALL_PROJECTS_LABEL;
  options: ProjectOption[] = [];
  loadFailed = false;

  private loading?: Subscription;
  private initialised = false;

  constructor(private readonly projects: ReviewProjectsService) {}

  ngOnInit(): void {
    this.initialised = true;
    this.load();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.initialised && changes['reloadKey']) {
      this.load();
    }
  }

  ngOnDestroy(): void {
    this.loading?.unsubscribe();
  }

  /** 選的值不在清單裡（清單還沒回來、載入失敗、或專案已經不在範圍內）時照樣顯示它的代碼，不默默丟掉。 */
  get unknownValue(): string {
    return this.value && !this.options.some(o => o.projectId === this.value) ? this.value : '';
  }

  onChange(projectId: string): void {
    const option = this.options.find(o => o.projectId === projectId);
    this.selectionChange.emit({
      projectId,
      label: projectId ? option?.label ?? projectId : ALL_PROJECTS_LABEL
    });
  }

  private load(): void {
    this.loading?.unsubscribe();
    this.options = [];
    this.loadFailed = false;
    if (this.reloadKey === null) {
      return;
    }
    this.loading = this.projects.listOptions().subscribe({
      next: options => (this.options = options),
      error: () => {
        this.options = [];
        this.loadFailed = true;
      }
    });
  }
}
