"use client";
import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import DateRangeModalPreview, {
  resolveCalendarRangeState,
  type ReportRangeValue,
} from "./DateRangeModalPreview";
import { useAppTimezone } from "@/hooks/useAppTimezone";
import {
  addDaysInTimezone,
  createDateInTimezone,
  formatDateForApi,
  getDatePartsInTimezone,
  isSameDayInTimezone,
} from "@/utils/appTimezone";

type Props = {
  date: Date;
  setDate: Dispatch<SetStateAction<Date>>;
  reportRange?: ReportRangeValue;
  setReportRange: Dispatch<SetStateAction<ReportRangeValue>>;

  onRefresh: () => Promise<void>;
  isRefreshing: boolean;
};

export default function DateControls({
  date,
  setDate,
  reportRange,
  setReportRange,
  onRefresh,
  isRefreshing,
}: Props) {

  const timezone = useAppTimezone();

  const [isDateModalOpen, setIsDateModalOpen] = useState(false);
  const [selectionMeta, setSelectionMeta] = useState<{
    rangeKey: string;
    quickSelect: string;
    groupBy: string;
  } | null>(null);

  const effectiveRange: ReportRangeValue = useMemo(() => {
    if (reportRange?.startDate && reportRange?.endDate) {
      return reportRange;
    }
    return {
      type: "Day",
      startDate: date,
      endDate: date,
    };
  }, [reportRange, date]);

  const activeRangeKey = `${effectiveRange.type}|${formatDateForApi(
    new Date(effectiveRange.startDate),
    timezone
  )}|${formatDateForApi(new Date(effectiveRange.endDate), timezone)}`;

  const resolvedState = useMemo(() => {
    const matchedMeta =
      selectionMeta?.rangeKey === activeRangeKey ? selectionMeta : null;
    return resolveCalendarRangeState(
      effectiveRange,
      timezone,
      date,
      matchedMeta?.quickSelect,
      matchedMeta?.groupBy
    );
  }, [effectiveRange, timezone, date, selectionMeta, activeRangeKey]);

  const dateLabel = resolvedState.label;
  const dateRangeText = resolvedState.rangeText;

  const stepDateRange = (direction: -1 | 1) => {
    const activeStart = new Date(effectiveRange.startDate);
    const activeEnd = new Date(effectiveRange.endDate);
    const rangeType = resolvedState.dateRangeType;

    if (rangeType === "Month") {
      const startParts = getDatePartsInTimezone(activeStart, timezone);
      const shiftedMonthUtc = new Date(
        Date.UTC(startParts.year, startParts.month + direction, 1)
      );
      const nextYear = shiftedMonthUtc.getUTCFullYear();
      const nextMonth = shiftedMonthUtc.getUTCMonth();
      const lastDay = new Date(Date.UTC(nextYear, nextMonth + 1, 0)).getUTCDate();

      const nextStart = createDateInTimezone(nextYear, nextMonth, 1, timezone);
      const nextEnd = createDateInTimezone(nextYear, nextMonth, lastDay, timezone);
      const nextRange: ReportRangeValue = {
        type: "Month",
        startDate: nextStart,
        endDate: nextEnd,
      };
      const nextState = resolveCalendarRangeState(nextRange, timezone, nextStart);
      const startKey = formatDateForApi(nextStart, timezone);
      const endKey = formatDateForApi(nextEnd, timezone);

      setDate(nextStart);
      setSelectionMeta({
        rangeKey: `Month|${startKey}|${endKey}`,
        quickSelect: nextState.quickSelect || "Month",
        groupBy: "Months",
      });
      setReportRange(nextRange);
      return;
    }

    if (rangeType === "Week") {
      const nextStart = addDaysInTimezone(activeStart, direction * 7, timezone);
      const nextEnd =
        resolvedState.quickSelect === "This week (Mon - Today)"
          ? addDaysInTimezone(nextStart, 6, timezone)
          : addDaysInTimezone(activeEnd, direction * 7, timezone);
      const nextRange: ReportRangeValue = {
        type: "Week",
        startDate: nextStart,
        endDate: nextEnd,
      };
      const nextState = resolveCalendarRangeState(nextRange, timezone, nextStart);
      const startKey = formatDateForApi(nextStart, timezone);
      const endKey = formatDateForApi(nextEnd, timezone);

      setDate(nextStart);
      setSelectionMeta({
        rangeKey: `Week|${startKey}|${endKey}`,
        quickSelect: nextState.quickSelect || "Week",
        groupBy: "Days",
      });
      setReportRange(nextRange);
      return;
    }

    if (rangeType === "Year") {
      const startParts = getDatePartsInTimezone(activeStart, timezone);
      const nextYear = startParts.year + direction;
      const nextStart = createDateInTimezone(nextYear, 0, 1, timezone);
      const nextEnd = createDateInTimezone(nextYear, 11, 31, timezone);
      const startKey = formatDateForApi(nextStart, timezone);
      const endKey = formatDateForApi(nextEnd, timezone);

      setDate(nextStart);
      setSelectionMeta({
        rangeKey: `Year|${startKey}|${endKey}`,
        quickSelect: "Year",
        groupBy: "Months",
      });
      setReportRange({
        type: "Year",
        startDate: nextStart,
        endDate: nextEnd,
      });
      return;
    }

    if (rangeType === "Custom") {
      const startParts = getDatePartsInTimezone(activeStart, timezone);
      const endParts = getDatePartsInTimezone(activeEnd, timezone);
      const spanDays = Math.max(
        1,
        Math.round(
          (Date.UTC(endParts.year, endParts.month, endParts.day) -
            Date.UTC(startParts.year, startParts.month, startParts.day)) /
            86400000
        ) + 1
      );
      const nextStart = addDaysInTimezone(activeStart, direction * spanDays, timezone);
      const nextEnd = addDaysInTimezone(activeEnd, direction * spanDays, timezone);
      const startKey = formatDateForApi(nextStart, timezone);
      const endKey = formatDateForApi(nextEnd, timezone);

      setDate(nextStart);
      setSelectionMeta({
        rangeKey: `Custom|${startKey}|${endKey}`,
        quickSelect: "Custom",
        groupBy: "Days",
      });
      setReportRange({
        type: "Custom",
        startDate: nextStart,
        endDate: nextEnd,
      });
      return;
    }

    const newDate = addDaysInTimezone(date, direction, timezone);
    const isToday = isSameDayInTimezone(newDate, new Date(), timezone);
    const dateKey = formatDateForApi(newDate, timezone);

    setDate(newDate);
    setSelectionMeta({
      rangeKey: `Day|${dateKey}|${dateKey}`,
      quickSelect: isToday ? "Today" : "Day",
      groupBy: "Days",
    });

    setReportRange({
      type: "Day",
      startDate: newDate,
      endDate: newDate,
    });
  };

  const handlePrev = () => stepDateRange(-1);

  const handleNext = () => stepDateRange(1);

  return (
    <div className="relative flex w-full min-w-0 flex-wrap items-center justify-between gap-2 sm:gap-3 lg:ml-auto lg:w-auto lg:justify-end">
      <div className="relative min-w-0 flex-1 sm:flex-initial">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setIsDateModalOpen(true)}
            className="h-9 sm:h-10 text-xs sm:text-sm font-semibold whitespace-nowrap text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm px-3 sm:px-4 ring-1 ring-slate-100 dark:ring-0 hover:shadow-md hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all duration-200 cursor-pointer"
          >
            {dateLabel}
          </button>

          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous date"
            className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white rounded-lg hover:bg-white dark:hover:bg-slate-800 hover:shadow-sm transition-all duration-200 cursor-pointer font-medium"
            title="Previous"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() =>
              setIsDateModalOpen(true)
            }
            className="flex h-9 sm:h-10 min-w-0 max-w-full items-center gap-1.5 sm:gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 sm:px-4 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 shadow-sm ring-1 ring-slate-100 dark:ring-0 transition-all duration-200 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 hover:shadow-md cursor-pointer">
            <span className="truncate font-semibold">{dateRangeText}</span>
            <ChevronRight
              className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400 transition-transform duration-200"
            />
          </button>

          <button
            type="button"
            onClick={handleNext}
            aria-label="Next date"
            className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer font-medium hover:text-slate-800 dark:hover:text-white rounded-lg hover:bg-white dark:hover:bg-slate-800 hover:shadow-sm transition-all duration-200"
            title="Next"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={onRefresh}
        disabled={isRefreshing}
        aria-label="Refresh report"
        className="ml-auto sm:ml-0 inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-md bg-white dark:bg-slate-800 p-2 text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-700 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
        title="Refresh"
      >
        <RefreshCw
          className={`w-4 h-4 sm:w-5 sm:h-5 ${
            isRefreshing ? "animate-spin" : ""
          }`}
        />
      </button>

      {isDateModalOpen && (
        <DateRangeModalPreview
          initialDate={date}
          reportRange={effectiveRange}
          initialQuickSelect={resolvedState.quickSelect}
          initialGroupBy={resolvedState.groupBy}
          onClose={() =>
            setIsDateModalOpen(false)
          }
          onApply={(newDate, _label, _rangeText, range, meta) => {
            const nextRangeKey = `${range.type}|${formatDateForApi(
              new Date(range.startDate),
              timezone
            )}|${formatDateForApi(new Date(range.endDate), timezone)}`;
            setDate(newDate);
            if (meta) {
              setSelectionMeta({
                rangeKey: nextRangeKey,
                quickSelect: meta.quickSelect,
                groupBy: meta.groupBy,
              });
            }
            setReportRange(range);
          }}
        />
      )}
    </div>
  );
}