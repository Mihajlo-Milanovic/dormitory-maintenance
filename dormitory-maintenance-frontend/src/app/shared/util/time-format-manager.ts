import { AppTimeFormat, appTimeFormats } from '@models/common/time-format.model';

/**
 * Singe source of truth for the time format
 */
export class TimeFormatManager {
  private static selectedFormat?: AppTimeFormat = undefined;

  /**
   * Sets the selected time format that will be used throughout the application
   */
  public static setFormat(format: AppTimeFormat): void {
    this.selectedFormat = format;
  }

  /**
   * Returns the selected time format or the default format if none is selected
   */
  public static format: AppTimeFormat = this.selectedFormat ?? appTimeFormats[0];
}
