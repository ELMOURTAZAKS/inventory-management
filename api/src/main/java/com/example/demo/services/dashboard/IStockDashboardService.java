package com.example.demo.services.dashboard;

import java.util.List;

import com.example.demo.dtos.dashboard.DashboardStats;
import com.example.demo.dtos.dashboard.LowStockAlertDto;
import com.example.demo.dtos.dashboard.StockEntryProgressDto;
import com.example.demo.dtos.dashboard.StockExitProgressDto;

public interface IStockDashboardService {
    DashboardStats getDashboardStats();

    List<StockEntryProgressDto> getStockEntryProgress();

    List<StockExitProgressDto> getStockExitProgress();

    List<LowStockAlertDto> getLowStockAlerts(int threshold);
}
