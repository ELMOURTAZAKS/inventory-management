package com.example.demo;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import com.example.demo.dtos.dashboard.DashboardStats;
import com.example.demo.dtos.dashboard.LowStockAlertDto;
import com.example.demo.services.dashboard.IStockDashboardService;

@SpringBootTest
class StockDashboardServiceTest {

    @Autowired
    private IStockDashboardService dashboardService;

    @Test
    void dashboardStatsCalculateSeededInventory() {
        DashboardStats stats = dashboardService.getDashboardStats();

        assertThat(stats.getNumberOfArticles()).isGreaterThanOrEqualTo(6);
        assertThat(stats.getNumberOfCategorys()).isGreaterThanOrEqualTo(3);
        assertThat(stats.getTotalStockValue()).isGreaterThan(0.0);
        assertThat(stats.getTotalUnits()).isGreaterThan(0);
    }

    @Test
    void lowStockAlertsSortByLowestQuantityFirst() {
        List<LowStockAlertDto> alerts = dashboardService.getLowStockAlerts(10);

        assertThat(alerts).isNotEmpty();
        assertThat(alerts.get(0).getCurrentQuantity()).isEqualTo(0);
        assertThat(alerts.get(0).getSeverity()).isEqualTo("OUT_OF_STOCK");
        assertThat(alerts.get(0).getRecommendedReorderQty()).isGreaterThanOrEqualTo(10);
    }
}
