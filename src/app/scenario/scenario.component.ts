import { ChangeDetectorRef, Component, OnInit, OnDestroy } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { of, Observable, Subscription } from "rxjs";
import { switchMap, catchError, withLatestFrom } from "rxjs/operators";
import { Items, ItemsListing } from "../items.service.model";
import { ItemsService } from "../items.service";
import { SharedMainBarService } from "../shared-main-bar.service";
import { ScenarioService } from "../scenario.service";
import { ScenarioApiService } from "../scenario-api.service";
import { getValidationResults } from "../utils/showZeroErrorTolerance";
import { EnvironmentService } from "../_services/environment.service";

const LIMIT = 15;
const OFFSET = 15;

@Component({
    selector: "app-items",
    templateUrl: "./scenario.component.html",
    styleUrls: ["./scenario.component.scss", "../shared-styles.css"],
    standalone: false
})
export class ScenarioComponent implements OnInit, OnDestroy {
  items$: Observable<Items>;
  environment$: Subscription;
  params;
  page = 1;
  pageSize = LIMIT;
  currentProcessingItems = [];
  processingItems;
  subscription: Subscription;
  zeroErrorToleranceEnabled: boolean;
  token: string;
  isAnonymous = false;
  validationEnabled = false
  minTestDuration = null
  isLoading = true;
  selectedItems: Set<string> = new Set();

  get selectedCount(): number {
    return this.selectedItems.size;
  }

  get selectedIds(): string[] {
    return [...this.selectedItems];
  }

  toggleSelectItem(itemId: string): void {
    if (this.selectedItems.has(itemId)) {
      this.selectedItems.delete(itemId);
    } else {
      this.selectedItems.add(itemId);
    }
  }

  toggleSelectAll(visibleItems: ItemsListing[]): void {
    if (!visibleItems || visibleItems.length === 0) return;
    if (this.selectedItems.size === visibleItems.length) {
      this.selectedItems.clear();
    } else {
      this.selectedItems = new Set(visibleItems.map(i => i.id));
    }
  }

  clearSelection(): void {
    this.selectedItems.clear();
  }

  onBatchDeleted(): void {
    this.clearSelection();
    // fetchItems reloads from offset 0, keep the paginator in sync
    this.page = 1;
  }

  constructor(
    private route: ActivatedRoute,
    private scenarioService: ScenarioService,
    private scenarioApiService: ScenarioApiService,
    private itemsService: ItemsService,
    private router: Router,
    private sharedMainBarService: SharedMainBarService,
    private environmentService: EnvironmentService,
    private cdr: ChangeDetectorRef,
  ) {
  }

  ngOnDestroy() {
    this.itemsService.intervalSubscription.unsubscribe();
    this.subscription.unsubscribe();
    this.scenarioService.updateScenarioTrends(undefined);
  }

  ngOnInit() {
    // Child controls use params in their own ngOnInit. Route observables emit
    // too late on a direct navigation, so initialize the input synchronously.
    this.params = this.route.snapshot.params;

    this.route.queryParams.subscribe(_ => {
      this.token = _.token;
      if (this.token) {
        this.isAnonymous = true;
      }
    });

    if (!this.isAnonymous) {
      this.items$ = this.itemsService.items$
      this.items$
        .pipe(catchError(r => {
          this.isLoading = false;
          return of(r);
        }))
        .subscribe(items => {
        if (items.name) {
          this.isLoading = false;
        }
        this.cdr.detectChanges();
      })
      this.environment$ = this.environmentService.environment$.subscribe(() => {
        this.page = 1;
        this.clearSelection();
      });

      this.route.params.pipe<any>(
        switchMap(routeParams => {
          this.params = routeParams;
          this.page = 1;
          this.clearSelection();
          this.sharedMainBarService.setProjectName(this.params.projectName);
          this.scenarioApiService.getScenario(this.params.projectName, this.params.scenarioName).subscribe(_ => {
            this.validationEnabled = this.isValidationEnabled(_.zeroErrorToleranceEnabled, _.minTestDuration)
            this.minTestDuration = _.minTestDuration
            this.cdr.detectChanges();
          });
          return new Observable().pipe(catchError(err => of([])));
        })
      ).subscribe(_ => _);
      this.subscription = this.itemsService.processingItems$.subscribe((_) => {
        this.processingItems = _;
        const { inprogress } = _ as any;
        if (Array.isArray(inprogress)) {
          const processingItems = inprogress.map((item) => item.id);
          const reloadItems = !this.currentProcessingItems.every((id) => processingItems.includes(id));
          if (reloadItems) {
            // reload starts again from offset 0, keep paginator and selection in sync
            this.page = 1;
            this.clearSelection();
            this.itemsService.fetchItems(this.params.projectName, this.params.scenarioName, { limit: LIMIT, offset: 0 });
            this.scenarioService.fetchScenarioTrends(this.params.projectName, this.params.scenarioName);
            this.scenarioService.fetchEnvironments(this.params.projectName, this.params.scenarioName);
          }
          this.currentProcessingItems = inprogress.map((item) => item.id);
          this.cdr.detectChanges();
          return this.currentProcessingItems;
        }
      });
    } else {
      this.route.params.pipe<any>(
        switchMap(routeParams => {
          this.params = routeParams;
          return new Observable().pipe(catchError(err => of([])));
        })
      ).subscribe(_ => _);
    }



  }


  loadMore() {
    this.clearSelection();
    const offset = (this.page - 1) * OFFSET;
    this.itemsService.fetchItems(this.params.projectName, this.params.scenarioName, { limit: LIMIT, offset });
  }

  open(itemId) {
    const { projectName, scenarioName } = this.params;
    this.router.navigate([`./project/${projectName}/scenario/${scenarioName}/item/${itemId}`]);
  }

  updateScenarioName(scenarioName: string) {
    this.router.navigate(
      [".", "project", this.params.projectName, "scenario", scenarioName, "items"]);
  }

  displayItemValidationError(zeroErrorEnabled, errorCount, errorRate, duration, minTestDuration) {
    const { zeroErrorToleranceValidation, minTestDurationValidation } = getValidationResults(zeroErrorEnabled, errorRate, errorCount, duration, minTestDuration);
    return zeroErrorToleranceValidation || minTestDurationValidation
  }

  private isValidationEnabled(zeroErrorEnabled, minTestDuration): boolean {
    return zeroErrorEnabled || minTestDuration > 0
  }


}
