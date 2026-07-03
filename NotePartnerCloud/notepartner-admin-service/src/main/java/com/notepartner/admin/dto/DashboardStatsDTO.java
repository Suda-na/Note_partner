package com.notepartner.admin.dto;

import lombok.*;

import java.util.List;
import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DashboardStatsDTO {
    private long totalUsers;
    private long activeUsers;
    private long inactiveUsers;
    private long totalNotes;
    private long totalLabels;
    private long todayNewUsers;
    private long todayNewNotes;
    private long todayLoginCount;
    private long todayUniqueLoginUsers;
    private long totalAdminOps;
    private double storageUsedMB;
    private List<Map<String, Object>> recentUsers;
    private List<Map<String, Object>> recentNotes;
}
