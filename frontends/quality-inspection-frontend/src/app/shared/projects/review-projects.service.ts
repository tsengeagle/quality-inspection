import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '@env/environment';
import { ApiSuccess, ListReviewProjectsData } from '../../contract/http-contract.generated';

/** 專案下拉選單的一個選項（D-117）。 */
export interface ProjectOption {
  projectId: string;
  /** 選單上顯示的字：名稱；同名時加代碼；已停用的加標示。 */
  label: string;
}

type ProjectItem = ListReviewProjectsData['items'][number];

/**
 * D-117 第 4 點：顯示名稱；清單裡同名的後面加代碼；已停用的也列出並標示。順序照回應。
 */
export function toProjectOptions(items: readonly ProjectItem[]): ProjectOption[] {
  const nameCount = new Map<string, number>();
  for (const item of items) {
    nameCount.set(item.name, (nameCount.get(item.name) ?? 0) + 1);
  }
  return items.map(item => {
    const duplicated = (nameCount.get(item.name) ?? 0) > 1;
    const withId = duplicated ? `${item.name}（${item.projectId}）` : item.name;
    return {
      projectId: item.projectId,
      label: item.status === 'DEACTIVATED' ? `${withId}（已停用）` : withId
    };
  });
}

@Injectable({ providedIn: 'root' })
export class ReviewProjectsService {

  private readonly listUrl = `${environment.apiBasePath}/review-projects`;

  constructor(private readonly http: HttpClient) {}

  /**
   * GET /review-projects（ListReviewProjects）。一次回全部，沒有分頁。
   * 只有 SYSTEM_ADMIN、HOSPITAL_MANAGER、AUDITOR 可以呼叫（RP-G-01）；錯誤交給呼叫的人處理。
   */
  listOptions(hospitalId?: string): Observable<ProjectOption[]> {
    // D-139 第 2 點：只有 SYSTEM_ADMIN 的 hospitalId 會被後端採用（RP-LST-02）；其他角色本來就只有本院
    const params = hospitalId ? new HttpParams().set('hospitalId', hospitalId) : undefined;
    return this.http
      .get<ApiSuccess<ListReviewProjectsData>>(this.listUrl, { params })
      .pipe(map(res => toProjectOptions(res.data.items)));
  }
}
