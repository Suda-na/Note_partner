import { DateTime } from "luxon";

export const DATE_TIME_FORMAT = "yyyy年M月d日 HH:mm";

export const getDateTime = (timestamp: string) => {
  return DateTime.fromISO(timestamp).toFormat(DATE_TIME_FORMAT);
};
