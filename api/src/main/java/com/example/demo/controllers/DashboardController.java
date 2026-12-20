package com.example.demo.controllers;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.demo.dtos.dashboard.DashboardStats;
import com.example.demo.dtos.dashboard.LowStockAlertDto;
import com.example.demo.dtos.dashboard.StockEntryProgressDto;
import com.example.demo.dtos.dashboard.StockExitProgressDto;
import com.example.demo.services.dashboard.IStockDashboardService;

@RestController
@RequestMapping("/Api/Dashboard/")
public class DashboardController {

    private final IStockDashboardService dashboardService;

    public DashboardController(IStockDashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("GetDashboardStats")
    public ResponseEntity<DashboardStats> getDashboardStats() {
        return ResponseEntity.ok(dashboardService.getDashboardStats());
    }

    @GetMapping("GetLowStockAlerts")
    public ResponseEntity<List<LowStockAlertDto>> getLowStockAlerts(
            @RequestParam(defaultValue = "10") int threshold) {
        return ResponseEntity.ok(dashboardService.getLowStockAlerts(threshold));
    }

    @GetMapping("GetEntriesProgress")
    public ResponseEntity<List<StockEntryProgressDto>> getEntriesProgress() {
        return ResponseEntity.ok(dashboardService.getStockEntryProgress());
    }

    @GetMapping("GetExitProgress")
    public ResponseEntity<List<StockExitProgressDto>> getExitProgress() {
        return ResponseEntity.ok(dashboardService.getStockExitProgress());
    }
}
