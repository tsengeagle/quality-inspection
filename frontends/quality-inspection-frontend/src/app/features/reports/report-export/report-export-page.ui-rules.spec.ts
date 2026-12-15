import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';

import { RawShellContextState } from '@core/actor-context/actor-context.model';
import { ActorContextService } from '@core/actor-context/actor-context.service';
import { ProjectSelectComponent } from '@shared/projects/project-select.component';
import { ReviewProjectsService } from '@shared/projects/review-projects.service';
import { UI_RULES } from '../../../contract/ui-rules.generated';
import { CsvFileSaver } from '../services/csv-file-saver.service';
import { ExportPageResult, ExportRowView, ReportExportService } from '../services/report-export.service';
import { ReportExportPageComponent } from './report-export-page.component';

/**
 * 頁面行為的範例（D-174）：specs-ui/export-page/rules.yaml 的每一列，畫出整頁後比對。
 * 登入脈絡服務、權限服務、頁面元件、專案選單與 export-csv.ts 都是真的；
 * 只有 ReportExportService、CsvFileSaver、ReviewProjectsService 是假的（D-174 第 2 點）。
 * 規則改了就改 specs-ui/ 再執行 node tools/ui-rules/generate.js；這裡不手寫期望值。
 *
 * 送給後端的請求、後端回哪一種形狀、下載的分頁、檔名、CSV 的跳脫、日期區間、身分改變時的處理不在這裡。
 */
const TYPED_HOSPITAL = 'H-9';

// 頁面規格 UI-017 §3.4 的欄位；metadata 形狀沒有「專案」「初審分數」「最終分數」（§3.4、§5.2）
const FULL_HEADERS = ['案件', '專案', '院區', '狀態', '初審醫師', '複審醫師', '初審分數', '最終分數', '建立時間', '結案時間'];
const METADATA_HEADERS = ['案件', '院區', '狀態', '初審醫師', '複審醫師', '建立時間', '結案時間'];
const HEADERS: Record<string, string[]> = { full: FULL_HEADERS, metadata: METADATA_HEADERS };
const SCORE_HEADERS = ['初審分數', '最終分數'];
const SCORES: Record<string, string[]> = { value: ['85', '90'], masked: ['已遮罩', '已遮罩'] };

function rawState(roles: string): RawShellContextState {
  if (roles === 'none') {
    return { userInfo: null, userRoles: [], currentRole: null };
  }
  return {
    userInfo: { userId: 'U-1', userName: 'User One', hospitalId: 'H-1' },
    userRoles: roles.split('+'),
    currentRole: null
  };
}

function fullRow(overrides: Partial<ExportRowView> = {}): ExportRowView {
  return {
    shape: 'full', caseId: 'C-1', projectId: 'P-1', hospitalId: 'H-1', status: 'CLOSED',
    reviewerId: 'reviewer-1', rereviewerId: null, initialScore: 85, finalScore: 90,
    createdAt: '2026-10-02T01:00:00Z', closedAt: null, maskedFields: [],
    ...overrides
  };
}

function metadataRow(caseId: string): ExportRowView {
  return fullRow({ caseId, shape: 'metadata', projectId: null, initialScore: null, finalScore: null });
}

function responseRows(response: string): ExportRowView[] {
  switch (response) {
    case 'FULL': return [fullRow()];
    case 'MASKED': return [fullRow({ initialScore: null, finalScore: null, maskedFields: ['initialScore', 'finalScore'] })];
    case 'METADATA': return [metadataRow('C-1')];
    case 'MIXED': return [fullRow(), metadataRow('C-2')];
    case 'EMPTY': return [];
    default: throw new Error(`規格裡有不認得的 response：${response}`);
  }
}

function pageResult(rows: ExportRowView[]): ExportPageResult {
  return {
    reportType: 'REVIEW_COMPLETION', rows,
    summary: { totalCases: rows.length, closedCases: rows.length, rereviewedCases: 0, overdueCases: 0, completionRate: 1, rereviewRate: 0, overdueRate: 0 },
    page: 0, size: 100, totalElements: rows.length, totalPages: rows.length ? 1 : 0
  };
}

/** 第一列資料裡兩個分數欄的文字；沒有這兩欄是 null。 */
function scoresOf(headers: string[], firstRow: string[] | undefined): string[] | null {
  const indexes = SCORE_HEADERS.map(h => headers.indexOf(h));
  if (!firstRow || indexes.some(i => i < 0)) {
    return null;
  }
  return indexes.map(i => firstRow[i]);
}

