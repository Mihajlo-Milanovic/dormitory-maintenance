import { inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { TranslocoService, type Translation } from '@jsverse/transloco';

/** Texts of Material tables in the selected language. */
@Injectable()
export class MaterialLabels extends MatPaginatorIntl {
  private readonly transloco = inject(TranslocoService);

  constructor() {
    super();
    this.transloco
      .selectTranslation()
      .pipe(takeUntilDestroyed())
      .subscribe((texts: Translation) => {
        this.itemsPerPageLabel = texts['table.itemsPerPage'] as string;
        this.firstPageLabel = texts['table.firstPage'] as string;
        this.previousPageLabel = texts['table.previousPage'] as string;
        this.nextPageLabel = texts['table.nextPage'] as string;
        this.lastPageLabel = texts['table.lastPage'] as string;
        this.changes.next();
      });
  }

  override getRangeLabel = (page: number, pageSize: number, total: number): string => {
    const start = total === 0 ? 0 : page * pageSize + 1;
    const end = Math.min((page + 1) * pageSize, total);
    return this.transloco.translate('table.range', { start, end, total });
  };
}
