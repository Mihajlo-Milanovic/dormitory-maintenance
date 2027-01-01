// This file has no validation rules, so the first page can use it without loading the package for
// them.
export const PAGE_SIZE = 25;
export const PAGE_SIZE_MAX = 100;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const NAME_MAX_LENGTH = 100;
export const EMAIL_MAX_LENGTH = 254;

export const ROOM_NUMBER_MAX_LENGTH = 10;
// These only catch typing mistakes. They are not rules of the dormitory.
export const FLOOR_MIN = -5;
export const FLOOR_MAX = 50;
export const CAPACITY_MIN = 1;
export const CAPACITY_MAX = 20;

export const REPORT_TITLE_MAX_LENGTH = 100;
export const REPORT_DESCRIPTION_MAX_LENGTH = 2000;
export const REPORT_LOCATION_MAX_LENGTH = 200;
export const COMMENT_MAX_LENGTH = 500;
export const ESTIMATE_MIN = 1;
export const ESTIMATE_MAX = 999;
export const SUPPLY_ITEMS_MAX = 20;
export const SUPPLY_NAME_MAX_LENGTH = 100;
export const SUPPLY_QUANTITY_MAX = 9999;
export const SUPPLY_UNIT_MAX_LENGTH = 20;

export const IMPORT_MAX_ROWS = 1000;
export const IMPORT_MAX_BYTES = 1024 * 1024;