async function open(roles: string, response: string) {
  const rows = responseRows(response);
  const actor = new ActorContextService({ rawState$: of(rawState(roles)), initialize: () => undefined });
  actor.initialize();
  const exportService = jasmine.createSpyObj<ReportExportService>('ReportExportService', ['fetchPage', 'fetchAllRows']);
  exportService.fetchPage.and.returnValue(of(pageResult(rows)));
  exportService.fetchAllRows.and.returnValue(of(rows));
  const saver = jasmine.createSpyObj<CsvFileSaver>('CsvFileSaver', ['save']);
  const projects = jasmine.createSpyObj<ReviewProjectsService>('ReviewProjectsService', ['listOptions']);
  projects.listOptions.and.returnValue(of([]));

  await TestBed.configureTestingModule({
    declarations: [ReportExportPageComponent, ProjectSelectComponent],
    imports: [FormsModule, RouterTestingModule],
    // system-container、system-block 是外殼提供的元素
    schemas: [CUSTOM_ELEMENTS_SCHEMA],
    providers: [
      { provide: ReportExportService, useValue: exportService },
      { provide: CsvFileSaver, useValue: saver },
      { provide: ReviewProjectsService, useValue: projects },
      { provide: ActorContextService, useValue: actor }
    ]
  }).compileComponents();

  const fixture = TestBed.createComponent(ReportExportPageComponent);
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  await settle();
  const root = fixture.nativeElement as HTMLElement;
  const one = (id: string): HTMLElement | null => root.querySelector(`[data-testid="${id}"]`);
  const button = (id: string) => one(id) as HTMLButtonElement;

  const projectListLoadsOnEnter = projects.listOptions.calls.count();
  const hospitalField = one('export-hospital') !== null;
  const queryEnabledOnEnter = !button('export-query').disabled;
  const downloadEnabledOnEnter = !button('export-download').disabled;

  const input = one('export-hospital-input') as HTMLInputElement | null;
  if (input) {
    input.value = TYPED_HOSPITAL;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
  } else {
    // 沒有院區欄位的人：直接把值放進表單，檢查「表單裡留著值也不送」（UI017-PAGE-02）
    fixture.componentInstance.form.hospitalId = TYPED_HOSPITAL;
  }
  await settle();

  // 按鈕可以按就按；停用時直接呼叫元件的方法，確認不是只靠按鈕的 disabled 擋
  if (button('export-query').disabled) {
    fixture.componentInstance.query();
  } else {
    button('export-query').click();
  }
  await settle();
  const queries = exportService.fetchPage.calls.count();

  const headers = Array.from(root.querySelectorAll('[data-testid="export-table"] th')).map(th => (th.textContent ?? '').trim());
  const firstRow = root.querySelector('[data-testid="export-row"]');
  const cells = firstRow ? Array.from(firstRow.querySelectorAll('td')).map(td => (td.textContent ?? '').trim()) : undefined;
  const scope = Array.from(one('export-scope')?.querySelectorAll('span') ?? [])
    .map(span => (span.textContent ?? '').trim())
    .find(text => text.startsWith('院區範圍：'));

  const downloadEnabledAfterQuery = !button('export-download').disabled;
  if (button('export-download').disabled) {
    fixture.componentInstance.download();
  } else {
    button('export-download').click();
  }
  await settle();
  const downloads = exportService.fetchAllRows.calls.count();
  const csv = saver.save.calls.mostRecent()?.args[1] ?? null;
  const csvLines = csv ? csv.replace(/^﻿/, '').split('\r\n').filter(line => line !== '').map(line => line.split(',')) : null;

  return {
    projectListLoadsOnEnter, hospitalField, queryEnabledOnEnter, downloadEnabledOnEnter,
    queries, downloads, downloadEnabledAfterQuery,
    queryHospital: exportService.fetchPage.calls.mostRecent()?.args[0].hospitalId ?? null,
    downloadHospital: exportService.fetchAllRows.calls.mostRecent()?.args[0].hospitalId ?? null,
    scope: scope ? scope.replace('院區範圍：', '') : null,
    tableHeaders: headers.length ? headers : null,
    tableScores: scoresOf(headers, cells),
    csvHeaders: csvLines ? csvLines[0] : null,
    csvScores: csvLines ? scoresOf(csvLines[0], csvLines[1]) : null
  };
}

describe('UI-017 報表匯出（specs-ui/export-page）', () => {
  const spec = UI_RULES['export-page'];

  it('has examples to run', () => {
    expect(spec.rows.length).toBeGreaterThan(0);
  });

  spec.rows.forEach((row, index) => {
    it(`第 ${index + 1} 列：${row.roles}、回應 ${row.response} → 送 ${row.sent_hospital}、範圍 ${row.scope}、欄位 ${row.columns}、分數 ${row.scores}`, async () => {
      const page = await open(row.roles, row.response);
      const expectedHeaders = row.columns === null ? null : HEADERS[row.columns];
      const expectedScores = row.scores === null ? null : SCORES[row.scores];
      // 零筆：查過之後下載停用，不會存檔（頁面規格 §6）
      const downloads = row.can_query && row.response !== 'EMPTY';

      expect(page.projectListLoadsOnEnter).withContext('進頁面載入專案清單的次數').toBe(row.can_query ? 1 : 0);
      expect(page.queryEnabledOnEnter).withContext('查詢按鈕可不可以按').toBe(row.can_query);
      expect(page.downloadEnabledOnEnter).withContext('下載按鈕可不可以按').toBe(row.can_query);
      expect(page.hospitalField).withContext('院區欄位').toBe(row.hospital_field);
      expect(page.queries).withContext('查詢的次數').toBe(row.can_query ? 1 : 0);
      expect(page.queryHospital).withContext('查詢送出的院區').toBe(row.sent_hospital);
      expect(page.scope).withContext('條件摘要的院區範圍').toBe(row.scope);
      expect(page.tableHeaders).withContext('表格的欄位').toEqual(expectedHeaders);
      expect(page.tableScores).withContext('表格的分數').toEqual(expectedScores);

      expect(page.downloadEnabledAfterQuery).withContext('查詢之後下載按鈕可不可以按').toBe(downloads);
      expect(page.downloads).withContext('下載的次數').toBe(downloads ? 1 : 0);
      expect(page.downloadHospital).withContext('下載送出的院區').toBe(downloads ? row.sent_hospital : null);
      expect(page.csvHeaders).withContext('CSV 的標題列').toEqual(downloads ? expectedHeaders : null);
      expect(page.csvScores).withContext('CSV 的分數').toEqual(downloads ? expectedScores : null);
    });
  });
});
