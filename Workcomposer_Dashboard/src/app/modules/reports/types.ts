export type ReportContentProps = {
    reportRange: {
        type: string;
        startDate: Date;
        endDate: Date;
    };

    selectedTeams: any[];

    selectedUsers: any[];

    sortBy: string;

    order: string;

    refreshKey?: number | undefined;

    isRefreshing?: boolean | undefined;
};