import { ComponentFixture, TestBed, waitForAsync } from "@angular/core/testing";

import { ScenarioComponent } from "./scenario.component";
import { BreadcrumbComponent } from "../shared/breadcrumb/breadcrumb.component";
import { AddNewItemComponent } from "./add-new-item/add-new-item.component";
import { SettingsScenarioComponent } from "./scenario-settings/scenario-settings.component";
import { DeleteScenarioComponent } from "./delete-scenario/delete-scenario.component";
import { ControlPanelComponent } from "../shared/control-panel/control-panel.component";
import { NgxSpinnerModule } from "ngx-spinner";
import { NgbModule } from "@ng-bootstrap/ng-bootstrap";
import { RouterTestingModule } from "@angular/router/testing";
import { ReactiveFormsModule, FormsModule } from "@angular/forms";
import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptorsFromDi } from "@angular/common/http";
import { DataTableModule } from "@pascalhonegger/ng-datatable";
import { ExternalNotificationComponent } from "./external-notification/external-notification.component";
import { ScenarioTrendsComponent } from "./scenario-trends/scenario-trends.component";
import { HttpRequestInterceptorMock } from "../_interceptors/mock-interceptor";
import { provideHttpClientTesting } from "@angular/common/http/testing";
import { of, Subject } from "rxjs";

describe("ScenarioComponent", () => {
  let component: ScenarioComponent;
  let fixture: ComponentFixture<ScenarioComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
    declarations: [
        ScenarioComponent,
        BreadcrumbComponent,
        AddNewItemComponent,
        SettingsScenarioComponent,
        DeleteScenarioComponent,
        ControlPanelComponent,
        ExternalNotificationComponent,
        ScenarioTrendsComponent,
    ],
    imports: [NgxSpinnerModule,
        DataTableModule,
        NgbModule,
        RouterTestingModule,
        ReactiveFormsModule,
        FormsModule],
    providers: [{
            provide: HTTP_INTERCEPTORS,
            useClass: HttpRequestInterceptorMock,
            multi: true
        }, provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
})
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ScenarioComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit("should create", () => {
    expect(component).toBeTruthy();
  });
});

describe("ScenarioComponent selection handling", () => {
  let component: ScenarioComponent;
  let params$: Subject<any>;
  let environment$: Subject<string>;
  let processingItems$: Subject<any>;
  let itemsService: any;

  beforeEach(() => {
    params$ = new Subject();
    environment$ = new Subject();
    processingItems$ = new Subject();
    itemsService = {
      items$: new Subject(),
      processingItems$,
      fetchItems: jasmine.createSpy("fetchItems"),
      intervalSubscription: jasmine.createSpyObj("Subscription", ["unsubscribe"]),
    };
    const route: any = {
      snapshot: { params: { projectName: "project", scenarioName: "scenario" } },
      queryParams: of({}),
      params: params$,
    };
    const scenarioService: any = jasmine.createSpyObj("ScenarioService",
      ["fetchScenarioTrends", "fetchEnvironments", "updateScenarioTrends"]);
    const scenarioApiService: any = { getScenario: () => of({ zeroErrorToleranceEnabled: false, minTestDuration: 0 }) };
    const sharedMainBarService: any = jasmine.createSpyObj("SharedMainBarService", ["setProjectName"]);
    const environmentService: any = { environment$ };
    const cdr: any = jasmine.createSpyObj("ChangeDetectorRef", ["detectChanges"]);

    component = new ScenarioComponent(route, scenarioService, scenarioApiService, itemsService,
      {} as any, sharedMainBarService, environmentService, cdr);
    component.ngOnInit();
    component.selectedItems = new Set(["id-1", "id-2"]);
    component.page = 3;
  });

  it("clears the selection when paginating", () => {
    component.loadMore();
    expect(component.selectedCount).toBe(0);
    expect(itemsService.fetchItems).toHaveBeenCalledWith("project", "scenario", { limit: 15, offset: 30 });
  });

  it("clears the selection and resets the page when the environment changes", () => {
    environment$.next("staging");
    expect(component.selectedCount).toBe(0);
    expect(component.page).toBe(1);
  });

  it("clears the selection and resets the page when navigating to another scenario", () => {
    params$.next({ projectName: "project", scenarioName: "other-scenario" });
    expect(component.selectedCount).toBe(0);
    expect(component.page).toBe(1);
  });

  it("clears the selection and resets the page when processing items finish", () => {
    processingItems$.next({ inprogress: [{ id: "processing-1" }] });
    expect(component.selectedCount).toBe(2);

    processingItems$.next({ inprogress: [] });
    expect(itemsService.fetchItems).toHaveBeenCalledWith("project", "scenario", { limit: 15, offset: 0 });
    expect(component.selectedCount).toBe(0);
    expect(component.page).toBe(1);
  });

  it("clears the selection and resets the page after a batch delete", () => {
    component.onBatchDeleted();
    expect(component.selectedCount).toBe(0);
    expect(component.page).toBe(1);
  });
});
