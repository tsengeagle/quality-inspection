import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';

import { ProjectSelectComponent, ProjectSelection } from './project-select.component';
import { ProjectOption, ReviewProjectsService } from './review-projects.service';

@Component({
  template: `
    <app-project-select selectId="host-project" [value]="value" [disabled]="disabled" [reloadKey]="reloadKey"
                        [hospitalId]="hospitalId" (selectionChange)="onSelection($event)"></app-project-select>`
})
class HostComponent {
  value = '';
  disabled = false;
  reloadKey: string | null = 'U-1';
  hospitalId = '';
  selections: ProjectSelection[] = [];

  onSelection(selection: ProjectSelection): void {
    this.selections.push(selection);
    this.value = selection.projectId;
  }
}

const OPTIONS: ProjectOption[] = [
  { projectId: 'PRJ-001', label: '門診病歷審查' },
  { projectId: 'PRJ-002', label: '住院病歷審查（已停用）' }
];

// D-117；UI-015 §3.1、UI-009 §4.3「專案的下拉選單」
describe('ProjectSelectComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let projects: jasmine.SpyObj<ReviewProjectsService>;

  const select = (): HTMLSelectElement => fixture.nativeElement.querySelector('[data-testid="project-select"]');
  const labels = (): string[] => Array.from(select().options).map(o => o.textContent?.trim() ?? '');
  const failure = (): HTMLElement | null => fixture.nativeElement.querySelector('[data-testid="project-select-error"]');

  function create(result: Observable<ProjectOption[]> = of(OPTIONS)): void {
    projects.listOptions.and.returnValue(result);
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  }

  function choose(projectId: string): void {
    select().value = projectId;
    select().dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    projects = jasmine.createSpyObj<ReviewProjectsService>('ReviewProjectsService', ['listOptions']);
    await TestBed.configureTestingModule({
      declarations: [HostComponent, ProjectSelectComponent],
      providers: [{ provide: ReviewProjectsService, useValue: projects }]
    }).compileComponents();
  });

  it('lists 全部專案 first, then every project in response order, with 全部專案 selected', () => {
    create();
    expect(projects.listOptions).toHaveBeenCalledTimes(1);
    expect(labels()).toEqual(['全部專案', '門診病歷審查', '住院病歷審查（已停用）']);
    expect(select().value).toBe('');
    expect(select().id).toBe('host-project');
    expect(failure()).toBeNull();
  });

  it('emits the project id and the shown label when a project is chosen', () => {
    create();
    choose('PRJ-002');
    expect(host.selections).toEqual([{ projectId: 'PRJ-002', label: '住院病歷審查（已停用）' }]);
  });

  it('emits an empty id and 全部專案 when the user goes back to all projects', () => {
    create();
    choose('PRJ-001');
    choose('');
    expect(host.selections[1]).toEqual({ projectId: '', label: '全部專案' });
  });

  it('shows only 全部專案 while the list has not arrived, and no failure notice', () => {
    create(new Subject<ProjectOption[]>());
    expect(labels()).toEqual(['全部專案']);
    expect(failure()).toBeNull();
  });

  it('keeps only 全部專案 and shows 專案清單載入失敗 when the list fails; does not retry', () => {
    create(throwError(() => new Error('403')));
    expect(labels()).toEqual(['全部專案']);
    expect(failure()?.textContent).toContain('專案清單載入失敗');
    expect(failure()?.getAttribute('role')).toBe('alert');
    expect(projects.listOptions).toHaveBeenCalledTimes(1);
  });

  it('selects the given value once the list arrives', () => {
    const pending = new Subject<ProjectOption[]>();
    projects.listOptions.and.returnValue(pending);
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    host.value = 'PRJ-002';
    fixture.detectChanges();

    pending.next(OPTIONS);
    fixture.detectChanges();
    expect(select().value).toBe('PRJ-002');
  });

  it('keeps a value that is not in the list visible as its id, so it is not silently dropped', () => {
    projects.listOptions.and.returnValue(of(OPTIONS));
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    host.value = 'PRJ-GONE';
    fixture.detectChanges();

    expect(labels()).toEqual(['全部專案', '門診病歷審查', '住院病歷審查（已停用）', 'PRJ-GONE']);
    expect(select().value).toBe('PRJ-GONE');
  });

  it('disables the select when asked', () => {
    create();
    host.disabled = true;
    fixture.detectChanges();
    expect(select().disabled).toBeTrue();
  });

  it('does not load while reloadKey is null, and loads when it gets a value', () => {
    projects.listOptions.and.returnValue(of(OPTIONS));
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    host.reloadKey = null;
    fixture.detectChanges();
    expect(projects.listOptions).not.toHaveBeenCalled();
    expect(labels()).toEqual(['全部專案']);

    host.reloadKey = 'U-1';
    fixture.detectChanges();
    expect(projects.listOptions).toHaveBeenCalledTimes(1);
    expect(labels().length).toBe(3);
  });

  it('reloads when reloadKey changes and drops the response of the previous key', () => {
    const first = new Subject<ProjectOption[]>();
    projects.listOptions.and.returnValue(first);
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();

    projects.listOptions.and.returnValue(of([OPTIONS[1]]));
    host.reloadKey = 'U-2';
    fixture.detectChanges();
    expect(projects.listOptions).toHaveBeenCalledTimes(2);
    expect(labels()).toEqual(['全部專案', '住院病歷審查（已停用）']);

    first.next(OPTIONS);
    fixture.detectChanges();
    expect(labels()).toEqual(['全部專案', '住院病歷審查（已停用）']);
  });

  it('clears the failure notice when a reload succeeds', () => {
    create(throwError(() => new Error('500')));
    projects.listOptions.and.returnValue(of(OPTIONS));
    host.reloadKey = 'U-2';
    fixture.detectChanges();
    expect(failure()).toBeNull();
    expect(labels().length).toBe(3);
  });

  // D-139 第 2 點：SYSTEM_ADMIN 填了院區時清單縮小
  describe('hospital narrowing', () => {
    it('loads without a hospital at first and reloads with the hospital when it changes', () => {
      create();
      expect(projects.listOptions).toHaveBeenCalledWith(undefined);
      projects.listOptions.and.returnValue(of([OPTIONS[1]]));
      host.hospitalId = 'H002';
      fixture.detectChanges();
      expect(projects.listOptions.calls.mostRecent().args).toEqual(['H002']);
      expect(labels()).toEqual(['全部專案', '住院病歷審查（已停用）']);
    });

    it('goes back to all projects when the chosen one is not in the narrowed list', async () => {
      create();
      choose('PRJ-001');
      projects.listOptions.and.returnValue(of([OPTIONS[1]]));
      host.hospitalId = 'H002';
      fixture.detectChanges();
      await fixture.whenStable();
      expect(host.selections[host.selections.length - 1]).toEqual({ projectId: '', label: '全部專案' });
    });

    it('keeps the chosen project when it is still in the narrowed list', async () => {
      create();
      choose('PRJ-002');
      const before = host.selections.length;
      projects.listOptions.and.returnValue(of([OPTIONS[1]]));
      host.hospitalId = 'H002';
      fixture.detectChanges();
      await fixture.whenStable();
      expect(host.selections.length).toBe(before);
    });
  });
});
