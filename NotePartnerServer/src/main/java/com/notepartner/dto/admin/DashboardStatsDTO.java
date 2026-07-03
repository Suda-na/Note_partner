package com.notepartner.dto.admin;

import java.io.Serializable;
import java.util.List;
import java.util.Map;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DashboardStatsDTO implements Serializable {

    private static final long serialVersionUID = 1L;
    private Long totalUsers;
    private Long activeUsers;
    private Long inactiveUsers;
    private Long totalNotes;
    private Long totalLabels;
    private Long todayNewUsers;
    private Long todayNewNotes;
    private Long todayLoginCount;
    private Long todayUniqueLoginUsers;
    private List<Map<String, Object>> recentUsers;
    private List<Map<String, Object>> recentNotes;
}
