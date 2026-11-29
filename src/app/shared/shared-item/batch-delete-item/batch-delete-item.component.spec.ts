import { ComponentFixture, TestBed } from "@angular/core/testing";
import { BatchDeleteItemComponent } from "./batch-delete-item.component";
import { ReactiveFormsModule } from "@angular/forms";
import { NgbModule } from "@ng-bootstrap/ng-bootstrap";
import { ItemsApiService } from "src/app/items-api.service";
import { ItemsService } from "src/app/items.service";
import { ScenarioService } from "src/app/scenario.service";
import { of, Subject, throwError } from "rxjs";
import { RoleModule } from "src/app/_directives/role.module";

describe("BatchDeleteItemComponent", () => {
  let component: BatchDeleteItemComponent;
  let fixture: ComponentFixture<BatchDeleteItemComponent>;

  const mockItemsApiService = jasmine.createSpyObj("ItemsApiService", ["deleteItems", "setData"]);
  const mockItemsService = jasmine.createSpyObj("ItemsService", ["fetchItems"]);
  const mockScenarioService = jasmine.createSpyObj("ScenarioService", ["fetchScenarioTrends"]);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [BatchDeleteItemComponent],
      imports: [ReactiveFormsModule, NgbModule, RoleModule],
      providers: [
        { provide: ItemsApiService, useValue: mockItemsApiService },
        { provide: ItemsService, useValue: mockItemsService },
        { provide: ScenarioService, useValue: mockScenarioService },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(BatchDeleteItemComponent);
    component = fixture.componentInstance;
    component.selectedIds = ["id-1", "id-2"];
    component.projectName = "test-project";
    component.scenarioName = "test-scenario";
    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should call deleteItems on submit", () => {
    mockItemsApiService.deleteItems.and.returnValue(of({ status: 204 }));
    component.myform.setValue({ deleteCheck: "abcde" });
    component.onSubmit();
    expect(mockItemsApiService.deleteItems).toHaveBeenCalledWith(
      ["id-1", "id-2"], "test-scenario", "test-project"
    );
    expect(mockItemsService.fetchItems).toHaveBeenCalled();
    expect(mockScenarioService.fetchScenarioTrends).toHaveBeenCalled();
    expect(mockItemsApiService.setData).toHaveBeenCalledWith({ success: true, message: "2 tests have been deleted" });
  });

  it("should show an error notification and not emit deleted when the request fails", () => {
    // ErrorInterceptor rethrows HTTP errors as a plain message string
    mockItemsApiService.deleteItems.and.returnValue(throwError(() => "Forbidden"));
    mockItemsService.fetchItems.calls.reset();
    mockItemsApiService.setData.calls.reset();
    const deletedSpy = spyOn(component.deleted, "emit");
    component.myform.setValue({ deleteCheck: "abcde" });
    component.onSubmit();
    expect(mockItemsService.fetchItems).not.toHaveBeenCalled();
    expect(deletedSpy).not.toHaveBeenCalled();
    expect(mockItemsApiService.setData).toHaveBeenCalledWith({ success: false, message: "Forbidden" });
  });

  it("should not resubmit while the delete request is still pending", () => {
    const pending$ = new Subject<any>();
    mockItemsApiService.deleteItems.and.returnValue(pending$);
    mockItemsApiService.deleteItems.calls.reset();
    component.myform.setValue({ deleteCheck: "abcde" });
    component.onSubmit();
    component.onSubmit();
    expect(mockItemsApiService.deleteItems).toHaveBeenCalledTimes(1);
    expect(component.myform.valid).toBeFalse();
  });
});
